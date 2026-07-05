import { useEffect, useMemo, useState } from 'react';
import AIChatPanel from './components/pages/AIChatPanel';
import AgentConsolePanel from './components/pages/AgentConsolePanel';
import MemoryDashboardPanel from './components/pages/MemoryDashboardPanel';
import SetupWizard from './components/pages/SetupWizard';

const screens = [
  'Splash',
  'Home',
  'Sidebar',
  'AI Chat',
  'Agent System',
  'Settings',
  'Memory',
  'Voice',
  'Logs',
  'Prompt History',
  'Notification Panel',
  'Widgets',
  'Productivity Panel',
  'Desktop Overlay',
];

export default function App() {
  const [activeScreen, setActiveScreen] = useState('Splash');
  const [appInfo, setAppInfo] = useState(null);
  const [clipboardText, setClipboardText] = useState('');
  const [writeStatus, setWriteStatus] = useState('Idle');
  const [setupComplete, setSetupComplete] = useState(false);
  const [assistantSettings, setAssistantSettings] = useState({
    userName: 'Niraj',
    assistantName: 'Luna',
    language: 'English',
    theme: 'Midnight Cyan',
    model: 'luna-local',
    responseLength: 'balanced',
  });

  const screenIndex = useMemo(() => screens.indexOf(activeScreen), [activeScreen]);

  useEffect(() => {
    let cancelled = false;

    try {
      const storedSettings = JSON.parse(window.localStorage.getItem('luna:settings') || 'null');

      if (storedSettings) {
        setAssistantSettings((currentSettings) => ({ ...currentSettings, ...storedSettings }));
        setSetupComplete(true);
      }
    } catch (_error) {
      // Ignore malformed local settings.
    }

    async function loadDesktopInfo() {
      if (!window.lunaDesktop) {
        return;
      }

      const info = await window.lunaDesktop.getAppInfo();

      if (!cancelled) {
        setAppInfo(info);
      }
    }

    loadDesktopInfo();

    return () => {
      cancelled = true;
    };
  }, []);

  function persistSettings(nextSettings) {
    setAssistantSettings(nextSettings);
    window.localStorage.setItem('luna:settings', JSON.stringify(nextSettings));
    setSetupComplete(true);
    setActiveScreen('Home');
  }

  async function refreshClipboard() {
    if (!window.lunaDesktop) {
      return;
    }

    const text = await window.lunaDesktop.readClipboardText();
    setClipboardText(text);
  }

  async function copyRoadmap() {
    if (!window.lunaDesktop) {
      return;
    }

    setWriteStatus('Writing...');
    await window.lunaDesktop.writeClipboardText('Luna desktop shell: Splash, Home, Sidebar, AI Chat, Settings, Memory, Voice, Logs, Prompt History, Notification Panel, Widgets, Productivity Panel, Desktop Overlay');
    setWriteStatus('Copied roadmap text');
    await refreshClipboard();
  }

  if (!setupComplete) {
    return <SetupWizard initialSettings={assistantSettings} onComplete={persistSettings} />;
  }

  function renderScreen() {
    if (activeScreen === 'Splash') {
      return (
        <div className="relative w-full max-w-6xl overflow-hidden rounded-4xl border border-white/10 bg-white/5 p-8 shadow-[0_24px_80px_rgba(2,6,23,0.55)] backdrop-blur-2xl md:p-12">
          <div className="absolute -right-24 -top-24 h-64 w-64 rounded-full bg-cyan-400/25 blur-3xl" />
          <div className="absolute -bottom-20 left-16 h-56 w-56 rounded-full bg-blue-500/20 blur-3xl" />

          <div className="relative grid gap-10 lg:grid-cols-[1.35fr_0.9fr] lg:items-center">
            <div>
              <p className="mb-4 text-sm uppercase tracking-[0.4em] text-cyan-300/80">Launch Sequence</p>
              <h2 className="max-w-2xl text-5xl font-semibold tracking-tight text-white md:text-7xl">
                Build Luna one screen at a time.
              </h2>
              <p className="mt-6 max-w-2xl text-base leading-8 text-slate-300 md:text-lg">
                The first screen is a cinematic splash page with a shell ready for Home, AI Chat, Memory, Voice, Logs,
                and every other panel in your roadmap.
              </p>

              <div className="mt-8 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => setActiveScreen('Home')}
                  className="rounded-2xl bg-cyan-300 px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-cyan-200"
                >
                  Enter Home
                </button>
                <button
                  type="button"
                  onClick={() => setActiveScreen('AI Chat')}
                  className="rounded-2xl border border-white/12 bg-white/6 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
                >
                  Preview Next Screen
                </button>
              </div>
            </div>

            <div className="grid gap-4 rounded-3xl border border-white/10 bg-slate-950/55 p-5">
              <div className="rounded-2xl border border-white/8 bg-white/5 p-4">
                <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Current Screen</p>
                <p className="mt-2 text-2xl font-semibold text-white">Splash</p>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="rounded-2xl border border-white/8 bg-white/5 p-4">
                  <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Status</p>
                  <p className="mt-2 text-lg font-medium text-emerald-300">Ready</p>
                </div>
                <div className="rounded-2xl border border-white/8 bg-white/5 p-4">
                  <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Mode</p>
                  <p className="mt-2 text-lg font-medium text-cyan-200">Desktop UI</p>
                </div>
              </div>
              <div className="rounded-2xl border border-white/8 bg-white/5 p-4">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Electron Bridge</p>
                  <button
                    type="button"
                    onClick={refreshClipboard}
                    className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-slate-200 transition hover:bg-white/10"
                  >
                    Refresh Clipboard
                  </button>
                </div>
                <p className="mt-3 text-sm text-slate-300">
                  {appInfo ? `${appInfo.name} ${appInfo.version} on ${appInfo.platform}/${appInfo.arch}` : 'Desktop bridge loading...'}
                </p>
                <p className="mt-3 line-clamp-2 text-sm leading-6 text-slate-400">Clipboard: {clipboardText || 'No text detected'}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={copyRoadmap}
                    className="rounded-2xl bg-cyan-300 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-cyan-200"
                  >
                    Copy Roadmap Text
                  </button>
                  <button
                    type="button"
                    onClick={() => window.lunaDesktop?.minimizeWindow()}
                    className="rounded-2xl border border-white/12 bg-white/6 px-4 py-2 text-xs font-semibold text-white transition hover:bg-white/10"
                  >
                    Minimize Window
                  </button>
                  <button
                    type="button"
                    onClick={() => window.lunaDesktop?.toggleMaximizeWindow()}
                    className="rounded-2xl border border-white/12 bg-white/6 px-4 py-2 text-xs font-semibold text-white transition hover:bg-white/10"
                  >
                    Toggle Maximize
                  </button>
                  <button
                    type="button"
                    onClick={() => window.lunaDesktop?.closeWindow()}
                    className="rounded-2xl border border-rose-300/20 bg-rose-500/10 px-4 py-2 text-xs font-semibold text-rose-100 transition hover:bg-rose-500/20"
                  >
                    Close Window
                  </button>
                </div>
                <p className="mt-3 text-xs uppercase tracking-[0.3em] text-slate-500">{writeStatus}</p>
              </div>
              <div className="rounded-2xl border border-cyan-300/15 bg-cyan-300/8 p-4">
                <p className="text-xs uppercase tracking-[0.3em] text-cyan-200/70">Roadmap</p>
                <p className="mt-2 text-sm leading-7 text-slate-300">
                  Splash first. Home next. Then Sidebar, AI Chat, Settings, Memory, Voice, Logs, Prompt History,
                  Notification Panel, Widgets, Productivity Panel, and Desktop Overlay.
                </p>
              </div>
            </div>
          </div>
        </div>
      );
    }

    if (activeScreen === 'AI Chat') {
      return (
        <AIChatPanel
          assistantName={assistantSettings.assistantName}
          modelName={assistantSettings.model}
          responseLength={assistantSettings.responseLength}
        />
      );
    }

    if (activeScreen === 'Agent System') {
      return <AgentConsolePanel assistantName={assistantSettings.assistantName} />;
    }

    if (activeScreen === 'Memory') {
      return <MemoryDashboardPanel />;
    }

    if (activeScreen === 'Settings') {
      return (
        <div className="w-full max-w-6xl overflow-hidden rounded-4xl border border-white/10 bg-slate-950/55 p-8 shadow-[0_24px_80px_rgba(2,6,23,0.45)] backdrop-blur-xl md:p-12">
          <p className="text-xs uppercase tracking-[0.35em] text-cyan-300/80">Personalization</p>
          <h2 className="mt-4 text-4xl font-semibold text-white md:text-6xl">Assistant settings</h2>
          <p className="mt-5 max-w-2xl text-base leading-8 text-slate-300 md:text-lg">
            Your current setup is stored locally and controls the identity and response style used in chat.
          </p>

          <div className="mt-8 grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <p className="text-xs uppercase tracking-[0.35em] text-slate-400">User</p>
              <p className="mt-2 text-lg text-white">{assistantSettings.userName}</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <p className="text-xs uppercase tracking-[0.35em] text-slate-400">Assistant</p>
              <p className="mt-2 text-lg text-white">{assistantSettings.assistantName}</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <p className="text-xs uppercase tracking-[0.35em] text-slate-400">Language</p>
              <p className="mt-2 text-lg text-white">{assistantSettings.language}</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <p className="text-xs uppercase tracking-[0.35em] text-slate-400">Model profile</p>
              <p className="mt-2 text-lg text-white">{assistantSettings.model}</p>
            </div>
          </div>

          <div className="mt-8 rounded-[1.4rem] border border-white/10 bg-white/5 p-4">
            <p className="text-xs uppercase tracking-[0.35em] text-slate-400">Edit later</p>
            <p className="mt-3 text-sm leading-7 text-slate-300">Reopen setup to change these values later, or reset local storage if you want a fresh first-run experience.</p>
            <div className="mt-4 flex flex-wrap gap-3">
              <button type="button" onClick={() => setSetupComplete(false)} className="rounded-2xl bg-cyan-300 px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-cyan-200">
                Reopen setup
              </button>
              <button
                type="button"
                onClick={() => setActiveScreen('Home')}
                className="rounded-2xl border border-white/12 bg-white/6 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
              >
                Back to Home
              </button>
            </div>
          </div>
        </div>
      );
    }

    if (activeScreen === 'Home') {
      return (
        <div className="mx-auto grid w-full max-w-7xl gap-6 lg:grid-cols-[1.2fr_0.8fr]">
          <div className="relative overflow-hidden rounded-4xl border border-white/10 bg-white/5 p-8 shadow-[0_24px_80px_rgba(2,6,23,0.55)] backdrop-blur-2xl md:p-12">
            <div className="absolute -right-24 -top-24 h-64 w-64 rounded-full bg-cyan-400/20 blur-3xl" />
            <div className="relative">
              <p className="text-xs uppercase tracking-[0.4em] text-cyan-300/80">Personal dashboard</p>
              <h2 className="mt-4 text-5xl font-semibold tracking-tight text-white md:text-6xl">Welcome back, {assistantSettings.userName}.</h2>
              <p className="mt-5 max-w-2xl text-base leading-8 text-slate-300 md:text-lg">
                {assistantSettings.assistantName} is ready with local memory, streamed chat, retrieval, and desktop controls.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <button type="button" onClick={() => setActiveScreen('AI Chat')} className="rounded-2xl bg-cyan-300 px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-cyan-200">
                  Open AI Chat
                </button>
                <button type="button" onClick={() => setActiveScreen('Memory')} className="rounded-2xl border border-white/12 bg-white/6 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10">
                  Review Memory
                </button>
                <button type="button" onClick={() => setActiveScreen('Settings')} className="rounded-2xl border border-white/12 bg-white/6 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10">
                  Settings
                </button>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div className="rounded-4xl border border-white/10 bg-slate-950/55 p-6 shadow-[0_24px_80px_rgba(2,6,23,0.45)] backdrop-blur-xl">
              <p className="text-xs uppercase tracking-[0.35em] text-slate-400">Current profile</p>
              <div className="mt-4 space-y-3 text-sm leading-7 text-slate-300">
                <p>Assistant: {assistantSettings.assistantName}</p>
                <p>Model profile: {assistantSettings.model}</p>
                <p>Response style: {assistantSettings.responseLength}</p>
                <p>Theme: {assistantSettings.theme}</p>
              </div>
            </div>
            <div className="rounded-4xl border border-white/10 bg-slate-950/55 p-6 shadow-[0_24px_80px_rgba(2,6,23,0.45)] backdrop-blur-xl">
              <p className="text-xs uppercase tracking-[0.35em] text-slate-400">Desktop controls</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" onClick={() => setActiveScreen('AI Chat')} className="rounded-2xl border border-white/12 bg-white/6 px-4 py-2 text-xs font-semibold text-white transition hover:bg-white/10">
                  Ask Luna
                </button>
                <button type="button" onClick={refreshClipboard} className="rounded-2xl border border-white/12 bg-white/6 px-4 py-2 text-xs font-semibold text-white transition hover:bg-white/10">
                  Refresh clipboard
                </button>
              </div>
              <p className="mt-4 text-xs uppercase tracking-[0.3em] text-slate-500">{writeStatus}</p>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="w-full max-w-5xl rounded-4xl border border-white/10 bg-slate-950/50 p-8 shadow-[0_24px_80px_rgba(2,6,23,0.45)] backdrop-blur-xl md:p-12">
        <p className="text-sm uppercase tracking-[0.35em] text-cyan-300/80">Coming Next</p>
        <h2 className="mt-4 text-4xl font-semibold text-white md:text-6xl">{activeScreen}</h2>
        <p className="mt-5 max-w-2xl text-base leading-8 text-slate-300 md:text-lg">
          This screen is reserved for the next pass. The shell is already wired, so each screen can be developed one at a time without changing the app structure.
        </p>

        <div className="mt-8 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => setActiveScreen('Splash')}
            className="rounded-2xl bg-cyan-300 px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-cyan-200"
          >
            Back to Splash
          </button>
          <button
            type="button"
            onClick={() => setActiveScreen('Splash')}
            className="rounded-2xl border border-white/12 bg-white/6 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
          >
            Continue with Splash
          </button>
        </div>
      </div>
    );
  }

  return (
    <main className="min-h-screen overflow-hidden bg-[#07111f] text-slate-100">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(56,189,248,0.22),transparent_32%),radial-gradient(circle_at_bottom_right,rgba(14,165,233,0.18),transparent_28%),linear-gradient(135deg,#06111f_0%,#0a1628_45%,#050b14_100%)]" />
      <div className="absolute inset-0 bg-[linear-gradient(rgba(148,163,184,0.08)_1px,transparent_1px),linear-gradient(90deg,rgba(148,163,184,0.08)_1px,transparent_1px)] bg-size-[48px_48px] opacity-30" />

      <div className="relative z-10 flex min-h-screen flex-col lg:flex-row">
        <aside className="border-b border-white/8 bg-slate-950/40 px-5 py-4 backdrop-blur-xl lg:w-80 lg:border-b-0 lg:border-r">
          <div className="flex items-center justify-between gap-3 lg:mb-8">
            <div>
              <p className="text-xs uppercase tracking-[0.35em] text-cyan-300/80">Luna</p>
              <h1 className="mt-2 text-xl font-semibold text-white">UI Studio</h1>
            </div>
            <div className="rounded-full border border-cyan-300/30 bg-cyan-300/10 px-3 py-1 text-xs text-cyan-200">
              Screen {screenIndex + 1}/{screens.length}
            </div>
          </div>

          <nav className="flex gap-2 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible lg:pb-0">
            {screens.map((screen) => {
              const isActive = screen === activeScreen;

              return (
                <button
                  key={screen}
                  type="button"
                  onClick={() => setActiveScreen(screen)}
                  className={`whitespace-nowrap rounded-2xl border px-4 py-3 text-left text-sm transition ${
                    isActive
                      ? 'border-cyan-300/35 bg-cyan-300/12 text-white shadow-[0_0_0_1px_rgba(34,211,238,0.12)]'
                      : 'border-white/8 bg-white/3 text-slate-300 hover:border-white/15 hover:bg-white/6'
                  }`}
                >
                  {screen}
                </button>
              );
            })}
          </nav>
        </aside>

        <section className="flex flex-1 items-center justify-center px-5 py-8 lg:px-10 lg:py-12">
          {renderScreen()}
        </section>
      </div>
    </main>
  );
}