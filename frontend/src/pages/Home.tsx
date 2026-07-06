import type { AppInfo, AssistantSettings, ScreenName } from '../types';

export default function Home({ settings, appInfo, onNavigate }: { settings: AssistantSettings; appInfo: AppInfo | null; onNavigate: (screen: ScreenName) => void }) {
	return <div className="grid w-full max-w-6xl gap-6 lg:grid-cols-[1.2fr_.8fr]">
		<section className="rounded-4xl border border-white/10 bg-white/5 p-8 backdrop-blur-2xl md:p-12">
			<p className="text-xs uppercase tracking-[.4em] text-cyan-300/80">Personal dashboard</p>
			<h2 className="mt-4 text-5xl font-semibold">Welcome back, {settings.userName}.</h2>
			<p className="mt-5 max-w-2xl leading-8 text-slate-300">{settings.assistantName} is ready with agents, memory, voice, retrieval, and desktop tools.</p>
			<div className="mt-8 flex gap-3"><button onClick={() => onNavigate('Chat')} className="rounded-2xl bg-cyan-300 px-5 py-3 font-semibold text-slate-950">Open Chat</button><button onClick={() => onNavigate('Memory')} className="rounded-2xl border border-white/12 px-5 py-3">Memory</button></div>
		</section>
		<aside className="rounded-4xl border border-white/10 bg-slate-950/55 p-6"><p className="text-xs uppercase tracking-[.35em] text-slate-400">Runtime</p><p className="mt-4 text-slate-300">{appInfo ? `${appInfo.name} ${appInfo.version}` : 'Web preview'}</p><p className="mt-2 text-slate-400">{settings.model} · {settings.responseLength}</p></aside>
	</div>;
}
