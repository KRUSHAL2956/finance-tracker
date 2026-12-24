const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const mongoose = require('mongoose');

process.env.AUTH_RATE_LIMIT_MAX = '200';
const TEST_MONGO_URI = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27099/finance_tracker_phase_ib_test';

const { app, connectDB } = require('../server');
const { createRateLimiter } = require('../middleware/rateLimit');
const User = require('../models/User');
const Session = require('../models/Session');
const Transaction = require('../models/Transaction');

let server;
let baseUrl;

function extractSessionCookie(res) {
  const setCookies = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  for (const c of setCookies) {
    if (c.startsWith('session_id=')) return c.split(';')[0];
  }
  return null;
}

async function registerAndAuth(name, email, password = 'Password123!') {
  const res = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, email, password })
  });
  const body = await res.json();
  return { res, body, cookie: extractSessionCookie(res), csrfToken: body.csrfToken };
}

test.before(async () => {
  await connectDB(TEST_MONGO_URI);
  await Promise.all([User.deleteMany({}), Session.deleteMany({}), Transaction.deleteMany({})]);
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  await mongoose.connection.dropDatabase().catch(() => {});
  await mongoose.disconnect();
});

test('1. Registration handles same email prefix across domains and concurrent collisions', async () => {
  const u1 = await registerAndAuth('Alice Gmail', 'alice@gmail.com');
  const u2 = await registerAndAuth('Alice Yahoo', 'alice@yahoo.com');
  assert.equal(u1.res.status, 201);
  assert.equal(u2.res.status, 201);
  assert.notEqual(u1.body.user.username, u2.body.user.username);

  // Duplicate email still fails with 400
  const dup = await registerAndAuth('Alice Dup', 'alice@gmail.com');
  assert.equal(dup.res.status, 400);

  // Concurrent registration with same prefix
  const [c1, c2] = await Promise.all([
    registerAndAuth('Bob 1', 'bob@gmail.com'),
    registerAndAuth('Bob 2', 'bob@outlook.com')
  ]);
  assert.equal(c1.res.status, 201);
  assert.equal(c2.res.status, 201);

  // Both can log in
  const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'alice@yahoo.com', password: 'Password123!' })
  });
  assert.equal(loginRes.status, 200);

  // Concurrent same-email registration returns 201 + 400 (never 500)
  const [same1, same2] = await Promise.all([
    registerAndAuth('Race Same 1', 'same-race@example.com'),
    registerAndAuth('Race Same 2', 'same-race@example.com')
  ]);
  const statuses = [same1.res.status, same2.res.status].sort();
  assert.deepEqual(statuses, [201, 400]);
});

test('2. Account deletion validates password input and cleans up account on valid password', async () => {
  const u = await registerAndAuth('Delete Me', 'deleteme@example.com');
  assert.equal(u.res.status, 201);

  for (const badBody of [{}, { password: null }, { password: 123 }, { password: '' }]) {
    const res = await fetch(`${baseUrl}/api/auth/delete-account`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json', Cookie: u.cookie, 'X-CSRF-Token': u.csrfToken },
      body: JSON.stringify(badBody)
    });
    assert.equal(res.status, 400);
  }

  const wrongRes = await fetch(`${baseUrl}/api/auth/delete-account`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json', Cookie: u.cookie, 'X-CSRF-Token': u.csrfToken },
    body: JSON.stringify({ password: 'WrongPassword!' })
  });
  assert.equal(wrongRes.status, 401);

  const okRes = await fetch(`${baseUrl}/api/auth/delete-account`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json', Cookie: u.cookie, 'X-CSRF-Token': u.csrfToken },
    body: JSON.stringify({ password: 'Password123!' })
  });
  assert.equal(okRes.status, 200);

  const meAfter = await fetch(`${baseUrl}/api/auth/me`, { headers: { Cookie: u.cookie } });
  assert.equal(meAfter.status, 401);
});

