const express = require('express');
const config = require('./config');
const { closeDatabase, initializeDatabase } = require('./database');
const logger = require('./lib/logger');
const { AppError, notFound } = require('./lib/errors');
const { optionalAuthentication, productionAuthentication } = require('./middleware/authentication');
const { cors, requestLogger, securityHeaders } = require('./middleware/http');
const { createRateLimiter } = require('./middleware/rateLimit');
const { purgeExpiredSessions } = require('./services/authService');
const aiRouter = require('./routes/ai');
const agentRouter = require('./routes/agent');
const authRouter = require('./routes/auth');
const settingsRouter = require('./routes/settings');
const featuresRouter = require('./routes/features');

function createApp() {
	const app = express();
	if (config.trustProxy) app.set('trust proxy', 1);
	app.disable('x-powered-by');
	app.use(securityHeaders);
	app.use(cors);
	app.use(express.json({ limit: config.maxBodyBytes, strict: true }));
	app.use(optionalAuthentication);
	app.use(requestLogger);
	app.use(createRateLimiter({ windowMs: config.rateLimitWindowMs, max: config.rateLimitMax, name: 'api' }));

	app.get('/api/health', (_request, response) => response.json({ ok: true, service: 'backend', environment: config.environment }));
	app.get('/api/ready', async (_request, response, next) => {
		try { await initializeDatabase(); response.json({ ok: true, database: 'ready' }); } catch (error) { next(error); }
	});
	app.use('/api/auth', authRouter);
	app.use('/api/settings', settingsRouter);
	app.use('/api/features', productionAuthentication, featuresRouter);
	app.use('/api/ai', productionAuthentication, aiRouter);
	app.use('/api/agent', productionAuthentication, agentRouter);
	app.use((_request, _response, next) => next(notFound('API route not found.')));
	app.use((error, request, response, _next) => {
		if (response.headersSent) return response.end();
		const statusCode = error.statusCode || (error.type === 'entity.parse.failed' ? 400 : 500);
		const code = error.code || (statusCode === 400 ? 'INVALID_JSON' : 'INTERNAL_ERROR');
		logger.error('request_error', { requestId: request.id, code, statusCode, message: error.message, stack: config.isProduction ? undefined : error.stack });
		return response.status(statusCode).json({
			error: { code, message: error instanceof AppError && error.expose || statusCode < 500 ? error.message : 'Internal server error.', details: error.details },
			requestId: request.id,
		});
	});
	return app;
}

async function startServer() {
	await initializeDatabase();
	await purgeExpiredSessions();
	const app = createApp();
	const server = await new Promise((resolve, reject) => {
		const instance = app.listen(config.port, config.host, () => resolve(instance));
		instance.once('error', reject);
	});
	const cleanupTimer = setInterval(() => purgeExpiredSessions().catch((error) => logger.error('session_cleanup_failed', { message: error.message })), 60 * 60 * 1000);
	cleanupTimer.unref();
	logger.info('server_started', { host: config.host, port: config.port, environment: config.environment, authRequired: config.authRequired });

	let stopping = false;
	async function shutdown(signal) {
		if (stopping) return;
		stopping = true;
		logger.info('server_stopping', { signal });
		clearInterval(cleanupTimer);
		const forceTimer = setTimeout(() => process.exit(1), 10_000);
		forceTimer.unref();
		await new Promise((resolve) => server.close(resolve));
		await closeDatabase();
		clearTimeout(forceTimer);
		logger.info('server_stopped');
	}
	process.once('SIGINT', () => shutdown('SIGINT').then(() => process.exit(0)));
	process.once('SIGTERM', () => shutdown('SIGTERM').then(() => process.exit(0)));
	return { app, server, shutdown };
}

if (require.main === module) startServer().catch((error) => {
	logger.error('server_start_failed', { message: error.message, stack: error.stack });
	process.exitCode = 1;
});

module.exports = { createApp, startServer };
