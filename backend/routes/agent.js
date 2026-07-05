const express = require('express');
const { runAgentSystem } = require('../agents');

const router = express.Router();

router.post('/run', async (request, response, next) => {
	try {
		const result = await runAgentSystem(request.body || {}, {
			readClipboard: request.app.locals.readClipboard,
			writeClipboard: request.app.locals.writeClipboard,
			openExternal: request.app.locals.openExternal,
		});
		response.json(result);
	} catch (error) {
		next(error);
	}
});

module.exports = router;