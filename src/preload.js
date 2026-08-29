const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('hub', {
  openSite: (siteId) => ipcRenderer.invoke('site:open', siteId),
  goHome: () => ipcRenderer.invoke('site:home'),
  back: () => ipcRenderer.invoke('site:back'),
  forward: () => ipcRenderer.invoke('site:forward'),
  reload: () => ipcRenderer.invoke('site:reload'),
  openExternal: () => ipcRenderer.invoke('site:external'),
  onNavState: (cb) => ipcRenderer.on('nav:state', (_e, state) => cb(state)),

  minimize: () => ipcRenderer.invoke('win:minimize'),
  toggleMaximize: () => ipcRenderer.invoke('win:toggle-maximize'),
  close: () => ipcRenderer.invoke('win:close'),
  queryWindow: () => ipcRenderer.invoke('win:query'),
  onWindowState: (cb) => ipcRenderer.on('win:state', (_e, state) => cb(state)),
});
