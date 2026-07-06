const db = require('../database');
const { badRequest } = require('../lib/errors');

function parse(value, fallback = null) { try { return JSON.parse(value); } catch { return fallback; } }

async function listSettings(userId) {
	const rows = await db.all('SELECT setting_key, value_json, updated_at FROM user_settings WHERE user_id = ? ORDER BY setting_key', [userId]);
	return Object.fromEntries(rows.map((row) => [row.setting_key, { value: parse(row.value_json), updatedAt: row.updated_at }]));
}

async function setSetting(userId, key, value) {
	const settingKey = String(key || '').trim();
	if (!/^[a-z][a-z0-9_.-]{0,79}$/i.test(settingKey)) throw badRequest('Invalid setting key.');
	const serialized = JSON.stringify(value);
	if (serialized === undefined || serialized.length > 50_000) throw badRequest('Setting value is invalid or too large.');
	const updatedAt = new Date().toISOString();
	await db.run(`INSERT INTO user_settings (user_id, setting_key, value_json, updated_at) VALUES (?, ?, ?, ?)
		ON CONFLICT(user_id, setting_key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at`, [userId, settingKey, serialized, updatedAt]);
	return { key: settingKey, value, updatedAt };
}

async function deleteSetting(userId, key) { return db.run('DELETE FROM user_settings WHERE user_id = ? AND setting_key = ?', [userId, key]); }

module.exports = { deleteSetting, listSettings, setSetting };
