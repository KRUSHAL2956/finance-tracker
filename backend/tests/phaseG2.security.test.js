const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const mongoose = require('mongoose');

// Configure isolated test environment BEFORE requiring server/routes
process.env.AUTH_RATE_LIMIT_MAX = process.env.AUTH_RATE_LIMIT_MAX || '12';
process.env.AI_RATE_LIMIT_MAX = process.env.AI_RATE_LIMIT_MAX || '10';
process.env.GROQ_TIMEOUT_MS = process.env.GROQ_TIMEOUT_MS || '150';
process.env.GROQ_API_KEY = process.env.GROQ_API_KEY || 'test-groq-key-do-not-use';

const TEST_MONGO_URI = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27099/finance_tracker_phase_g2_test';

const { app, connectDB } = require('../server');
const { createRateLimiter } = require('../middleware/rateLimit');
const securityHeaders = require('../middleware/securityHeaders');
const User = require('../models/User');
const Session = require('../models/Session');
const Transaction = require('../models/Transaction');

let server;
let baseUrl;
const originalFetch = globalThis.fetch;

function extractSessionCookie(res) {
  const setCookies = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  for (const c of setCookies) {
    if (c.startsWith('session_id=')) {
      return c.split(';')[0];
    }
  }
  return null;
}

async function registerUser({ name, email, password = 'Password123!' }) {
  const res = await originalFetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, email, password })
  });
  const body = await res.json();
  const cookie = extractSessionCookie(res);
  return { res, body, cookie, csrfToken: body.csrfToken };
}

test.before(async () => {
  await connectDB(TEST_MONGO_URI);
  await Promise.all([
    User.deleteMany({}),
    Session.deleteMany({}),
    Transaction.deleteMany({})
  ]);
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

test.after(async () => {
  globalThis.fetch = originalFetch;
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await mongoose.connection.dropDatabase().catch(() => {});
  await mongoose.disconnect();
});

test('1. Security headers are present and X-Powered-By is disabled', async () => {
  const res = await originalFetch(`${baseUrl}/api/health`);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('x-powered-by'), null);
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(res.headers.get('x-frame-options'), 'DENY');
  assert.equal(res.headers.get('referrer-policy'), 'no-referrer');
  assert.equal(res.headers.get('cross-origin-opener-policy'), 'same-origin');
  assert.equal(res.headers.get('cross-origin-resource-policy'), 'cross-origin');
  const csp = res.headers.get('content-security-policy');
  assert.ok(csp && csp.includes("default-src 'self'"), 'CSP header should be set');
});

test('2. HSTS header is enabled in production mode', () => {
  const prevEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  const headers = {};
  const mockRes = {
    setHeader(k, v) {
      headers[k.toLowerCase()] = v;
    }
  };
  let nextCalled = false;
  securityHeaders({}, mockRes, () => {
    nextCalled = true;
  });
  process.env.NODE_ENV = prevEnv;
  assert.equal(nextCalled, true);
  assert.ok(headers['strict-transport-security'], 'HSTS should be set in production');
});

test('3. Registration rejects invalid emails and short passwords (< 6 chars) with 400', async () => {
  const shortPwRes = await originalFetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Short', email: 'short@example.com', password: '12345' })
  });
  assert.equal(shortPwRes.status, 400);
  const shortBody = await shortPwRes.json();
  assert.match(shortBody.message, /at least 6 characters/i);
  assert.equal(await User.findOne({ email: 'short@example.com' }), null);

  const badEmailRes = await originalFetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'BadEmail', email: 'not-an-email', password: 'Password123!' })
  });
  assert.equal(badEmailRes.status, 400);
  const badEmailBody = await badEmailRes.json();
  assert.match(badEmailBody.message, /valid email/i);
});

