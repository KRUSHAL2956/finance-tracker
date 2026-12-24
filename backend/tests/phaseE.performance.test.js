const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const mongoose = require('mongoose');

const TEST_MONGO_URI = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27099/finance_tracker_phase_e_test';

const { app, connectDB } = require('../server');
const Session = require('../models/Session');
const User = require('../models/User');
const Transaction = require('../models/Transaction');

let server;
let baseUrl;
let userACookie;
let userAId;
let userBCookie;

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
  await Transaction.syncIndexes();
  await Session.syncIndexes();

  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;

  const regA = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Perf User A', email: 'perfa@example.com', password: 'Password123!' })
  });
  const bodyA = await regA.json();
  userAId = new mongoose.Types.ObjectId(bodyA.user.id);
  userACookie = extractSessionCookie(regA);

  const regB = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Perf User B', email: 'perfb@example.com', password: 'Password123!' })
  });
  userBCookie = extractSessionCookie(regB);
});

test.after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  await mongoose.connection.dropDatabase().catch(() => {});
  await mongoose.disconnect();
});

test('1. MongoDB indexes are created on Transaction and Session', async () => {
  const txIndexes = await Transaction.collection.indexes();
  const hasPrimary = txIndexes.some(
    (idx) => idx.key.userId === 1 && idx.key.date === -1 && idx.key._id === -1
  );
  const hasTypeIdx = txIndexes.some(
    (idx) => idx.key.userId === 1 && idx.key.type === 1 && idx.key.date === -1
  );
  assert.equal(hasPrimary, true, 'Missing compound index { userId: 1, date: -1, _id: -1 }');
  assert.equal(hasTypeIdx, true, 'Missing compound index { userId: 1, type: 1, date: -1 }');

  const sessIndexes = await Session.collection.indexes();
  const hasSessionCompound = sessIndexes.some(
    (idx) => idx.key.userId === 1 && idx.key.revokedAt === 1 && idx.key.lastActivityAt === -1
  );
  assert.equal(hasSessionCompound, true, 'Missing session compound index');
});

test('2. Session lastActivityAt updates are throttled within 5 minutes', async () => {
  const sessionBefore = await Session.findOne({ userId: userAId }).lean();
  const t0 = sessionBefore.lastActivityAt.getTime();

  await fetch(`${baseUrl}/api/transactions?page=1&limit=5`, { headers: { Cookie: userACookie } });
  await fetch(`${baseUrl}/api/transactions?page=1&limit=5`, { headers: { Cookie: userACookie } });

  const sessionAfter = await Session.findOne({ userId: userAId }).lean();
  assert.equal(sessionAfter.lastActivityAt.getTime(), t0, 'lastActivityAt should not be rewritten on every request within 5m');
});

