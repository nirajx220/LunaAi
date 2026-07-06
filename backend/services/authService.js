const crypto = require('crypto');
const config = require('../config');
const db = require('../database');
const { badRequest, conflict, unauthorized } = require('../lib/errors');
const { cache } = require('./cache');

const SCRYPT_KEY_LENGTH = 64;
const SCRYPT_COST = 16384;

function hashToken(token) { return crypto.createHash('sha256').update(token).digest('hex'); }
function publicUser(row) { return { id: row.id, email: row.email, displayName: row.display_name, createdAt: row.created_at }; }

function scrypt(password, salt) {
	return new Promise((resolve, reject) => crypto.scrypt(password, salt, SCRYPT_KEY_LENGTH, { N: SCRYPT_COST }, (error, key) => error ? reject(error) : resolve(key)));
}

async function hashPassword(password) {
	const salt = crypto.randomBytes(16).toString('hex');
	const key = await scrypt(password, salt);
	return `scrypt$${SCRYPT_COST}$${salt}$${key.toString('hex')}`;
}

async function verifyPassword(password, stored) {
	const [algorithm, cost, salt, expectedHex] = String(stored).split('$');
	if (algorithm !== 'scrypt' || Number(cost) !== SCRYPT_COST || !salt || !expectedHex) return false;
	const actual = await scrypt(password, salt);
	const expected = Buffer.from(expectedHex, 'hex');
	return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

function validateCredentials(payload, registering = false) {
	const email = String(payload.email || '').trim().toLowerCase();
	const password = String(payload.password || '');
	const displayName = String(payload.displayName || '').trim();
	if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw badRequest('A valid email address is required.');
	if (password.length < 10 || password.length > 200) throw badRequest('Password must contain between 10 and 200 characters.');
	if (registering && (displayName.length < 2 || displayName.length > 80)) throw badRequest('Display name must contain between 2 and 80 characters.');
	return { email, password, displayName };
}

async function createSession(userId, metadata = {}) {
	const token = crypto.randomBytes(32).toString('base64url');
	const id = crypto.randomUUID();
	const createdAt = new Date();
	const expiresAt = new Date(createdAt.getTime() + config.sessionTtlMs);
	await db.run('INSERT INTO auth_sessions (id, user_id, token_hash, created_at, expires_at, last_seen_at, user_agent, ip_address) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', [
		id, userId, hashToken(token), createdAt.toISOString(), expiresAt.toISOString(), createdAt.toISOString(),
		String(metadata.userAgent || '').slice(0, 500), String(metadata.ipAddress || '').slice(0, 100),
	]);
	return { token, expiresAt: expiresAt.toISOString() };
}

async function register(payload, metadata) {
	const { email, password, displayName } = validateCredentials(payload, true);
	if (await db.get('SELECT id FROM users WHERE email = ?', [email])) throw conflict('An account with this email already exists.');
	const id = crypto.randomUUID();
	const now = new Date().toISOString();
	try {
		await db.run('INSERT INTO users (id, email, password_hash, display_name, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)', [id, email, await hashPassword(password), displayName, now, now]);
	} catch (error) {
		if (error.code === 'SQLITE_CONSTRAINT') throw conflict('An account with this email already exists.');
		throw error;
	}
	const user = await db.get('SELECT * FROM users WHERE id = ?', [id]);
	return { user: publicUser(user), session: await createSession(id, metadata) };
}

async function login(payload, metadata) {
	const { email, password } = validateCredentials(payload);
	const user = await db.get('SELECT * FROM users WHERE email = ?', [email]);
	if (!user || !(await verifyPassword(password, user.password_hash))) throw unauthorized('Invalid email or password.');
	return { user: publicUser(user), session: await createSession(user.id, metadata) };
}

async function authenticateToken(token) {
	if (!token) return null;
	const key = `session:${hashToken(token)}`;
	const cached = cache.get(key);
	if (cached) return cached;
	const row = await db.get(`SELECT s.id AS session_id, s.expires_at, u.* FROM auth_sessions s
		JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?`, [hashToken(token)]);
	if (!row || new Date(row.expires_at).getTime() <= Date.now()) {
		if (row) await db.run('DELETE FROM auth_sessions WHERE id = ?', [row.session_id]);
		return null;
	}
	const identity = { sessionId: row.session_id, user: publicUser(row) };
	cache.set(key, identity, Math.min(config.cacheTtlMs, new Date(row.expires_at).getTime() - Date.now()));
	return identity;
}

async function logout(token) {
	if (!token) return;
	const tokenHash = hashToken(token);
	await db.run('DELETE FROM auth_sessions WHERE token_hash = ?', [tokenHash]);
	cache.delete(`session:${tokenHash}`);
}

async function purgeExpiredSessions() { return db.run('DELETE FROM auth_sessions WHERE expires_at <= ?', [new Date().toISOString()]); }

module.exports = { authenticateToken, login, logout, purgeExpiredSessions, register };
