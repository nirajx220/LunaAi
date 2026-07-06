const { app, BrowserWindow, clipboard, ipcMain } = require('electron');

const channels = {
	appInfo: 'luna:get-app-info', clipboardRead: 'luna:clipboard-read-text', clipboardWrite: 'luna:clipboard-write-text',
	minimize: 'luna:window-minimize', maximize: 'luna:window-toggle-maximize', close: 'luna:window-close',
};

function senderWindow(event) { return BrowserWindow.fromWebContents(event.sender); }

function registerIpc() {
	ipcMain.handle(channels.appInfo, () => ({ name: app.getName(), version: app.getVersion(), platform: process.platform, arch: process.arch }));
	ipcMain.handle(channels.clipboardRead, () => clipboard.readText());
	ipcMain.handle(channels.clipboardWrite, (_event, text) => { clipboard.writeText(String(text ?? '')); return true; });
	ipcMain.handle(channels.minimize, (event) => { senderWindow(event)?.minimize(); return true; });
	ipcMain.handle(channels.maximize, (event) => {
		const window = senderWindow(event); if (!window) return false;
		if (window.isMaximized()) window.unmaximize(); else window.maximize();
		return window.isMaximized();
	});
	ipcMain.handle(channels.close, (event) => { senderWindow(event)?.close(); return true; });
}

module.exports = { channels, registerIpc };
