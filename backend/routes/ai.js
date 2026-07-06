const express = require('express');
const { createChatResponse, streamChatResponse } = require('../services/aiService');
const { clearMemoryStore, deleteMemorySession, listMemories, listMemorySessions, listPromptHistory, storeMemory } = require('../services/aiStore');

const router = express.Router();

router.post('/chat', async (request, response, next) => {
	try {
		const result = await createChatResponse({ ...(request.body || {}), userId: request.identity?.user?.id });
		response.json(result);
	} catch (error) {
		next(error);
	}
});

router.post('/chat/stream', async (request, response, next) => {
	try {
		await streamChatResponse({ ...(request.body || {}), userId: request.identity?.user?.id }, response);
	} catch (error) {
		next(error);
	}
});

router.get('/memory', async (request, response, next) => {
	try {
		const sessions = await listMemorySessions(request.identity?.user?.id);
		response.json({ sessions });
	} catch (error) {
		next(error);
	}
});

router.delete('/memory', async (request, response, next) => {
	try {
		await clearMemoryStore(request.identity?.user?.id);
		response.json({ ok: true });
	} catch (error) {
		next(error);
	}
});

router.delete('/memory/:sessionId', async (request, response, next) => {
	try {
		const deleted = await deleteMemorySession(request.params.sessionId, request.identity?.user?.id);
		response.json({ ok: deleted });
	} catch (error) {
		next(error);
	}
});

router.get('/memories', async (request, response, next) => {
	try { response.json({ memories: await listMemories(request.identity?.user?.id, request.query.limit) }); } catch (error) { next(error); }
});
router.post('/memories', async (request, response, next) => {
	try { response.status(201).json(await storeMemory(request.body?.content, { ...request.body, userId: request.identity?.user?.id })); } catch (error) { next(error); }
});
router.get('/prompt-history', async (request, response, next) => {
	try { response.json({ prompts: await listPromptHistory(request.identity?.user?.id, request.query.limit) }); } catch (error) { next(error); }
});

module.exports = router;
