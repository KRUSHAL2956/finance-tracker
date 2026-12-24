const express = require('express');
const crypto = require('crypto');
const mongoose = require('mongoose');
const User = require('../models/User');
const Session = require('../models/Session');
const Transaction = require('../models/Transaction');
const auth = require('../middleware/auth');
const { createRateLimiter } = require('../middleware/rateLimit');
const logger = require('../utils/logger');
const router = express.Router();

const authRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: Number(process.env.AUTH_RATE_LIMIT_MAX) || 25,
  message: 'Too many authentication attempts. Please try again later.',
  keyGenerator: (req) => `auth:${req.ip || 'unknown'}`
});

/**
 * Helper to create a new server-side session with a bound CSRF token
 */
async function createServerSession(userId, req) {
  const rawSessionId = crypto.randomBytes(32).toString('hex');
  const sessionIdHash = crypto.createHash('sha256').update(rawSessionId).digest('hex');
  const csrfToken = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

  const session = new Session({
    sessionIdHash,
    userId,
    expiresAt,
    csrfToken,
    userAgent: req.headers['user-agent'] || '',
    ipAddress: req.ip || ''
  });

  await session.save();
  return { rawSessionId, csrfToken, expiresAt };
}

function getCookieOptions(expiresAt, req) {
  const isHttps = process.env.NODE_ENV === 'production'
    || Boolean(req?.secure)
    || req?.headers?.['x-forwarded-proto'] === 'https';
  const opts = {
    httpOnly: true,
    secure: isHttps,
    sameSite: isHttps ? 'none' : 'lax',
    path: '/'
  };
  if (expiresAt) opts.expires = expiresAt;
  return opts;
}

/**
 * Set session cookie helper
 */
function setSessionCookie(res, rawSessionId, expiresAt, req) {
  res.cookie('session_id', rawSessionId, getCookieOptions(expiresAt, req));
}

async function generateUniqueUsername(basePrefix) {
  const sanitized = (basePrefix || 'user').replace(/[^a-zA-Z0-9._-]/g, '') || 'user';
  let candidate = sanitized;
  for (let i = 0; i < 5; i += 1) {
    const exists = await User.exists({ username: candidate });
    if (!exists) return candidate;
    candidate = `${sanitized}_${crypto.randomBytes(3).toString('hex')}`;
  }
  return `${sanitized}_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`;
}

// Register
router.post('/register', authRateLimiter, async (req, res) => {
  try {
    const { name, email, password } = req.body || {};
    if (!name || typeof name !== 'string' || !name.trim() || !email || typeof email !== 'string' || !password || typeof password !== 'string') {
      return res.status(400).json({ message: 'Name, email, and password are required' });
    }
    const normalizedEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      return res.status(400).json({ message: 'Please enter a valid email address' });
    }
    if (password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters' });
    }
    if (mongoose.connection.readyState !== 1) {
      logger.error('auth_register_db_unavailable', { requestId: req.requestId, readyState: mongoose.connection.readyState });
      return res.status(503).json({ message: 'Database unavailable. Please try again later.' });
    }

    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) return res.status(400).json({ message: 'User already exists' });

    const basePrefix = normalizedEmail.split('@')[0];
    let username = await generateUniqueUsername(basePrefix);
    let user = new User({ name: name.trim(), email: normalizedEmail, username, password });

    try {
      await user.save();
    } catch (saveErr) {
      if (saveErr && saveErr.code === 11000) {
        const isEmailDup = Boolean(saveErr.keyPattern?.email) || /\bemail\b/i.test(saveErr.message || '');
        if (isEmailDup) {
          return res.status(400).json({ message: 'User already exists' });
        }
        // Concurrent username collision: regenerate suffix and retry once
        username = await generateUniqueUsername(`${basePrefix}_${crypto.randomBytes(2).toString('hex')}`);
        user = new User({ name: name.trim(), email: normalizedEmail, username, password });
        try {
          await user.save();
        } catch (retryErr) {
          if (retryErr && retryErr.code === 11000 && (retryErr.keyPattern?.email || /\bemail\b/i.test(retryErr.message || ''))) {
            return res.status(400).json({ message: 'User already exists' });
          }
          throw retryErr;
        }
      } else {
        throw saveErr;
      }
    }

    const { rawSessionId, csrfToken, expiresAt } = await createServerSession(user._id, req);
    setSessionCookie(res, rawSessionId, expiresAt, req);

    res.status(201).json({
      csrfToken,
      user: { id: user._id, name: user.name, email: user.email, username: user.username, createdAt: user.createdAt }
    });
  } catch (e) {
    logger.error('auth_register_error', { requestId: req.requestId, errorName: e.name, errorMessage: e.message });
    res.status(500).json({ message: 'Server error during registration' });
  }
});