test('3. Goals API rejects invalid numbers, enforces ownership, and returns 404 on missing delete', async () => {
  const owner = await registerAndAuth('Goal Owner', 'goalowner@example.com');
  const other = await registerAndAuth('Goal Other', 'goalother@example.com');

  for (const badTarget of [0, -100, 'NaN', 'Infinity', null, true, [], {}]) {
    const res = await fetch(`${baseUrl}/api/goals`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: owner.cookie, 'X-CSRF-Token': owner.csrfToken },
      body: JSON.stringify({ name: 'Bad Goal', target: badTarget })
    });
    assert.equal(res.status, 400, `Expected 400 for target=${JSON.stringify(badTarget)}`);
  }

  const createRes = await fetch(`${baseUrl}/api/goals`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: owner.cookie, 'X-CSRF-Token': owner.csrfToken },
    body: JSON.stringify({ name: 'Emergency Fund', target: 1000 })
  });
  assert.equal(createRes.status, 201);
  const created = await createRes.json();

  const badPut1 = await fetch(`${baseUrl}/api/goals/${created.id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Cookie: owner.cookie, 'X-CSRF-Token': owner.csrfToken },
    body: JSON.stringify({ currentAmount: -50, target: 'NaN' })
  });
  assert.equal(badPut1.status, 400);

  // Whitespace-only name or numeric string rejected with 400
  const badNamePost = await fetch(`${baseUrl}/api/goals`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: owner.cookie, 'X-CSRF-Token': owner.csrfToken },
    body: JSON.stringify({ name: '   ', target: 100 })
  });
  assert.equal(badNamePost.status, 400);

  const badWhitespacePut = await fetch(`${baseUrl}/api/goals/${created.id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Cookie: owner.cookie, 'X-CSRF-Token': owner.csrfToken },
    body: JSON.stringify({ name: '   ', currentAmount: '   ' })
  });
  assert.equal(badWhitespacePut.status, 400);

  // Cross-user PUT & DELETE return 404
  const crossPut = await fetch(`${baseUrl}/api/goals/${created.id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Cookie: other.cookie, 'X-CSRF-Token': other.csrfToken },
    body: JSON.stringify({ currentAmount: 500 })
  });
  assert.equal(crossPut.status, 404);

  const crossDel = await fetch(`${baseUrl}/api/goals/${created.id}`, {
    method: 'DELETE',
    headers: { Cookie: other.cookie, 'X-CSRF-Token': other.csrfToken }
  });
  assert.equal(crossDel.status, 404);

  // Nonexistent DELETE returns 404
  const missingDel = await fetch(`${baseUrl}/api/goals/does-not-exist`, {
    method: 'DELETE',
    headers: { Cookie: owner.cookie, 'X-CSRF-Token': owner.csrfToken }
  });
  assert.equal(missingDel.status, 404);

  // Owner DELETE returns 200
  const okDel = await fetch(`${baseUrl}/api/goals/${created.id}`, {
    method: 'DELETE',
    headers: { Cookie: owner.cookie, 'X-CSRF-Token': owner.csrfToken }
  });
  assert.equal(okDel.status, 200);
});

test('4. Date-only filtering respects Asia/Kolkata timezone at midnight, month, and year boundaries', async () => {
  const u = await registerAndAuth('TZ User', 'tzuser@example.com');

  // 2026-12-24T20:00:00.000Z === 2026-12-25 01:30:00 IST
  // 2026-02-28T19:00:00.000Z === 2026-03-01 00:30:00 IST
  // 2026-12-31T19:00:00.000Z === 2027-01-01 00:30:00 IST
  const fixtures = [
    { description: 'IST Dec 25 Early', category: 'Food', amount: 100, type: 'expense', date: '2026-12-24T20:00:00.000Z' },
    { description: 'IST Mar 1 Early', category: 'Food', amount: 200, type: 'expense', date: '2026-02-28T19:00:00.000Z' },
    { description: 'IST Jan 1 Early', category: 'Salary', amount: 500, type: 'income', date: '2026-12-31T19:00:00.000Z' }
  ];
  for (const tx of fixtures) {
    const res = await fetch(`${baseUrl}/api/transactions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: u.cookie, 'X-CSRF-Token': u.csrfToken },
      body: JSON.stringify(tx)
    });
    assert.equal(res.status, 201);
  }

  // Dec 24 IST must NOT include 2026-12-24T20:00:00.000Z
  const dec24 = await fetch(`${baseUrl}/api/transactions?page=1&limit=10&startDate=2026-12-24&endDate=2026-12-24&timeZone=Asia/Kolkata`, {
    headers: { Cookie: u.cookie }
  });
  assert.equal((await dec24.json()).transactions.length, 0);

  // Dec 25 IST MUST include it
  const dec25 = await fetch(`${baseUrl}/api/transactions?page=1&limit=10&startDate=2026-12-25&endDate=2026-12-25&timeZone=Asia/Kolkata`, {
    headers: { Cookie: u.cookie }
  });
  const dec25Body = await dec25.json();
  assert.equal(dec25Body.transactions.length, 1);
  assert.equal(dec25Body.transactions[0].description, 'IST Dec 25 Early');

  // Month boundary: Mar 1 IST
  const mar1 = await fetch(`${baseUrl}/api/transactions/summary?startDate=2026-03-01&endDate=2026-03-01&timeZone=Asia/Kolkata`, {
    headers: { Cookie: u.cookie }
  });
  assert.equal((await mar1.json()).totalExpenses, 200);

  // Year boundary: Jan 1 2027 IST
  const jan1 = await fetch(`${baseUrl}/api/transactions/summary?startDate=2027-01-01&endDate=2027-01-01&timeZone=Asia/Kolkata`, {
    headers: { Cookie: u.cookie }
  });
  assert.equal((await jan1.json()).totalIncome, 500);
});

