const path = require('path');
const { spawn } = require('child_process');
const { openUrl, readClipboardText, searchWorkspaceFiles, writeClipboardText } = require('../tools');

async function runPythonHelper(scriptPath, input) {
	const candidates = [process.env.PYTHON_EXECUTABLE, process.env.PYTHON, 'python'];

	for (const command of candidates.filter(Boolean)) {
		try {
			const result = await new Promise((resolve, reject) => {
				const child = spawn(command, [scriptPath], {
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

				child.stdin.end(`${JSON.stringify(input)}\n`);
			});

			return result;
		} catch (_error) {
			// Try the next interpreter.
		}
	}

	return null;
}

async function searchFiles(query) {
	const workspaceRoot = path.join(__dirname, '..', '..', '..');
	const scriptPath = path.join(__dirname, '..', '..', 'python', 'search_helper.py');
	const pythonResult = await runPythonHelper(scriptPath, { workspaceRoot, query });

	if (pythonResult) {
		return pythonResult;
	}

	return {
		matches: await searchWorkspaceFiles(query),
		note: 'Python search helper unavailable; used Node filesystem search fallback.',
	};
}

async function executeStep(step, context = {}) {
	if (step.tool === 'reflection') {
		return {
			stepId: step.id,
			tool: step.tool,
			result: {
				intentSummary: `User wants Luna to ${String(step.input || '').trim()}`,
			},
		};
	}

	if (step.tool === 'clipboard') {
		if (step.action === 'read_text') {
			return {
				stepId: step.id,
				tool: step.tool,
				result: {
					clipboardText: await readClipboardText(),
				},
			};
		}

		if (step.action === 'write_text') {
			await writeClipboardText(step.input);

			return {
				stepId: step.id,
				tool: step.tool,
				result: {
					written: true,
					text: String(step.input || ''),
				},
			};
		}
	}

	if (step.tool === 'filesystem') {
		const searchResult = await searchFiles(step.input);
		return {
			stepId: step.id,
			tool: step.tool,
			result: searchResult,
		};
	}

	if (step.tool === 'browser') {
		const url = String(step.input || '').match(/https?:\/\/\S+/)?.[0] || `https://www.google.com/search?q=${encodeURIComponent(step.input || '')}`;

		await openUrl(url);

		return {
			stepId: step.id,
			tool: step.tool,
			result: {
				openedUrl: url,
			},
		};
	}

	if (step.tool === 'calendar') {
		const url = `https://calendar.google.com/calendar/r/eventedit?text=${encodeURIComponent(step.input || '')}`;
		await openUrl(url);

		return {
			stepId: step.id,
			tool: step.tool,
			result: { calendarLink: url },
		};
	}

	if (step.tool === 'email') {
		const mailto = `mailto:?subject=${encodeURIComponent('Luna draft')}&body=${encodeURIComponent(step.input || '')}`;
		await openUrl(mailto);

		return {
			stepId: step.id,
			tool: step.tool,
			result: { mailto },
		};
	}

	if (step.tool === 'voice') {
		return {
			stepId: step.id,
			tool: step.tool,
			result: {
				supported: false,
				note: 'Voice is scaffolded for a future speech layer.',
			},
		};
	}

	if (step.tool === 'vision') {
		return {
			stepId: step.id,
			tool: step.tool,
			result: {
				supported: false,
				note: 'Vision is scaffolded for future screenshot/image analysis.',
			},
		};
	}

	if (step.tool === 'memory') {
		return {
			stepId: step.id,
			tool: step.tool,
			result: {
				note: 'General memory step recorded conceptually.',
			},
		};
	}

	return {
		stepId: step.id,
		tool: step.tool,
		result: {
			unsupported: true,
		},
	};
}

async function executePlan(plan, context = {}) {
	const steps = Array.isArray(plan.steps) ? plan.steps : [];
	const results = [];

	for (const step of steps) {
		// Execute sequentially so the UI can reflect progress and partial results.
		// This also matches the safety model for desktop actions.
		// eslint-disable-next-line no-await-in-loop
		const result = await executeStep(step, context);
		results.push(result);
	}

	return {
		completedAt: new Date().toISOString(),
		results,
	};
}

module.exports = {
	executePlan,
};