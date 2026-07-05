const express = require('express');
const { createChatResponse, streamChatResponse } = require('../services/aiService');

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

module.exports = router;