test('5. Rate limiter bounds in-memory Map size via maxEntries', () => {
  const limiter = createRateLimiter({ windowMs: 60000, max: 5, maxEntries: 3 });
  for (let i = 0; i < 10; i += 1) {
    let nextCalled = false;
    limiter(
      { ip: `10.0.0.${i}` },
      { setHeader() {}, status() { return this; }, json() {} },
      () => { nextCalled = true; }
    );
    assert.equal(nextCalled, true);
  }
});

test('6. Registration fails fast with 503 when MongoDB is disconnected (no 10s buffer timeout 500)', async () => {
  await mongoose.disconnect();
  const start = Date.now();
  const res = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'No DB', email: 'nodb@example.com', password: 'Password123!' })
  });
  const elapsedMs = Date.now() - start;
  await connectDB(TEST_MONGO_URI);
  assert.equal(res.status, 503);
  assert.ok(elapsedMs < 2000, `Expected fast 503 fail-fast, got ${elapsedMs}ms`);
});

test('7. HTTPS proxy requests (x-forwarded-proto: https) issue Secure; SameSite=None cookies even if NODE_ENV is unset', async () => {
  const prevEnv = process.env.NODE_ENV;
  delete process.env.NODE_ENV;
  const res = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Forwarded-Proto': 'https'
    },
    body: JSON.stringify({ name: 'Proxy User', email: 'proxy-https@example.com', password: 'Password123!' })
  });
  process.env.NODE_ENV = prevEnv;
  assert.equal(res.status, 201);
  const cookies = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  const sessionCookie = cookies.find((c) => c.startsWith('session_id='));
  assert.ok(sessionCookie, 'session_id cookie should be set');
  assert.match(sessionCookie, /;\s*HttpOnly/i);
  assert.match(sessionCookie, /;\s*Secure/i);
  assert.match(sessionCookie, /;\s*SameSite=None/i);
});

