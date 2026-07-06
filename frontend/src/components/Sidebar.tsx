import type { ScreenName } from '../types';

const screens: { name: ScreenName; label: string }[] = [
	{ name: 'Home', label: 'Home' }, { name: 'Chat', label: 'AI Chat' }, { name: 'Agent', label: 'Agent System' },
	{ name: 'Features', label: 'AI Features' }, { name: 'Memory', label: 'Memory' }, { name: 'Voice', label: 'Voice' }, { name: 'Settings', label: 'Settings' },
];

export default function Sidebar({ active, onNavigate }: { active: ScreenName; onNavigate: (screen: ScreenName) => void }) {
	return (
		<aside className="border-b border-white/8 bg-slate-950/40 px-5 py-4 backdrop-blur-xl lg:w-72 lg:border-b-0 lg:border-r">
			<div className="mb-7"><p className="text-xs uppercase tracking-[0.35em] text-cyan-300/80">Luna</p><h1 className="mt-2 text-xl font-semibold">Desktop Assistant</h1></div>
			<nav className="flex gap-2 overflow-x-auto lg:flex-col">
				{screens.map((screen) => <button key={screen.name} type="button" onClick={() => onNavigate(screen.name)} className={`rounded-2xl border px-4 py-3 text-left text-sm transition ${active === screen.name ? 'border-cyan-300/35 bg-cyan-300/12 text-white' : 'border-white/8 bg-white/3 text-slate-300 hover:bg-white/6'}`}>{screen.label}</button>)}
			</nav>
		</aside>
	);
}
