const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const mongoose = require('mongoose');

const TEST_MONGO_URI = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27099/finance_tracker_phase_b_test';

const { app, connectDB } = require('../server');
const Session = require('../models/Session');
const User = require('../models/User');
const Transaction = require('../models/Transaction');

let server;
let baseUrl;
let cookie;
let csrfToken;

function extractSessionCookie(res) {
  const setCookies = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  for (const c of setCookies) {
    if (c.startsWith('session_id=')) return c.split(';')[0];
  }
  return null;
}

test.before(async () => {
  await connectDB(TEST_MONGO_URI);
  await Promise.all([User.deleteMany({}), Session.deleteMany({}), Transaction.deleteMany({})]);
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;

  const regRes = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Finance Tester', email: 'fin@example.com', password: 'Password123!' })
  });
  assert.equal(regRes.status, 201);
  csrfToken = (await regRes.json()).csrfToken;
  cookie = extractSessionCookie(regRes);
});

test.after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  await mongoose.connection.dropDatabase().catch(() => {});
  await mongoose.disconnect();
});

test('POST /api/transactions rejects NaN, Infinity, zero, negative amounts, invalid type, and invalid date with 400', async () => {
  const invalidPayloads = [
    { description: 'Zero', category: 'Food', amount: 0, type: 'expense' },
    { description: 'Negative', category: 'Food', amount: -25, type: 'expense' },
    { description: 'NaN string', category: 'Food', amount: 'abc', type: 'expense' },
    { description: 'Infinity', category: 'Food', amount: 'Infinity', type: 'income' },
    { description: 'Bad type', category: 'Food', amount: 10, type: 'transfer' },
    { description: 'Bad date', category: 'Food', amount: 10, type: 'expense', date: 'not-a-date' }
  ];

  for (const body of invalidPayloads) {
    const res = await fetch(`${baseUrl}/api/transactions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie, 'X-CSRF-Token': csrfToken },
      body: JSON.stringify(body)
    });
    assert.equal(res.status, 400, `Expected 400 for payload: ${JSON.stringify(body)}`);
  }
});

test('POST & PUT /api/transactions enforce internal sign convention and 2-decimal rounding', async () => {
  const createExp = await fetch(`${baseUrl}/api/transactions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie, 'X-CSRF-Token': csrfToken },
    body: JSON.stringify({ description: 'Groceries', category: 'Food', amount: 12.345, type: 'expense', date: '2026-12-24' })
  });
  assert.equal(createExp.status, 201);
  const expTx = await createExp.json();
  assert.equal(expTx.amount, -12.35);
  assert.equal(expTx.type, 'expense');

  // Flip type to income without resending amount -> sign must flip to positive
  const flipRes = await fetch(`${baseUrl}/api/transactions/${expTx._id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Cookie: cookie, 'X-CSRF-Token': csrfToken },
    body: JSON.stringify({ type: 'income' })
  });
  assert.equal(flipRes.status, 200);
  const flipped = await flipRes.json();
  assert.equal(flipped.amount, 12.35);
  assert.equal(flipped.type, 'income');

  // Reject invalid update amount/type with 400
  const badUpdate = await fetch(`${baseUrl}/api/transactions/${expTx._id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Cookie: cookie, 'X-CSRF-Token': csrfToken },
    body: JSON.stringify({ amount: -10 })
  });
  assert.equal(badUpdate.status, 400);
});

