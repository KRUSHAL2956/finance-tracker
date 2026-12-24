import test from 'node:test';
import assert from 'node:assert/strict';

import {
  buildMonthlyCashFlowForecast,
  buildPeriodInsights,
  calculateAverageTransactionAmount,
  calculatePeriodSummary
} from '../../frontend/src/utils/financeCalculations.js';
import { filterTransactionsByPeriod } from '../../frontend/src/utils/dateFilters.js';
import { generateCSVContent, generateExcelHTML } from '../../frontend/src/utils/exportUtils.js';

const NOW = new Date('2026-12-24T12:00:00+05:30');
const TZ = 'Asia/Kolkata';

const SAMPLE_HISTORY = [
  // 2025-12 (previous year)
  { type: 'income', amount: 2000, category: 'Salary', description: 'Dec 25 Salary', date: '2025-12-10' },
  { type: 'expense', amount: -500, category: 'Rent', description: 'Dec 25 Rent', date: '2025-12-15' },
  // 2026-11 (last month)
  { type: 'income', amount: 3000, category: 'Salary', description: 'Nov 26 Salary', date: '2026-11-05' },
  { type: 'expense', amount: -1000, category: 'Rent', description: 'Nov 26 Rent', date: '2026-11-10' },
  // 2026-12 (current month & week)
  { type: 'income', amount: 1000, category: 'Salary', description: 'Dec 26 Salary', date: '2026-12-20' },
  { type: 'expense', amount: -250, category: 'Food', description: 'Groceries', date: '2026-12-22' }
];

test('REV-01: Period insights match weekly, monthly, yearly, and all-time datasets without arbitrary multipliers', () => {
  const weekTx = filterTransactionsByPeriod(SAMPLE_HISTORY, 'week', { now: NOW, timeZone: TZ });
  const weekInsights = buildPeriodInsights(weekTx, SAMPLE_HISTORY, { timeZone: TZ });
  assert.equal(weekInsights.summary.totalIncome, 1000);
  assert.equal(weekInsights.summary.totalExpenses, 250);
  assert.equal(weekInsights.summary.netSavings, 750);
  assert.equal(weekInsights.topCategory.name, 'Food');
  assert.equal(weekInsights.topCategory.sharePercent, 100);
  // Monthly benchmark uses 3 distinct months: (500 + 1000 + 250) / 3 = 583.33 -> *6 = 3499.98
  assert.equal(weekInsights.monthlyBenchmark.sufficientHistory, true);
  assert.equal(weekInsights.monthlyBenchmark.monthCount, 3);
  assert.equal(weekInsights.monthlyBenchmark.avgMonthlyExpenses, 583.33);
  assert.equal(weekInsights.monthlyBenchmark.sixMonthReserveTarget, 3499.98);

  const monthTx = filterTransactionsByPeriod(SAMPLE_HISTORY, 'month', { now: NOW, timeZone: TZ });
  assert.equal(calculatePeriodSummary(monthTx).totalIncome, 1000);

  const yearTx = filterTransactionsByPeriod(SAMPLE_HISTORY, 'year', { now: NOW, timeZone: TZ });
  assert.equal(calculatePeriodSummary(yearTx).totalIncome, 4000);
  assert.equal(calculatePeriodSummary(yearTx).totalExpenses, 1250);

  const allTx = filterTransactionsByPeriod(SAMPLE_HISTORY, 'all', { now: NOW, timeZone: TZ });
  assert.equal(calculatePeriodSummary(allTx).totalIncome, 6000);
  assert.equal(calculatePeriodSummary(allTx).totalExpenses, 1750);
});

test('REV-01: Negative savings and empty historical data are handled transparently', () => {
  const emptyInsights = buildPeriodInsights([], [], { timeZone: TZ });
  assert.equal(emptyInsights.topCategory, null);
  assert.equal(emptyInsights.monthlyBenchmark.sufficientHistory, false);
  assert.equal(emptyInsights.summary.netSavings, 0);

  const deficitTx = [
    { type: 'income', amount: 200, category: 'Freelance', date: '2026-12-10' },
    { type: 'expense', amount: -500, category: 'Rent', date: '2026-12-12' }
  ];
  const deficitInsights = buildPeriodInsights(deficitTx, deficitTx, { timeZone: TZ });
  assert.equal(deficitInsights.summary.netSavings, -300);
  assert.equal(deficitInsights.summary.savingsRate, -150);
  assert.equal(deficitInsights.monthlyBenchmark.sufficientHistory, false);
});

