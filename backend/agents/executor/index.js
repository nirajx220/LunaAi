const { definitions, executeTool, ToolError } = require('../tools');

async function executePlan(plan, context = {}, policy = {}) {
	const results = [];
	const confirmed = new Set(Array.isArray(policy.confirmedSteps) ? policy.confirmedSteps : []);
	for (const step of plan.steps || []) {
		const definition = definitions[step.tool];
		if (!definition || !definition.actions.includes(step.action)) {
			results.push({ stepId: step.id, status: 'failed', error: { code: 'INVALID_STEP', message: 'Planner produced an invalid tool action.' } });
			continue;
		}
		if (policy.dryRun && definition.sideEffect) {
			results.push({ stepId: step.id, tool: step.tool, action: step.action, status: 'pending_confirmation', preview: step.input });
			continue;
		}
		if (policy.requireConfirmation && definition.sideEffect && !confirmed.has(step.id)) {
			results.push({ stepId: step.id, tool: step.tool, action: step.action, status: 'pending_confirmation', preview: step.input });
			continue;
		}
		const startedAt = Date.now();
		try {
			const result = await executeTool(step, context);
			results.push({ stepId: step.id, tool: step.tool, action: step.action, status: result.requiresClient ? 'pending_client' : 'completed', durationMs: Date.now() - startedAt, result });
		} catch (error) {
			results.push({ stepId: step.id, tool: step.tool, action: step.action, status: 'failed', durationMs: Date.now() - startedAt, error: { code: error instanceof ToolError ? error.code : 'EXECUTION_ERROR', message: error.message } });
			if (policy.stopOnError !== false) break;
		}
	}
	return { completedAt: new Date().toISOString(), status: results.some((item) => item.status === 'failed') ? 'failed' : results.some((item) => item.status.startsWith('pending')) ? 'pending' : 'completed', results };
}

module.exports = { executePlan };
