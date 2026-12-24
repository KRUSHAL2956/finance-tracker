import { extractCalendarDate } from './dateFilters.js';
import { fromMinorUnits, isIncomeTransaction, toMinorUnits } from './financeCalculations.js';

const FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;

export function sanitizeCSVCell(value) {
  const str = String(value ?? '');
  const safe = FORMULA_PREFIX_RE.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

function sanitizeExcelString(value) {
  const str = String(value ?? '');
  const safe = FORMULA_PREFIX_RE.test(str) ? `'${str}` : str;
  return escapeHtml(safe);
}

function formatExportMoney(amount, currency = 'USD') {
  const num = Number(amount);
  const safe = Number.isFinite(num) ? num : 0;
  const locale = currency === 'INR' ? 'en-IN' : 'en-US';
  try {
    return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(safe);
  } catch {
    return safe.toFixed(2);
  }
}

export function generateCSVContent(transactions = []) {
  const headers = ['Date', 'Description', 'Category', 'Amount', 'Type'];
  return [
    headers.join(','),
    ...transactions.map((t) => [
      sanitizeCSVCell(t.date),
      sanitizeCSVCell(t.description || ''),
      sanitizeCSVCell(t.category || ''),
      Number.isFinite(Number(t.amount)) ? Number(t.amount) : 0,
      isIncomeTransaction(t) ? 'Income' : 'Expense'
    ].join(','))
  ].join('\n');
}

export function generateExcelHTML(transactions = []) {
  const headers = ['Date', 'Description', 'Category', 'Amount', 'Type'];
  const rows = transactions.map((t) => [
    sanitizeExcelString(t.date),
    sanitizeExcelString(t.description || ''),
    sanitizeExcelString(t.category || ''),
    Number.isFinite(Number(t.amount)) ? Number(t.amount) : 0,
    isIncomeTransaction(t) ? 'Income' : 'Expense'
  ]);

  const table = `
    <table>
      <thead>
        <tr>${headers.map((h) => `<th>${h}</th>`).join('')}</tr>
      </thead>
      <tbody>
        ${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}
      </tbody>
    </table>
  `;
  return `<!DOCTYPE html><html><head><meta charset="UTF-8"></head><body>${table}</body></html>`;
}

/**
 * RFC-4180 single-line CSV parser supporting quoted commas and escaped quotes ("").
 */
export function parseCSVLine(line) {
  const result = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function buildTxDedupeKey(t) {
  const dateStr = extractCalendarDate(t.date) || String(t.date || '').trim();
  const desc = String(t.description || '').trim().toLowerCase();
  const absMinor = Math.abs(toMinorUnits(t.amount));
  const type = t.type || (Number(t.amount) < 0 ? 'expense' : 'income');
  return `${dateStr}|${desc}|${absMinor}|${type}`;
}

export function parseCSVTransactions(csvText, existingTransactions = []) {
  if (!csvText || typeof csvText !== 'string') {
    return { valid: false, error: 'Empty CSV file', transactions: [], skippedDuplicates: 0, invalidRows: 0 };
  }

  const lines = csvText.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) {
    return { valid: false, error: 'CSV file must include a header row and at least one data row', transactions: [], skippedDuplicates: 0, invalidRows: 0 };
  }

  const headers = parseCSVLine(lines[0]).map((h) => h.toLowerCase());
  const requiredHeaders = ['date', 'description', 'amount', 'category'];
  const hasAllRequired = requiredHeaders.every((req) => headers.includes(req));

  if (!hasAllRequired) {
    return {
      valid: false,
      error: 'Invalid CSV format. Required columns: Date, Description, Amount, Category',
      transactions: [],
      skippedDuplicates: 0,
      invalidRows: 0
    };
  }

  const dateIdx = headers.indexOf('date');
  const descIdx = headers.indexOf('description');
  const amountIdx = headers.indexOf('amount');
  const catIdx = headers.indexOf('category');
  const typeIdx = headers.indexOf('type');

  const seenKeys = new Set(existingTransactions.map(buildTxDedupeKey));
  const transactions = [];
  let skippedDuplicates = 0;
  let invalidRows = 0;

  for (let i = 1; i < lines.length; i++) {
    const values = parseCSVLine(lines[i]);
    if (values.length < 4) {
      invalidRows += 1;
      continue;
    }

    const rawDate = values[dateIdx];
    const parsedDate = new Date(rawDate);
    const rawDesc = (values[descIdx] || '').trim();
    const rawAmount = Number(values[amountIdx]);
    const rawCat = (values[catIdx] || 'Other').trim() || 'Other';

    if (!rawDate || Number.isNaN(parsedDate.getTime()) || !rawDesc || !Number.isFinite(rawAmount) || rawAmount === 0) {
      invalidRows += 1;
      continue;
    }

    let txType = rawAmount < 0 ? 'expense' : 'income';
    if (typeIdx >= 0 && values[typeIdx]) {
      const normalizedType = values[typeIdx].trim().toLowerCase();
      if (normalizedType === 'income' || normalizedType === 'expense') {
        txType = normalizedType;
      }
    }

    const absRounded = fromMinorUnits(Math.abs(toMinorUnits(rawAmount)));
    if (absRounded <= 0) {
      invalidRows += 1;
      continue;
    }

    const candidate = {
      date: extractCalendarDate(rawDate) || rawDate,
      description: rawDesc,
      category: rawCat,
      amount: absRounded,
      type: txType
    };

    const key = buildTxDedupeKey(candidate);
    if (seenKeys.has(key)) {
      skippedDuplicates += 1;
      continue;
    }
    seenKeys.add(key);
    transactions.push(candidate);
  }

  return {
    valid: true,
    transactions,
    skippedDuplicates,
    invalidRows
  };
}

export function parseJSONImport(jsonText, existingTransactions = []) {
  if (!jsonText || typeof jsonText !== 'string') {
    return { valid: false, error: 'Empty JSON file' };
  }
  let data;
  try {
    data = JSON.parse(jsonText);
  } catch {
    return { valid: false, error: 'Malformed JSON file' };
  }

  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return { valid: false, error: 'Invalid JSON backup structure' };
  }

  let profile = null;
  if (data.profile && typeof data.profile === 'object') {
    const allowedProfileKeys = ['name', 'phone', 'countryCode', 'currency', 'timezone', 'bio', 'dateOfBirth', 'occupation'];
    const cleanProfile = {};
    for (const k of allowedProfileKeys) {
      if (data.profile[k] !== undefined) cleanProfile[k] = data.profile[k];
    }
    if (Object.keys(cleanProfile).length > 0) profile = cleanProfile;
  }

  let preferences = null;
  if (data.preferences && typeof data.preferences === 'object') {
    const allowedPrefKeys = ['theme', 'language', 'dateFormat', 'currencyDisplay', 'defaultTransactionType'];
    const cleanPrefs = {};
    for (const k of allowedPrefKeys) {
      if (data.preferences[k] !== undefined) cleanPrefs[k] = data.preferences[k];
    }
    if (Object.keys(cleanPrefs).length > 0) preferences = cleanPrefs;
  }

  let categories = null;
  if (data.categories && typeof data.categories === 'object') {
    if (Array.isArray(data.categories.income) || Array.isArray(data.categories.expense)) {
      categories = {
        income: Array.isArray(data.categories.income) ? data.categories.income.filter((c) => typeof c === 'string' && c.trim()) : undefined,
        expense: Array.isArray(data.categories.expense) ? data.categories.expense.filter((c) => typeof c === 'string' && c.trim()) : undefined
      };
    }
  }

  const seenKeys = new Set(existingTransactions.map(buildTxDedupeKey));
  const transactions = [];
  let skippedDuplicates = 0;
  let invalidTransactions = 0;

  if (Array.isArray(data.transactions)) {
    for (const rawTx of data.transactions) {
      if (!rawTx || typeof rawTx !== 'object') {
        invalidTransactions += 1;
        continue;
      }
      const numAmt = Number(rawTx.amount);
      const parsedDate = new Date(rawTx.date);
      const desc = typeof rawTx.description === 'string' ? rawTx.description.trim() : '';
      if (!desc || !Number.isFinite(numAmt) || numAmt === 0 || Number.isNaN(parsedDate.getTime())) {
        invalidTransactions += 1;
        continue;
      }
      const txType = (rawTx.type === 'income' || rawTx.type === 'expense')
        ? rawTx.type
        : (numAmt < 0 ? 'expense' : 'income');
      const absRounded = fromMinorUnits(Math.abs(toMinorUnits(numAmt)));
      if (absRounded <= 0) {
        invalidTransactions += 1;
        continue;
      }
      const candidate = {
        date: extractCalendarDate(rawTx.date) || rawTx.date,
        description: desc,
        category: (typeof rawTx.category === 'string' && rawTx.category.trim()) ? rawTx.category.trim() : 'Other',
        amount: absRounded,
        type: txType
      };
      const key = buildTxDedupeKey(candidate);
      if (seenKeys.has(key)) {
        skippedDuplicates += 1;
        continue;
      }
      seenKeys.add(key);
      transactions.push(candidate);
    }
  }

  return {
    valid: true,
    profile,
    preferences,
    categories,
    transactions,
    skippedDuplicates,
    invalidTransactions
  };
}

