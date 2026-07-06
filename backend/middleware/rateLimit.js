const { AppError } = require('../lib/errors');

function createRateLimiter({ windowMs, max, key = (request) => request.ip, name = 'global' }) {
	const buckets = new Map();
	return function rateLimit(request, response, next) {
		const now = Date.now();
		const bucketKey = `${name}:${key(request)}`;
		let bucket = buckets.get(bucketKey);
		if (!bucket || bucket.resetAt <= now) { bucket = { count: 0, resetAt: now + windowMs }; buckets.set(bucketKey, bucket); }
		bucket.count += 1;
		response.setHeader('RateLimit-Limit', max);
		response.setHeader('RateLimit-Remaining', Math.max(max - bucket.count, 0));
		response.setHeader('RateLimit-Reset', Math.ceil(bucket.resetAt / 1000));
		if (bucket.count > max) {
			response.setHeader('Retry-After', Math.ceil((bucket.resetAt - now) / 1000));
			return next(new AppError(429, 'RATE_LIMITED', 'Too many requests. Please try again later.'));
		}
		if (buckets.size > 10_000) for (const [entryKey, entry] of buckets) if (entry.resetAt <= now) buckets.delete(entryKey);
		return next();
	};
}

module.exports = { createRateLimiter };
