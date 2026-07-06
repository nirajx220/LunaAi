const express = require('express');
const config = require('../config');
const { requireAuthentication } = require('../middleware/authentication');
const { createRateLimiter } = require('../middleware/rateLimit');
const { login, logout, register } = require('../services/authService');

const router = express.Router();
const authLimiter = createRateLimiter({ windowMs: config.rateLimitWindowMs, max: config.authRateLimitMax, name: 'auth' });
const metadata = (request) => ({ userAgent: request.headers['user-agent'], ipAddress: request.ip });

router.post('/register', authLimiter, async (request, response, next) => {
	try { response.status(201).json(await register(request.body || {}, metadata(request))); } catch (error) { next(error); }
});
router.post('/login', authLimiter, async (request, response, next) => {
	try { response.json(await login(request.body || {}, metadata(request))); } catch (error) { next(error); }
});
router.post('/logout', requireAuthentication, async (request, response, next) => {
	try { await logout(request.authToken); response.status(204).end(); } catch (error) { next(error); }
});
router.get('/me', requireAuthentication, (request, response) => response.json({ user: request.identity.user }));

module.exports = router;
