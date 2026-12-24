const express = require('express');
const mongoose = require('mongoose');
const Transaction = require('../models/Transaction');
const auth = require('../middleware/auth');
const router = express.Router();

function parsePositiveAmount(rawAmount) {
  if (rawAmount === undefined || rawAmount === null || rawAmount === '') {
    return { error: 'Amount is required' };
  }
  const num = Number(rawAmount);
  if (!Number.isFinite(num) || num <= 0) {
    return { error: 'Amount must be a finite positive number greater than 0' };
  }
  // Round to 2 decimal places (minor units) to avoid floating-point drift on storage
  const rounded = Math.round(num * 100) / 100;
  if (rounded <= 0) {
    return { error: 'Amount must be at least 0.01' };
  }
  return { value: rounded };
}

function parseTransactionDate(rawDate) {
  if (rawDate === undefined || rawDate === null || rawDate === '') {
    return { value: new Date() };
  }
  const d = new Date(rawDate);
  if (Number.isNaN(d.getTime())) {
    return { error: 'Invalid transaction date' };
  }
  return { value: d };
}

function getTimeZoneOffsetMs(date, timeZone) {
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  });
  const parts = {};
  for (const p of dtf.formatToParts(date)) {
    if (p.type !== 'literal') parts[p.type] = p.value;
  }
  const hour = parts.hour === '24' ? '00' : parts.hour;
  const asUtc = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(hour),
    Number(parts.minute),
    Number(parts.second)
  );
  return asUtc - Math.floor(date.getTime() / 1000) * 1000;
}

