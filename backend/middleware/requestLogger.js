// Simple request logger middleware
module.exports = (req, res, next) => {
	const start = Date.now();
	const { method, originalUrl } = req;
	res.on('finish', () => {
		const duration = Date.now() - start;
		// eslint-disable-next-line no-console
		console.log(`${method} ${originalUrl} -> ${res.statusCode} ${duration}ms`);
	});
	next();
};
