const express = require('express');
const Transaction = require('../models/Transaction');
const auth = require('../middleware/auth');
const router = express.Router();

// List transactions
router.get('/', auth, async (req, res) => {
  try {
    const transactions = await Transaction.find({ userId: req.userId }).sort({ date: -1 });
    res.json(transactions);
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
});

// Create
router.post('/', auth, async (req, res) => {
  try {
    const { description, category, amount, type, date } = req.body;
    if (!description || amount === undefined || !type) {
      return res.status(400).json({ message: 'Description, amount, and type are required' });
    }
    const tx = new Transaction({
      description,
      category: category || 'Other',
      amount: Number(amount),
      type,
      date: date || new Date(),
      userId: req.userId
    });
    await tx.save();
    res.status(201).json(tx);
  } catch (e) {
    res.status(500).json({ message: 'Error creating transaction' });
  }
});

// Update
router.put('/:id', auth, async (req, res) => {
  try {
    const { description, category, amount, type, date } = req.body;
    const updateFields = {};
    if (description !== undefined) updateFields.description = description;
    if (category !== undefined) updateFields.category = category;
    if (amount !== undefined) updateFields.amount = Number(amount);
    if (type !== undefined) updateFields.type = type;
    if (date !== undefined) updateFields.date = date;

    const tx = await Transaction.findOneAndUpdate(
      { _id: req.params.id, userId: req.userId },
      updateFields,
      { new: true }
    );
    if (!tx) return res.status(404).json({ message: 'Transaction not found' });
    res.json(tx);
  } catch (e) {
    res.status(500).json({ message: 'Error updating transaction' });
  }
});

// Delete
router.delete('/:id', auth, async (req, res) => {
  try {
    const tx = await Transaction.findOneAndDelete({ _id: req.params.id, userId: req.userId });
    if (!tx) return res.status(404).json({ message: 'Transaction not found' });
    res.json({ message: 'Transaction deleted' });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
});

module.exports = router;
