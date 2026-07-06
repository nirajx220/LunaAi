function reflect(plan, execution) {
	const completed = execution.results.filter((item) => item.status === 'completed').length;
	const pending = execution.results.filter((item) => item.status.startsWith('pending')).length;
	const failed = execution.results.filter((item) => item.status === 'failed');
	const improvements = [];
	if (!plan.steps.length) improvements.push('Grant the tool permission required for this goal.');
	if (pending) improvements.push('Complete or confirm the pending client-side actions.');
	if (failed.length) improvements.push(...failed.map((item) => `${item.tool || 'step'}: ${item.error.message}`));
	return {
		summary: `${completed} completed, ${pending} pending, ${failed.length} failed.`,
		success: failed.length === 0 && pending === 0 && completed === plan.steps.length,
		improvements,
		reflectedAt: new Date().toISOString(),
	};
}

module.exports = { reflect };