test('4. AI endpoints require authentication and validate inputs', async () => {
  const unauthRes = await originalFetch(`${baseUrl}/api/ai/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: 'Hello' })
  });
  assert.equal(unauthRes.status, 401);

  const { cookie, csrfToken } = await registerUser({
    name: 'AI Validator',
    email: 'aivalidator@example.com'
  });

  const emptyMsg = await originalFetch(`${baseUrl}/api/ai/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie, 'X-CSRF-Token': csrfToken },
    body: JSON.stringify({ message: '   ' })
  });
  assert.equal(emptyMsg.status, 400);

  const longMsg = await originalFetch(`${baseUrl}/api/ai/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie, 'X-CSRF-Token': csrfToken },
    body: JSON.stringify({ message: 'a'.repeat(1001) })
  });
  assert.equal(longMsg.status, 400);

  const badPeriod = await originalFetch(`${baseUrl}/api/ai/insights`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie, 'X-CSRF-Token': csrfToken },
    body: JSON.stringify({ period: 'decade' })
  });
  assert.equal(badPeriod.status, 400);
});

test('5. AI endpoints ignore forged userStats/transactions and use DB records for req.userId only', async () => {
  const userA = await registerUser({ name: 'User A', email: 'usera-ai@example.com' });
  const userB = await registerUser({ name: 'User B', email: 'userb-ai@example.com' });

  // Create real DB transactions for User A and User B
  await originalFetch(`${baseUrl}/api/transactions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: userA.cookie,
      'X-CSRF-Token': userA.csrfToken
    },
    body: JSON.stringify({
      description: 'Salary A',
      category: 'Salary',
      amount: 5000,
      type: 'income',
      date: new Date().toISOString()
    })
  });
  await originalFetch(`${baseUrl}/api/transactions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: userA.cookie,
      'X-CSRF-Token': userA.csrfToken
    },
    body: JSON.stringify({
      description: 'Groceries A',
      category: 'Food',
      amount: 1200,
      type: 'expense',
      date: new Date().toISOString()
    })
  });
  await originalFetch(`${baseUrl}/api/transactions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: userB.cookie,
      'X-CSRF-Token': userB.csrfToken
    },
    body: JSON.stringify({
      description: 'Secret B Luxury',
      category: 'Shopping',
      amount: 999999,
      type: 'expense',
      date: new Date().toISOString()
    })
  });

  let capturedSystemPrompt = '';
  globalThis.fetch = async (url, opts) => {
    if (String(url).includes('api.groq.com')) {
      const parsed = JSON.parse(opts.body);
      capturedSystemPrompt = parsed.messages[0].content;
      return new Response(
        JSON.stringify({ choices: [{ message: { content: 'Authoritative response' } }] }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    return originalFetch(url, opts);
  };

  // Send forged userStats & transactions in request body
  const chatRes = await originalFetch(`${baseUrl}/api/ai/chat`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: userA.cookie,
      'X-CSRF-Token': userA.csrfToken
    },
    body: JSON.stringify({
      message: 'How am I doing?',
      userStats: { totalIncome: 9999999, totalExpenses: 1, balance: 9999998 },
      transactions: [{ description: 'Forged', amount: 888888, type: 'income' }]
    })
  });

  assert.equal(chatRes.status, 200);
  const chatBody = await chatRes.json();
  assert.equal(chatBody.success, true);
  assert.equal(chatBody.message, 'Authoritative response');

  // Verify system prompt contains User A's real DB figures (5000, 1200, 3800) and NOT forged or User B figures
  assert.ok(capturedSystemPrompt.includes('5000.00'), 'System prompt should contain real DB income');
  assert.ok(capturedSystemPrompt.includes('1200.00'), 'System prompt should contain real DB expense');
  assert.ok(capturedSystemPrompt.includes('3800.00'), 'System prompt should contain real DB net balance');
  assert.ok(!capturedSystemPrompt.includes('9999999'), 'System prompt must ignore forged userStats');
  assert.ok(!capturedSystemPrompt.includes('999999'), 'System prompt must not include User B transactions');
  assert.ok(!capturedSystemPrompt.includes('Forged'), 'System prompt must ignore forged transactions');

  globalThis.fetch = originalFetch;
});

