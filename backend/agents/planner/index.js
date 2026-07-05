function normalizeText(value) {
	return String(value || '').trim();
}

function detectGoalType(goal) {
	const value = normalizeText(goal).toLowerCase();

	if (value.includes('clipboard') || value.includes('copy') || value.includes('paste')) {
		return 'clipboard';
	}

	if (value.includes('file') || value.includes('folder') || value.includes('search') || value.includes('rename') || value.includes('read')) {
		return 'filesystem';
	}

	if (value.includes('browser') || value.includes('open ') || value.includes('website') || value.includes('url')) {
		return 'browser';
	}

	if (value.includes('calendar') || value.includes('meeting') || value.includes('reminder') || value.includes('schedule')) {
		return 'calendar';
	}

	if (value.includes('email') || value.includes('mail')) {
		return 'email';
	}

	if (value.includes('voice') || value.includes('speak') || value.includes('read aloud')) {
		return 'voice';
	}

	if (value.includes('screen') || value.includes('vision') || value.includes('image') || value.includes('screenshot')) {
		return 'vision';
	}

	return 'general';
}

function buildSteps(goalType, goal) {
	const steps = [{ id: 'reflect-intent', tool: 'reflection', action: 'summarize_intent', input: goal }];

	if (goalType === 'clipboard') {
		steps.push({ id: 'clipboard-read', tool: 'clipboard', action: 'read_text', input: '' });
		steps.push({ id: 'clipboard-write', tool: 'clipboard', action: 'write_text', input: goal });
		return steps;
	}

	if (goalType === 'filesystem') {
		steps.push({ id: 'filesystem-search', tool: 'filesystem', action: 'search_files', input: goal });
		return steps;
	}

	if (goalType === 'browser') {
		steps.push({ id: 'browser-open', tool: 'browser', action: 'open_url', input: goal });
		return steps;
	}

	if (goalType === 'calendar') {
		steps.push({ id: 'calendar-create', tool: 'calendar', action: 'create_link', input: goal });
		return steps;
	}

	if (goalType === 'email') {
		steps.push({ id: 'email-draft', tool: 'email', action: 'draft_mailto', input: goal });
		return steps;
	}

	if (goalType === 'voice') {
		steps.push({ id: 'voice-preview', tool: 'voice', action: 'preview_voice', input: goal });
		return steps;
	}

	if (goalType === 'vision') {
		steps.push({ id: 'vision-preview', tool: 'vision', action: 'capture_or_describe', input: goal });
		return steps;
	}

	steps.push({ id: 'general-note', tool: 'memory', action: 'store_note', input: goal });
	return steps;
}

function planTask(payload = {}) {
	const goal = normalizeText(payload.goal);
	const goalType = detectGoalType(goal);
	const permittedTools = Array.isArray(payload.permittedTools) ? payload.permittedTools : [];
	const steps = buildSteps(goalType, goal).filter((step) => !permittedTools.length || permittedTools.includes(step.tool));

	return {
		goal,
		goalType,
		plannedAt: new Date().toISOString(),
		rationale: `Luna identified this task as ${goalType} and chose the minimal tool path.`,
		steps,
	};
}

module.exports = {
	planTask,
};