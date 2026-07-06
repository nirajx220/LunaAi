const fs = require('fs/promises');
const path = require('path');
const sqlite3 = require('sqlite3');
const config = require('../config');

let database;

function run(sql, parameters = []) {
	return new Promise((resolve, reject) => database.run(sql, parameters, function callback(error) {
		if (error) reject(error); else resolve({ lastID: this.lastID, changes: this.changes });
	}));
}

function get(sql, parameters = []) {
	return new Promise((resolve, reject) => database.get(sql, parameters, (error, row) => error ? reject(error) : resolve(row)));
}

function all(sql, parameters = []) {
	return new Promise((resolve, reject) => database.all(sql, parameters, (error, rows) => error ? reject(error) : resolve(rows)));
}

async function initializeDatabase() {
	if (database) return database;
	if (config.databasePath !== ':memory:') await fs.mkdir(path.dirname(config.databasePath), { recursive: true });
	database = await new Promise((resolve, reject) => {
		const instance = new sqlite3.Database(config.databasePath, (error) => error ? reject(error) : resolve(instance));
	});
	await run('PRAGMA foreign_keys = ON');
	await run('PRAGMA journal_mode = WAL');
	await run(`CREATE TABLE IF NOT EXISTS users (
		id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE COLLATE NOCASE,
		password_hash TEXT NOT NULL, display_name TEXT NOT NULL,
		created_at TEXT NOT NULL, updated_at TEXT NOT NULL
	)`);
	await run(`CREATE TABLE IF NOT EXISTS auth_sessions (
		id TEXT PRIMARY KEY, user_id TEXT NOT NULL, token_hash TEXT NOT NULL UNIQUE,
		created_at TEXT NOT NULL, expires_at TEXT NOT NULL, last_seen_at TEXT NOT NULL,
		user_agent TEXT, ip_address TEXT,
		FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
	)`);
	await run('CREATE INDEX IF NOT EXISTS idx_auth_sessions_user ON auth_sessions(user_id)');
	await run('CREATE INDEX IF NOT EXISTS idx_auth_sessions_expiry ON auth_sessions(expires_at)');
	await run(`CREATE TABLE IF NOT EXISTS conversations (
		id TEXT PRIMARY KEY, owner_scope TEXT NOT NULL, owner_user_id TEXT,
		session_key TEXT NOT NULL, title TEXT, metadata_json TEXT NOT NULL DEFAULT '{}',
		created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
		FOREIGN KEY(owner_user_id) REFERENCES users(id) ON DELETE CASCADE,
		UNIQUE(owner_scope, session_key)
	)`);
	await run(`CREATE TABLE IF NOT EXISTS messages (
		id TEXT PRIMARY KEY, conversation_id TEXT NOT NULL,
		role TEXT NOT NULL CHECK(role IN ('system','user','assistant','tool')),
		content TEXT NOT NULL, metadata_json TEXT NOT NULL DEFAULT '{}', created_at TEXT NOT NULL,
		FOREIGN KEY(conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
	)`);
	await run(`CREATE TABLE IF NOT EXISTS prompt_history (
		id TEXT PRIMARY KEY, conversation_id TEXT, owner_scope TEXT NOT NULL, owner_user_id TEXT,
		prompt TEXT NOT NULL, response TEXT, model TEXT, metadata_json TEXT NOT NULL DEFAULT '{}', created_at TEXT NOT NULL,
		FOREIGN KEY(conversation_id) REFERENCES conversations(id) ON DELETE SET NULL,
		FOREIGN KEY(owner_user_id) REFERENCES users(id) ON DELETE CASCADE
	)`);
	await run(`CREATE TABLE IF NOT EXISTS memories (
		id TEXT PRIMARY KEY, owner_scope TEXT NOT NULL, owner_user_id TEXT,
		kind TEXT NOT NULL DEFAULT 'conversation', content TEXT NOT NULL, source TEXT,
		importance REAL NOT NULL DEFAULT 0.5, metadata_json TEXT NOT NULL DEFAULT '{}',
		created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
		FOREIGN KEY(owner_user_id) REFERENCES users(id) ON DELETE CASCADE
	)`);
	await run(`CREATE TABLE IF NOT EXISTS user_settings (
		user_id TEXT NOT NULL, setting_key TEXT NOT NULL, value_json TEXT NOT NULL,
		updated_at TEXT NOT NULL, PRIMARY KEY(user_id, setting_key),
		FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
	)`);
	await run('CREATE INDEX IF NOT EXISTS idx_conversations_owner_updated ON conversations(owner_scope, updated_at DESC)');
	await run('CREATE INDEX IF NOT EXISTS idx_messages_conversation_created ON messages(conversation_id, created_at)');
	await run('CREATE INDEX IF NOT EXISTS idx_prompt_history_owner_created ON prompt_history(owner_scope, created_at DESC)');
	await run('CREATE INDEX IF NOT EXISTS idx_prompt_history_conversation ON prompt_history(conversation_id)');
	await run('CREATE INDEX IF NOT EXISTS idx_memories_owner_kind_updated ON memories(owner_scope, kind, updated_at DESC)');
	return database;
}

async function closeDatabase() {
	if (!database) return;
	const current = database;
	database = null;
	await new Promise((resolve, reject) => current.close((error) => error ? reject(error) : resolve()));
}

module.exports = { all, closeDatabase, get, initializeDatabase, run };
