import { useMemo, useState } from 'react';

const defaultPermittedTools = ['reflection', 'clipboard', 'filesystem', 'browser', 'calendar', 'email', 'voice', 'vision', 'memory', 'automation'];

function speak(text) {
	return new Promise((resolve, reject) => {
		if (!window.speechSynthesis) return reject(new Error('Speech synthesis is unavailable.'));
		const utterance = new SpeechSynthesisUtterance(String(text || ''));
		utterance.onend = () => resolve({ spoken: true });
		utterance.onerror = () => reject(new Error('Speech synthesis failed.'));
		window.speechSynthesis.speak(utterance);
	});
}

function listen() {
	return new Promise((resolve, reject) => {
		const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
		if (!Recognition) return reject(new Error('Speech recognition is unavailable in this Electron build.'));
		const recognition = new Recognition();
		recognition.interimResults = false;
		recognition.onresult = (event) => resolve({ transcript: event.results[0][0].transcript });
		recognition.onerror = (event) => reject(new Error(`Speech recognition failed: ${event.error}`));
		recognition.start();
	});
}

async function capture(kind) {
	const stream = kind === 'capture_camera'
		? await navigator.mediaDevices.getUserMedia({ video: true, audio: false })
		: await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
	try {
		const video = document.createElement('video');
		video.srcObject = stream;
		await video.play();
		const canvas = document.createElement('canvas');
		canvas.width = video.videoWidth;
		canvas.height = video.videoHeight;
		canvas.getContext('2d').drawImage(video, 0, 0);
		return { captured: true, width: canvas.width, height: canvas.height, image: canvas.toDataURL('image/jpeg', 0.8) };
	} finally {
		stream.getTracks().forEach((track) => track.stop());
	}
}

async function executeClientAction(action) {
	if (action.type === 'voice:speak') return speak(action.payload.text);
	if (action.type === 'voice:listen') return listen();
	if (action.type === 'vision:capture_screen') return capture('capture_screen');
	if (action.type === 'vision:capture_camera') return capture('capture_camera');
	throw new Error(`Unsupported client action: ${action.type}`);
}

