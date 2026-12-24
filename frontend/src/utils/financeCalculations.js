import { extractCalendarDate, filterTransactionsByPeriod, getDaysInMonth, getLocalDateString, groupByMonth } from './dateFilters.js';

/**
 * Converts a monetary value to integer minor units (cents/paise) to avoid IEEE 754 float drift.
 */
export function toMinorUnits(amount) {
  const num = Number(amount);
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 100);
}

/**
 * Converts integer minor units back to standard major units.
 */
export function fromMinorUnits(minorUnits) {
  if (!Number.isFinite(minorUnits)) return 0;
  return Math.round(minorUnits) / 100;
}

export function isIncomeTransaction(t) {
  if (!t) return false;
  if (t.type === 'income') return true;
  if (t.type === 'expense') return false;
  return Number(t.amount) > 0;
}

export function isExpenseTransaction(t) {
  if (!t) return false;
  if (t.type === 'expense') return true;
  if (t.type === 'income') return false;
  return Number(t.amount) < 0;
}

/**
 * Computes exact income, expenses, net savings, and savings rate using integer minor units.
 */
export function calculatePeriodSummary(transactions = []) {
  let incomeMinor = 0;
  let expensesMinor = 0;

  for (const t of transactions) {
    const absMinor = Math.abs(toMinorUnits(t.amount));
    if (absMinor === 0) continue;
    if (isIncomeTransaction(t)) {
      incomeMinor += absMinor;
    } else if (isExpenseTransaction(t)) {
      expensesMinor += absMinor;
    }
  }

  const netMinor = incomeMinor - expensesMinor;
  const totalIncome = fromMinorUnits(incomeMinor);
  const totalExpenses = fromMinorUnits(expensesMinor);
  const netBalance = fromMinorUnits(netMinor);
  // Actual net savings = income - expenses (never fabricated as netBalance * 0.2)
  const netSavings = netBalance;
  const savingsRate = incomeMinor > 0 ? (netMinor / incomeMinor) * 100 : 0;

  return {
    totalIncome,
    totalExpenses,
    netBalance,
    netSavings,
    savingsRate
  };
}

/**
 * Computes overall + current calendar month stats for TransactionContext.getStats().
 */
export function calculateAccountStats(transactions = [], options = {}) {
  const allTime = calculatePeriodSummary(transactions);
  const currentMonthTx = filterTransactionsByPeriod(transactions, 'month', options);
  const currentMonth = calculatePeriodSummary(currentMonthTx);

  return {
    totalBalance: allTime.netBalance,
    netBalance: allTime.netBalance,
    monthlyIncome: currentMonth.totalIncome,
    monthlyExpenses: currentMonth.totalExpenses,
    monthlyNetSavings: currentMonth.netSavings,
    savingsRate: currentMonth.savingsRate
  };
}

/**
 * Standard category breakdown for expenses (consistent across Dashboard & Reports).
 */
export function calculateExpenseCategoryBreakdown(transactions = [], limit = null) {
  const totalsMinor = new Map();

  for (const t of transactions) {
    if (!isExpenseTransaction(t) || !t.category) continue;
    const absMinor = Math.abs(toMinorUnits(t.amount));
    if (absMinor === 0) continue;
    totalsMinor.set(t.category, (totalsMinor.get(t.category) || 0) + absMinor);
  }

  const sorted = Array.from(totalsMinor.entries())
    .sort(([, a], [, b]) => b - a)
    .map(([name, minor]) => ({ name, value: fromMinorUnits(minor) }));

  return typeof limit === 'number' ? sorted.slice(0, limit) : sorted;
}

/**
 * Computes actual day count for daily average spending without division by zero.
 */
export function getPeriodDayCount(period, transactions = [], options = {}) {
  const { now = new Date(), timeZone } = options;
  const todayStr = getLocalDateString(now, timeZone);
  const [year, month] = todayStr ? todayStr.split('-').map(Number) : [now.getFullYear(), now.getMonth() + 1];

  switch (period) {
    case 'week':
      return 7;
    case 'month':
      return getDaysInMonth(year, month);
    case 'lastMonth': {
      const prevMonth = month === 1 ? 12 : month - 1;
      const prevYear = month === 1 ? year - 1 : year;
      return getDaysInMonth(prevYear, prevMonth);
    }
    case 'year':
      return ((year % 4 === 0 && year % 100 !== 0) || year % 400 === 0) ? 366 : 365;
    case 'all':
    default: {
      const dates = transactions
        .map((t) => extractCalendarDate(t.date, timeZone))
        .filter(Boolean)
        .sort();
      if (dates.length <= 1) return 1;
      const first = new Date(`${dates[0]}T00:00:00Z`);
      const last = new Date(`${dates[dates.length - 1]}T00:00:00Z`);
      const diffDays = Math.round((last - first) / (24 * 60 * 60 * 1000)) + 1;
      return Math.max(1, diffDays);
    }
  }
}

