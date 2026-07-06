import { useEffect, useState } from 'react';
import Sidebar from './components/Sidebar';
import AgentConsolePanel from './components/pages/AgentConsolePanel';
import SetupWizard from './components/pages/SetupWizard';
import Chat from './pages/Chat';
import Home from './pages/Home';
import Memory from './pages/Memory';
import Settings from './pages/Settings';
import Voice from './pages/Voice';
import Features from './pages/Features';
import type { AppInfo, AssistantSettings, ScreenName } from './types';

const defaults: AssistantSettings = { userName: 'Niraj', assistantName: 'Luna', language: 'English', theme: 'Midnight Cyan', model: 'luna-local', responseLength: 'balanced' };

export default function App() {
	const [screen, setScreen] = useState<ScreenName>('Home');
	const [settings, setSettings] = useState<AssistantSettings>(defaults);
	const [setupComplete, setSetupComplete] = useState(false);
	const [appInfo, setAppInfo] = useState<AppInfo | null>(null);

	useEffect(() => {
		try {
			const stored = JSON.parse(localStorage.getItem('luna:settings') || 'null');
			if (stored) { setSettings({ ...defaults, ...stored }); setSetupComplete(true); }
		} catch { localStorage.removeItem('luna:settings'); }
		window.lunaDesktop?.getAppInfo().then(setAppInfo).catch(() => undefined);
	}, []);

	function completeSetup(value: AssistantSettings) {
		localStorage.setItem('luna:settings', JSON.stringify(value));
		setSettings(value); setSetupComplete(true);
	}

	if (!setupComplete) return <SetupWizard initialSettings={settings} onComplete={completeSetup} />;

	const content = screen === 'Home' ? <Home settings={settings} appInfo={appInfo} onNavigate={setScreen} />
		: screen === 'Chat' ? <Chat settings={settings} />
		: screen === 'Agent' ? <AgentConsolePanel assistantName={settings.assistantName} />
		: screen === 'Features' ? <Features />
		: screen === 'Memory' ? <Memory />
		: screen === 'Voice' ? <Voice />
		: <Settings value={settings} onChange={setSettings} />;

	return <main className="min-h-screen bg-[#07111f] text-slate-100">
		<div className="fixed inset-0 bg-[radial-gradient(circle_at_top_left,rgba(56,189,248,.18),transparent_32%),linear-gradient(135deg,#06111f,#050b14)]" />
		<div className="relative z-10 flex min-h-screen flex-col lg:flex-row"><Sidebar active={screen} onNavigate={setScreen} /><section className="flex flex-1 items-center justify-center px-5 py-8 lg:px-10">{content}</section></div>
	</main>;
}
