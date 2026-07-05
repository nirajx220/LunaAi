const { planTask } = require('./planner');
const { executePlan } = require('./executor');
const { remember, reflect } = require('./memory');

async function runAgentSystem(payload = {}, context = {}) {
	const plan = planTask(payload);
	await remember({ type: 'plan', payload: plan });
	const execution = await executePlan(plan, context);
	const reflection = await reflect(plan, execution);
	await remember({ type: 'reflection', payload: reflection });

	return {
		plan,
		execution,
		reflection,
	};
}

module.exports = {
	runAgentSystem,
};