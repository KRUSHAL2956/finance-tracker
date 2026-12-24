const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const crypto = require('node:crypto');
const mongoose = require('mongoose');

// Ensure we never touch production DB
const TEST_MONGO_URI = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27099/finance_tracker_phase_a_test';

const { app, connectDB } = require('../server');
const Session = require('../models/Session');
const User = require('../models/User');
const Transaction = require('../models/Transaction');

let server;
let baseUrl;

function extractSessionCookie(res) {
  const setCookies = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  for (const c of setCookies) {
    if (c.startsWith('session_id=')) {
      return c.split(';')[0];
    }
  }
  return null;
}

function getRawSetCookieHeaders(res) {
  return res.headers.getSetCookie ? res.headers.getSetCookie() : [];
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
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await mongoose.connection.dropDatabase().catch(() => {});
  await mongoose.disconnect();
});

test('1. Registration & Login set httpOnly cookie and do NOT expose token or sessionId in JSON', async () => {
  const regRes = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Alice', email: 'alice@example.com', password: 'Password123!' })
  });
  assert.equal(regRes.status, 201);
  const regBody = await regRes.json();
  assert.equal(regBody.token, undefined, 'Legacy JWT token must not be returned');
  assert.equal(regBody.sessionId, undefined, 'Raw sessionId must not be returned');
  assert.ok(regBody.csrfToken, 'csrfToken should be returned');
  assert.equal(regBody.user.email, 'alice@example.com');

  const regCookies = getRawSetCookieHeaders(regRes);
  const sessionCookieHeader = regCookies.find(c => c.startsWith('session_id='));
  assert.ok(sessionCookieHeader, 'session_id cookie must be set');
  assert.match(sessionCookieHeader, /HttpOnly/i);
  assert.match(sessionCookieHeader, /Path=\//i);

  const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'alice@example.com', password: 'Password123!' })
  });
  assert.equal(loginRes.status, 200);
  const loginBody = await loginRes.json();
  assert.equal(loginBody.token, undefined);
  assert.equal(loginBody.sessionId, undefined);
  assert.ok(loginBody.csrfToken);
});

test('2. Session restoration after page refresh (/api/auth/me) works with cookie', async () => {
  const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'alice@example.com', password: 'Password123!' })
  });
  const cookie = extractSessionCookie(loginRes);
  assert.ok(cookie);

  const meRes = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { Cookie: cookie }
  });
  assert.equal(meRes.status, 200);
  const meBody = await meRes.json();
  assert.equal(meBody.authenticated, true);
  assert.equal(meBody.authType, 'session');
  assert.equal(meBody.user.email, 'alice@example.com');
  assert.ok(meBody.csrfToken);
});

test('3. Unauthenticated API requests and legacy Bearer JWTs are rejected with 401', async () => {
  const noAuthRes = await fetch(`${baseUrl}/api/transactions`);
  assert.equal(noAuthRes.status, 401);

  const bearerRes = await fetch(`${baseUrl}/api/transactions`, {
    headers: { Authorization: 'Bearer fake.jwt.token' }
  });
  assert.equal(bearerRes.status, 401);
});

