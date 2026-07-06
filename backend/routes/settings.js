const express = require('express');
const { requireAuthentication } = require('../middleware/authentication');
const { deleteSetting, listSettings, setSetting } = require('../services/settingsService');

const router = express.Router();
router.use(requireAuthentication);
router.get('/', async (request, response, next) => {
	try { response.json({ settings: await listSettings(request.identity.user.id) }); } catch (error) { next(error); }
});
router.put('/:key', async (request, response, next) => {
	try { response.json(await setSetting(request.identity.user.id, request.params.key, request.body?.value)); } catch (error) { next(error); }
});
router.delete('/:key', async (request, response, next) => {
	try { const result = await deleteSetting(request.identity.user.id, request.params.key); response.json({ ok: result.changes > 0 }); } catch (error) { next(error); }
});

module.exports = router;
