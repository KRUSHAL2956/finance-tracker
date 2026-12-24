const crypto = require('crypto');
const Session = require('../models/Session');
const User = require('../models/User');

const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/**
 * Cookie-based Server-Side Session Authentication Middleware
 * Enforces httpOnly session_id cookie, session validity, user existence, and CSRF token on mutations.
 */
module.exports = async function auth(req, res, next) {
  try {
    const rawSessionId = req.cookies?.session_id;
    if (!rawSessionId || typeof rawSessionId !== 'string') {
      return res.status(401).json({ message: 'Unauthorized: Missing session cookie' });
    }

    const sessionIdHash = crypto.createHash('sha256').update(rawSessionId).digest('hex');

    const session = await Session.findOne({ sessionIdHash }).select('+csrfToken');
    if (!session) {
      return res.status(401).json({ message: 'Unauthorized: Invalid session' });
    }

    if (session.revokedAt) {
      return res.status(401).json({ message: 'Unauthorized: Session has been revoked' });
    }

    if (new Date() > session.expiresAt) {
      return res.status(401).json({ message: 'Unauthorized: Session has expired' });
    }

    // Ensure the account still exists
    const userExists = await User.exists({ _id: session.userId });
    if (!userExists) {
      return res.status(401).json({ message: 'Unauthorized: Account no longer exists' });
    }

    // Enforce CSRF token on state-changing requests when session has a CSRF token
    if (STATE_CHANGING_METHODS.has(req.method.toUpperCase()) && session.csrfToken) {
      const providedCsrf = req.headers['x-csrf-token'];
      if (!providedCsrf || typeof providedCsrf !== 'string') {
        return res.status(403).json({ message: 'Forbidden: Missing CSRF token' });
      }
      const expectedBuf = Buffer.from(session.csrfToken, 'utf8');
      const providedBuf = Buffer.from(providedCsrf, 'utf8');
      if (expectedBuf.length !== providedBuf.length || !crypto.timingSafeEqual(expectedBuf, providedBuf)) {
        return res.status(403).json({ message: 'Forbidden: Invalid CSRF token' });
      }
    }

    // Throttle lastActivityAt writes to at most once every 5 minutes using lightweight updateOne
    const ACTIVITY_UPDATE_INTERVAL_MS = 5 * 60 * 1000;
    const now = new Date();
    if (!session.lastActivityAt || now - session.lastActivityAt > ACTIVITY_UPDATE_INTERVAL_MS) {
      Session.updateOne({ _id: session._id }, { $set: { lastActivityAt: now } }).catch(() => {});
    }

    req.userId = session.userId.toString();
    req.sessionId = session._id.toString();
    req.csrfToken = session.csrfToken;
    req.authType = 'session';
    next();
  } catch (err) {
    return res.status(401).json({ message: 'Unauthorized' });
  }
};
