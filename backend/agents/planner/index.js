const { definitions } = require('../tools');

function normalize(value) { return String(value || '').trim(); }

function classify(goal) {
	const value = goal.toLowerCase();
	const rules = [
		['vision', /\b(image|camera|screen|screenshot|vision|photo)\b/],
		['voice', /\b(voice|speak|listen|microphone|dictat|read aloud)\b/],
		['calendar', /\b(calendar|meeting|event|schedule|appointment)\b/],
		['email', /\b(email|e-mail|mail)\b/],
		['clipboard', /\b(clipboard|copy|paste)\b/],
		['filesystem', /\b(file|folder|directory|workspace|rename|document)\b/],
		['browser', /\b(browser|website|url|web|https?)\b/],
		['automation', /\b(automate|automation|open (calculator|notepad|explorer)|wait)\b/],
	];
	return rules.find(([, expression]) => expression.test(value))?.[0] || 'memory';
}

function extractQuoted(goal) { return goal.match(/["']([^"']+)["']/)?.[1] || ''; }

function stepFor(type, goal) {
	if (type === 'filesystem') return { tool: type, action: 'search_files', input: { query: extractQuoted(goal) || goal.replace(/\b(find|search|file|files|folder|workspace|for)\b/gi, ' ').trim() } };
	if (type === 'clipboard') {
		const writeMatch = goal.match(/(?:copy|write)\s+["']([^"']+)["']/i);
		return writeMatch
			? { tool: type, action: 'write_text', input: { text: writeMatch[1] } }
			: { tool: type, action: 'read_text', input: {} };
	}
	if (type === 'browser') {
		const url = goal.match(/https?:\/\/\S+/i)?.[0];
		return url ? { tool: type, action: 'open_url', input: { url } } : { tool: type, action: 'search_web', input: { query: goal } };
	}
	if (type === 'calendar') return { tool: type, action: 'create_event_draft', input: { title: goal } };
	if (type === 'email') return { tool: type, action: 'create_email_draft', input: { body: goal } };
	if (type === 'voice') return { tool: type, action: /listen|microphone|dictat/i.test(goal) ? 'listen' : 'speak', input: { text: goal } };
	if (type === 'vision') return { tool: type, action: /camera|photo/i.test(goal) ? 'capture_camera' : 'capture_screen', input: { prompt: goal } };
	if (type === 'automation') return { tool: type, action: 'open_application', input: { application: goal.match(/calculator|notepad|explorer/i)?.[0]?.toLowerCase() || goal } };
	return { tool: 'memory', action: 'store_note', input: { text: goal } };
}

function planTask(payload = {}) {
	const goal = normalize(payload.goal);
	if (!goal) { const error = new Error('Goal is required.'); error.statusCode = 400; throw error; }
	const permitted = new Set(Array.isArray(payload.permittedTools) ? payload.permittedTools : Object.keys(definitions));
	const goalType = classify(goal);
	const candidateSteps = [
		{ tool: 'reflection', action: 'summarize_intent', input: { text: goal } },
		stepFor(goalType, goal),
	];
	const steps = candidateSteps.filter((step) => permitted.has(step.tool)).map((step, index) => ({ id: `${index + 1}-${step.tool}-${step.action}`, ...step }));
	return { id: `plan-${Date.now()}`, goal, goalType, plannedAt: new Date().toISOString(), rationale: `Selected the ${goalType} capability from the stated intent.`, steps };
}

module.exports = { classify, planTask };
