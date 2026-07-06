const config = require('../config');
const { authenticateToken } = require('../services/authService');
const { unauthorized } = require('../lib/errors');

function bearerToken(request) {
	const header = String(request.headers.authorization || '');
	return header.startsWith('Bearer ') ? header.slice(7).trim() : '';
}

async function optionalAuthentication(request, _response, next) {
	try {
		request.authToken = bearerToken(request);
		request.identity = await authenticateToken(request.authToken);
		next();
	} catch (error) { next(error); }
}

function requireAuthentication(request, _response, next) {
	if (request.identity) return next();
	return next(unauthorized());
}

function productionAuthentication(request, response, next) {
	return config.authRequired ? requireAuthentication(request, response, next) : next();
}

module.exports = { optionalAuthentication, productionAuthentication, requireAuthentication };