/**
 * Validates a positive transaction amount from user input.
 */
export function validatePositiveAmountInput(rawAmount) {
  if (rawAmount === '' || rawAmount === null || rawAmount === undefined) {
    return { valid: false, error: 'Amount is required' };
  }
  const num = Number(rawAmount);
  if (!Number.isFinite(num) || num <= 0) {
    return { valid: false, error: 'Amount must be a positive number greater than 0' };
  }
  const rounded = fromMinorUnits(toMinorUnits(num));
  if (rounded <= 0) {
    return { valid: false, error: 'Amount must be at least 0.01' };
  }
  return { valid: true, value: rounded };
}

/**
 * Computes average absolute transaction amount using integer minor units across active (non-zero) transactions.
 */
export function calculateAverageTransactionAmount(transactions = []) {
  if (!Array.isArray(transactions) || transactions.length === 0) return 0;
  let totalAbsMinor = 0;
  let activeCount = 0;

  for (const t of transactions) {
    const absMinor = Math.abs(toMinorUnits(t.amount));
    if (absMinor === 0) continue;
    totalAbsMinor += absMinor;
    activeCount += 1;
  }

  if (activeCount === 0) return 0;
  return fromMinorUnits(Math.round(totalAbsMinor / activeCount));
}

/**
 * Builds a monthly cash flow forecast strictly from actual calendar-month history.
 * Requires at least 2 distinct calendar months of data; otherwise returns an empty forecast.
 */
export function buildMonthlyCashFlowForecast(transactions = [], options = {}) {
  const { now = new Date(), timeZone, monthsAhead = 3 } = options;
  const monthlyHistory = groupByMonth(transactions, { timeZone });

  if (monthlyHistory.length < 2) {
    return {
      sufficientHistory: false,
      monthCount: monthlyHistory.length,
      avgMonthlyIncome: 0,
      avgMonthlyExpenses: 0,
      forecast: []
    };
  }

  let totalIncomeMinor = 0;
  let totalExpenseMinor = 0;
  for (const m of monthlyHistory) {
    totalIncomeMinor += toMinorUnits(m.income);
    totalExpenseMinor += toMinorUnits(m.expense);
  }

  const avgMonthlyIncome = fromMinorUnits(Math.round(totalIncomeMinor / monthlyHistory.length));
  const avgMonthlyExpenses = fromMinorUnits(Math.round(totalExpenseMinor / monthlyHistory.length));

  const todayStr = getLocalDateString(now, timeZone);
  const [baseYear, baseMonth] = todayStr
    ? todayStr.split('-').map(Number)
    : [now.getFullYear(), now.getMonth() + 1];

  const forecast = [];
  for (let i = 1; i <= monthsAhead; i++) {
    const futureUtc = new Date(Date.UTC(baseYear, baseMonth - 1 + i, 1));
    const label = futureUtc.toLocaleDateString('en-US', {
      month: 'short',
      year: '2-digit',
      timeZone: 'UTC'
    });
    forecast.push({
      period: `${label} (Est.)`,
      income: avgMonthlyIncome,
      expenses: avgMonthlyExpenses
    });
  }

  return {
    sufficientHistory: true,
    monthCount: monthlyHistory.length,
    avgMonthlyIncome,
    avgMonthlyExpenses,
    forecast
  };
}

/**
 * Builds mathematically defensible, period-accurate insights without arbitrary multipliers.
 */
export function buildPeriodInsights(periodTransactions = [], allTransactions = [], options = {}) {
  const { timeZone } = options;
  const summary = calculatePeriodSummary(periodTransactions);
  const breakdown = calculateExpenseCategoryBreakdown(periodTransactions);
  const monthlyHistory = groupByMonth(allTransactions, { timeZone });

  let topCategory = null;
  if (breakdown.length > 0 && summary.totalExpenses > 0) {
    const top = breakdown[0];
    const sharePercent = (toMinorUnits(top.value) / toMinorUnits(summary.totalExpenses)) * 100;
    topCategory = {
      name: top.name,
      amount: top.value,
      sharePercent: Math.round(sharePercent * 10) / 10
    };
  }

  let monthlyBenchmark = {
    sufficientHistory: false,
    monthCount: monthlyHistory.length,
    avgMonthlyExpenses: 0,
    sixMonthReserveTarget: 0
  };
  if (monthlyHistory.length >= 2) {
    let totalExpMinor = 0;
    for (const m of monthlyHistory) {
      totalExpMinor += toMinorUnits(m.expense);
    }
    const avgMonthlyExpMinor = Math.round(totalExpMinor / monthlyHistory.length);
    monthlyBenchmark = {
      sufficientHistory: true,
      monthCount: monthlyHistory.length,
      avgMonthlyExpenses: fromMinorUnits(avgMonthlyExpMinor),
      sixMonthReserveTarget: fromMinorUnits(avgMonthlyExpMinor * 6)
    };
  }

  return {
    summary,
    topCategory,
    monthlyBenchmark
  };
}