// Export utilities for PDF and CSV
export const exportToPDF = (transactions, stats, currency = 'USD') => {
  const content = `
FINANCIAL REPORT
Generated: ${new Date().toLocaleDateString()}

SUMMARY
Total Balance: ${formatExportMoney(stats.totalBalance, currency)}
Monthly Income: ${formatExportMoney(stats.monthlyIncome, currency)}
Monthly Expenses: ${formatExportMoney(stats.monthlyExpenses, currency)}
Net Balance: ${formatExportMoney(stats.netBalance, currency)}

TRANSACTIONS
${transactions.map((t) =>
  `${t.date} | ${t.description} | ${t.category} | ${formatExportMoney(t.amount, currency)}`
).join('\n')}
  `;

  const blob = new Blob([content], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `financial-report-${new Date().toISOString().split('T')[0]}.txt`;
  a.click();
  URL.revokeObjectURL(url);
};

export const exportToCSV = (transactions) => {
  const csvContent = generateCSVContent(transactions);
  const blob = new Blob([csvContent], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `transactions-${new Date().toISOString().split('T')[0]}.csv`;
  a.click();
  URL.revokeObjectURL(url);
};

export const exportTaxReport = (transactions, currency = 'USD') => {
  const taxYear = new Date().getFullYear();
  const taxTransactions = transactions.filter((t) =>
    new Date(t.date).getFullYear() === taxYear
  );

  const income = taxTransactions.filter(isIncomeTransaction);
  const expenses = taxTransactions.filter((t) => !isIncomeTransaction(t));

  const content = `
TAX REPORT ${taxYear}
Generated: ${new Date().toLocaleDateString()}

INCOME SUMMARY
Total Income: ${formatExportMoney(income.reduce((sum, t) => sum + Math.abs(Number(t.amount) || 0), 0), currency)}

EXPENSE SUMMARY  
Total Expenses: ${formatExportMoney(expenses.reduce((sum, t) => sum + Math.abs(Number(t.amount) || 0), 0), currency)}

DETAILED INCOME
${income.map((t) =>
  `${t.date} | ${t.description} | ${formatExportMoney(Math.abs(Number(t.amount) || 0), currency)}`
).join('\n')}

DETAILED EXPENSES
${expenses.map((t) =>
  `${t.date} | ${t.description} | ${formatExportMoney(Math.abs(Number(t.amount) || 0), currency)}`
).join('\n')}
  `;

  const blob = new Blob([content], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `tax-report-${taxYear}.txt`;
  a.click();
  URL.revokeObjectURL(url);
};

// Lightweight Excel export using HTML table compatible with Excel
export const exportToExcel = (transactions) => {
  const html = generateExcelHTML(transactions);
  const blob = new Blob([html], { type: 'application/vnd.ms-excel' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `transactions-${new Date().toISOString().split('T')[0]}.xls`;
  a.click();
  URL.revokeObjectURL(url);
};

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