// Login
router.post('/login', authRateLimiter, async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!email || typeof email !== 'string' || !password || typeof password !== 'string') {
      return res.status(400).json({ message: 'Email and password are required' });
    }
    if (mongoose.connection.readyState !== 1) {
      logger.error('auth_login_db_unavailable', { requestId: req.requestId, readyState: mongoose.connection.readyState });
      return res.status(503).json({ message: 'Database unavailable. Please try again later.' });
    }
    const identifier = email.trim();
    const isEmail = identifier.includes('@');
    const user = isEmail
      ? await User.findOne({ email: identifier.toLowerCase() })
      : await User.findOne({ username: identifier });
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    const { rawSessionId, csrfToken, expiresAt } = await createServerSession(user._id, req);
    setSessionCookie(res, rawSessionId, expiresAt, req);

    res.json({
      csrfToken,
      user: { id: user._id, name: user.name, email: user.email, username: user.username, createdAt: user.createdAt }
    });
  } catch (e) {
    logger.error('auth_login_error', { requestId: req.requestId, errorName: e.name, errorMessage: e.message });
    res.status(500).json({ message: 'Server error during login' });
  }
});

// GET /api/auth/me (Session / User Verification Endpoint)
router.get('/me', auth, async (req, res) => {
  try {
    const user = await User.findById(req.userId).select('-password');
    if (!user) return res.status(404).json({ message: 'User not found' });
    res.json({
      authenticated: true,
      authType: req.authType,
      csrfToken: req.csrfToken,
      user
    });
  } catch (e) {
    res.status(500).json({ message: 'Error checking authentication status' });
  }
});

// Logout (Revokes current session & clears cookie)
router.post('/logout', auth, async (req, res) => {
  try {
    if (req.sessionId) {
      await Session.findByIdAndUpdate(req.sessionId, { revokedAt: new Date() });
    }
    res.clearCookie('session_id', getCookieOptions(null, req));
    res.json({ message: 'Logged out successfully' });
  } catch (e) {
    res.status(500).json({ message: 'Error during logout' });
  }
});

// GET /api/auth/sessions (List active sessions for current user)
router.get('/sessions', auth, async (req, res) => {
  try {
    const sessions = await Session.find({ userId: req.userId, revokedAt: null, expiresAt: { $gt: new Date() } })
      .select('-sessionIdHash')
      .sort({ lastActivityAt: -1 });

    const formatted = sessions.map(s => ({
      id: s._id,
      userAgent: s.userAgent,
      ipAddress: s.ipAddress,
      createdAt: s.createdAt,
      lastActivityAt: s.lastActivityAt,
      isCurrent: req.sessionId && req.sessionId === s._id.toString()
    }));

    res.json(formatted);
  } catch (e) {
    res.status(500).json({ message: 'Error fetching active sessions' });
  }
});

// DELETE /api/auth/sessions/:id (Revoke specific session)
router.delete('/sessions/:id', auth, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ message: 'Session not found' });
    }
    const session = await Session.findOne({ _id: req.params.id, userId: req.userId });
    if (!session) return res.status(404).json({ message: 'Session not found' });
    session.revokedAt = new Date();
    await session.save();
    res.json({ message: 'Session revoked successfully' });
  } catch (e) {
    res.status(500).json({ message: 'Error revoking session' });
  }
});

