import type { AssistantSettings } from '../types';

export default function Settings({ value, onChange }: { value: AssistantSettings; onChange: (value: AssistantSettings) => void }) {
	function update(key: keyof AssistantSettings, next: string) { const settings = { ...value, [key]: next }; localStorage.setItem('luna:settings', JSON.stringify(settings)); onChange(settings); }
	return <section className="w-full max-w-4xl rounded-4xl border border-white/10 bg-slate-950/55 p-8">
		<p className="text-xs uppercase tracking-[.35em] text-cyan-300/80">Settings</p><h2 className="mt-4 text-4xl font-semibold">Personalize Luna</h2>
		<div className="mt-8 grid gap-4 md:grid-cols-2">{(['userName', 'assistantName', 'language', 'model'] as const).map((key) => <label key={key} className="text-xs uppercase tracking-[.25em] text-slate-400">{key}<input value={value[key]} onChange={(event) => update(key, event.target.value)} className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-950 px-4 py-3 text-sm normal-case tracking-normal text-white" /></label>)}</div>
	</section>;
}
