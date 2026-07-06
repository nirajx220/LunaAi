const crypto = require('crypto');
const config = require('../config');
const logger = require('../lib/logger');

function securityHeaders(_request, response, next) {
	response.setHeader('X-Content-Type-Options', 'nosniff');
	response.setHeader('X-Frame-Options', 'DENY');
	response.setHeader('Referrer-Policy', 'no-referrer');
	response.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
	response.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
	response.removeHeader('X-Powered-By');
	next();
}

function cors(request, response, next) {
	const origin = request.headers.origin;
	if (origin && config.allowedOrigins.includes(origin)) {
		response.setHeader('Access-Control-Allow-Origin', origin);
		response.setHeader('Vary', 'Origin');
		response.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type, X-Request-ID');
		response.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
	}
	if (request.method === 'OPTIONS') return response.status(204).end();
	return next();
}

function requestLogger(request, response, next) {
	const startedAt = process.hrtime.bigint();
	request.id = String(request.headers['x-request-id'] || crypto.randomUUID()).slice(0, 100);
	response.setHeader('X-Request-ID', request.id);
	response.on('finish', () => logger.info('http_request', {
		requestId: request.id, method: request.method, path: request.originalUrl.split('?')[0],
		statusCode: response.statusCode, durationMs: Number(process.hrtime.bigint() - startedAt) / 1e6,
		userId: request.identity?.user?.id,
	}));
	next();
}

module.exports = { cors, requestLogger, securityHeaders };
