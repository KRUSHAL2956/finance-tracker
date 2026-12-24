/**
 * Lightweight in-memory rate limiter middleware for Express.
 * Note: In-memory storage is scoped per Node.js process. For multi-instance
 * horizontal scaling, replace the store with a shared Redis-backed store.
 */
function createRateLimiter({
  windowMs = 15 * 60 * 1000,
  max = 20,
  maxEntries = 10000,
  message = 'Too many requests, please try again later.',
  keyGenerator = (req) => req.ip || 'unknown'
} = {}) {
  const hits = new Map();

  // Periodic cleanup of expired windows; unref() so it never blocks process exit
  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of hits.entries()) {
      if (now >= entry.resetAt) {
        hits.delete(key);
      }
    }
  }, Math.max(windowMs, 60 * 1000));
  if (typeof cleanupTimer.unref === 'function') {
    cleanupTimer.unref();
  }

  return function rateLimitMiddleware(req, res, next) {
    const now = Date.now();
    const key = String(keyGenerator(req));
    let entry = hits.get(key);

    if (!entry || now >= entry.resetAt) {
      if (!entry && hits.size >= maxEntries) {
        for (const [k, v] of hits.entries()) {
          if (now >= v.resetAt) hits.delete(k);
        }
        if (hits.size >= maxEntries) {
          const oldestKey = hits.keys().next().value;
          if (oldestKey !== undefined) hits.delete(oldestKey);
        }
      }
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(key, entry);
    }

    entry.count += 1;

    const remaining = Math.max(0, max - entry.count);
    const resetSeconds = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));

    res.setHeader('RateLimit-Limit', String(max));
    res.setHeader('RateLimit-Remaining', String(remaining));
    res.setHeader('RateLimit-Reset', String(resetSeconds));

    if (entry.count > max) {
      res.setHeader('Retry-After', String(resetSeconds));
      return res.status(429).json({
        success: false,
        message
      });
    }

    return next();
  };
}

module.exports = { createRateLimiter };

