const express = require('express');
const { analyzeCode, analyzeFile, answerPdf, desktopSearch, features, inspectImage, localRag, rememberClipboard } = require('../services/featureService');

const router = express.Router();
const handle = (operation) => async (request, response, next) => {
	try { response.json(await operation(request.body || {}, request)); } catch (error) { next(error); }
};

router.get('/', (_request, response) => response.json({ features }));
router.post('/file-analysis', handle((body) => analyzeFile(body)));
router.post('/code-assistant', handle((body) => analyzeCode(body)));
router.post('/desktop-search', handle((body) => desktopSearch(body.query)));
router.post('/pdf-qa', handle((body) => answerPdf(body)));
router.post('/screenshot-understanding', handle((body) => inspectImage(body)));
router.post('/clipboard-memory', handle((body, request) => rememberClipboard(body.text, request.identity?.user?.id)));
router.post('/local-rag', handle((body, request) => localRag(body.query, request.identity?.user?.id)));
router.post('/calendar-draft', (request, response) => {
	const body = request.body || {};
	response.json({ url: `https://calendar.google.com/calendar/r/eventedit?text=${encodeURIComponent(body.title || '')}&details=${encodeURIComponent(body.details || '')}`, requiresReview: true });
});
router.post('/gmail-draft', (request, response) => {
	const body = request.body || {};
	response.json({ url: `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(body.to || '')}&su=${encodeURIComponent(body.subject || '')}&body=${encodeURIComponent(body.body || '')}`, requiresReview: true });
});

module.exports = router;
