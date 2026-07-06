const fs = require('fs/promises');
const path = require('path');

const memoryFile = path.join(__dirname, '..', '..', 'data', 'agent-memory.json');
let writeQueue = Promise.resolve();

function emptyStore() { return { version: 2, runs: [], notes: [] }; }

async function loadAgentMemory() {
	try {
		const parsed = JSON.parse(await fs.readFile(memoryFile, 'utf8'));
		if (parsed.version === 2) return parsed;
		return { ...emptyStore(), legacyItems: Array.isArray(parsed.items) ? parsed.items : [] };
	} catch { return emptyStore(); }
}

async function save(store) {
	await fs.mkdir(path.dirname(memoryFile), { recursive: true });
	const temporary = `${memoryFile}.tmp`;
	await fs.writeFile(temporary, `${JSON.stringify(store, null, 2)}\n`, 'utf8');
	await fs.rename(temporary, memoryFile);
}

function update(mutator) {
	writeQueue = writeQueue.then(async () => {
		const store = await loadAgentMemory();
		const result = await mutator(store);
		await save(store);
		return result;
	});
	return writeQueue;
}

async function rememberRun(run) {
	return update((store) => {
		store.runs.push(run);
		store.runs = store.runs.slice(-100);
		return run;
	});
}

async function rememberNote(text, metadata = {}) {
	const note = { id: `note-${Date.now()}`, text: String(text || '').trim(), metadata, createdAt: new Date().toISOString() };
	if (!note.text) return null;
	return update((store) => { store.notes.push(note); store.notes = store.notes.slice(-500); return note; });
}

async function searchMemory(query, limit = 10) {
	const store = await loadAgentMemory();
	const terms = String(query || '').toLowerCase().split(/\W+/).filter(Boolean);
	const candidates = [
		...store.notes.map((item) => ({ type: 'note', text: item.text, item })),
		...store.runs.map((item) => ({ type: 'run', text: `${item.plan?.goal || ''} ${item.reflection?.summary || ''}`, item })),
	];
	return candidates
		.map((candidate) => ({ ...candidate, score: terms.reduce((score, term) => score + (candidate.text.toLowerCase().includes(term) ? 1 : 0), 0) }))
		.filter((candidate) => !terms.length || candidate.score > 0)
		.sort((left, right) => right.score - left.score)
		.slice(0, Math.min(Number(limit) || 10, 50));
}

async function clearMemory() { return update((store) => Object.assign(store, emptyStore())); }

module.exports = { clearMemory, loadAgentMemory, rememberNote, rememberRun, searchMemory };