// POST /api/auth/sessions/revoke-all (Revoke all other sessions)
router.post('/sessions/revoke-all', auth, async (req, res) => {
  try {
    const query = { userId: req.userId, revokedAt: null };
    if (req.sessionId) {
      query._id = { $ne: req.sessionId };
    }
    await Session.updateMany(query, { revokedAt: new Date() });
    res.json({ message: 'All other sessions revoked successfully' });
  } catch (e) {
    res.status(500).json({ message: 'Error revoking sessions' });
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

// Preferences (partial updates using $set dot-notation so unspecified fields are preserved)
const PREFERENCE_VALIDATORS = {
  theme: (v) => v === 'light' || v === 'dark',
  language: (v) => typeof v === 'string' && v.trim().length > 0,
  dateFormat: (v) => ['DD/MM/YYYY', 'MM/DD/YYYY', 'YYYY-MM-DD'].includes(v),
  currencyDisplay: (v) => ['symbol', 'code', 'name'].includes(v),
  defaultTransactionType: (v) => v === 'income' || v === 'expense'
};

router.put('/preferences', auth, async (req, res) => {
  try {
    const body = req.body || {};
    const updateOps = {};

    for (const [key, validator] of Object.entries(PREFERENCE_VALIDATORS)) {
      if (body[key] !== undefined) {
        if (!validator(body[key])) {
          return res.status(400).json({ message: `Invalid value for preference: ${key}` });
        }
        updateOps[`preferences.${key}`] = typeof body[key] === 'string' ? body[key].trim() : body[key];
      }
    }

    if (Object.keys(updateOps).length === 0) {
      return res.status(400).json({ message: 'No valid preference fields provided' });
    }

    const user = await User.findByIdAndUpdate(
      req.userId,
      { $set: updateOps },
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
    const { income, expense } = req.body || {};
    if ((income !== undefined && !Array.isArray(income)) || (expense !== undefined && !Array.isArray(expense))) {
      return res.status(400).json({ message: 'Categories must be arrays' });
    }
    const updateOps = {};
    if (income !== undefined) {
      updateOps['categories.income'] = income.filter((c) => typeof c === 'string' && c.trim()).map((c) => c.trim());
    }
    if (expense !== undefined) {
      updateOps['categories.expense'] = expense.filter((c) => typeof c === 'string' && c.trim()).map((c) => c.trim());
    }
    const user = await User.findByIdAndUpdate(
      req.userId,
      { $set: updateOps },
      { new: true, runValidators: true }
    ).select('-password');
    if (!user) return res.status(404).json({ message: 'User not found' });
    res.json(user.categories);
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
});

// Change password
router.put('/change-password', auth, authRateLimiter, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body || {};
    if (!currentPassword || typeof currentPassword !== 'string' || !newPassword || typeof newPassword !== 'string') {
      return res.status(400).json({ message: 'Current password and new password are required' });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ message: 'New password must be at least 6 characters' });
    }
    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ message: 'User not found' });
    if (!(await user.comparePassword(currentPassword))) return res.status(401).json({ message: 'Current password is incorrect' });
    user.password = newPassword;
    await user.save();
    // Revoke all other active sessions on password change
    const revokeQuery = { userId: req.userId, revokedAt: null };
    if (req.sessionId) revokeQuery._id = { $ne: req.sessionId };
    await Session.updateMany(revokeQuery, { revokedAt: new Date() });
    res.json({ message: 'Password updated successfully' });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
});

// Clear data
router.delete('/clear-data', auth, async (req, res) => {
  try {
    const { password } = req.body || {};
    if (!password || typeof password !== 'string') {
      return res.status(400).json({ message: 'Password is required' });
    }
    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ message: 'User not found' });
    if (!(await user.comparePassword(password))) return res.status(401).json({ message: 'Password is incorrect' });
    await Transaction.deleteMany({ userId: req.userId });
    user.goals = [];
    user.categories = {
      income: ['Salary', 'Business', 'Freelance', 'Investment', 'Other Income'],
      expense: ['Food & Dining', 'Transportation', 'Shopping', 'Entertainment', 'Bills & Utilities', 'Healthcare', 'Education', 'Travel', 'Other Expense']
    };
    await user.save();
    res.json({ message: 'All data cleared successfully' });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
});

// Delete account
router.delete('/delete-account', auth, async (req, res) => {
  try {
    const { password } = req.body || {};
    if (!password || typeof password !== 'string') {
      return res.status(400).json({ message: 'Password is required' });
    }
    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ message: 'User not found' });
    if (!(await user.comparePassword(password))) return res.status(401).json({ message: 'Password is incorrect' });
    await Transaction.deleteMany({ userId: req.userId });
    await Session.deleteMany({ userId: req.userId });
    await User.findByIdAndDelete(req.userId);
    res.clearCookie('session_id', getCookieOptions(null, req));
    res.json({ message: 'Account deleted successfully' });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
});

module.exports = router;
