const crypto = require('crypto');
const logger = require('../utils/logger');

const SAFE_REQUEST_ID = /^[a-zA-Z0-9_-]{8,64}$/;

module.exports = (req, res, next) => {
  const start = Date.now();
  const incomingId = req.headers['x-request-id'];
  const requestId = typeof incomingId === 'string' && SAFE_REQUEST_ID.test(incomingId)
    ? incomingId
    : crypto.randomUUID();

  req.requestId = requestId;
  res.setHeader('X-Request-Id', requestId);

  const safePath = (req.originalUrl || req.url || '/').split('?')[0];

  res.on('finish', () => {
    const durationMs = Date.now() - start;
    logger.info('http_request', {
      requestId,
      method: req.method,
      path: safePath,
      statusCode: res.statusCode,
      durationMs
    });
  });

  next();
};
