const { planTask } = require('./planner');
const { executePlan } = require('./executor');
const { rememberNote, rememberRun, searchMemory } = require('./memory');
const { reflect } = require('./reflection');

async function runAgentSystem(payload = {}, context = {}) {
	const runId = `run-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
	const plan = planTask(payload);
	const memory = {
		search: (query) => searchMemory(query),
		remember: (text, metadata) => rememberNote(text, metadata),
	};
	const execution = await executePlan(plan, { ...context, memory }, {
		dryRun: payload.dryRun === true,
		requireConfirmation: payload.requireConfirmation === true,
		confirmedSteps: payload.confirmedSteps,
		stopOnError: payload.stopOnError,
	});
	const reflection = reflect(plan, execution);
	const run = { runId, createdAt: new Date().toISOString(), plan, execution, reflection };
	await rememberRun(run);
	if (plan.goalType === 'memory' && execution.status === 'completed') await rememberNote(plan.goal, { runId, source: 'agent' });
	return run;
}

module.exports = { runAgentSystem };
