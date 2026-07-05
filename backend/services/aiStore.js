const fs = require('fs');
const fsp = require('fs/promises');
const { spawn } = require('child_process');
const path = require('path');

const dataDir = path.join(__dirname, '..', 'data');
const memoryFile = path.join(dataDir, 'conversation-memory.json');
const embeddingWorkerPath = path.join(__dirname, '..', 'python', 'embedding_worker.py');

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

function mapToNumericVector(tokenMap) {
	return [...tokenMap.entries()].sort(([leftToken], [rightToken]) => leftToken.localeCompare(rightToken)).map(([, value]) => value);
}

function normalizeNumericVector(values) {
	const magnitude = Math.sqrt(values.reduce((sum, value) => sum + value * value, 0));

	if (!magnitude) {
		return values.slice();
	}

	return values.map((value) => value / magnitude);
}

function cosineSimilarityArray(left, right) {
	const length = Math.min(left.length, right.length);
	let dotProduct = 0;
	let leftMagnitude = 0;
	let rightMagnitude = 0;

	for (let index = 0; index < length; index += 1) {
		const leftValue = left[index];
		const rightValue = right[index];
		dotProduct += leftValue * rightValue;
		leftMagnitude += leftValue * leftValue;
		rightMagnitude += rightValue * rightValue;
	}

	if (!dotProduct || !leftMagnitude || !rightMagnitude) {
		return 0;
	}

	return dotProduct / (Math.sqrt(leftMagnitude) * Math.sqrt(rightMagnitude));
}

async function embedTextsWithPython(texts) {
	if (!fs.existsSync(embeddingWorkerPath)) {
		throw new Error('Python embedding worker is missing.');
	}

	const pythonCommands = [
		{ command: process.env.PYTHON_EXECUTABLE, args: [] },
		{ command: process.env.PYTHON, args: [] },
		{ command: 'python', args: [] },
		{ command: 'py', args: ['-3'] },
	];
	let lastError;

	for (const candidate of pythonCommands.filter((entry) => entry.command)) {
		try {
			const result = await new Promise((resolve, reject) => {
				const child = spawn(candidate.command, [...candidate.args, embeddingWorkerPath], {
					windowsHide: true,
				});
				let stdout = '';
				let stderr = '';

				child.stdout.on('data', (chunk) => {
					stdout += chunk.toString('utf8');
				});

				child.stderr.on('data', (chunk) => {
					stderr += chunk.toString('utf8');
				});

				child.on('error', reject);
				child.on('close', (code) => {
					if (code !== 0) {
						reject(new Error(stderr || `Python exited with code ${code}`));
						return;
					}

					try {
						resolve(JSON.parse(stdout));
					} catch (error) {
						reject(error);
					}
				});

				child.stdin.end(`${JSON.stringify({ texts })}\n`);
			});

			return result.embeddings || [];
		} catch (error) {
			lastError = error;
		}
	}

	throw lastError || new Error('Unable to run Python embedding worker.');
}

async function createEmbedding(text) {
	try {
		const embeddings = await embedTextsWithPython([text]);
		return embeddings[0] || normalizeNumericVector(mapToNumericVector(createVector(text)));
	} catch (_error) {
		return normalizeNumericVector(mapToNumericVector(createVector(text)));
	}
}

async function createEmbeddings(texts) {
	try {
		const embeddings = await embedTextsWithPython(texts);
		if (embeddings.length === texts.length) {
			return embeddings;
		}
	} catch (_error) {
		// Fall back to deterministic token vectors below.
	}

	return texts.map((text) => normalizeNumericVector(mapToNumericVector(createVector(text))));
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
			vector: null,
		});
	}

	const sourceTexts = sources.map((entry) => entry.text);
	const embeddings = sourceTexts.length ? await createEmbeddings(sourceTexts) : [];

	return sources.map((entry, index) => ({
		...entry,
		vector: embeddings[index] || normalizeNumericVector(mapToNumericVector(createVector(entry.text))),
	}));
}

function rankBySimilarity(query, entries, limit = 3) {
	const queryVector = normalizeNumericVector(mapToNumericVector(createVector(query)));

	return entries
		.map((entry) => ({
			...entry,
			score: Array.isArray(entry.vector) ? cosineSimilarityArray(queryVector, entry.vector) : cosineSimilarity(queryVector, entry.vector),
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
			vector: null,
			sessionId: session.sessionId,
			role: turn.role,
		})),
	);

	const memoryVectors = memoryEntries.length ? await createEmbeddings(memoryEntries.map((entry) => entry.text)) : [];
	const enrichedMemoryEntries = memoryEntries.map((entry, index) => ({
		...entry,
		vector: memoryVectors[index] || normalizeNumericVector(mapToNumericVector(createVector(entry.text))),
	}));

	return {
		memoryMatches: rankBySimilarity(query, enrichedMemoryEntries),
		knowledgeMatches: rankBySimilarity(query, knowledgeSources),
	};
}

module.exports = {
	createSnippet,
	createEmbedding,
	createEmbeddings,
	createVector,
	cosineSimilarity,
	cosineSimilarityArray,
	clearMemoryStore,
	deleteMemorySession,
	listMemorySessions,
	recordConversationTurn,
	searchContext,
};