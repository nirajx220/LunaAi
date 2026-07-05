import { useEffect, useState } from 'react';

async function fetchMemorySessions() {
	const response = await fetch('/api/ai/memory');

	if (!response.ok) {
		throw new Error(`Request failed with status ${response.status}`);
	}

	return response.json();
}

export default function MemoryDashboardPanel() {
	const [sessions, setSessions] = useState([]);
	const [status, setStatus] = useState('Loading memory...');
	const [error, setError] = useState('');

	async function loadSessions() {
		setStatus('Loading memory...');
		setError('');

		try {
			const result = await fetchMemorySessions();
			setSessions(result.sessions || []);
			setStatus(result.sessions?.length ? 'Memory ready' : 'No memories yet');
		} catch (caughtError) {
			setError(caughtError instanceof Error ? caughtError.message : 'Failed to load memory.');
			setStatus('Idle');
		}
	}

	useEffect(() => {
		loadSessions();
	}, []);

	async function deleteSession(sessionId) {
		await fetch(`/api/ai/memory/${sessionId}`, { method: 'DELETE' });
		await loadSessions();
	}

	async function clearAll() {
		await fetch('/api/ai/memory', { method: 'DELETE' });
		await loadSessions();
	}

	const totalTurns = sessions.reduce((count, session) => count + (session.turns?.length || 0), 0);

	return (
		<div className="w-full max-w-6xl overflow-hidden rounded-[2rem] border border-white/10 bg-slate-950/55 shadow-[0_24px_80px_rgba(2,6,23,0.45)] backdrop-blur-xl">
			<div className="border-b border-white/10 px-6 py-5 md:px-8">
				<div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
					<div>
						<p className="text-xs uppercase tracking-[0.4em] text-cyan-300/80">Privacy Dashboard</p>
						<h2 className="mt-2 text-3xl font-semibold text-white md:text-4xl">Stored memories</h2>
					</div>
					<div className="flex flex-wrap gap-2 text-xs uppercase tracking-[0.3em] text-slate-400">
						<span className="rounded-full border border-white/10 bg-white/5 px-3 py-1">{sessions.length} conversations</span>
						<span className="rounded-full border border-white/10 bg-white/5 px-3 py-1">{totalTurns} turns</span>
					</div>
				</div>
			</div>

			<div className="grid gap-0 lg:grid-cols-[0.8fr_1.2fr]">
				<aside className="border-b border-white/10 px-6 py-6 lg:border-b-0 lg:border-r md:px-8">
					<div className="rounded-[1.4rem] border border-white/10 bg-white/5 p-4">
						<p className="text-xs uppercase tracking-[0.35em] text-slate-400">Status</p>
						<p className="mt-3 text-sm leading-7 text-slate-300">{status}</p>
						<p className="mt-3 text-sm leading-7 text-slate-400">Review what Luna has retained, then remove anything you do not want stored locally.</p>
						<div className="mt-4 flex flex-wrap gap-2">
							<button type="button" onClick={loadSessions} className="rounded-2xl bg-cyan-300 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-cyan-200">Refresh</button>
							<button type="button" onClick={clearAll} className="rounded-2xl border border-rose-300/20 bg-rose-500/10 px-4 py-2 text-xs font-semibold text-rose-100 transition hover:bg-rose-500/20">Clear all</button>
						</div>
					</div>
					{error ? <p className="mt-4 text-sm text-rose-200">{error}</p> : null}
				</aside>

				<section className="space-y-4 px-6 py-6 md:px-8">
					{sessions.length ? sessions.map((session) => (
						<div key={session.sessionId} className="rounded-[1.4rem] border border-white/10 bg-white/5 p-4 md:p-5">
							<div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
								<div>
									<p className="text-xs uppercase tracking-[0.35em] text-cyan-200/70">Session {session.sessionId}</p>
									<p className="mt-2 text-sm leading-7 text-slate-300">Last updated: {session.updatedAt ? new Date(session.updatedAt).toLocaleString() : 'Unknown'}</p>
									<p className="mt-1 text-sm leading-7 text-slate-400">{session.turns?.length || 0} stored turns</p>
									{session.lastTurn ? <p className="mt-3 text-sm leading-7 text-slate-200">Latest user message: {session.lastTurn}</p> : null}
								</div>
								<button type="button" onClick={() => deleteSession(session.sessionId)} className="rounded-2xl border border-white/10 bg-slate-950/60 px-4 py-2 text-xs font-semibold text-white transition hover:bg-white/10">Delete</button>
							</div>
							{session.metadata ? (
								<div className="mt-4 grid gap-3 md:grid-cols-2">
									<div className="rounded-2xl border border-white/10 bg-slate-950/40 p-3 text-xs leading-6 text-slate-400">
										<p className="uppercase tracking-[0.25em] text-slate-500">Focus</p>
										<p className="mt-2 text-slate-200">{session.metadata.focus || 'unknown'}</p>
									</div>
									<div className="rounded-2xl border border-white/10 bg-slate-950/40 p-3 text-xs leading-6 text-slate-400">
										<p className="uppercase tracking-[0.25em] text-slate-500">Assistant</p>
										<p className="mt-2 text-slate-200">{session.metadata.assistantName || 'Luna'}</p>
									</div>
								</div>
							) : null}
						</div>
					)) : (
						<div className="rounded-[1.4rem] border border-dashed border-white/10 bg-white/5 p-6 text-sm leading-7 text-slate-400">
							No stored memories yet. Ask a few questions in AI Chat and Luna will start remembering the conversation locally.
						</div>
					)}
				</section>
			</div>
		</div>
	);
}
