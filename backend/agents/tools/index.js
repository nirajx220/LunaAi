const fs = require('fs/promises');
const { execFile } = require('child_process');
const path = require('path');
const { promisify } = require('util');

const execFileAsync = promisify(execFile);

async function runPowerShell(command) {
	const result = await execFileAsync('powershell', ['-NoProfile', '-Command', command], {
		windowsHide: true,
		maxBuffer: 1024 * 1024,
	});

	return String(result.stdout || '').trim();
}

async function readClipboardText() {
	try {
		return await runPowerShell('Get-Clipboard');
	} catch (_error) {
		return '';
	}
}

async function writeClipboardText(text) {
	const escaped = String(text || '').replace(/'/g, "''");
	await runPowerShell(`Set-Clipboard -Value '${escaped}'`);
	return true;
}

async function searchWorkspaceFiles(query) {
	const workspaceRoot = path.join(__dirname, '..', '..', '..');
	const matches = [];
	const ignoredSegments = new Set(['node_modules', '.git', 'dist', '.vite', 'coverage']);
	const searchRoots = ['backend', 'desktop', 'frontend', 'docs'];

	async function walk(directoryPath) {
		let entries;
		try {
			entries = await fs.readdir(directoryPath, { withFileTypes: true });
		} catch (_error) {
			return;
		}

		for (const entry of entries) {
			const resolvedPath = path.join(directoryPath, entry.name);
			const relativePath = path.relative(workspaceRoot, resolvedPath);
			const pathSegments = relativePath.split(path.sep);

			if (pathSegments.some((segment) => ignoredSegments.has(segment))) {
				continue;
			}
			if (entry.isDirectory()) {
				await walk(resolvedPath);
				continue;
			}

			if (entry.isFile() && relativePath.toLowerCase().includes(String(query || '').toLowerCase())) {
				matches.push(relativePath);
			}
		}
	}

	for (const root of searchRoots) {
		// Only scan the source tree that matters for Luna tasks.
		// This keeps agent file search fast and avoids vendored dependencies.
		// eslint-disable-next-line no-await-in-loop
		await walk(path.join(workspaceRoot, root));
	}

	const readmePath = path.join(workspaceRoot, 'README.md');
	if (String(query || '').toLowerCase() && 'README.md'.toLowerCase().includes(String(query || '').toLowerCase())) {
		matches.push('README.md');
	}
	return matches.slice(0, 25);
}

async function openUrl(url) {
	const escaped = String(url || '').replace(/&/g, '^&');
	await execFileAsync('cmd', ['/c', 'start', '', escaped], {
		windowsHide: true,
		maxBuffer: 1024 * 1024,
	});
	return url;
}

module.exports = {
	readClipboardText,
	writeClipboardText,
	searchWorkspaceFiles,
	openUrl,
};