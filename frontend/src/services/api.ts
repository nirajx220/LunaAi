type RequestOptions = RequestInit & { token?: string };

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
	const headers = new Headers(options.headers);
	if (options.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
	if (options.token) headers.set('Authorization', `Bearer ${options.token}`);
	const response = await fetch(`/api${path}`, { ...options, headers });
	if (!response.ok) {
		const payload = await response.json().catch(() => null);
		throw new Error(payload?.error?.message || `Request failed with status ${response.status}`);
	}
	if (response.status === 204) return undefined as T;
	return response.json();
}

export const api = {
	health: () => request<{ ok: boolean }>('/health'),
	chat: (body: unknown) => request('/ai/chat', { method: 'POST', body: JSON.stringify(body) }),
	memory: () => request<{ sessions: unknown[] }>('/ai/memory'),
	promptHistory: () => request<{ prompts: unknown[] }>('/ai/prompt-history'),
	runAgent: (body: unknown) => request('/agent/run', { method: 'POST', body: JSON.stringify(body) }),
	login: (email: string, password: string) => request('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
	settings: (token: string) => request('/settings', { token }),
	setSetting: (token: string, key: string, value: unknown) => request(`/settings/${encodeURIComponent(key)}`, { method: 'PUT', token, body: JSON.stringify({ value }) }),
	features: () => request<{ features: { id: string; status: string; description: string }[] }>('/features'),
	feature: <T>(name: string, body: unknown) => request<T>(`/features/${name}`, { method: 'POST', body: JSON.stringify(body) }),
};
