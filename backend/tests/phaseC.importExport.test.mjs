import test from 'node:test';
import assert from 'node:assert/strict';

import {
  generateCSVContent,
  generateExcelHTML,
  parseCSVLine,
  parseCSVTransactions,
  parseJSONImport,
  sanitizeCSVCell
} from '../../frontend/src/utils/exportUtils.js';

test('CSV formula injection sanitization prefixes dangerous leading characters', () => {
  assert.equal(sanitizeCSVCell('=CMD|"/C calc"!A0'), '"\'=CMD|""/C calc""!A0"');
  assert.equal(sanitizeCSVCell('+1234'), '"\'+1234"');
  assert.equal(sanitizeCSVCell('-1234'), '"\'-1234"');
  assert.equal(sanitizeCSVCell('@SUM(A1:A2)'), '"\'@SUM(A1:A2)"');

  const csv = generateCSVContent([
    { date: '2026-12-24', description: '=HYPERLINK("http://evil")', category: 'Food', amount: -50, type: 'expense' }
  ]);
  assert.match(csv, /"'=HYPERLINK\(""http:\/\/evil""\)"/);

  const excel = generateExcelHTML([
    { date: '2026-12-24', description: '=1+1', category: 'Food', amount: -50, type: 'expense' }
  ]);
  assert.match(excel, /<td>&#039;=1\+1<\/td>/);
});

test('CSV parser handles quoted commas, escaped quotes, header validation, invalid rows, and duplicates', () => {
  assert.deepEqual(parseCSVLine('2026-12-24,"Coffee, Muffin",Food,-12.50'), [
    '2026-12-24',
    'Coffee, Muffin',
    'Food',
    '-12.50'
  ]);

  // Missing required header -> rejected
  const badHeaders = parseCSVTransactions('Date,Description,Amount\n2026-12-24,Coffee,-5');
  assert.equal(badHeaders.valid, false);

  const existing = [
    { date: '2026-12-20', description: 'Salary', category: 'Salary', amount: 1000, type: 'income' }
  ];
  const csvText = [
    'Date,Description,Category,Amount,Type',
    '2026-12-20,Salary,Salary,1000,Income',
    '2026-12-24,"Coffee, Muffin",Food & Dining,-12.50,Expense',
    'bad-date,Broken,Food,10,Expense',
    '2026-12-24,Zero,Food,0,Expense'
  ].join('\n');

  const parsed = parseCSVTransactions(csvText, existing);
  assert.equal(parsed.valid, true);
  assert.equal(parsed.skippedDuplicates, 1);
  assert.equal(parsed.invalidRows, 2);
  assert.equal(parsed.transactions.length, 1);
  assert.deepEqual(parsed.transactions[0], {
    date: '2026-12-24',
    description: 'Coffee, Muffin',
    category: 'Food & Dining',
    amount: 12.5,
    type: 'expense'
  });
});

test('JSON import/export round-trip imports transactions and skips duplicates & invalid entries', () => {
  const backup = JSON.stringify({
    profile: { name: 'Alice', currency: 'INR', _id: 'should-be-ignored' },
    preferences: { theme: 'dark' },
    categories: { income: ['Salary'], expense: ['Food'] },
    transactions: [
      { date: '2026-12-20', description: 'Existing', category: 'Salary', amount: 500, type: 'income' },
      { date: '2026-12-24', description: 'Dinner', category: 'Food', amount: -45.5, type: 'expense' },
      { date: '2026-12-24', description: 'Zero', category: 'Food', amount: 0, type: 'expense' }
    ]
  });

  const existing = [{ date: '2026-12-20', description: 'Existing', category: 'Salary', amount: 500, type: 'income' }];
  const parsed = parseJSONImport(backup, existing);
  assert.equal(parsed.valid, true);
  assert.equal(parsed.profile.name, 'Alice');
  assert.equal(parsed.profile._id, undefined);
  assert.equal(parsed.preferences.theme, 'dark');
  assert.equal(parsed.skippedDuplicates, 1);
  assert.equal(parsed.invalidTransactions, 1);
  assert.equal(parsed.transactions.length, 1);
  assert.deepEqual(parsed.transactions[0], {
    date: '2026-12-24',
    description: 'Dinner',
    category: 'Food',
    amount: 45.5,
    type: 'expense'
  });

  assert.equal(parseJSONImport('not json').valid, false);
});