export default function AgentConsolePanel({ assistantName = 'Luna' }) {
	const [goal, setGoal] = useState('Find my resume in the workspace and copy the result to the clipboard.');
	const [permittedTools, setPermittedTools] = useState(defaultPermittedTools);
	const [status, setStatus] = useState('Idle');
	const [result, setResult] = useState(null);
	const [error, setError] = useState('');
	const [dryRun, setDryRun] = useState(true);

	const canRun = useMemo(() => goal.trim().length > 0, [goal]);

	function toggleTool(tool) {
		setPermittedTools((currentTools) => {
			if (currentTools.includes(tool)) {
				return currentTools.filter((entry) => entry !== tool);
			}

			return [...currentTools, tool];
		});
	}

	async function runAgent() {
		setStatus('Planning...');
		setError('');
		setResult(null);

		try {
			const response = await fetch('/api/agent/run', {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
				},
				body: JSON.stringify({
					goal,
					permittedTools,
					assistantName,
					dryRun,
				}),
			});

			if (!response.ok) {
				throw new Error(`Request failed with status ${response.status}`);
			}

			const payload = await response.json();
			if (!dryRun) {
				for (const item of payload.execution?.results || []) {
					if (item.status !== 'pending_client' || !item.result?.clientAction) continue;
					try {
						item.result.clientResult = await executeClientAction(item.result.clientAction);
						item.status = 'completed';
					} catch (clientError) {
						item.status = 'failed';
						item.error = { code: 'CLIENT_ACTION_FAILED', message: clientError.message };
					}
				}
			}
			setResult(payload);
			setStatus('Complete');
		} catch (caughtError) {
			setError(caughtError instanceof Error ? caughtError.message : 'Agent execution failed.');
			setStatus('Idle');
		}
	}

	return (
		<div className="w-full max-w-6xl overflow-hidden rounded-4xl border border-white/10 bg-slate-950/55 shadow-[0_24px_80px_rgba(2,6,23,0.45)] backdrop-blur-xl">
			<div className="border-b border-white/10 px-6 py-5 md:px-8">
				<p className="text-xs uppercase tracking-[0.4em] text-cyan-300/80">Agent System</p>
				<h2 className="mt-2 text-3xl font-semibold text-white md:text-4xl">Planner, Executor, Memory, Reflection</h2>
				<p className="mt-3 text-sm leading-7 text-slate-300">Run safe task plans through a local agent loop with tool permissions.</p>
			</div>

			<div className="grid gap-0 lg:grid-cols-[1fr_0.9fr]">
				<section className="border-b border-white/10 px-6 py-6 lg:border-b-0 lg:border-r md:px-8">
					<label className="mb-2 block text-xs uppercase tracking-[0.35em] text-slate-400">Goal</label>
					<textarea
						value={goal}
						onChange={(event) => setGoal(event.target.value)}
						rows={5}
						className="w-full rounded-[1.25rem] border border-white/10 bg-slate-950/70 px-4 py-3 text-sm leading-7 text-white outline-none transition placeholder:text-slate-500 focus:border-cyan-300/40"
						placeholder="Describe a task for Luna..."
					/>

					<div className="mt-5 rounded-[1.3rem] border border-white/10 bg-white/5 p-4">
						<p className="text-xs uppercase tracking-[0.35em] text-slate-400">Permissions</p>
						<div className="mt-4 flex flex-wrap gap-2">
							{defaultPermittedTools.map((tool) => {
								const enabled = permittedTools.includes(tool);

								return (
									<button
										key={tool}
										type="button"
										onClick={() => toggleTool(tool)}
										className={`rounded-full border px-3 py-1 text-xs uppercase tracking-[0.2em] transition ${enabled ? 'border-cyan-300/30 bg-cyan-300/15 text-cyan-100' : 'border-white/10 bg-white/5 text-slate-400'}`}
									>
										{tool}
									</button>
								);
							})}
						</div>
					</div>

					<div className="mt-5 flex flex-wrap gap-3">
						<label className="flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 text-xs uppercase tracking-[0.2em] text-slate-300">
							<input type="checkbox" checked={dryRun} onChange={(event) => setDryRun(event.target.checked)} />
							Preview only
						</label>
						<button type="button" onClick={runAgent} disabled={!canRun} className="rounded-2xl bg-cyan-300 px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-cyan-200 disabled:cursor-not-allowed disabled:opacity-50">
							Run Agent
						</button>
						<p className="text-xs uppercase tracking-[0.3em] text-slate-500">{status}</p>
					</div>
					{error ? <p className="mt-3 text-sm text-rose-200">{error}</p> : null}
				</section>

				<aside className="space-y-4 px-6 py-6 md:px-8">
					<div className="rounded-[1.4rem] border border-white/10 bg-white/5 p-4">
						<p className="text-xs uppercase tracking-[0.35em] text-slate-400">What this includes</p>
						<div className="mt-4 space-y-3 text-sm leading-7 text-slate-300">
							<p>Planner: turns the goal into a step list.</p>
							<p>Executor: runs permission-scoped desktop tools and returns client actions for vision and voice.</p>
							<p>Memory: stores plans and reflections locally.</p>
							<p>Reflection: summarizes what happened and what to improve.</p>
						</div>
					</div>

					<div className="rounded-[1.4rem] border border-white/10 bg-white/5 p-4">
						<p className="text-xs uppercase tracking-[0.35em] text-slate-400">Result</p>
						{result ? (
							<div className="mt-4 space-y-4 text-sm leading-7 text-slate-300">
								<p>Goal type: {result.plan?.goalType}</p>
								<p>Rationale: {result.plan?.rationale}</p>
								<div>
									<p className="text-xs uppercase tracking-[0.3em] text-slate-500">Steps</p>
									<div className="mt-2 space-y-2">
										{result.plan?.steps?.map((step) => (
											<div key={step.id} className="rounded-2xl border border-white/10 bg-slate-950/40 p-3 text-xs text-slate-400">
												<p className="uppercase tracking-[0.25em] text-cyan-200/70">{step.tool}</p>
												<p className="mt-2">{step.action}</p>
												<p className="mt-1 text-slate-500">{result.execution?.results?.find((item) => item.stepId === step.id)?.status || 'not run'}</p>
											</div>
										))}
									</div>
								</div>
								<div>
									<p className="text-xs uppercase tracking-[0.3em] text-slate-500">Reflection</p>
								<p className="mt-2">{result.reflection?.summary}</p>
								{result.reflection?.improvements?.map((item) => <p key={item} className="mt-2 text-amber-200/80">{item}</p>)}
								</div>
							</div>
						) : (
							<p className="mt-4 text-sm leading-7 text-slate-400">Run a goal to see the planner/executor output.</p>
						)}
					</div>
				</aside>
			</div>
		</div>
	);
}
