// Utility helpers for filtering transactions by time periods with timezone & calendar correctness
// Periods supported: week, month, lastMonth, year, all

const ISO_DATE_ONLY_RE = /^\d{4}-\d{2}-\d{2}$/;
const ISO_UTC_MIDNIGHT_RE = /^(\d{4}-\d{2}-\d{2})T00:00:00(?:\.000)?Z$/;

export function isLeapYear(year) {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function getDaysInMonth(year, month1Based) {
  if (month1Based === 2) return isLeapYear(year) ? 29 : 28;
  if ([4, 6, 9, 11].includes(month1Based)) return 30;
  return 31;
}

/**
 * Formats a Date into YYYY-MM-DD in the given IANA timezone (or local timezone if omitted).
 */
export function getLocalDateString(date = new Date(), timeZone) {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return '';
  const opts = { year: 'numeric', month: '2-digit', day: '2-digit' };
  if (timeZone) opts.timeZone = timeZone;
  return new Intl.DateTimeFormat('en-CA', opts).format(d);
}

/**
 * Normalizes a transaction date into a YYYY-MM-DD calendar date in the target timezone.
 * Preserves date-only strings and UTC-midnight representations as literal calendar dates,
 * while converting real timestamps into the target timezone.
 */
export function extractCalendarDate(rawDate, timeZone) {
  if (!rawDate) return '';
  if (typeof rawDate === 'string') {
    const trimmed = rawDate.trim();
    if (ISO_DATE_ONLY_RE.test(trimmed)) return trimmed;
    const midnightMatch = trimmed.match(ISO_UTC_MIDNIGHT_RE);
    if (midnightMatch) return midnightMatch[1];
  }
  if (rawDate instanceof Date && !Number.isNaN(rawDate.getTime())) {
    if (rawDate.getUTCHours() === 0 && rawDate.getUTCMinutes() === 0 && rawDate.getUTCSeconds() === 0 && rawDate.getUTCMilliseconds() === 0) {
      return rawDate.toISOString().slice(0, 10);
    }
    return getLocalDateString(rawDate, timeZone);
  }
  const parsed = new Date(rawDate);
  if (Number.isNaN(parsed.getTime())) return '';
  if (parsed.getUTCHours() === 0 && parsed.getUTCMinutes() === 0 && parsed.getUTCSeconds() === 0 && parsed.getUTCMilliseconds() === 0) {
    return parsed.toISOString().slice(0, 10);
  }
  return getLocalDateString(parsed, timeZone);
}

export function getPeriodDateRange(period, now = new Date(), timeZone) {
  const todayStr = getLocalDateString(now, timeZone);
  if (!todayStr || !period || period === 'all') return null;

  const [year, month, day] = todayStr.split('-').map(Number);
  const pad = (n) => String(n).padStart(2, '0');

  switch (period) {
    case 'week': {
      // Last 7 calendar days including today
      const startUtc = new Date(Date.UTC(year, month - 1, day - 6));
      const startStr = `${startUtc.getUTCFullYear()}-${pad(startUtc.getUTCMonth() + 1)}-${pad(startUtc.getUTCDate())}`;
      return { startDate: startStr, endDate: todayStr };
    }
    case 'month': {
      const lastDay = getDaysInMonth(year, month);
      return {
        startDate: `${year}-${pad(month)}-01`,
        endDate: `${year}-${pad(month)}-${pad(lastDay)}`
      };
    }
    case 'lastMonth': {
      const prevMonth = month === 1 ? 12 : month - 1;
      const prevYear = month === 1 ? year - 1 : year;
      const lastDay = getDaysInMonth(prevYear, prevMonth);
      return {
        startDate: `${prevYear}-${pad(prevMonth)}-01`,
        endDate: `${prevYear}-${pad(prevMonth)}-${pad(lastDay)}`
      };
    }
    case 'year': {
      return {
        startDate: `${year}-01-01`,
        endDate: `${year}-12-31`
      };
    }
    default:
      return null;
  }
}

export function filterTransactionsByPeriod(transactions, period, options = {}) {
  if (!Array.isArray(transactions) || transactions.length === 0) return [];
  const { now = new Date(), timeZone } = options;

  const sortDesc = (list) =>
    [...list].sort((a, b) => {
      const da = extractCalendarDate(a.date, timeZone);
      const db = extractCalendarDate(b.date, timeZone);
      if (db !== da) return db.localeCompare(da);
      return new Date(b.date) - new Date(a.date);
    });

  const range = getPeriodDateRange(period, now, timeZone);
  if (!range) return sortDesc(transactions);

  const filtered = transactions.filter((t) => {
    const txDate = extractCalendarDate(t.date, timeZone);
    return txDate !== '' && txDate >= range.startDate && txDate <= range.endDate;
  });

  return sortDesc(filtered);
}

export function getPeriodLabel(period) {
  switch (period) {
    case 'week': return 'This Week';
    case 'month': return 'This Month';
    case 'lastMonth': return 'Last Month';
    case 'year': return 'This Year';
    case 'all':
    default: return 'All Time';
  }
}

export function groupByMonth(transactions, options = {}) {
  const { timeZone } = options;
  const map = new Map();
  for (const t of transactions) {
    const dateStr = extractCalendarDate(t.date, timeZone);
    if (!dateStr) continue;
    const key = dateStr.slice(0, 7); // YYYY-MM
    const prev = map.get(key) || { incomeMinor: 0, expenseMinor: 0 };
    const absMinor = Math.round(Math.abs(Number(t.amount) || 0) * 100);
    const isIncome = t.type ? t.type === 'income' : Number(t.amount) > 0;
    if (isIncome) {
      prev.incomeMinor += absMinor;
    } else {
      prev.expenseMinor += absMinor;
    }
    map.set(key, prev);
  }
  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, totals]) => ({
      month,
      income: totals.incomeMinor / 100,
      expense: totals.expenseMinor / 100
    }));
}

const dateFilters = {
  isLeapYear,
  getDaysInMonth,
  getLocalDateString,
  extractCalendarDate,
  getPeriodDateRange,
  filterTransactionsByPeriod,
  getPeriodLabel,
  groupByMonth
};
export default dateFilters;
