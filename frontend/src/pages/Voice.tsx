import { useState } from 'react';

export default function Voice() {
	const [text, setText] = useState('Hello, I am Luna.');
	const [status, setStatus] = useState('Ready');
	function speak() { speechSynthesis.cancel(); const utterance = new SpeechSynthesisUtterance(text); utterance.onend = () => setStatus('Complete'); speechSynthesis.speak(utterance); setStatus('Speaking'); }
	function listen() {
		const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
		if (!Recognition) return setStatus('Speech recognition unavailable');
		const recognition = new Recognition(); recognition.onresult = (event: any) => { setText(event.results[0][0].transcript); setStatus('Captured'); }; recognition.onerror = () => setStatus('Microphone error'); recognition.start(); setStatus('Listening');
	}
	return <section className="w-full max-w-4xl rounded-4xl border border-white/10 bg-slate-950/55 p-8"><p className="text-xs uppercase tracking-[.35em] text-cyan-300/80">Voice</p><h2 className="mt-4 text-4xl font-semibold">Speak and listen</h2><textarea value={text} onChange={(event) => setText(event.target.value)} className="mt-8 w-full rounded-2xl border border-white/10 bg-slate-950 p-4" rows={5} /><div className="mt-4 flex gap-3"><button onClick={speak} className="rounded-2xl bg-cyan-300 px-5 py-3 text-slate-950">Speak</button><button onClick={listen} className="rounded-2xl border border-white/10 px-5 py-3">Listen</button></div><p className="mt-4 text-sm text-slate-400">{status}</p></section>;
}
