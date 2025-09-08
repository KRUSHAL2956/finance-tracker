// Centralized error handler middleware
// Attach after routes. Ensures consistent JSON error shape.
module.exports = (err, req, res, next) => {
	// If headers already sent, delegate to default Express handler
	if (res.headersSent) {
		return next(err);
	}
	const status = err.status || err.statusCode || 500;
	const payload = {
		success: false,
		message: err.message || 'Internal Server Error',
		code: err.code,
		path: req.originalUrl,
		method: req.method,
	};
	// Basic logging (could be replaced with Winston/Pino later)
	if (status >= 500) {
		console.error('ERROR:', err); // eslint-disable-line no-console
	} else {
		console.warn('WARN:', err.message); // eslint-disable-line no-console
	}
	res.status(status).json(payload);
};
