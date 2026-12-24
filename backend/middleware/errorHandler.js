const logger = require('../utils/logger');

// Centralized error handler middleware
// Attach after routes. Ensures consistent JSON error shape without leaking internals in production.
module.exports = (err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  const status = err.status || err.statusCode || 500;
  const isProd = process.env.NODE_ENV === 'production';
  const safePath = (req.originalUrl || req.url || '/').split('?')[0];

  const clientMessage = status >= 500 && isProd
    ? 'Internal Server Error'
    : (err.message || 'Internal Server Error');

  const payload = {
    success: false,
    message: clientMessage,
    code: err.code,
    path: safePath,
    method: req.method,
    requestId: req.requestId
  };

  if (status >= 500) {
    logger.error('unhandled_server_error', {
      requestId: req.requestId,
      method: req.method,
      path: safePath,
      statusCode: status,
      code: err.code,
      errorName: err.name || 'Error',
      errorMessage: err.message || 'Internal Server Error'
    });
  } else {
    logger.warn('client_request_error', {
      requestId: req.requestId,
      method: req.method,
      path: safePath,
      statusCode: status,
      code: err.code,
      errorMessage: err.message || 'Request failed'
    });
  }

  res.status(status).json(payload);
};
