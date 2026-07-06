class AppError extends Error {
	constructor(statusCode, code, message, details) {
		super(message);
		this.name = 'AppError';
		this.statusCode = statusCode;
		this.code = code;
		this.details = details;
		this.expose = statusCode < 500;
	}
}

const badRequest = (message, details) => new AppError(400, 'BAD_REQUEST', message, details);
const unauthorized = (message = 'Authentication required.') => new AppError(401, 'UNAUTHORIZED', message);
const forbidden = (message = 'Forbidden.') => new AppError(403, 'FORBIDDEN', message);
const notFound = (message = 'Resource not found.') => new AppError(404, 'NOT_FOUND', message);
const conflict = (message) => new AppError(409, 'CONFLICT', message);

module.exports = { AppError, badRequest, conflict, forbidden, notFound, unauthorized };