test('REV-02: Cash flow forecast requires >= 2 calendar months and handles zero-expense / empty data', () => {
  const emptyForecast = buildMonthlyCashFlowForecast([], { now: NOW, timeZone: TZ });
  assert.equal(emptyForecast.sufficientHistory, false);
  assert.equal(emptyForecast.monthCount, 0);
  assert.deepEqual(emptyForecast.forecast, []);

  const oneMonthForecast = buildMonthlyCashFlowForecast([
    { type: 'income', amount: 1000, category: 'Salary', date: '2026-12-05' },
    { type: 'expense', amount: -200, category: 'Food', date: '2026-12-10' }
  ], { now: NOW, timeZone: TZ });
  assert.equal(oneMonthForecast.sufficientHistory, false);
  assert.equal(oneMonthForecast.monthCount, 1);
  assert.deepEqual(oneMonthForecast.forecast, []);

  // Two months with zero expenses
  const twoMonthZeroExp = buildMonthlyCashFlowForecast([
    { type: 'income', amount: 1000, category: 'Salary', date: '2026-11-05' },
    { type: 'income', amount: 2000, category: 'Salary', date: '2026-12-05' }
  ], { now: NOW, timeZone: TZ });
  assert.equal(twoMonthZeroExp.sufficientHistory, true);
  assert.equal(twoMonthZeroExp.monthCount, 2);
  assert.equal(twoMonthZeroExp.avgMonthlyIncome, 1500);
  assert.equal(twoMonthZeroExp.avgMonthlyExpenses, 0);
  assert.equal(twoMonthZeroExp.forecast.length, 3);
  assert.match(twoMonthZeroExp.forecast[0].period, /\(Est\.\)$/);
});

test('REV-03: Average transaction uses integer minor units across active transactions', () => {
  assert.equal(calculateAverageTransactionAmount([]), 0);
  assert.equal(calculateAverageTransactionAmount([{ amount: 0 }]), 0);

  // (0.10 + 0.20 + 0.30) / 3 = 0.20 exact
  const avg = calculateAverageTransactionAmount([
    { type: 'income', amount: 0.10 },
    { type: 'expense', amount: -0.20 },
    { type: 'income', amount: 0.30 },
    { type: 'expense', amount: 0 } // inactive zero record excluded
  ]);
  assert.equal(avg, 0.2);
});

test('REV-04: CSV and Excel exports classify income and expense via isIncomeTransaction (including legacy records)', () => {
  const txs = [
    { date: '2026-12-20', description: 'Salary, Dec', category: 'Salary', amount: 1000, type: 'income' },
    { date: '2026-12-21', description: 'Legacy Income', category: 'Other', amount: 250 },
    { date: '2026-12-22', description: 'Legacy Expense', category: 'Food', amount: -75 }
  ];

  const csv = generateCSVContent(txs);
  const lines = csv.split('\n');
  assert.equal(lines.length, 4);
  assert.match(lines[1], /"Salary, Dec","Salary",1000,Income$/);
  assert.match(lines[2], /"Legacy Income","Other",250,Income$/);
  assert.match(lines[3], /"Legacy Expense","Food",-75,Expense$/);

  const excel = generateExcelHTML(txs);
  assert.match(excel, /<td>Salary, Dec<\/td><td>Salary<\/td><td>1000<\/td><td>Income<\/td>/);
  assert.match(excel, /<td>Legacy Income<\/td><td>Other<\/td><td>250<\/td><td>Income<\/td>/);
  assert.match(excel, /<td>Legacy Expense<\/td><td>Food<\/td><td>-75<\/td><td>Expense<\/td>/);
});

