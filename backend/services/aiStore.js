const fs = require('fs');
const fsp = require('fs/promises');
const { spawn } = require('child_process');
const path = require('path');
const crypto = require('crypto');
const db = require('../database');
const { cache } = require('./cache');
const config = require('../config');

const dataDir = path.join(__dirname, '..', 'data');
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
		{ command: config.pythonExecutable, args: [] },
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

function ownerScope(userId) { return userId ? `user:${userId}` : 'local'; }
function parseJson(value, fallback = {}) { try { return JSON.parse(value); } catch { return fallback; } }

async function listMemorySessions(userId) {
	const conversations = await db.all('SELECT * FROM conversations WHERE owner_scope = ? ORDER BY updated_at DESC', [ownerScope(userId)]);
	return Promise.all(conversations.map(async (conversation) => {
		const rows = await db.all('SELECT role, content, created_at FROM messages WHERE conversation_id = ? ORDER BY created_at', [conversation.id]);
		return {
			sessionId: conversation.session_key, updatedAt: conversation.updated_at,
			lastTurn: [...rows].reverse().find((row) => row.role === 'user')?.content?.slice(0, 500) || '',
			metadata: parseJson(conversation.metadata_json),
			turns: rows.map((row) => ({ role: row.role, content: row.content, createdAt: row.created_at })),
		};
	}));
}

async function deleteMemorySession(sessionId, userId) {
	const result = await db.run('DELETE FROM conversations WHERE owner_scope = ? AND session_key = ?', [ownerScope(userId), String(sessionId)]);
	return result.changes > 0;
}

async function clearMemoryStore(userId) {
	const scope = ownerScope(userId);
	await db.run('DELETE FROM conversations WHERE owner_scope = ?', [scope]);
	await db.run('DELETE FROM memories WHERE owner_scope = ?', [scope]);
}

function normalizeConversationTurn(turn) {
	return {
		role: turn.role,
		content: String(turn.content || '').trim(),
		createdAt: turn.createdAt || new Date().toISOString(),
	};
}

async function recordConversationTurn(sessionId, userMessage, assistantMessage, metadata = {}, userId) {
	const scope = ownerScope(userId);
	const sessionKey = String(sessionId || 'default').slice(0, 200);
	const now = new Date().toISOString();
	let conversation = await db.get('SELECT id FROM conversations WHERE owner_scope = ? AND session_key = ?', [scope, sessionKey]);
	if (!conversation) {
		conversation = { id: crypto.randomUUID() };
		await db.run('INSERT INTO conversations (id, owner_scope, owner_user_id, session_key, title, metadata_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', [
			conversation.id, scope, userId || null, sessionKey, String(userMessage || '').slice(0, 120), JSON.stringify(metadata), now, now,
		]);
	} else {
		await db.run('UPDATE conversations SET metadata_json = ?, updated_at = ? WHERE id = ?', [JSON.stringify(metadata), now, conversation.id]);
	}
	await db.run('INSERT INTO messages (id, conversation_id, role, content, metadata_json, created_at) VALUES (?, ?, ?, ?, ?, ?)', [crypto.randomUUID(), conversation.id, 'user', String(userMessage), '{}', now]);
	await db.run('INSERT INTO messages (id, conversation_id, role, content, metadata_json, created_at) VALUES (?, ?, ?, ?, ?, ?)', [crypto.randomUUID(), conversation.id, 'assistant', String(assistantMessage), JSON.stringify(metadata), new Date().toISOString()]);
	await db.run('INSERT INTO prompt_history (id, conversation_id, owner_scope, owner_user_id, prompt, response, model, metadata_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)', [
		crypto.randomUUID(), conversation.id, scope, userId || null, String(userMessage), String(assistantMessage), metadata.model || null, JSON.stringify(metadata), now,
	]);
	await db.run(`DELETE FROM messages WHERE conversation_id = ? AND id NOT IN
		(SELECT id FROM messages WHERE conversation_id = ? ORDER BY created_at DESC LIMIT 80)`, [conversation.id, conversation.id]);
}

async function listPromptHistory(userId, limit = 50) {
	return db.all('SELECT id, conversation_id AS conversationId, prompt, response, model, metadata_json AS metadata, created_at AS createdAt FROM prompt_history WHERE owner_scope = ? ORDER BY created_at DESC LIMIT ?', [ownerScope(userId), Math.min(Number(limit) || 50, 200)]);
}

async function storeMemory(content, { userId, kind = 'explicit', source = 'user', importance = 0.5, metadata = {} } = {}) {
	const now = new Date().toISOString();
	const memory = { id: crypto.randomUUID(), content: String(content || '').trim(), kind, source, importance: Math.min(Math.max(Number(importance) || 0.5, 0), 1), createdAt: now };
	if (!memory.content) throw new Error('Memory content is required.');
	await db.run('INSERT INTO memories (id, owner_scope, owner_user_id, kind, content, source, importance, metadata_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', [
		memory.id, ownerScope(userId), userId || null, memory.kind, memory.content, memory.source, memory.importance, JSON.stringify(metadata), now, now,
	]);
	return memory;
}

async function listMemories(userId, limit = 100) {
	return db.all('SELECT id, kind, content, source, importance, metadata_json AS metadata, created_at AS createdAt, updated_at AS updatedAt FROM memories WHERE owner_scope = ? ORDER BY importance DESC, updated_at DESC LIMIT ?', [ownerScope(userId), Math.min(Number(limit) || 100, 500)]);
}

async function loadKnowledgeSources() {
	const cached = cache.get('knowledge-sources');
	if (cached) return cached;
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

	return cache.set('knowledge-sources', sources.map((entry, index) => ({
		...entry,
		vector: embeddings[index] || normalizeNumericVector(mapToNumericVector(createVector(entry.text))),
	})));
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

async function searchContext(query, userId) {
	const [messageRows, storedMemories, knowledgeSources] = await Promise.all([
		db.all(`SELECT m.id, m.role, m.content, c.session_key FROM messages m JOIN conversations c ON c.id = m.conversation_id
			WHERE c.owner_scope = ? ORDER BY m.created_at DESC LIMIT 500`, [ownerScope(userId)]),
		listMemories(userId, 500), loadKnowledgeSources(),
	]);
	const memoryEntries = [
		...messageRows.map((row) => ({ source: `conversation:${row.session_key}:${row.id}`, text: row.content, vector: null, sessionId: row.session_key, role: row.role })),
		...storedMemories.map((row) => ({ source: `memory:${row.id}`, text: row.content, vector: null, role: 'memory' })),
	];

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
	listMemories,
	listMemorySessions,
	listPromptHistory,
	recordConversationTurn,
	searchContext,
	storeMemory,
};
