const express = require('express');
const { createChatResponse, streamChatResponse } = require('../services/aiService');
const { clearMemoryStore, deleteMemorySession, listMemorySessions } = require('../services/aiStore');

const router = express.Router();

router.post('/chat', async (request, response, next) => {
	try {
		const result = await createChatResponse(request.body || {});
		response.json(result);
	} catch (error) {
		next(error);
	}
});

router.post('/chat/stream', async (request, response, next) => {
	try {
		await streamChatResponse(request.body || {}, response);
	} catch (error) {
		next(error);
	}
});

router.get('/memory', async (_request, response, next) => {
	try {
		const sessions = await listMemorySessions();
		response.json({ sessions });
	} catch (error) {
		next(error);
	}
});

router.delete('/memory', async (_request, response, next) => {
	try {
		await clearMemoryStore();
		response.json({ ok: true });
	} catch (error) {
		next(error);
	}
});

router.delete('/memory/:sessionId', async (request, response, next) => {
	try {
		const deleted = await deleteMemorySession(request.params.sessionId);
		response.json({ ok: deleted });
	} catch (error) {
		next(error);
	}
});

module.exports = router;