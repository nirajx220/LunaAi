const test = require('node:test');
const assert = require('node:assert/strict');
const { executePlan } = require('./executor');
const { classify, planTask } = require('./planner');
const { executeTool } = require('./tools');

test('planner classifies every agent capability', () => {
	const cases = {
		'look at this screenshot': 'vision',
		'speak this sentence': 'voice',
		'add a calendar event': 'calendar',
		'draft an email': 'email',
		'read the clipboard': 'clipboard',
		'find a file': 'filesystem',
		'open a website': 'browser',
		'open notepad': 'automation',
	};
	for (const [goal, expected] of Object.entries(cases)) assert.equal(classify(goal), expected);
});

test('planner honors tool permissions', () => {
	const plan = planTask({ goal: 'Find package.json file', permittedTools: ['reflection'] });
	assert.deepEqual(plan.steps.map((step) => step.tool), ['reflection']);
});

test('dry run does not execute side effects', async () => {
	const plan = planTask({ goal: 'open https://example.com', permittedTools: ['reflection', 'browser'] });
	const execution = await executePlan(plan, {}, { dryRun: true });
	assert.equal(execution.results[1].status, 'pending_confirmation');
});

test('filesystem blocks paths outside workspace', async () => {
	await assert.rejects(
		() => executeTool({ tool: 'filesystem', action: 'read_file', input: { path: '..\\secret.txt' } }),
		(error) => error.code === 'PATH_OUTSIDE_WORKSPACE',
	);
});

test('vision becomes an Electron client action', async () => {
	const result = await executeTool({ tool: 'vision', action: 'capture_screen', input: { prompt: 'inspect' } });
	assert.equal(result.requiresClient, true);
	assert.equal(result.clientAction.type, 'vision:capture_screen');
});
