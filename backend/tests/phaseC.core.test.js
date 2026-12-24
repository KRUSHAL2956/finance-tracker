const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const mongoose = require('mongoose');

const TEST_MONGO_URI = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27099/finance_tracker_phase_c_test';

const { app, connectDB } = require('../server');
const Session = require('../models/Session');
const User = require('../models/User');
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

test('1. Password change validates inputs, updates password, and revokes other sessions', async () => {
  const reg = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Carol', email: 'carol@example.com', password: 'OldPassword1!' })
  });
  assert.equal(reg.status, 201);
  const { csrfToken: csrf1 } = await reg.json();
  const cookie1 = extractSessionCookie(reg);

  // Second session
  const login2 = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'carol@example.com', password: 'OldPassword1!' })
  });
  const cookie2 = extractSessionCookie(login2);

  // Wrong current password -> 401
  const wrongCur = await fetch(`${baseUrl}/api/auth/change-password`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Cookie: cookie1, 'X-CSRF-Token': csrf1 },
    body: JSON.stringify({ currentPassword: 'WrongPassword', newPassword: 'NewPassword1!' })
  });
  assert.equal(wrongCur.status, 401);

  // Too short new password -> 400
  const shortNew = await fetch(`${baseUrl}/api/auth/change-password`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Cookie: cookie1, 'X-CSRF-Token': csrf1 },
    body: JSON.stringify({ currentPassword: 'OldPassword1!', newPassword: '123' })
  });
  assert.equal(shortNew.status, 400);

  // Valid change -> 200 and session 2 revoked
  const okChange = await fetch(`${baseUrl}/api/auth/change-password`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Cookie: cookie1, 'X-CSRF-Token': csrf1 },
    body: JSON.stringify({ currentPassword: 'OldPassword1!', newPassword: 'NewPassword1!' })
  });
  assert.equal(okChange.status, 200);

  const checkSession2 = await fetch(`${baseUrl}/api/auth/me`, { headers: { Cookie: cookie2 } });
  assert.equal(checkSession2.status, 401, 'Other sessions must be revoked after password change');

  const oldLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'carol@example.com', password: 'OldPassword1!' })
  });
  assert.equal(oldLogin.status, 401);

  const newLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'carol@example.com', password: 'NewPassword1!' })
  });
  assert.equal(newLogin.status, 200);
});

test('2. Partial preference updates preserve unspecified fields and reject invalid values', async () => {
  const login = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'carol@example.com', password: 'NewPassword1!' })
  });
  const { csrfToken } = await login.json();
  const cookie = extractSessionCookie(login);

  // Update only theme
  const prefRes = await fetch(`${baseUrl}/api/auth/preferences`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Cookie: cookie, 'X-CSRF-Token': csrfToken },
    body: JSON.stringify({ theme: 'dark' })
  });
  assert.equal(prefRes.status, 200);
  const prefs = await prefRes.json();
  assert.equal(prefs.theme, 'dark');
  assert.equal(prefs.language, 'English');
  assert.equal(prefs.dateFormat, 'DD/MM/YYYY');
  assert.equal(prefs.currencyDisplay, 'symbol');
  assert.equal(prefs.defaultTransactionType, 'expense');

  // Invalid theme -> 400
  const badPref = await fetch(`${baseUrl}/api/auth/preferences`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Cookie: cookie, 'X-CSRF-Token': csrfToken },
    body: JSON.stringify({ theme: 'neon' })
  });
  assert.equal(badPref.status, 400);
});

test('3. Transaction editing, Goal CRUD, Profile, Categories, Clear Data, and Delete Account work end-to-end', async () => {
  const login = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'carol@example.com', password: 'NewPassword1!' })
  });
  const { csrfToken } = await login.json();
  const cookie = extractSessionCookie(login);

  // Profile & Categories
  const profRes = await fetch(`${baseUrl}/api/auth/profile`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Cookie: cookie, 'X-CSRF-Token': csrfToken },
    body: JSON.stringify({ name: 'Carol Updated', currency: 'INR', timezone: 'Asia/Kolkata' })
  });
  assert.equal(profRes.status, 200);
  assert.equal((await profRes.json()).currency, 'INR');

  const catRes = await fetch(`${baseUrl}/api/auth/categories`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Cookie: cookie, 'X-CSRF-Token': csrfToken },
    body: JSON.stringify({ income: ['Salary', 'Bonus'], expense: ['Food', 'Rent'] })
  });
  assert.equal(catRes.status, 200);
  assert.deepEqual((await catRes.json()).income, ['Salary', 'Bonus']);

  // Transaction Create & Edit (switch expense -> income, category, amount, date)
  const txCreate = await fetch(`${baseUrl}/api/transactions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie, 'X-CSRF-Token': csrfToken },
    body: JSON.stringify({ description: 'Lunch', category: 'Food', amount: 25.5, type: 'expense', date: '2026-12-20' })
  });
  assert.equal(txCreate.status, 201);
  const tx = await txCreate.json();

  const txEdit = await fetch(`${baseUrl}/api/transactions/${tx._id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Cookie: cookie, 'X-CSRF-Token': csrfToken },
    body: JSON.stringify({ description: 'Refund', category: 'Bonus', amount: 30, type: 'income', date: '2026-12-24' })
  });
  assert.equal(txEdit.status, 200);
  const editedTx = await txEdit.json();
  assert.equal(editedTx.amount, 30);
  assert.equal(editedTx.type, 'income');
  assert.equal(editedTx.category, 'Bonus');

  // Goal CRUD
  const gCreate = await fetch(`${baseUrl}/api/goals`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie, 'X-CSRF-Token': csrfToken },
    body: JSON.stringify({ name: 'Laptop', target: 1000 })
  });
  assert.equal(gCreate.status, 201);
  const goal = await gCreate.json();

  const gUpdate = await fetch(`${baseUrl}/api/goals/${goal.id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Cookie: cookie, 'X-CSRF-Token': csrfToken },
    body: JSON.stringify({ currentAmount: 500, progress: 50 })
  });
  assert.equal(gUpdate.status, 200);
  assert.equal((await gUpdate.json()).progress, 50);

  const gDelete = await fetch(`${baseUrl}/api/goals/${goal.id}`, {
    method: 'DELETE',
    headers: { Cookie: cookie, 'X-CSRF-Token': csrfToken }
  });
  assert.equal(gDelete.status, 200);

  // Clear Data
  const clearRes = await fetch(`${baseUrl}/api/auth/clear-data`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json', Cookie: cookie, 'X-CSRF-Token': csrfToken },
    body: JSON.stringify({ password: 'NewPassword1!' })
  });
  assert.equal(clearRes.status, 200);
  const remainingTx = await (await fetch(`${baseUrl}/api/transactions`, { headers: { Cookie: cookie } })).json();
  assert.equal(remainingTx.length, 0);

  // Delete Account
  const delRes = await fetch(`${baseUrl}/api/auth/delete-account`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json', Cookie: cookie, 'X-CSRF-Token': csrfToken },
    body: JSON.stringify({ password: 'NewPassword1!' })
  });
  assert.equal(delRes.status, 200);
});

