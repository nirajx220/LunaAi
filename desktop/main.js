const { app, BrowserWindow, clipboard, ipcMain } = require('electron');
const path = require('path');

let mainWindow = null;

async function loadRenderer(window) {
	if (app.isPackaged) {
		await window.loadFile(path.join(__dirname, '..', 'dist', 'renderer', 'index.html'));
		return;
	}

	const rendererUrl = 'http://localhost:5173';
	const retryDelayMs = 500;
	const maxAttempts = 30;

	for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
		try {
			await window.loadURL(rendererUrl);
			return;
		} catch (error) {
			if (attempt === maxAttempts) {
				throw error;
			}

			await new Promise((resolve) => setTimeout(resolve, retryDelayMs));
		}
	}
}

function createWindow() {
	mainWindow = new BrowserWindow({
		width: 1280,
		height: 800,
		backgroundColor: '#0f172a',
		webPreferences: {
			preload: path.join(__dirname, 'preload.js'),
			contextIsolation: true,
			nodeIntegration: false,
		},
	});

	mainWindow.on('closed', () => {
		mainWindow = null;
	});

	loadRenderer(mainWindow).catch((error) => {
		console.error('Failed to load Luna renderer:', error);
		app.quit();
	});
}

function getWindow(event) {
	return BrowserWindow.fromWebContents(event.sender);
}

ipcMain.handle('luna:get-app-info', () => ({
	name: app.getName(),
	version: app.getVersion(),
	platform: process.platform,
	arch: process.arch,
}));

ipcMain.handle('luna:clipboard-read-text', () => clipboard.readText());

ipcMain.handle('luna:clipboard-write-text', (_event, text) => {
	clipboard.writeText(String(text ?? ''));
	return true;
});

ipcMain.handle('luna:window-minimize', (event) => {
	getWindow(event)?.minimize();
	return true;
});

ipcMain.handle('luna:window-toggle-maximize', (event) => {
	const window = getWindow(event);

	if (!window) {
		return false;
	}

	if (window.isMaximized()) {
		window.unmaximize();
	} else {
		window.maximize();
	}

	return window.isMaximized();
});

ipcMain.handle('luna:window-close', (event) => {
	getWindow(event)?.close();
	return true;
});

app.whenReady().then(() => {
	createWindow();

	app.on('activate', () => {
		if (BrowserWindow.getAllWindows().length === 0) {
			createWindow();
		}
	});
});

app.on('before-quit', () => {
	mainWindow = null;
});

app.on('window-all-closed', () => {
	if (process.platform !== 'darwin') {
		app.quit();
	}
});
