export type ScreenName = 'Home' | 'Chat' | 'Agent' | 'Features' | 'Settings' | 'Voice' | 'Memory';

export interface AssistantSettings {
	userName: string;
	assistantName: string;
	language: string;
	theme: string;
	model: string;
	responseLength: string;
}

export interface AppInfo { name: string; version: string; platform: string; arch: string }

export interface LunaDesktopApi {
	getAppInfo(): Promise<AppInfo>;
	readClipboardText(): Promise<string>;
	writeClipboardText(text: string): Promise<boolean>;
	minimizeWindow(): Promise<boolean>;
	toggleMaximizeWindow(): Promise<boolean>;
	closeWindow(): Promise<boolean>;
}

declare global { interface Window { lunaDesktop?: LunaDesktopApi; SpeechRecognition?: any; webkitSpeechRecognition?: any } }
