const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('native', {
  platform: 'desktop',
  getPrinters: () => ipcRenderer.invoke('printers'),
  print: (o) => ipcRenderer.invoke('print', o),
  printRaw: (o) => ipcRenderer.invoke('printRaw', o),
  setAutostart: (on) => ipcRenderer.invoke('autostart', on)
});
