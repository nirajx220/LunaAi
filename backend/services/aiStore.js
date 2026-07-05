const fs = require('fs');
const fsp = require('fs/promises');
const path = require('path');

const dataDir = path.join(__dirname, '..', 'data');
const memoryFile = path.join(dataDir, 'conversation-memory.json');

function tokenize(text) {
	return String(text)
		.toLowerCase()
		.match(/[a-z0-9]+/g) || [];
}

function createVector(text) {
	const vector = new Map();

	for (const token of tokenize(text)) {
		vector.set(token, (vector.get(token) || 0) + 1);
	}

	return vector;
}

function cosineSimilarity(left, right) {
	if (!left.size || !right.size) {
		return 0;
	}

	let dotProduct = 0;
	let leftMagnitude = 0;
	let rightMagnitude = 0;

	for (const value of left.values()) {
		leftMagnitude += value * value;
	}

	for (const value of right.values()) {
		rightMagnitude += value * value;
	}

	for (const [token, value] of left.entries()) {
		if (right.has(token)) {
			dotProduct += value * right.get(token);
		}
	}

	if (!dotProduct || !leftMagnitude || !rightMagnitude) {
		return 0;
	}

	return dotProduct / (Math.sqrt(leftMagnitude) * Math.sqrt(rightMagnitude));
}

function createSnippet(text, maxLength = 220) {
	const value = String(text || '').replace(/\s+/g, ' ').trim();

	if (value.length <= maxLength) {
		return value;
	}

	return `${value.slice(0, maxLength - 1).trimEnd()}…`;
}

async function ensureDataDir() {
	await fsp.mkdir(dataDir, { recursive: true });
}

async function readJson(filePath, fallbackValue) {
	try {
		const raw = await fsp.readFile(filePath, 'utf8');
		return JSON.parse(raw);
	} catch (_error) {
		return fallbackValue;
	}
}

async function writeJson(filePath, value) {
	await ensureDataDir();
	await fsp.writeFile(filePath, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
}

async function loadMemoryStore() {
	return readJson(memoryFile, { sessions: [] });
}

async function saveMemoryStore(store) {
	await writeJson(memoryFile, store);
}

async function listMemorySessions() {
	const store = await loadMemoryStore();
	return [...store.sessions].sort((left, right) => {
		return new Date(right.updatedAt || 0) - new Date(left.updatedAt || 0);
	});
}

async function deleteMemorySession(sessionId) {
	const store = await loadMemoryStore();
	const nextSessions = store.sessions.filter((entry) => entry.sessionId !== String(sessionId));
	const removed = nextSessions.length !== store.sessions.length;

	if (!removed) {
		return false;
	}

	store.sessions = nextSessions;
	await saveMemoryStore(store);
	return true;
}

async function clearMemoryStore() {
	await saveMemoryStore({ sessions: [] });
}

function normalizeConversationTurn(turn) {
	return {
		role: turn.role,
		content: String(turn.content || '').trim(),
		createdAt: turn.createdAt || new Date().toISOString(),
	};
}

async function recordConversationTurn(sessionId, userMessage, assistantMessage, metadata = {}) {
	const store = await loadMemoryStore();
	const normalizedSessionId = String(sessionId || 'default');
	let session = store.sessions.find((entry) => entry.sessionId === normalizedSessionId);

	if (!session) {
		session = {
			sessionId: normalizedSessionId,
			turns: [],
		};
		store.sessions.push(session);
	}

	session.turns.push(
		normalizeConversationTurn({ role: 'user', content: userMessage }),
		normalizeConversationTurn({ role: 'assistant', content: assistantMessage }),
	);

	if (session.turns.length > 80) {
		session.turns = session.turns.slice(-80);
	}

	session.updatedAt = new Date().toISOString();
	session.lastTurn = String(userMessage || '').slice(0, 500);
	session.metadata = metadata;

	await saveMemoryStore(store);
}

async function loadKnowledgeSources() {
	const workspaceRoot = path.join(__dirname, '..', '..');
	const sources = [];
	const visited = new Set();

	async function collectMarkdownFiles(directoryPath) {
		let entries;

		try {
			entries = await fsp.readdir(directoryPath, { withFileTypes: true });
		} catch (_error) {
			return;
		}

		for (const entry of entries) {
			const resolvedPath = path.join(directoryPath, entry.name);

			if (entry.isDirectory()) {
				await collectMarkdownFiles(resolvedPath);
				continue;
			}

			if (!entry.isFile() || !resolvedPath.endsWith('.md') || visited.has(resolvedPath)) {
				continue;
			}

			visited.add(resolvedPath);

			try {
				const text = await fsp.readFile(resolvedPath, 'utf8');
				sources.push({
					source: path.relative(workspaceRoot, resolvedPath),
					text,
					vector: createVector(text),
				});
			} catch (_error) {
				// Ignore unreadable files.
			}
		}
	}

	await collectMarkdownFiles(path.join(workspaceRoot, 'docs'));

	const readmePath = path.join(workspaceRoot, 'README.md');
	if (fs.existsSync(readmePath)) {
		const text = await fsp.readFile(readmePath, 'utf8');
		sources.push({
			source: 'README.md',
			text,
			vector: createVector(text),
		});
	}

	return sources;
}

function rankBySimilarity(query, entries, limit = 3) {
	const queryVector = createVector(query);

	return entries
		.map((entry) => ({
			...entry,
			score: cosineSimilarity(queryVector, entry.vector),
		}))
		.filter((entry) => entry.score > 0)
		.sort((left, right) => right.score - left.score)
		.slice(0, limit)
		.map(({ vector, ...entry }) => entry);
}

async function searchContext(query) {
	const [memoryStore, knowledgeSources] = await Promise.all([loadMemoryStore(), loadKnowledgeSources()]);
	const memoryEntries = memoryStore.sessions.flatMap((session) =>
		session.turns.map((turn, index) => ({
			source: `memory:${session.sessionId}:${index}`,
			text: turn.content,
			vector: createVector(turn.content),
			sessionId: session.sessionId,
			role: turn.role,
		})),
	);

	return {
		memoryMatches: rankBySimilarity(query, memoryEntries),
		knowledgeMatches: rankBySimilarity(query, knowledgeSources),
	};
}

module.exports = {
	createSnippet,
	createVector,
	cosineSimilarity,
	clearMemoryStore,
	deleteMemorySession,
	listMemorySessions,
	recordConversationTurn,
	searchContext,
};