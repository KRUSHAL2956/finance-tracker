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

function parseStrictNumber(raw) {
  if (raw === undefined || raw === null || raw === '' || typeof raw === 'boolean' || typeof raw === 'object') {
    return NaN;
  }
  if (typeof raw === 'string' && !raw.trim()) {
    return NaN;
  }
  const num = Number(raw);
  return Number.isFinite(num) ? num : NaN;
}

function parseGoalTarget(raw) {
  const num = parseStrictNumber(raw);
  if (!Number.isFinite(num) || num <= 0) {
    return { error: 'Target must be a finite number greater than 0' };
  }
  return { value: Math.round(num * 100) / 100 };
}

function parseGoalNonNegative(raw, fieldName) {
  const num = parseStrictNumber(raw);
  if (!Number.isFinite(num) || num < 0) {
    return { error: `${fieldName} must be a finite non-negative number` };
  }
  return { value: Math.round(num * 100) / 100 };
}

// Create goal
router.post('/', auth, async (req, res) => {
  try {
    const { name, description, target, deadline, category } = req.body || {};
    if (!name || typeof name !== 'string' || !name.trim() || target === undefined) {
      return res.status(400).json({ message: 'Name and target are required' });
    }
    const parsedTarget = parseGoalTarget(target);
    if (parsedTarget.error) {
      return res.status(400).json({ message: parsedTarget.error });
    }
    const newGoal = {
      id: crypto.randomUUID(),
      name: name.trim(),
      description: typeof description === 'string' ? description : '',
      target: parsedTarget.value,
      deadline: deadline || new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
      category: typeof category === 'string' && category.trim() ? category.trim() : 'other',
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
    const idx = (user.goals || []).findIndex(g => g.id === req.params.id);
    if (idx === -1) return res.status(404).json({ message: 'Goal not found' });
    const { name, description, target, deadline, category, currentAmount, progress } = req.body || {};
    const updatedGoal = { ...user.goals[idx] };

    if (name !== undefined) {
      if (typeof name !== 'string' || !name.trim()) {
        return res.status(400).json({ message: 'Goal name must be a non-empty string' });
      }
      updatedGoal.name = name.trim();
    }
    if (description !== undefined) updatedGoal.description = typeof description === 'string' ? description : '';
    if (target !== undefined) {
      const parsedTarget = parseGoalTarget(target);
      if (parsedTarget.error) return res.status(400).json({ message: parsedTarget.error });
      updatedGoal.target = parsedTarget.value;
    }
    if (deadline !== undefined) updatedGoal.deadline = deadline;
    if (category !== undefined) updatedGoal.category = typeof category === 'string' && category.trim() ? category.trim() : 'other';
    if (currentAmount !== undefined) {
      const parsedCurrent = parseGoalNonNegative(currentAmount, 'Current amount');
      if (parsedCurrent.error) return res.status(400).json({ message: parsedCurrent.error });
      updatedGoal.currentAmount = parsedCurrent.value;
    }
    if (progress !== undefined) {
      const parsedProgress = parseGoalNonNegative(progress, 'Progress');
      if (parsedProgress.error) return res.status(400).json({ message: parsedProgress.error });
      updatedGoal.progress = parsedProgress.value;
    } else if (target !== undefined || currentAmount !== undefined) {
      updatedGoal.progress = updatedGoal.target > 0
        ? Math.round(((updatedGoal.currentAmount || 0) / updatedGoal.target) * 100)
        : 0;
    }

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
    const goals = user.goals || [];
    const nextGoals = goals.filter(g => g.id !== req.params.id);
    if (nextGoals.length === goals.length) {
      return res.status(404).json({ message: 'Goal not found' });
    }
    user.goals = nextGoals;
    await user.save();
    res.json({ message: 'Goal deleted' });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
});

module.exports = router;
