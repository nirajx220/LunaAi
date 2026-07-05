const fsp = require('fs/promises');
const path = require('path');

const memoryFile = path.join(__dirname, '..', '..', 'data', 'agent-memory.json');

async function ensureParentDir() {
	await fsp.mkdir(path.dirname(memoryFile), { recursive: true });
}

async function loadAgentMemory() {
	try {
		const raw = await fsp.readFile(memoryFile, 'utf8');
		return JSON.parse(raw);
	} catch (_error) {
		return { items: [] };
	}
}

async function saveAgentMemory(store) {
	await ensureParentDir();
	await fsp.writeFile(memoryFile, `${JSON.stringify(store, null, 2)}\n`, 'utf8');
}

async function remember(entry) {
	const store = await loadAgentMemory();
	store.items.push({
		...entry,
		createdAt: new Date().toISOString(),
	});
	if (store.items.length > 100) {
		store.items = store.items.slice(-100);
	}
	await saveAgentMemory(store);
	return entry;
}

async function reflect(plan, execution) {
	const stepsExecuted = execution.results.length;
	const supportedSteps = execution.results.filter((item) => !item.result?.unsupported && item.result?.supported !== false).length;
	return {
		planSummary: `Planned ${plan.steps.length} step(s) and executed ${stepsExecuted}.`,
		successSummary: `${supportedSteps} step(s) completed with supported tools.`,
		followUp: stepsExecuted !== plan.steps.length ? 'Some requested capabilities are scaffolded only and should be expanded later.' : 'The current tool chain covered the task end to end.',
	};
}

module.exports = {
	loadAgentMemory,
	remember,
	reflect,
};