test('3. Large dataset scaling (100, 1,000, 10,000, 50,000 transactions): pagination, filtering, summary & concurrency', async () => {
  const sizes = [100, 1000, 10000, 50000];
  let currentCount = 0;
  let expectedIncomeMinor = 0;
  let expectedExpensesMinor = 0;

  const baseTime = new Date('2026-01-01T00:00:00.000Z').getTime();

  for (const targetSize of sizes) {
    const toInsert = targetSize - currentCount;
    const docs = new Array(toInsert);
    for (let i = 0; i < toInsert; i++) {
      const idx = currentCount + i;
      const isIncome = idx % 5 === 0;
      const absAmount = isIncome ? 100.25 : 20.15;
      const minor = Math.round(absAmount * 100);
      if (isIncome) expectedIncomeMinor += minor;
      else expectedExpensesMinor += minor;

      docs[i] = {
        userId: userAId,
        description: isIncome ? `Salary ${idx}` : `Coffee ${idx}`,
        category: isIncome ? 'Salary' : (idx % 2 === 0 ? 'Food' : 'Transport'),
        amount: isIncome ? absAmount : -absAmount,
        type: isIncome ? 'income' : 'expense',
        date: new Date(baseTime + (idx % 360) * 86400000)
      };
    }

    // Insert in 10k chunks to avoid driver batch limits
    for (let off = 0; off < docs.length; off += 10000) {
      await Transaction.insertMany(docs.slice(off, off + 10000), { ordered: false });
    }
    currentCount = targetSize;

    // Measure paginated fetch
    const tPageStart = performance.now();
    const pageRes = await fetch(`${baseUrl}/api/transactions?page=1&limit=25`, {
      headers: { Cookie: userACookie }
    });
    const pageText = await pageRes.text();
    const pageMs = performance.now() - tPageStart;
    assert.equal(pageRes.status, 200);
    const pageData = JSON.parse(pageText);

    assert.equal(pageData.transactions.length, 25);
    assert.equal(pageData.pagination.total, targetSize);
    assert.equal(pageData.pagination.hasMore, true);

    // Measure server-side summary aggregation
    const tSumStart = performance.now();
    const sumRes = await fetch(`${baseUrl}/api/transactions/summary`, {
      headers: { Cookie: userACookie }
    });
    const sumMs = performance.now() - tSumStart;
    assert.equal(sumRes.status, 200);
    const summary = await sumRes.json();

    assert.equal(summary.count, targetSize);
    assert.equal(summary.totalIncome, expectedIncomeMinor / 100);
    assert.equal(summary.totalExpenses, expectedExpensesMinor / 100);
    assert.equal(summary.netBalance, (expectedIncomeMinor - expectedExpensesMinor) / 100);

    console.log(
      `[PERF ${targetSize} tx] page=1&limit=25: ${pageMs.toFixed(1)}ms (${pageText.length} bytes) | summary: ${sumMs.toFixed(1)}ms`
    );
  }

  // Verify filtering & sorting at 50,000 rows
  const filteredRes = await fetch(
    `${baseUrl}/api/transactions?page=1&limit=10&type=expense&category=Food&search=Coffee`,
    { headers: { Cookie: userACookie } }
  );
  assert.equal(filteredRes.status, 200);
  const filteredData = await filteredRes.json();
  assert.equal(filteredData.transactions.length, 10);
  for (let i = 0; i < filteredData.transactions.length; i++) {
    const tx = filteredData.transactions[i];
    assert.equal(tx.type, 'expense');
    assert.equal(tx.category, 'Food');
    if (i > 0) {
      assert.ok(new Date(filteredData.transactions[i - 1].date) >= new Date(tx.date), 'Must be sorted date desc');
    }
  }

  // Verify user B isolation even with 50,000 rows for user A
  const userBSummary = await (
    await fetch(`${baseUrl}/api/transactions/summary`, { headers: { Cookie: userBCookie } })
  ).json();
  assert.equal(userBSummary.count, 0);
  assert.equal(userBSummary.totalIncome, 0);

  // Concurrent requests under load
  const concurrentResults = await Promise.all(
    Array.from({ length: 10 }, (_, idx) =>
      fetch(`${baseUrl}/api/transactions?page=${idx + 1}&limit=25`, { headers: { Cookie: userACookie } })
    )
  );
  for (const r of concurrentResults) {
    assert.equal(r.status, 200);
  }
});

test('4. Date-only endDate includes same-day timestamps and summary handles legacy records without type', async () => {
  // Insert a timestamped transaction on 2026-12-24 and a legacy typeless transaction on User B
  const userB = await User.findOne({ email: 'perfb@example.com' }).lean();
  await Transaction.collection.insertMany([
    {
      userId: userB._id,
      description: 'Afternoon Coffee',
      category: 'Food',
      amount: -15.5,
      type: 'expense',
      date: new Date('2026-12-24T14:30:00.000Z')
    },
    {
      userId: userB._id,
      description: 'Legacy Bonus',
      category: 'Bonus',
      amount: 100.25,
      date: new Date('2026-12-24T08:00:00.000Z')
    }
  ]);

  const listRes = await fetch(`${baseUrl}/api/transactions?page=1&limit=10&startDate=2026-12-24&endDate=2026-12-24`, {
    headers: { Cookie: userBCookie }
  });
  assert.equal(listRes.status, 200);
  const listBody = await listRes.json();
  assert.equal(listBody.transactions.length, 2);

  const sumRes = await fetch(`${baseUrl}/api/transactions/summary?startDate=2026-12-24&endDate=2026-12-24`, {
    headers: { Cookie: userBCookie }
  });
  assert.equal(sumRes.status, 200);
  const sumBody = await sumRes.json();
  assert.equal(sumBody.count, 2);
  assert.equal(sumBody.totalIncome, 100.25);
  assert.equal(sumBody.totalExpenses, 15.5);
  assert.equal(sumBody.netBalance, 84.75);
});

test('5. PE-03: Paginated browsing (limit=5) never truncates full export dataset or server-side summary', async () => {
  // User A has 50,000 records; paginated page returns 25 while summary and unpaginated export return all 50,000
  const pageRes = await fetch(`${baseUrl}/api/transactions?page=1&limit=5`, {
    headers: { Cookie: userACookie }
  });
  const pageBody = await pageRes.json();
  assert.equal(pageBody.transactions.length, 5);
  assert.equal(pageBody.pagination.total, 50000);

  const summaryBody = await (
    await fetch(`${baseUrl}/api/transactions/summary`, { headers: { Cookie: userACookie } })
  ).json();
  assert.equal(summaryBody.count, 50000);

  // Unpaginated endpoint used by ensureAllTransactions() for charts/exports returns all 50,000
  const fullList = await (
    await fetch(`${baseUrl}/api/transactions`, { headers: { Cookie: userACookie } })
  ).json();
  assert.equal(Array.isArray(fullList), true);
  assert.equal(fullList.length, 50000);
});

