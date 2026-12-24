import test from 'node:test';
import assert from 'node:assert/strict';

import {
  calculateAccountStats,
  calculateExpenseCategoryBreakdown,
  calculatePeriodSummary,
  getPeriodDayCount,
  validatePositiveAmountInput
} from '../../frontend/src/utils/financeCalculations.js';
import {
  extractCalendarDate,
  filterTransactionsByPeriod,
  getDaysInMonth,
  getLocalDateString,
  getPeriodDateRange,
  isLeapYear
} from '../../frontend/src/utils/dateFilters.js';

test('Decimal precision: avoids IEEE 754 float drift (0.1 + 0.2 === 0.3)', () => {
  const txs = [
    { type: 'income', amount: 0.1, category: 'Salary', date: '2026-12-01' },
    { type: 'income', amount: 0.2, category: 'Bonus', date: '2026-12-02' },
    { type: 'expense', amount: -0.07, category: 'Fee', date: '2026-12-03' }
  ];
  const summary = calculatePeriodSummary(txs);
  assert.equal(summary.totalIncome, 0.3);
  assert.equal(summary.totalExpenses, 0.07);
  assert.equal(summary.netBalance, 0.23);
  assert.equal(summary.netSavings, 0.23);
});

test('validatePositiveAmountInput rejects NaN, Infinity, zero, and negative values', () => {
  assert.equal(validatePositiveAmountInput(0).valid, false);
  assert.equal(validatePositiveAmountInput(-10).valid, false);
  assert.equal(validatePositiveAmountInput(NaN).valid, false);
  assert.equal(validatePositiveAmountInput(Infinity).valid, false);
  assert.equal(validatePositiveAmountInput('').valid, false);
  assert.deepEqual(validatePositiveAmountInput('42.567'), { valid: true, value: 42.57 });
});

test('Account stats compute actual current-month income/expenses and never fabricate netBalance * 0.2', () => {
  const now = new Date('2026-12-24T10:00:00+05:30');
  const txs = [
    { type: 'income', amount: 5000, category: 'Salary', date: '2026-11-15' },
    { type: 'income', amount: 1000, category: 'Salary', date: '2026-12-05' },
    { type: 'expense', amount: -400, category: 'Food', date: '2026-12-10' }
  ];
  const stats = calculateAccountStats(txs, { now, timeZone: 'Asia/Kolkata' });
  assert.equal(stats.totalBalance, 5600);
  assert.equal(stats.monthlyIncome, 1000);
  assert.equal(stats.monthlyExpenses, 400);
  assert.equal(stats.monthlyNetSavings, 600);
  assert.equal(stats.savingsRate, 60);
});

test('Asia/Kolkata timezone boundaries map early-morning IST timestamps to the correct local date', () => {
  // 2026-12-23T20:00:00.000Z is 2026-12-24 01:30:00 IST (Asia/Kolkata)
  const istMidnightPlus = '2026-12-23T20:00:00.000Z';
  assert.equal(extractCalendarDate(istMidnightPlus, 'Asia/Kolkata'), '2026-12-24');
  assert.equal(extractCalendarDate(istMidnightPlus, 'UTC'), '2026-12-23');
  assert.equal(getLocalDateString(new Date(istMidnightPlus), 'Asia/Kolkata'), '2026-12-24');

  const txs = [
    { type: 'expense', amount: -100, category: 'Food', date: istMidnightPlus },
    { type: 'expense', amount: -50, category: 'Food', date: '2026-12-17' }
  ];
  const weekIst = filterTransactionsByPeriod(txs, 'week', {
    now: new Date(istMidnightPlus),
    timeZone: 'Asia/Kolkata'
  });
  // Dec 24 IST week = Dec 18..24, so Dec 17 is excluded and Dec 24 IST is included
  assert.equal(weekIst.length, 1);
  assert.equal(weekIst[0].amount, -100);
});

test('Leap years and month-end boundaries work accurately', () => {
  assert.equal(isLeapYear(2024), true);
  assert.equal(isLeapYear(2026), false);
  assert.equal(getDaysInMonth(2024, 2), 29);
  assert.equal(getDaysInMonth(2026, 2), 28);

  const leapLastMonth = getPeriodDateRange('lastMonth', new Date('2024-03-31T12:00:00Z'), 'UTC');
  assert.deepEqual(leapLastMonth, { startDate: '2024-02-01', endDate: '2024-02-29' });

  const nonLeapLastMonth = getPeriodDateRange('lastMonth', new Date('2026-03-31T12:00:00Z'), 'UTC');
  assert.deepEqual(nonLeapLastMonth, { startDate: '2026-02-01', endDate: '2026-02-28' });

  const yearRange = getPeriodDateRange('year', new Date('2024-02-29T12:00:00Z'), 'UTC');
  assert.deepEqual(yearRange, { startDate: '2024-01-01', endDate: '2024-12-31' });
});

test('Empty transaction history and zero-expense reports produce no NaN or Infinity', () => {
  const emptySummary = calculatePeriodSummary([]);
  assert.deepEqual(emptySummary, {
    totalIncome: 0,
    totalExpenses: 0,
    netBalance: 0,
    netSavings: 0,
    savingsRate: 0
  });
  assert.equal(getPeriodDayCount('all', []), 1);

  const zeroExpenseSummary = calculatePeriodSummary([
    { type: 'income', amount: 1000, category: 'Salary', date: '2026-12-01' }
  ]);
  assert.equal(zeroExpenseSummary.totalIncome, 1000);
  assert.equal(zeroExpenseSummary.totalExpenses, 0);
  assert.equal(zeroExpenseSummary.netSavings, 1000);
  assert.equal(zeroExpenseSummary.savingsRate, 100);
});

test('Category breakdown is consistent and sorted descending', () => {
  const txs = [
    { type: 'expense', amount: -50.25, category: 'Food', date: '2026-12-01' },
    { type: 'expense', amount: -25.75, category: 'Food', date: '2026-12-02' },
    { type: 'expense', amount: -100, category: 'Rent', date: '2026-12-03' },
    { type: 'income', amount: 500, category: 'Salary', date: '2026-12-04' }
  ];
  const breakdown = calculateExpenseCategoryBreakdown(txs);
  assert.deepEqual(breakdown, [
    { name: 'Rent', value: 100 },
    { name: 'Food', value: 76 }
  ]);
});

