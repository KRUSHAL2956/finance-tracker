const express = require('express');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const auth = require('../middleware/auth');
const router = express.Router();

// Register
router.post('/register', async (req, res) => {
  try {
    const { name, email, password } = req.body;
    const username = email.split('@')[0];
    const existing = await User.findOne({ $or: [{ email: email.toLowerCase() }, { username }] });
    if (existing) return res.status(400).json({ message: 'User already exists' });
    const user = new User({ name, email, username, password });
    await user.save();
    const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET, { expiresIn: '7d' });
    res.status(201).json({ token, user: { id: user._id, name, email, username, createdAt: user.createdAt } });
  } catch (e) {
    res.status(500).json({ message: 'Server error during registration' });
  }
});

// Login (email or username)
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body; // 'email' may be username
    const isEmail = email.includes('@');
    const user = isEmail ? await User.findOne({ email: email.toLowerCase() }) : await User.findOne({ username: email });
    if (!user) return res.status(404).json({ message: 'User not found' });
    if (!(await user.comparePassword(password))) return res.status(401).json({ message: 'Wrong password' });
    const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET, { expiresIn: '7d' });
    res.json({ token, user: { id: user._id, name: user.name, email: user.email, username: user.username, createdAt: user.createdAt } });
  } catch (e) {
    res.status(500).json({ message: 'Server error during login' });
  }
});

// Profile
router.get('/profile', auth, async (req, res) => {
  try {
    const user = await User.findById(req.userId).select('-password');
    if (!user) return res.status(404).json({ message: 'User not found' });
    res.json(user);
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
});

router.put('/profile', auth, async (req, res) => {
  try {
    const { name, phone, countryCode, currency, timezone, profilePicture, bio, dateOfBirth, occupation } = req.body;
    const user = await User.findByIdAndUpdate(
      req.userId,
      { name, phone, countryCode, currency, timezone, profilePicture, bio, dateOfBirth, occupation },
      { new: true, runValidators: true }
    ).select('-password');
    if (!user) return res.status(404).json({ message: 'User not found' });
    res.json(user);
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
});

// Preferences
router.put('/preferences', auth, async (req, res) => {
  try {
    const { theme, language, dateFormat, currencyDisplay, defaultTransactionType } = req.body;
    const user = await User.findByIdAndUpdate(
      req.userId,
      { preferences: { theme, language, dateFormat, currencyDisplay, defaultTransactionType } },
      { new: true, runValidators: true }
    ).select('-password');
    if (!user) return res.status(404).json({ message: 'User not found' });
    res.json(user.preferences);
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
});

// Categories
router.put('/categories', auth, async (req, res) => {
  try {
    const { income, expense } = req.body;
    const user = await User.findByIdAndUpdate(
      req.userId,
      { categories: { income: income || [], expense: expense || [] } },
      { new: true, runValidators: true }
    ).select('-password');
    if (!user) return res.status(404).json({ message: 'User not found' });
    res.json(user.categories);
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
});

// Change password
router.put('/change-password', auth, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ message: 'User not found' });
    if (!(await user.comparePassword(currentPassword))) return res.status(401).json({ message: 'Current password is incorrect' });
    user.password = newPassword;
    await user.save();
    res.json({ message: 'Password updated successfully' });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
});

// Clear data
router.delete('/clear-data', auth, async (req, res) => {
  try {
    const { password } = req.body;
    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ message: 'User not found' });
    if (!(await user.comparePassword(password))) return res.status(401).json({ message: 'Password is incorrect' });
    await require('../models/Transaction').deleteMany({ userId: req.userId });
    user.goals = [];
    await user.save();
    res.json({ message: 'All data cleared successfully' });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
});

// Delete account
router.delete('/delete-account', auth, async (req, res) => {
  try {
    const { password } = req.body;
    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ message: 'User not found' });
    if (!(await user.comparePassword(password))) return res.status(401).json({ message: 'Password is incorrect' });
    await require('../models/Transaction').deleteMany({ userId: req.userId });
    await User.findByIdAndDelete(req.userId);
    res.json({ message: 'Account deleted successfully' });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
});

module.exports = router;
