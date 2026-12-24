const express = require('express');
const User = require('../models/User');
const auth = require('../middleware/auth');
const router = express.Router();

const crypto = require('crypto');

// List goals
router.get('/', auth, async (req, res) => {
  try {
    const user = await User.findById(req.userId).select('goals').lean();
    if (!user) return res.status(404).json({ message: 'User not found' });
    res.json(user.goals || []);
  } catch (e) {
    res.status(500).json({ message: 'Error fetching goals' });
  }
});

// Create goal
router.post('/', auth, async (req, res) => {
  try {
    const { name, description, target, deadline, category } = req.body;
    if (!name || target === undefined) {
      return res.status(400).json({ message: 'Name and target are required' });
    }
    const newGoal = {
      id: crypto.randomUUID(),
      name,
      description: description || '',
      target: parseFloat(target),
      deadline: deadline || new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
      category: category || 'other',
      progress: 0,
      currentAmount: 0,
      createdAt: new Date()
    };
    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ message: 'User not found' });
    user.goals = user.goals || [];
    user.goals.push(newGoal);
    await user.save();
    res.status(201).json(newGoal);
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
});

// Update goal
router.put('/:id', auth, async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ message: 'User not found' });
    const idx = user.goals.findIndex(g => g.id == req.params.id);
    if (idx === -1) return res.status(404).json({ message: 'Goal not found' });
    const { name, description, target, deadline, category, currentAmount, progress } = req.body || {};
    const updatedGoal = { ...user.goals[idx] };
    if (name !== undefined) updatedGoal.name = name;
    if (description !== undefined) updatedGoal.description = description;
    if (target !== undefined) updatedGoal.target = target;
    if (deadline !== undefined) updatedGoal.deadline = deadline;
    if (category !== undefined) updatedGoal.category = category;
    if (currentAmount !== undefined) updatedGoal.currentAmount = currentAmount;
    if (progress !== undefined) updatedGoal.progress = progress;
    user.goals[idx] = updatedGoal;
    user.markModified('goals');
    await user.save();
    res.json(user.goals[idx]);
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
});

// Delete goal
router.delete('/:id', auth, async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ message: 'User not found' });
    user.goals = user.goals.filter(g => g.id != req.params.id);
    await user.save();
    res.json({ message: 'Goal deleted' });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
});

module.exports = router;