test('4. CSRF protection rejects state-changing requests missing X-CSRF-Token', async () => {
  const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'alice@example.com', password: 'Password123!' })
  });
  const cookie = extractSessionCookie(loginRes);

  const noCsrfRes = await fetch(`${baseUrl}/api/transactions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({ description: 'Coffee', category: 'Food', amount: -5, type: 'expense' })
  });
  assert.equal(noCsrfRes.status, 403);
});

test('5. Logout revokes session in DB and invalidates subsequent access', async () => {
  const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'alice@example.com', password: 'Password123!' })
  });
  const { csrfToken } = await loginRes.json();
  const cookie = extractSessionCookie(loginRes);

  const logoutRes = await fetch(`${baseUrl}/api/auth/logout`, {
    method: 'POST',
    headers: { Cookie: cookie, 'X-CSRF-Token': csrfToken }
  });
  assert.equal(logoutRes.status, 200);

  const afterLogoutRes = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { Cookie: cookie }
  });
  assert.equal(afterLogoutRes.status, 401);
});

test('6. Revoked session (revoke-all) and expired session are rejected with 401', async () => {
  // Login session 1
  const login1 = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'alice@example.com', password: 'Password123!' })
  });
  const cookie1 = extractSessionCookie(login1);

  // Login session 2 and revoke-all others
  const login2 = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'alice@example.com', password: 'Password123!' })
  });
  const { csrfToken: csrf2 } = await login2.json();
  const cookie2 = extractSessionCookie(login2);

  const revokeAllRes = await fetch(`${baseUrl}/api/auth/sessions/revoke-all`, {
    method: 'POST',
    headers: { Cookie: cookie2, 'X-CSRF-Token': csrf2 }
  });
  assert.equal(revokeAllRes.status, 200);

  const check1 = await fetch(`${baseUrl}/api/auth/me`, { headers: { Cookie: cookie1 } });
  assert.equal(check1.status, 401, 'Revoked session 1 must be rejected');

  // Expired session test
  const alice = await User.findOne({ email: 'alice@example.com' });
  const expiredRawId = crypto.randomBytes(32).toString('hex');
  await Session.create({
    sessionIdHash: crypto.createHash('sha256').update(expiredRawId).digest('hex'),
    userId: alice._id,
    expiresAt: new Date(Date.now() - 60 * 1000),
    csrfToken: 'expired-csrf'
  });
  const expiredRes = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { Cookie: `session_id=${expiredRawId}` }
  });
  assert.equal(expiredRes.status, 401, 'Expired session must be rejected');
});

test('7. Cross-user transaction and goal access is blocked', async () => {
  // Alice logs in and creates a transaction and a goal
  const aliceLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'alice@example.com', password: 'Password123!' })
  });
  const { csrfToken: aliceCsrf } = await aliceLogin.json();
  const aliceCookie = extractSessionCookie(aliceLogin);

  const txRes = await fetch(`${baseUrl}/api/transactions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: aliceCookie, 'X-CSRF-Token': aliceCsrf },
    body: JSON.stringify({ description: 'Alice Salary', category: 'Salary', amount: 1000, type: 'income' })
  });
  assert.equal(txRes.status, 201);
  const aliceTx = await txRes.json();

  const goalRes = await fetch(`${baseUrl}/api/goals`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: aliceCookie, 'X-CSRF-Token': aliceCsrf },
    body: JSON.stringify({ name: 'Alice Emergency Fund', target: 5000 })
  });
  assert.equal(goalRes.status, 201);
  const aliceGoal = await goalRes.json();

  // Register Bob
  const bobReg = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Bob', email: 'bob@example.com', password: 'Password123!' })
  });
  assert.equal(bobReg.status, 201);
  const { csrfToken: bobCsrf } = await bobReg.json();
  const bobCookie = extractSessionCookie(bobReg);

  // Bob lists transactions -> should not see Alice's
  const bobTxList = await (await fetch(`${baseUrl}/api/transactions`, { headers: { Cookie: bobCookie } })).json();
  assert.equal(bobTxList.length, 0);

  // Bob tries to update/delete Alice's transaction -> 404
  const bobPutTx = await fetch(`${baseUrl}/api/transactions/${aliceTx._id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Cookie: bobCookie, 'X-CSRF-Token': bobCsrf },
    body: JSON.stringify({ description: 'Hacked' })
  });
  assert.equal(bobPutTx.status, 404);

  const bobDelTx = await fetch(`${baseUrl}/api/transactions/${aliceTx._id}`, {
    method: 'DELETE',
    headers: { Cookie: bobCookie, 'X-CSRF-Token': bobCsrf }
  });
  assert.equal(bobDelTx.status, 404);

  // Bob lists/updates/deletes Alice's goal -> empty / 404
  const bobGoalList = await (await fetch(`${baseUrl}/api/goals`, { headers: { Cookie: bobCookie } })).json();
  assert.equal(bobGoalList.length, 0);

  const bobPutGoal = await fetch(`${baseUrl}/api/goals/${aliceGoal.id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Cookie: bobCookie, 'X-CSRF-Token': bobCsrf },
    body: JSON.stringify({ name: 'Hacked Goal' })
  });
  assert.equal(bobPutGoal.status, 404);
});

test('8. CORS rejects unapproved origins and allows approved origins', async () => {
  const badOriginRes = await fetch(`${baseUrl}/api/health`, {
    headers: { Origin: 'https://evil-attacker.example.com' }
  });
  assert.equal(badOriginRes.status, 403);
  assert.equal(badOriginRes.headers.get('access-control-allow-origin'), null);

  const goodOriginRes = await fetch(`${baseUrl}/api/health`, {
    headers: { Origin: 'https://krushal-finance-tracker.vercel.app' }
  });
  assert.equal(goodOriginRes.status, 200);
  assert.equal(goodOriginRes.headers.get('access-control-allow-origin'), 'https://krushal-finance-tracker.vercel.app');
  assert.equal(goodOriginRes.headers.get('access-control-allow-credentials'), 'true');
});

test('9. Production cookie security configuration sets Secure and SameSite=None', async () => {
  const prevEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  try {
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'alice@example.com', password: 'Password123!' })
    });
    const cookies = getRawSetCookieHeaders(loginRes);
    const sessionCookie = cookies.find(c => c.startsWith('session_id='));
    assert.ok(sessionCookie);
    assert.match(sessionCookie, /HttpOnly/i);
    assert.match(sessionCookie, /Secure/i);
    assert.match(sessionCookie, /SameSite=None/i);
  } finally {
    process.env.NODE_ENV = prevEnv;
  }
});

test('10. Deleting account revokes/deletes all its sessions', async () => {
  const bobLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'bob@example.com', password: 'Password123!' })
  });
  const { csrfToken: bobCsrf, user: bobUser } = await bobLogin.json();
  const bobCookie = extractSessionCookie(bobLogin);

  const delRes = await fetch(`${baseUrl}/api/auth/delete-account`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json', Cookie: bobCookie, 'X-CSRF-Token': bobCsrf },
    body: JSON.stringify({ password: 'Password123!' })
  });
  assert.equal(delRes.status, 200);

  const remainingSessions = await Session.countDocuments({ userId: bobUser.id });
  assert.equal(remainingSessions, 0, 'All sessions for deleted user must be removed');

  const afterDeleteMe = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { Cookie: bobCookie }
  });
  assert.equal(afterDeleteMe.status, 401);
});

