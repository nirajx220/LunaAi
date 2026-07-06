const express = require('express');
const { runAgentSystem } = require('../core/agent');
const { clearMemory, loadAgentMemory, searchMemory } = require('../agents/memory');
const { listTools } = require('../agents/tools');
const { cache } = require('../services/cache');

const router = express.Router();

router.get('/tools', (_request, response) => response.json({ tools: cache.get('agent-tools') || cache.set('agent-tools', listTools()) }));
router.get('/memory', async (request, response, next) => {
	try {
		const query = String(request.query.query || '').trim();
		response.json(query ? { matches: await searchMemory(query, request.query.limit) } : await loadAgentMemory());
	} catch (error) { next(error); }
});
router.delete('/memory', async (_request, response, next) => {
	try { await clearMemory(); response.json({ ok: true }); } catch (error) { next(error); }
});
router.post('/run', async (request, response, next) => {
	try { response.json(await runAgentSystem(request.body || {}, request.app.locals.agentContext || {})); }
	catch (error) { next(error); }
});

module.exports = router;
