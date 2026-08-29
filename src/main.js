const { app, BrowserWindow, WebContentsView, ipcMain, shell } = require('electron');
const path = require('node:path');

const TOPBAR_HEIGHT = 38;

const SITES = {
  xplay: { name: 'XPlay.gg', url: 'https://xplay.gg/' },
  cybershoke: { name: 'Cybershoke', url: 'https://cybershoke.net/' },
  steam: { name: 'Steam Community', url: 'https://steamcommunity.com/' },
};

/** @type {BrowserWindow | null} */
let win = null;
/** @type {WebContentsView | null} */
let siteView = null;
let currentSiteId = null;

function createWindow() {
  win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 900,
    minHeight: 600,
    frame: false,
    icon: path.join(__dirname, '..', 'build', 'icon.ico'),
    backgroundColor: '#000000',
    title: 'CsPracticeHub',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  win.once('ready-to-show', () => win.show());
  win.on('resize', layoutSiteView);
  win.on('maximize', sendWindowState);
  win.on('unmaximize', sendWindowState);
  win.on('closed', () => {
    win = null;
    siteView = null;
    currentSiteId = null;
  });
}

function layoutSiteView() {
  if (!win || !siteView) return;
  const { width, height } = win.getContentBounds();
  siteView.setBounds({
    x: 0,
    y: TOPBAR_HEIGHT,
    width,
    height: Math.max(0, height - TOPBAR_HEIGHT),
  });
}

function sendWindowState() {
  if (!win || win.isDestroyed()) return;
  layoutSiteView();
  win.webContents.send('win:state', { maximized: win.isMaximized() });
}

function sendNavState() {
  if (!win || win.isDestroyed()) return;
  const wc = siteView && siteView.webContents;
  win.webContents.send('nav:state', {
    siteId: currentSiteId,
    siteName: currentSiteId ? SITES[currentSiteId].name : null,
    url: wc ? wc.getURL() : null,
    canGoBack: wc ? wc.navigationHistory.canGoBack() : false,
    canGoForward: wc ? wc.navigationHistory.canGoForward() : false,
    loading: wc ? wc.isLoading() : false,
  });
}

function openSite(siteId) {
  const site = SITES[siteId];
  if (!win || !site) return;

  if (!siteView) {
    siteView = new WebContentsView({
      webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true },
    });

    const wc = siteView.webContents;
    // target=_blank and popups stay inside the app; other protocols go to the OS.
    wc.setWindowOpenHandler(({ url }) => {
      if (url.startsWith('http://') || url.startsWith('https://')) {
        wc.loadURL(url);
      } else {
        shell.openExternal(url);
      }
      return { action: 'deny' };
    });
    for (const evt of ['did-start-loading', 'did-stop-loading', 'did-navigate', 'did-navigate-in-page']) {
      wc.on(evt, sendNavState);
    }

    win.contentView.addChildView(siteView);
  }

  currentSiteId = siteId;
  layoutSiteView();
  siteView.webContents.loadURL(site.url);
  sendNavState();
}

function goHome() {
  if (win && siteView) {
    win.contentView.removeChildView(siteView);
    const wc = siteView.webContents;
    if (typeof wc.close === 'function') wc.close();
    else if (!wc.isDestroyed()) wc.loadURL('about:blank');
    siteView = null;
  }
  currentSiteId = null;
  sendNavState();
}

ipcMain.handle('site:open', (_e, siteId) => openSite(siteId));
ipcMain.handle('site:home', () => goHome());
ipcMain.handle('site:back', () => {
  const nav = siteView && siteView.webContents.navigationHistory;
  if (nav && nav.canGoBack()) nav.goBack();
});
ipcMain.handle('site:forward', () => {
  const nav = siteView && siteView.webContents.navigationHistory;
  if (nav && nav.canGoForward()) nav.goForward();
});
ipcMain.handle('site:reload', () => siteView && siteView.webContents.reload());
ipcMain.handle('site:external', () => {
  if (currentSiteId) shell.openExternal(siteView.webContents.getURL() || SITES[currentSiteId].url);
});

ipcMain.handle('win:minimize', () => win && win.minimize());
ipcMain.handle('win:toggle-maximize', () => {
  if (!win) return;
  if (win.isMaximized()) win.unmaximize();
  else win.maximize();
});
ipcMain.handle('win:close', () => win && win.close());
ipcMain.handle('win:query', () => ({ maximized: win ? win.isMaximized() : false }));

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
