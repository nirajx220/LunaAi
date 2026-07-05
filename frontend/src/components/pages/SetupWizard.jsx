import { useState } from 'react';

const defaultSettings = {
	userName: 'Niraj',
	assistantName: 'Luna',
	language: 'English',
	theme: 'Midnight Cyan',
	model: 'luna-local',
	responseLength: 'balanced',
};

export default function SetupWizard({ initialSettings, onComplete }) {
	const [settings, setSettings] = useState({ ...defaultSettings, ...initialSettings });

	function updateSetting(name, value) {
		setSettings((currentSettings) => ({
			...currentSettings,
			[name]: value,
		}));
	}

	function handleSubmit(event) {
		event.preventDefault();
		onComplete(settings);
	}

	return (
		<div className="min-h-screen bg-[#06111f] px-5 py-6 text-slate-100">
			<div className="mx-auto grid min-h-[calc(100vh-3rem)] w-full max-w-7xl gap-6 lg:grid-cols-[1.1fr_0.9fr]">
				<section className="relative overflow-hidden rounded-[2rem] border border-white/10 bg-white/5 p-8 shadow-[0_24px_80px_rgba(2,6,23,0.5)] backdrop-blur-2xl md:p-12">
					<div className="absolute -right-20 top-8 h-64 w-64 rounded-full bg-cyan-400/20 blur-3xl" />
					<div className="absolute bottom-0 left-0 h-56 w-56 rounded-full bg-blue-500/20 blur-3xl" />
					<div className="relative">
						<p className="text-xs uppercase tracking-[0.45em] text-cyan-300/80">Welcome to Luna</p>
						<h1 className="mt-4 max-w-2xl text-5xl font-semibold tracking-tight text-white md:text-7xl">
							Your local AI assistant for conversation, memory, and desktop tasks.
						</h1>
						<p className="mt-6 max-w-2xl text-base leading-8 text-slate-300 md:text-lg">
							Luna is built to run on your machine first. Set it up once, then use it for chat, recall, privacy-aware memory,
							and practical desktop automation.
						</p>

						<div className="mt-10 grid gap-4 md:grid-cols-2">
							<div className="rounded-[1.5rem] border border-white/10 bg-slate-950/50 p-5">
								<p className="text-xs uppercase tracking-[0.35em] text-slate-400">Local first</p>
								<p className="mt-3 text-sm leading-7 text-slate-300">Designed to keep inference, memory, and task execution on-device whenever possible.</p>
							</div>
							<div className="rounded-[1.5rem] border border-white/10 bg-slate-950/50 p-5">
								<p className="text-xs uppercase tracking-[0.35em] text-slate-400">Privacy controls</p>
								<p className="mt-3 text-sm leading-7 text-slate-300">Stored memories are reviewable and removable from inside the app.</p>
							</div>
							<div className="rounded-[1.5rem] border border-white/10 bg-slate-950/50 p-5">
								<p className="text-xs uppercase tracking-[0.35em] text-slate-400">Task assistant</p>
								<p className="mt-3 text-sm leading-7 text-slate-300">The prototype is ready to grow into notes, file search, reminders, and launcher actions.</p>
							</div>
							<div className="rounded-[1.5rem] border border-white/10 bg-slate-950/50 p-5">
								<p className="text-xs uppercase tracking-[0.35em] text-slate-400">Streaming</p>
								<p className="mt-3 text-sm leading-7 text-slate-300">Responses stream from the backend so Luna feels fast and responsive.</p>
							</div>
						</div>
					</div>
				</section>

				<section className="rounded-[2rem] border border-white/10 bg-slate-950/60 p-6 shadow-[0_24px_80px_rgba(2,6,23,0.4)] backdrop-blur-2xl md:p-8">
					<p className="text-xs uppercase tracking-[0.4em] text-cyan-300/80">Initial setup</p>
					<h2 className="mt-3 text-3xl font-semibold text-white">Personalize Luna</h2>
					<p className="mt-3 text-sm leading-7 text-slate-300">Choose the name, language, and local model profile you want Luna to use first.</p>

					<form onSubmit={handleSubmit} className="mt-8 space-y-5">
						<div>
							<label className="mb-2 block text-xs uppercase tracking-[0.35em] text-slate-400">Your name</label>
							<input
								value={settings.userName}
								onChange={(event) => updateSetting('userName', event.target.value)}
								className="w-full rounded-[1.2rem] border border-white/10 bg-slate-950/70 px-4 py-3 text-sm text-white outline-none transition focus:border-cyan-300/40"
							/>
						</div>
						<div>
							<label className="mb-2 block text-xs uppercase tracking-[0.35em] text-slate-400">Assistant name</label>
							<input
								value={settings.assistantName}
								onChange={(event) => updateSetting('assistantName', event.target.value)}
								className="w-full rounded-[1.2rem] border border-white/10 bg-slate-950/70 px-4 py-3 text-sm text-white outline-none transition focus:border-cyan-300/40"
							/>
						</div>
						<div className="grid gap-4 md:grid-cols-2">
							<div>
								<label className="mb-2 block text-xs uppercase tracking-[0.35em] text-slate-400">Preferred language</label>
								<select
									value={settings.language}
									onChange={(event) => updateSetting('language', event.target.value)}
									className="w-full rounded-[1.2rem] border border-white/10 bg-slate-950/70 px-4 py-3 text-sm text-white outline-none transition focus:border-cyan-300/40"
								>
									<option>English</option>
									<option>Spanish</option>
									<option>French</option>
									<option>German</option>
									<option>Hindi</option>
								</select>
							</div>
							<div>
								<label className="mb-2 block text-xs uppercase tracking-[0.35em] text-slate-400">Theme</label>
								<select
									value={settings.theme}
									onChange={(event) => updateSetting('theme', event.target.value)}
									className="w-full rounded-[1.2rem] border border-white/10 bg-slate-950/70 px-4 py-3 text-sm text-white outline-none transition focus:border-cyan-300/40"
								>
									<option>Midnight Cyan</option>
									<option>Slate Aurora</option>
									<option>Graphite Glow</option>
								</select>
							</div>
						</div>
						<div className="grid gap-4 md:grid-cols-2">
							<div>
								<label className="mb-2 block text-xs uppercase tracking-[0.35em] text-slate-400">Local model profile</label>
								<select
									value={settings.model}
									onChange={(event) => updateSetting('model', event.target.value)}
									className="w-full rounded-[1.2rem] border border-white/10 bg-slate-950/70 px-4 py-3 text-sm text-white outline-none transition focus:border-cyan-300/40"
								>
									<option value="luna-local">Local fallback</option>
									<option value="ollama">Ollama</option>
									<option value="lm-studio">LM Studio</option>
									<option value="localai">LocalAI</option>
								</select>
							</div>
							<div>
								<label className="mb-2 block text-xs uppercase tracking-[0.35em] text-slate-400">Response style</label>
								<select
									value={settings.responseLength}
									onChange={(event) => updateSetting('responseLength', event.target.value)}
									className="w-full rounded-[1.2rem] border border-white/10 bg-slate-950/70 px-4 py-3 text-sm text-white outline-none transition focus:border-cyan-300/40"
								>
									<option value="short">Short</option>
									<option value="balanced">Balanced</option>
									<option value="detailed">Detailed</option>
								</select>
							</div>
						</div>
						<div className="rounded-[1.3rem] border border-cyan-300/15 bg-cyan-300/8 p-4 text-sm leading-7 text-slate-300">
							<p className="text-xs uppercase tracking-[0.35em] text-cyan-200/70">What happens next</p>
							<p className="mt-3">Your selections are stored locally, used in chat prompts, and can be edited later from Settings.</p>
						</div>
						<button type="submit" className="w-full rounded-2xl bg-cyan-300 px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-cyan-200">
							Start Luna
						</button>
					</form>
				</section>
			</div>
		</div>
	);
}
