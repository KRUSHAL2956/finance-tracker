const express = require('express');
const User = require('../models/User');
const auth = require('../middleware/auth');
const router = express.Router();

// List goals
router.get('/', auth, async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ message: 'User not found' });
    res.json(user.goals || []);
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
});

// Create goal
router.post('/', auth, async (req, res) => {
  try {
    const { name, description, target, deadline, category } = req.body;
    const newGoal = {
      id: Date.now(),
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
    user.goals[idx] = { ...user.goals[idx], ...req.body };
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