function parseDateBoundary(rawDate, isEnd, timeZone) {
  if (!rawDate || typeof rawDate !== 'string') return null;
  const trimmed = rawDate.trim();
  const isDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(trimmed);
  if (!isDateOnly) {
    const d = new Date(trimmed);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  const utcBoundary = new Date(`${trimmed}${isEnd ? 'T23:59:59.999Z' : 'T00:00:00.000Z'}`);
  if (!timeZone || typeof timeZone !== 'string') {
    return utcBoundary;
  }
  try {
    const offsetMs = getTimeZoneOffsetMs(utcBoundary, timeZone.trim());
    return new Date(utcBoundary.getTime() - offsetMs);
  } catch {
    return utcBoundary;
  }
}

function buildTransactionFilter(userId, query = {}) {
  const filter = { userId };
  if (query.type === 'income' || query.type === 'expense') {
    filter.type = query.type;
  }
  if (typeof query.category === 'string' && query.category.trim()) {
    filter.category = query.category.trim();
  }
  if (query.startDate || query.endDate) {
    const dateCond = {};
    if (query.startDate) {
      const s = parseDateBoundary(query.startDate, false, query.timeZone);
      if (s) dateCond.$gte = s;
    }
    if (query.endDate) {
      const e = parseDateBoundary(query.endDate, true, query.timeZone);
      if (e) dateCond.$lte = e;
    }
    if (Object.keys(dateCond).length > 0) filter.date = dateCond;
  }
  if (typeof query.search === 'string' && query.search.trim()) {
    const escaped = query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [
      { description: { $regex: escaped, $options: 'i' } },
      { category: { $regex: escaped, $options: 'i' } }
    ];
  }
  return filter;
}

// Server-side financial summary aggregation (accurate even when transaction list is paginated)
router.get('/summary', auth, async (req, res) => {
  try {
    const userObjectId = new mongoose.Types.ObjectId(req.userId);
    const matchFilter = buildTransactionFilter(userObjectId, req.query);

    const [agg] = await Transaction.aggregate([
      { $match: matchFilter },
      {
        $group: {
          _id: null,
          incomeMinor: {
            $sum: {
              $cond: [
                {
                  $or: [
                    { $eq: ['$type', 'income'] },
                    { $and: [{ $not: [{ $in: ['$type', ['income', 'expense']] }] }, { $gt: ['$amount', 0] }] }
                  ]
                },
                { $round: [{ $multiply: [{ $abs: '$amount' }, 100] }, 0] },
                0
              ]
            }
          },
          expensesMinor: {
            $sum: {
              $cond: [
                {
                  $or: [
                    { $eq: ['$type', 'expense'] },
                    { $and: [{ $not: [{ $in: ['$type', ['income', 'expense']] }] }, { $lt: ['$amount', 0] }] }
                  ]
                },
                { $round: [{ $multiply: [{ $abs: '$amount' }, 100] }, 0] },
                0
              ]
            }
          },
          count: { $sum: 1 }
        }
      }
    ]);

    const incomeMinor = agg?.incomeMinor || 0;
    const expensesMinor = agg?.expensesMinor || 0;
    const netMinor = incomeMinor - expensesMinor;

    res.json({
      totalIncome: incomeMinor / 100,
      totalExpenses: expensesMinor / 100,
      netBalance: netMinor / 100,
      netSavings: netMinor / 100,
      savingsRate: incomeMinor > 0 ? (netMinor / incomeMinor) * 100 : 0,
      count: agg?.count || 0
    });
  } catch (e) {
    res.status(500).json({ message: 'Error computing transaction summary' });
  }
});

// List transactions (supports optional page/limit pagination and filtering; returns array when unpaginated for backward compatibility)
router.get('/', auth, async (req, res) => {
  try {
    const filter = buildTransactionFilter(req.userId, req.query);
    const hasPagination = req.query.page !== undefined || req.query.limit !== undefined;

    if (!hasPagination) {
      const transactions = await Transaction.find(filter)
        .sort({ date: -1, _id: -1 })
        .lean();
      return res.json(transactions);
    }

    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(200, Math.max(1, parseInt(req.query.limit, 10) || 25));
    const skip = (page - 1) * limit;

    const [transactions, total] = await Promise.all([
      Transaction.find(filter)
        .sort({ date: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Transaction.countDocuments(filter)
    ]);

    const totalPages = Math.max(1, Math.ceil(total / limit));
    res.json({
      transactions,
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasMore: page < totalPages
      }
    });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
});

// Create
router.post('/', auth, async (req, res) => {
  try {
    const { description, category, amount, type, date } = req.body || {};
    if (!description || typeof description !== 'string' || !description.trim()) {
      return res.status(400).json({ message: 'Description is required' });
    }
    if (type !== 'income' && type !== 'expense') {
      return res.status(400).json({ message: 'Type must be either income or expense' });
    }

    const parsedAmount = parsePositiveAmount(amount);
    if (parsedAmount.error) {
      return res.status(400).json({ message: parsedAmount.error });
    }

    const parsedDate = parseTransactionDate(date);
    if (parsedDate.error) {
      return res.status(400).json({ message: parsedDate.error });
    }

    // Internal sign convention: income > 0, expense < 0
    const signedAmount = type === 'expense' ? -parsedAmount.value : parsedAmount.value;

    const tx = new Transaction({
      description: description.trim(),
      category: (typeof category === 'string' && category.trim()) ? category.trim() : 'Other',
      amount: signedAmount,
      type,
      date: parsedDate.value,
      userId: req.userId
    });
    await tx.save();
    res.status(201).json(tx);
  } catch (e) {
    if (e.name === 'ValidationError' || e.name === 'CastError') {
      return res.status(400).json({ message: e.message });
    }
    res.status(500).json({ message: 'Error creating transaction' });
  }
});

// Update
router.put('/:id', auth, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ message: 'Transaction not found' });
    }

    const existing = await Transaction.findOne({ _id: req.params.id, userId: req.userId });
    if (!existing) {
      return res.status(404).json({ message: 'Transaction not found' });
    }

    const { description, category, amount, type, date } = req.body || {};
    const updateFields = {};

    if (description !== undefined) {
      if (typeof description !== 'string' || !description.trim()) {
        return res.status(400).json({ message: 'Description must be a non-empty string' });
      }
      updateFields.description = description.trim();
    }

    if (category !== undefined) {
      updateFields.category = (typeof category === 'string' && category.trim()) ? category.trim() : 'Other';
    }

    const nextType = type !== undefined ? type : existing.type;
    if (nextType !== 'income' && nextType !== 'expense') {
      return res.status(400).json({ message: 'Type must be either income or expense' });
    }
    if (type !== undefined) {
      updateFields.type = nextType;
    }

    if (amount !== undefined) {
      const parsedAmount = parsePositiveAmount(amount);
      if (parsedAmount.error) {
        return res.status(400).json({ message: parsedAmount.error });
      }
      updateFields.amount = nextType === 'expense' ? -parsedAmount.value : parsedAmount.value;
    } else if (type !== undefined && type !== existing.type) {
      // Keep sign consistent with updated type
      const absExisting = Math.round(Math.abs(existing.amount) * 100) / 100;
      updateFields.amount = nextType === 'expense' ? -absExisting : absExisting;
    }

    if (date !== undefined) {
      const parsedDate = parseTransactionDate(date);
      if (parsedDate.error) {
        return res.status(400).json({ message: parsedDate.error });
      }
      updateFields.date = parsedDate.value;
    }

    const tx = await Transaction.findOneAndUpdate(
      { _id: req.params.id, userId: req.userId },
      updateFields,
      { new: true, runValidators: true }
    );
    res.json(tx);
  } catch (e) {
    if (e.name === 'ValidationError' || e.name === 'CastError') {
      return res.status(400).json({ message: e.message });
    }
    res.status(500).json({ message: 'Error updating transaction' });
  }
});

// Delete
router.delete('/:id', auth, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ message: 'Transaction not found' });
    }
    const tx = await Transaction.findOneAndDelete({ _id: req.params.id, userId: req.userId });
    if (!tx) return res.status(404).json({ message: 'Transaction not found' });
    res.json({ message: 'Transaction deleted' });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
});

module.exports = router;
