const { app, BrowserWindow, ipcMain, Tray, Menu, nativeImage, shell } = require('electron');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

let mainWindow = null;
let tray = null;

const isDev = process.env.ELECTRON_DEV === '1';
const SERVER_PORT = process.env.PORT || 4176;

async function startEmbeddedServer() {
  if (isDev) return;
  try {
    const serverEntry = pathToFileURL(path.join(__dirname, '..', 'server', 'index.js')).href;
    await import(serverEntry);
  } catch (err) {
    console.error('Failed to start embedded World Radar server:', err);
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1520,
    height: 940,
    minWidth: 1024,
    minHeight: 680,
    title: 'World Radar — Live Air, Sea, Rail & Cities',
    backgroundColor: '#050a14',
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
    trafficLightPosition: { x: 16, y: 14 },
    vibrancy: process.platform === 'darwin' ? 'under-window' : undefined,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  const targetUrl = isDev ? 'http://localhost:5174' : `http://localhost:${SERVER_PORT}`;
  mainWindow.loadURL(targetUrl);

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.on('close', (e) => {
    if (!app.isQuitting && process.platform === 'darwin') {
      e.preventDefault();
      mainWindow.hide();
    }
  });
}

function createTray() {
  const icon = nativeImage.createEmpty();
  tray = new Tray(icon);
  tray.setTitle('WR LIVE');
  tray.setToolTip('World Radar — Live Air, Sea, Rail & Cities');
  const contextMenu = Menu.buildFromTemplate([
    {
      label: 'Show World Radar',
      click: () => {
        if (mainWindow) {
          mainWindow.show();
          mainWindow.focus();
        }
      },
    },
    {
      label: 'Toggle Always on Top',
      click: () => {
        if (!mainWindow) return;
        const next = !mainWindow.isAlwaysOnTop();
        mainWindow.setAlwaysOnTop(next);
      },
    },
    { type: 'separator' },
    {
      label: 'Quit World Radar',
      click: () => {
        app.isQuitting = true;
        app.quit();
      },
    },
  ]);
  tray.setContextMenu(contextMenu);
}

ipcMain.handle('toggle-always-on-top', () => {
  if (!mainWindow) return false;
  const next = !mainWindow.isAlwaysOnTop();
  mainWindow.setAlwaysOnTop(next);
  return next;
});

ipcMain.handle('get-platform', () => process.platform);

app.whenReady().then(async () => {
  await startEmbeddedServer();
  createWindow();
  if (process.platform === 'darwin') createTray();

  app.on('activate', () => {
    if (mainWindow) mainWindow.show();
    else createWindow();
  });
});

app.on('before-quit', () => {
  app.isQuitting = true;
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
