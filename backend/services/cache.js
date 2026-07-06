const config = require('../config');

class TtlCache {
	constructor({ ttlMs = config.cacheTtlMs, maxEntries = 500 } = {}) {
		this.ttlMs = ttlMs;
		this.maxEntries = maxEntries;
		this.entries = new Map();
	}
	get(key) {
		const entry = this.entries.get(key);
		if (!entry) return undefined;
		if (entry.expiresAt <= Date.now()) { this.entries.delete(key); return undefined; }
		return entry.value;
	}
	set(key, value, ttlMs = this.ttlMs) {
		if (this.entries.size >= this.maxEntries) this.entries.delete(this.entries.keys().next().value);
		this.entries.set(key, { value, expiresAt: Date.now() + ttlMs });
		return value;
	}
	delete(key) { return this.entries.delete(key); }
	clear() { this.entries.clear(); }
	async remember(key, producer, ttlMs = this.ttlMs) {
		const cached = this.get(key);
		if (cached !== undefined) return cached;
		return this.set(key, await producer(), ttlMs);
	}
}

module.exports = { TtlCache, cache: new TtlCache() };
