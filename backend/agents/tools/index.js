const fs = require('fs/promises');
const path = require('path');
const { execFile, spawn } = require('child_process');
const { promisify } = require('util');

const execFileAsync = promisify(execFile);
const workspaceRoot = path.resolve(__dirname, '..', '..', '..');
const ignoredDirectories = new Set(['.git', 'node_modules', 'dist', 'coverage', '.vite']);

class ToolError extends Error {
	constructor(message, code = 'TOOL_ERROR', statusCode = 400) {
		super(message);
		this.name = 'ToolError';
		this.code = code;
		this.statusCode = statusCode;
	}
}

function assertInsideWorkspace(inputPath = '.') {
	const resolved = path.resolve(workspaceRoot, String(inputPath || '.'));
	const relative = path.relative(workspaceRoot, resolved);
	if (relative.startsWith('..') || path.isAbsolute(relative)) {
		throw new ToolError('Filesystem access is restricted to the Luna workspace.', 'PATH_OUTSIDE_WORKSPACE', 403);
	}
	return resolved;
}

function extractUrl(value) {
	const candidate = String(value || '').match(/https?:\/\/[^\s]+/i)?.[0];
	if (!candidate) return null;
	const url = new URL(candidate);
	if (!['http:', 'https:'].includes(url.protocol)) {
		throw new ToolError('Only HTTP and HTTPS URLs are allowed.', 'UNSAFE_URL');
	}
	return url.toString();
}

async function runPowerShell(script, args = []) {
	const variables = args.map((value, index) => `$a${index}=$args[${index}]`).join(';');
	const { stdout } = await execFileAsync('powershell', ['-NoProfile', '-NonInteractive', '-Command', `${variables};${script}`, ...args], {
		windowsHide: true,
		maxBuffer: 1024 * 1024,
	});
	return String(stdout || '').trim();
}

async function walkFiles(startPath, query, limit = 50) {
	const matches = [];
	const needle = String(query || '').toLowerCase();
	async function walk(directory) {
		if (matches.length >= limit) return;
		let entries = [];
		try { entries = await fs.readdir(directory, { withFileTypes: true }); } catch { return; }
		for (const entry of entries) {
			if (matches.length >= limit || ignoredDirectories.has(entry.name)) continue;
			const absolute = path.join(directory, entry.name);
			if (entry.isDirectory()) await walk(absolute);
			else if (!needle || entry.name.toLowerCase().includes(needle)) matches.push(path.relative(workspaceRoot, absolute));
		}
	}
	await walk(startPath);
	return matches;
}

const definitions = {
	reflection: { actions: ['summarize_intent'], sideEffect: false },
	memory: { actions: ['store_note', 'search'], sideEffect: false },
	filesystem: { actions: ['search_files', 'read_file', 'write_file'], sideEffect: true },
	clipboard: { actions: ['read_text', 'write_text'], sideEffect: true },
	browser: { actions: ['open_url', 'search_web'], sideEffect: true },
	calendar: { actions: ['create_event_draft'], sideEffect: true },
	email: { actions: ['create_email_draft'], sideEffect: true },
	voice: { actions: ['speak', 'listen'], sideEffect: true, clientSide: true },
	vision: { actions: ['capture_screen', 'capture_camera', 'inspect_image'], sideEffect: true, clientSide: true },
	automation: { actions: ['open_application', 'wait'], sideEffect: true },
};

