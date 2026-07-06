import { useEffect, useState } from 'react';
import { api } from '../services/api';

type Feature = { id: string; status: string; description: string };

export default function Features() {
	const [features, setFeatures] = useState<Feature[]>([]);
	const [path, setPath] = useState('README.md');
	const [question, setQuestion] = useState('What is this project?');
	const [result, setResult] = useState<unknown>(null);
	const [status, setStatus] = useState('Ready');

	useEffect(() => { api.features().then((payload) => setFeatures(payload.features)).catch((error) => setStatus(error.message)); }, []);
	async function run(name: string, body: unknown) { setStatus('Running...'); try { setResult(await api.feature(name, body)); setStatus('Complete'); } catch (error) { setStatus(error instanceof Error ? error.message : 'Failed'); } }
	async function rememberClipboard() { const text = await window.lunaDesktop?.readClipboardText(); if (!text) return setStatus('Clipboard is empty'); await run('clipboard-memory', { text }); }
	async function screenshot() {
		const stream = await navigator.mediaDevices.getDisplayMedia({ video: true });
		try { const video = document.createElement('video'); video.srcObject = stream; await video.play(); const canvas = document.createElement('canvas'); canvas.width = video.videoWidth; canvas.height = video.videoHeight; canvas.getContext('2d')?.drawImage(video, 0, 0); await run('screenshot-understanding', { image: canvas.toDataURL('image/png'), prompt: question }); } finally { stream.getTracks().forEach((track) => track.stop()); }
	}

	return <section className="w-full max-w-6xl rounded-4xl border border-white/10 bg-slate-950/55 p-7">
		<p className="text-xs uppercase tracking-[.35em] text-cyan-300/80">AI Features</p><h2 className="mt-3 text-4xl font-semibold">Capability lab</h2>
		<div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{features.map((feature) => <div key={feature.id} className="rounded-2xl border border-white/10 bg-white/5 p-4"><div className="flex justify-between gap-3"><p className="font-medium text-white">{feature.id}</p><span className="text-xs uppercase text-emerald-300">{feature.status}</span></div><p className="mt-2 text-sm leading-6 text-slate-400">{feature.description}</p></div>)}</div>
		<div className="mt-6 grid gap-3 md:grid-cols-2"><input value={path} onChange={(event) => setPath(event.target.value)} className="rounded-2xl border border-white/10 bg-slate-950 px-4 py-3" placeholder="Workspace file path" /><input value={question} onChange={(event) => setQuestion(event.target.value)} className="rounded-2xl border border-white/10 bg-slate-950 px-4 py-3" placeholder="Question or task" /></div>
		<div className="mt-4 flex flex-wrap gap-2"><button onClick={() => run(path.toLowerCase().endsWith('.pdf') ? 'pdf-qa' : 'file-analysis', { path, question })} className="rounded-2xl bg-cyan-300 px-4 py-2 text-sm font-semibold text-slate-950">Analyze file</button><button onClick={() => run('code-assistant', { path, task: question })} className="rounded-2xl border border-white/10 px-4 py-2 text-sm">Analyze code</button><button onClick={() => run('desktop-search', { query: question })} className="rounded-2xl border border-white/10 px-4 py-2 text-sm">Desktop search</button><button onClick={screenshot} className="rounded-2xl border border-white/10 px-4 py-2 text-sm">Capture screen</button><button onClick={rememberClipboard} className="rounded-2xl border border-white/10 px-4 py-2 text-sm">Remember clipboard</button></div>
		<p className="mt-4 text-sm text-slate-400">{status}</p>{result ? <pre className="mt-4 max-h-80 overflow-auto rounded-2xl bg-black/30 p-4 text-xs text-slate-300">{JSON.stringify(result, null, 2)}</pre> : null}
	</section>;
}