test('6. AI endpoints handle empty transaction history safely', async () => {
  const emptyUser = await registerUser({ name: 'Empty AI', email: 'empty-ai@example.com' });
  let capturedUserPrompt = '';
  globalThis.fetch = async (url, opts) => {
    if (String(url).includes('api.groq.com')) {
      const parsed = JSON.parse(opts.body);
      capturedUserPrompt = parsed.messages[1].content;
      return new Response(
        JSON.stringify({ choices: [{ message: { content: 'No transactions yet.' } }] }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    return originalFetch(url, opts);
  };

  const insightsRes = await originalFetch(`${baseUrl}/api/ai/insights`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: emptyUser.cookie,
      'X-CSRF-Token': emptyUser.csrfToken
    },
    body: JSON.stringify({ period: 'month' })
  });
  assert.equal(insightsRes.status, 200);
  assert.ok(capturedUserPrompt.includes('0.00'));
  assert.ok(capturedUserPrompt.includes('Transactions: 0'));
  globalThis.fetch = originalFetch;
});

test('7. AI upstream timeout (504), rate limit (429), upstream error (502), and missing key (503) never return 200', async () => {
  const user = await registerUser({ name: 'Error AI', email: 'error-ai@example.com' });

  // 7a. Timeout -> 504
  globalThis.fetch = async (url, opts) => {
    if (String(url).includes('api.groq.com')) {
      return new Promise((_, reject) => {
        opts.signal.addEventListener('abort', () => {
          const err = new Error('The operation was aborted');
          err.name = 'AbortError';
          reject(err);
        });
      });
    }
    return originalFetch(url, opts);
  };
  const timeoutRes = await originalFetch(`${baseUrl}/api/ai/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: user.cookie, 'X-CSRF-Token': user.csrfToken },
    body: JSON.stringify({ message: 'Trigger timeout' })
  });
  assert.equal(timeoutRes.status, 504);
  const timeoutBody = await timeoutRes.json();
  assert.equal(timeoutBody.success, false);

  // 7b. Upstream 429 -> 429
  globalThis.fetch = async (url) => {
    if (String(url).includes('api.groq.com')) {
      return new Response(JSON.stringify({ error: { message: 'Rate limited' } }), { status: 429 });
    }
    return originalFetch(url);
  };
  const rlRes = await originalFetch(`${baseUrl}/api/ai/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: user.cookie, 'X-CSRF-Token': user.csrfToken },
    body: JSON.stringify({ message: 'Trigger 429' })
  });
  assert.equal(rlRes.status, 429);

  // 7c. Upstream 500 -> 502 (and no secret leak)
  globalThis.fetch = async (url) => {
    if (String(url).includes('api.groq.com')) {
      return new Response('Internal Groq error', { status: 500 });
    }
    return originalFetch(url);
  };
  const errRes = await originalFetch(`${baseUrl}/api/ai/insights`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: user.cookie, 'X-CSRF-Token': user.csrfToken },
    body: JSON.stringify({ period: 'month' })
  });
  assert.equal(errRes.status, 502);
  const errBody = await errRes.json();
  assert.equal(errBody.success, false);
  assert.ok(!JSON.stringify(errBody).includes('test-groq-key-do-not-use'));

  // 7d. Missing GROQ_API_KEY -> 503
  const savedKey = process.env.GROQ_API_KEY;
  delete process.env.GROQ_API_KEY;
  const noKeyRes = await originalFetch(`${baseUrl}/api/ai/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: user.cookie, 'X-CSRF-Token': user.csrfToken },
    body: JSON.stringify({ message: 'No key' })
  });
  process.env.GROQ_API_KEY = savedKey;
  assert.equal(noKeyRes.status, 503);

  globalThis.fetch = originalFetch;
});

test('8. Rate limiter returns 429 on auth & AI routes when limit exceeded without blocking /api/health', async () => {
  // Unit test createRateLimiter for exact boundary & isolated keys
  const limiter = createRateLimiter({ windowMs: 60_000, max: 2, message: 'Too many' });
  const makeReq = (ip) => ({ ip });
  const makeRes = () => {
    const out = { statusCode: 200, headers: {}, body: null };
    return {
      status(code) { out.statusCode = code; return this; },
      setHeader(k, v) { out.headers[k] = v; },
      json(payload) { out.body = payload; return out; },
      out
    };
  };
  for (let i = 0; i < 2; i++) {
    let called = false;
    const res = makeRes();
    limiter(makeReq('1.1.1.1'), res, () => { called = true; });
    assert.equal(called, true);
  }
  let blockedCalled = false;
  const blockedRes = makeRes();
  limiter(makeReq('1.1.1.1'), blockedRes, () => { blockedCalled = true; });
  assert.equal(blockedCalled, false);
  assert.equal(blockedRes.out.statusCode, 429);
  assert.equal(blockedRes.out.body.success, false);
  assert.ok(blockedRes.out.headers['Retry-After']);

  // Integration: exhaust AI rate limit for a fresh user
  const rlUser = await registerUser({ name: 'RL AI', email: 'rl-ai@example.com' });
  const aiMax = Number(process.env.AI_RATE_LIMIT_MAX);
  globalThis.fetch = async (url) => {
    if (String(url).includes('api.groq.com')) {
      return new Response(
        JSON.stringify({ choices: [{ message: { content: 'ok' } }] }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    return originalFetch(url);
  };

  for (let i = 0; i < aiMax; i++) {
    const res = await originalFetch(`${baseUrl}/api/ai/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: rlUser.cookie, 'X-CSRF-Token': rlUser.csrfToken },
      body: JSON.stringify({ message: `Ping ${i}` })
    });
    assert.equal(res.status, 200);
  }
  const aiBlocked = await originalFetch(`${baseUrl}/api/ai/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: rlUser.cookie, 'X-CSRF-Token': rlUser.csrfToken },
    body: JSON.stringify({ message: 'One too many' })
  });
  assert.equal(aiBlocked.status, 429);
  const aiBlockedBody = await aiBlocked.json();
  assert.equal(aiBlockedBody.success, false);
  globalThis.fetch = originalFetch;

  // Unrelated /api/health still returns 200
  const healthRes = await originalFetch(`${baseUrl}/api/health`);
  assert.equal(healthRes.status, 200);

  // Integration: exhaust Auth rate limit (AUTH_RATE_LIMIT_MAX = 12 across this test run)
  let gotAuth429 = false;
  for (let i = 0; i < 15; i++) {
    const loginRes = await originalFetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'nobody@example.com', password: 'WrongPassword!' })
    });
    if (loginRes.status === 429) {
      gotAuth429 = true;
      const body = await loginRes.json();
      assert.equal(body.success, false);
      break;
    }
  }
  assert.equal(gotAuth429, true, 'Auth endpoint should return 429 once limit is exceeded');

  // /api/health remains accessible even after auth & AI rate limits are hit
  const healthAfter = await originalFetch(`${baseUrl}/api/health`);
  assert.equal(healthAfter.status, 200);
});
