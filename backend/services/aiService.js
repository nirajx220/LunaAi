const { createSnippet, recordConversationTurn, searchContext } = require('./aiStore');

const MAX_HISTORY_TURNS = Number(process.env.LUNA_AI_MAX_CONTEXT_TURNS || 12);

function trimConversation(conversation, maxTurns = MAX_HISTORY_TURNS) {
	if (!Array.isArray(conversation)) {
		return [];
	}

	return conversation
		.slice(-maxTurns)
		.filter((turn) => turn && typeof turn === 'object')
		.map((turn) => ({
			role: turn.role === 'assistant' ? 'assistant' : 'user',
			content: String(turn.content || '').trim(),
		}));
}

function inferFocus(message) {
	const value = String(message || '').toLowerCase();

	if (value.includes('rag') || value.includes('vector') || value.includes('embedding')) {
		return 'retrieval';
	}

	if (value.includes('stream')) {
		return 'streaming';
	}

	if (value.includes('tool')) {
		return 'tool calling';
	}

	if (value.includes('memory') || value.includes('context')) {
		return 'memory';
	}

	if (value.includes('prompt')) {
		return 'prompt engineering';
	}

	return 'general reasoning';
}

function buildSystemPrompt({ focus, memoryMatches, knowledgeMatches, assistantName, responseLength }) {
	const memoryLines = memoryMatches.length
		? memoryMatches.map((entry) => `- ${createSnippet(entry.text)} (${entry.source})`).join('\n')
		: '- No prior memory matched this request.';
	const knowledgeLines = knowledgeMatches.length
		? knowledgeMatches.map((entry) => `- ${createSnippet(entry.text)} (${entry.source})`).join('\n')
		: '- No project document matched this request.';

	return [
		`You are ${assistantName || 'Luna'}, a project assistant for an Electron + React workspace.`,
		'Answer with concise, actionable guidance.',
		`Target response length: ${responseLength || 'balanced'}.`,
		'Use the retrieved memory and project docs when they are relevant.',
		'If the request is ambiguous, state the assumption and suggest the next implementation step.',
		`Primary focus: ${focus}.`,
		'--- Retrieved Memory ---',
		memoryLines,
		'--- Retrieved Project Docs ---',
		knowledgeLines,
	].join('\n');
}

function buildAssistantReply({ message, focus, memoryMatches, knowledgeMatches, conversation, assistantName, responseLength }) {
	const lastUserTurn = [...conversation].reverse().find((turn) => turn.role === 'user');
	const memoryHint = memoryMatches[0] ? createSnippet(memoryMatches[0].text) : '';
	const knowledgeHint = knowledgeMatches[0] ? createSnippet(knowledgeMatches[0].text) : '';
	const lines = [];

	lines.push(`${assistantName || 'Luna'} focus: ${focus}.`);
	lines.push(`User request: ${lastUserTurn ? createSnippet(lastUserTurn.content, 240) : createSnippet(message, 240)}.`);

	if (memoryHint) {
		lines.push(`Relevant memory: ${memoryHint}.`);
	}

	if (knowledgeHint) {
		lines.push(`Relevant project context: ${knowledgeHint}.`);
	}

	lines.push(responseLength === 'short' ? 'Next step: implement the smallest working slice first.' : 'Next step: add the smallest implementation that proves this path end to end, then expand from there.');

	return lines.join(' ');
}

function buildToolSuggestions(message) {
	const value = String(message || '').toLowerCase();
	const suggestions = [];

	if (value.includes('memory')) {
		suggestions.push('memory-store');
	}

	if (value.includes('rag') || value.includes('search') || value.includes('retrieve')) {
		suggestions.push('vector-search');
	}

	if (value.includes('stream')) {
		suggestions.push('stream-output');
	}

	if (value.includes('tool')) {
		suggestions.push('tool-caller');
	}

	return suggestions;
}

async function createChatResponse(payload) {
	const message = String(payload.message || '').trim();

	if (!message) {
		const error = new Error('Message is required.');
		error.statusCode = 400;
		throw error;
	}

	const sessionId = String(payload.sessionId || 'default');
	const assistantName = String(payload.assistantName || 'Luna').trim();
	const responseLength = String(payload.responseLength || 'balanced').trim();
	const conversation = trimConversation(payload.conversation);
	const focus = inferFocus(message);
	const { memoryMatches, knowledgeMatches } = await searchContext(message, payload.userId);
	const systemPrompt = buildSystemPrompt({ focus, memoryMatches, knowledgeMatches, assistantName, responseLength });
	const answer = buildAssistantReply({ message, focus, memoryMatches, knowledgeMatches, conversation, assistantName, responseLength });
	const toolSuggestions = buildToolSuggestions(message);

	await recordConversationTurn(sessionId, message, answer, {
		focus,
		assistantName,
		responseLength,
		toolSuggestions,
		memoryMatches: memoryMatches.map((entry) => entry.source),
		knowledgeMatches: knowledgeMatches.map((entry) => entry.source),
		model: process.env.LUNA_AI_MODEL || assistantName || 'luna-local',
	}, payload.userId);

	return {
		provider: 'local',
		model: process.env.LUNA_AI_MODEL || assistantName || 'luna-local',
		sessionId,
		focus,
		prompt: systemPrompt,
		conversation,
		answer,
		memoryMatches: memoryMatches.map(({ source, text }) => ({ source, text: createSnippet(text) })),
		knowledgeMatches: knowledgeMatches.map(({ source, text }) => ({ source, text: createSnippet(text) })),
		toolSuggestions,
	};
}

function chunkText(text, chunkSize = 96) {
	const chunks = [];

	for (let index = 0; index < text.length; index += chunkSize) {
		chunks.push(text.slice(index, index + chunkSize));
	}

	return chunks;
}

function delay(durationMs) {
	return new Promise((resolve) => setTimeout(resolve, durationMs));
}

async function streamChatResponse(payload, response) {
	const result = await createChatResponse(payload);

	response.status(200);
	response.setHeader('Content-Type', 'text/plain; charset=utf-8');
	response.setHeader('Cache-Control', 'no-cache, no-transform');
	response.setHeader('Connection', 'keep-alive');

	for (const chunk of chunkText(result.answer)) {
		response.write(chunk);
		await delay(15);
	}

	response.end();
}

module.exports = {
	createChatResponse,
	streamChatResponse,
};
