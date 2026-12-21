const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('skypulse', {
  toggleAlwaysOnTop: () => ipcRenderer.invoke('toggle-always-on-top'),
  getPlatform: () => ipcRenderer.invoke('get-platform'),
  isElectron: true,
});
