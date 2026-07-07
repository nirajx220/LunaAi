const fs = require('fs/promises');
const path = require('path');
const { spawn } = require('child_process');
const { assertInsideWorkspace, executeTool } = require('../agents/tools');
const { badRequest } = require('../lib/errors');
const { searchContext, storeMemory } = require('./aiStore');
const config = require('../config');

const workerPath = path.join(__dirname, '..', 'python', 'document_worker.py');
const textExtensions = new Set(['.txt', '.md', '.json', '.js', '.jsx', '.ts', '.tsx', '.css', '.html', '.py', '.sql', '.yaml', '.yml', '.csv', '.pdf']);

const features = [
	['chat', 'ready', 'Local conversational API with streaming'], ['voice', 'ready', 'Renderer speech synthesis and recognition'],
	['screenshot', 'ready', 'Permission-based capture with local image inspection'], ['file-analysis', 'ready', 'Workspace-confined text and code ingestion'],
	['code-assistant', 'ready', 'Static code summary and targeted context'], ['desktop-search', 'ready', 'Scoped source-tree search'],
	['calendar', 'draft', 'User-reviewed Google Calendar event drafts'], ['gmail', 'draft', 'User-reviewed email drafts'],
	['browser-control', 'safe-actions', 'Validated open and search actions'], ['clipboard-memory', 'ready', 'Explicit clipboard capture into durable memory'],
	['local-rag', 'ready', 'Local embeddings over memories and project documents'], ['pdf-qa', 'ready', 'Local extraction and passage-ranked answers'],
	['multi-agent', 'ready', 'Planner, executor, tools, memory, and reflection'],
].map(([id, status, description]) => ({ id, status, description }));

function tokenize(text) { return new Set(String(text || '').toLowerCase().match(/[a-z0-9]+/g) || []); }
function score(queryTokens, text) { const tokens = tokenize(text); return [...queryTokens].reduce((sum, token) => sum + (tokens.has(token) ? 1 : 0), 0); }

function runDocumentWorker(filePath) {
	const candidates = [config.pythonExecutable, process.env.PYTHON, 'python', 'py'].filter(Boolean);
	return new Promise(async (resolve, reject) => {
		let lastError;
		for (const command of candidates) {
			try {
				const result = await new Promise((done, fail) => {
					const args = command === 'py' ? ['-3', workerPath] : [workerPath];
					const child = spawn(command, args, { windowsHide: true }); let stdout = ''; let stderr = '';
					child.stdout.on('data', (chunk) => { stdout += chunk; }); child.stderr.on('data', (chunk) => { stderr += chunk; });
					child.on('error', fail); child.on('close', (code) => code === 0 ? done(JSON.parse(stdout)) : fail(new Error(stderr || `Extractor exited ${code}`)));
					child.stdin.end(JSON.stringify({ path: filePath }));
				});
				return resolve(result);
			} catch (error) { lastError = error; }
		}
		reject(lastError || new Error('No document extractor is available.'));
	});
}

async function extractDocument(relativePath) {
	const filePath = assertInsideWorkspace(relativePath);
	const extension = path.extname(filePath).toLowerCase();
	if (!textExtensions.has(extension)) throw badRequest(`Unsupported file type: ${extension || 'none'}`);
	const stat = await fs.stat(filePath);
	if (!stat.isFile()) throw badRequest('The requested path is not a file.');
	if (stat.size > 15 * 1024 * 1024) throw badRequest('Files are limited to 15 MB.');
	if (extension === '.pdf') return { path: relativePath, size: stat.size, ...(await runDocumentWorker(filePath)) };
	return { path: relativePath, size: stat.size, text: (await fs.readFile(filePath, 'utf8')).slice(0, 2_000_000), extractor: 'node-text' };
}

function rankedPassages(text, question, limit = 5) {
	const chunks = String(text).split(/\n\s*\n|(?<=[.!?])\s+(?=[A-Z])/).map((item) => item.trim()).filter((item) => item.length > 30);
	const queryTokens = tokenize(question);
	return chunks.map((content, index) => ({ index, content: content.slice(0, 1200), score: score(queryTokens, content) }))
		.filter((item) => item.score > 0).sort((left, right) => right.score - left.score).slice(0, limit);
}

async function analyzeFile(input) {
	const document = await extractDocument(input.path);
	const passages = rankedPassages(document.text, input.question || input.task || path.basename(input.path));
	return { path: document.path, bytes: document.size, extractor: document.extractor, pages: document.pages, characters: document.text.length, passages, summary: passages[0]?.content || document.text.slice(0, 800) };
}

async function answerPdf(input) {
	if (path.extname(String(input.path)).toLowerCase() !== '.pdf') throw badRequest('PDF QA requires a .pdf file.');
	const analysis = await analyzeFile(input);
	return { question: String(input.question || ''), answer: analysis.passages.length ? `Most relevant extracted passage: ${analysis.passages[0].content}` : 'No relevant extractable passage was found.', citations: analysis.passages.map((item) => ({ passage: item.index, score: item.score })), document: { path: analysis.path, pages: analysis.pages, extractor: analysis.extractor } };
}

async function analyzeCode(input) {
	const text = input.path ? (await extractDocument(input.path)).text : String(input.code || '');
	if (!text.trim()) throw badRequest('Code or a workspace file path is required.');
	const lines = text.split(/\r?\n/); const todos = lines.filter((line) => /TODO|FIXME|HACK/.test(line));
	return { language: input.language || path.extname(input.path || '').slice(1) || 'unknown', lines: lines.length, functions: (text.match(/\b(function|async function|class|def)\b/g) || []).length, todos: todos.slice(0, 25), context: rankedPassages(text, input.task || 'function error security todo', 6) };
}

async function desktopSearch(query) { return executeTool({ tool: 'filesystem', action: 'search_files', input: { query, limit: 100 } }); }
async function localRag(query, userId) { return searchContext(query, userId); }
async function rememberClipboard(text, userId) { return storeMemory(text, { userId, kind: 'clipboard', source: 'clipboard', importance: 0.7 }); }

function inspectImage(input) {
	const match = String(input.image || '').match(/^data:image\/(png|jpeg);base64,(.+)$/);
	if (!match) throw badRequest('A PNG or JPEG data URL is required.');
	const bytes = Buffer.from(match[2], 'base64');
	if (bytes.length > 8 * 1024 * 1024) throw badRequest('Images are limited to 8 MB.');
	let width; let height;
	if (match[1] === 'png' && bytes.length >= 24) { width = bytes.readUInt32BE(16); height = bytes.readUInt32BE(20); }
	return { format: match[1], bytes: bytes.length, width, height, prompt: String(input.prompt || ''), observation: `Captured ${match[1].toUpperCase()} image${width ? ` at ${width}x${height}` : ''}. A configured multimodal model is required for semantic visual interpretation.` };
}

module.exports = { analyzeCode, analyzeFile, answerPdf, desktopSearch, features, inspectImage, localRag, rememberClipboard };
