const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('luna', {
	version: '0.0.0',
});

contextBridge.exposeInMainWorld('lunaDesktop', {
	getAppInfo: () => ipcRenderer.invoke('luna:get-app-info'),
	readClipboardText: () => ipcRenderer.invoke('luna:clipboard-read-text'),
	writeClipboardText: (text) => ipcRenderer.invoke('luna:clipboard-write-text', text),
	minimizeWindow: () => ipcRenderer.invoke('luna:window-minimize'),
	toggleMaximizeWindow: () => ipcRenderer.invoke('luna:window-toggle-maximize'),
	closeWindow: () => ipcRenderer.invoke('luna:window-close'),
});
