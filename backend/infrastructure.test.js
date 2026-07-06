const os = require('os');
const path = require('path');
const fs = require('fs/promises');
const test = require('node:test');
const assert = require('node:assert/strict');

const databasePath = path.join(os.tmpdir(), `luna-test-${process.pid}.sqlite3`);
process.env.DATABASE_PATH = databasePath;
process.env.NODE_ENV = 'test';

const db = require('./database');
const { authenticateToken, login, logout, register } = require('./services/authService');
const { listMemorySessions, listPromptHistory, recordConversationTurn, storeMemory, listMemories } = require('./services/aiStore');
const { listSettings, setSetting } = require('./services/settingsService');
const { analyzeCode, analyzeFile, desktopSearch, features, inspectImage } = require('./services/featureService');

test.before(async () => db.initializeDatabase());
test.after(async () => {
	await db.closeDatabase();
	await Promise.all(['', '-wal', '-shm'].map((suffix) => fs.rm(`${databasePath}${suffix}`, { force: true })));
});

test('schema contains relational storage and indexes', async () => {
	const tables = await db.all("SELECT name FROM sqlite_master WHERE type = 'table'");
	for (const name of ['users', 'auth_sessions', 'conversations', 'messages', 'prompt_history', 'memories', 'user_settings']) {
		assert.ok(tables.some((table) => table.name === name), `missing ${name}`);
	}
	const indexes = await db.all("SELECT name FROM sqlite_master WHERE type = 'index'");
	assert.ok(indexes.some((index) => index.name === 'idx_messages_conversation_created'));
});

test('authentication stores and revokes hashed sessions', async () => {
	const registered = await register({ email: 'test@luna.local', password: 'correct-horse-battery', displayName: 'Test User' }, {});
	assert.equal((await authenticateToken(registered.session.token)).user.email, 'test@luna.local');
	const signedIn = await login({ email: 'test@luna.local', password: 'correct-horse-battery' }, {});
	await logout(signedIn.session.token);
	assert.equal(await authenticateToken(signedIn.session.token), null);
});

test('settings, conversations, prompts and memories preserve ownership', async () => {
	const user = await db.get('SELECT id FROM users WHERE email = ?', ['test@luna.local']);
	await setSetting(user.id, 'voice.rate', 1.2);
	assert.equal((await listSettings(user.id))['voice.rate'].value, 1.2);
	await recordConversationTurn('thread-1', 'Remember blue', 'I will remember blue.', { model: 'local-test' }, user.id);
	assert.equal((await listMemorySessions(user.id))[0].turns.length, 2);
	assert.equal((await listPromptHistory(user.id))[0].model, 'local-test');
	await storeMemory('Favorite color is blue', { userId: user.id, kind: 'preference', importance: 0.9 });
	assert.equal((await listMemories(user.id))[0].kind, 'preference');
	assert.equal((await listMemorySessions())[0], undefined);
});

test('AI feature registry and local analyzers are operational', async () => {
	assert.equal(features.length, 13);
	const analysis = await analyzeFile({ path: 'README.md', question: 'Electron Vite' });
	assert.equal(analysis.path, 'README.md');
	assert.ok(analysis.characters > 0);
	const code = await analyzeCode({ code: 'function hello() { return true; } // TODO test', task: 'function todo' });
	assert.equal(code.functions, 1);
	assert.equal(code.todos.length, 1);
	const search = await desktopSearch('server.js');
	assert.ok(search.matches.some((entry) => entry.endsWith('server.js')));
	const png = Buffer.alloc(24); png.writeUInt32BE(32, 16); png.writeUInt32BE(16, 20);
	const image = inspectImage({ image: `data:image/png;base64,${png.toString('base64')}` });
	assert.equal(image.width, 32);
});
