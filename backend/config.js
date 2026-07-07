const path = require('path');
const fs = require('fs');

const projectVenvPython = path.join(__dirname, '..', '.venv', 'Scripts', 'python.exe');

function integer(name, fallback, minimum = 0) {
	const value = Number(process.env[name] ?? fallback);
	if (!Number.isInteger(value) || value < minimum) throw new Error(`${name} must be an integer >= ${minimum}.`);
	return value;
}

const environment = process.env.NODE_ENV || 'development';
const config = Object.freeze({
	environment,
	isProduction: environment === 'production',
	host: process.env.HOST || '127.0.0.1',
	port: integer('PORT', 3001, 0),
	databasePath: process.env.DATABASE_PATH || path.join(__dirname, 'data', 'luna.sqlite3'),
	authRequired: process.env.AUTH_REQUIRED ? process.env.AUTH_REQUIRED === 'true' : environment === 'production',
	sessionTtlMs: integer('SESSION_TTL_MS', 7 * 24 * 60 * 60 * 1000, 60000),
	rateLimitWindowMs: integer('RATE_LIMIT_WINDOW_MS', 60_000, 1000),
	rateLimitMax: integer('RATE_LIMIT_MAX', 120, 1),
	authRateLimitMax: integer('AUTH_RATE_LIMIT_MAX', 10, 1),
	cacheTtlMs: integer('CACHE_TTL_MS', 30_000, 0),
	maxBodyBytes: process.env.MAX_BODY_BYTES || '1mb',
	trustProxy: process.env.TRUST_PROXY === 'true',
	allowedOrigins: (process.env.ALLOWED_ORIGINS || '').split(',').map((item) => item.trim()).filter(Boolean),
	pythonExecutable: process.env.PYTHON_EXECUTABLE || (fs.existsSync(projectVenvPython) ? projectVenvPython : 'python'),
});

if (config.isProduction && !config.authRequired) throw new Error('AUTH_REQUIRED cannot be disabled in production.');

module.exports = config;