async function executeTool(step, context = {}) {
	const input = step.input && typeof step.input === 'object' ? step.input : { text: String(step.input || '') };
	const text = String(input.text || input.query || '');

	if (step.tool === 'reflection') return { intentSummary: text.trim(), assumptions: input.assumptions || [] };
	if (step.tool === 'memory') return context.memory?.search(text) || { queued: true, note: text };

	if (step.tool === 'filesystem') {
		if (step.action === 'search_files') {
			const root = assertInsideWorkspace(input.path || '.');
			return { matches: await walkFiles(root, input.query || text, Math.min(Number(input.limit) || 50, 100)) };
		}
		if (step.action === 'read_file') {
			const filePath = assertInsideWorkspace(input.path);
			const stat = await fs.stat(filePath);
			if (stat.size > 1024 * 1024) throw new ToolError('File exceeds the 1 MB agent read limit.', 'FILE_TOO_LARGE');
			return { path: path.relative(workspaceRoot, filePath), content: await fs.readFile(filePath, 'utf8') };
		}
		if (step.action === 'write_file') {
			const filePath = assertInsideWorkspace(input.path);
			await fs.mkdir(path.dirname(filePath), { recursive: true });
			await fs.writeFile(filePath, String(input.content || ''), { encoding: 'utf8', flag: input.overwrite ? 'w' : 'wx' });
			return { path: path.relative(workspaceRoot, filePath), written: true };
		}
	}

	if (step.tool === 'clipboard') {
		if (context.clipboard?.[step.action]) return context.clipboard[step.action](input);
		if (step.action === 'read_text') return { text: await runPowerShell('Get-Clipboard -Raw') };
		if (step.action === 'write_text') {
			await runPowerShell("Set-Clipboard -Value $a0", [text]);
			return { written: true, length: text.length };
		}
	}

	if (step.tool === 'browser') {
		const url = step.action === 'search_web'
			? `https://www.google.com/search?q=${encodeURIComponent(input.query || text)}`
			: extractUrl(input.url || text);
		if (!url) throw new ToolError('A valid HTTP(S) URL is required.', 'INVALID_URL');
		if (context.openExternal) await context.openExternal(url);
		else await execFileAsync('explorer.exe', [url], { windowsHide: true });
		return { openedUrl: url };
	}

	if (step.tool === 'calendar') {
		const url = `https://calendar.google.com/calendar/r/eventedit?text=${encodeURIComponent(input.title || text)}&details=${encodeURIComponent(input.details || '')}`;
		if (context.openExternal) await context.openExternal(url); else await execFileAsync('explorer.exe', [url], { windowsHide: true });
		return { draftUrl: url };
	}

	if (step.tool === 'email') {
		const url = `mailto:${encodeURIComponent(input.to || '')}?subject=${encodeURIComponent(input.subject || 'Luna draft')}&body=${encodeURIComponent(input.body || text)}`;
		if (context.openExternal) await context.openExternal(url); else await execFileAsync('explorer.exe', [url], { windowsHide: true });
		return { draftUrl: url };
	}

	if (step.tool === 'voice' || step.tool === 'vision') {
		return { clientAction: { type: `${step.tool}:${step.action}`, payload: input }, requiresClient: true };
	}

	if (step.tool === 'automation') {
		if (step.action === 'wait') {
			const durationMs = Math.min(Math.max(Number(input.durationMs) || 0, 0), 10000);
			await new Promise((resolve) => setTimeout(resolve, durationMs));
			return { waitedMs: durationMs };
		}
		const allowedApps = { calculator: 'calc.exe', notepad: 'notepad.exe', explorer: 'explorer.exe' };
		const appName = String(input.application || text).toLowerCase();
		const command = allowedApps[appName];
		if (!command) throw new ToolError(`Application is not allowlisted: ${appName}`, 'APP_NOT_ALLOWED', 403);
		const child = spawn(command, [], { detached: true, stdio: 'ignore', windowsHide: false });
		child.unref();
		return { openedApplication: appName };
	}

	throw new ToolError(`Unsupported tool action: ${step.tool}.${step.action}`, 'UNSUPPORTED_TOOL');
}

function listTools() {
	return Object.entries(definitions).map(([name, definition]) => ({ name, ...definition }));
}

module.exports = { ToolError, assertInsideWorkspace, definitions, executeTool, listTools, workspaceRoot };
