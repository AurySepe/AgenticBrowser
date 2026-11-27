import { app, BaseWindow, ipcMain, Menu, WebContentsView } from 'electron';
import path from 'path';
import { HEADER_HEIGHT, TabManager } from './tabManager';

let mainWindow: BaseWindow | null = null;
let tabManager: TabManager | null = null;

function createMainWindow(): void {
  mainWindow = new BaseWindow({
    width: 1280,
    height: 840,
    minWidth: 640,
    minHeight: 420,
    title: 'AgenticBrowser',
    titleBarStyle: 'hidden',
    titleBarOverlay: {
      color: '#1e1f22',
      symbolColor: '#f2f3f5',
      height: 38,
    },
  });

  const chromeView = new WebContentsView({
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.contentView.addChildView(chromeView);
  const { width } = mainWindow.getContentBounds();
  chromeView.setBounds({ x: 0, y: 0, width, height: HEADER_HEIGHT });

  tabManager = new TabManager(mainWindow, chromeView);

  const devServerUrl = process.env.VITE_DEV_SERVER_URL;
  if (devServerUrl) {
    void chromeView.webContents.loadURL(devServerUrl);
  } else {
    void chromeView.webContents.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  chromeView.webContents.once('did-finish-load', () => {
    tabManager?.createTab();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
    tabManager = null;
  });
}

function registerIpcHandlers(): void {
  ipcMain.handle('tab:create', (_event, url?: string) => tabManager?.createTab(url) ?? '');
  ipcMain.handle('tab:switch', (_event, tabId: string) => tabManager?.switchTab(tabId));
  ipcMain.handle('tab:close', (_event, tabId: string) => tabManager?.closeTab(tabId));
  ipcMain.handle('tab:navigate', (_event, url: string) => tabManager?.navigateActive(url));
  ipcMain.handle('tab:back', () => tabManager?.goBack());
  ipcMain.handle('tab:forward', () => tabManager?.goForward());
  ipcMain.handle('tab:reload', () => tabManager?.reload());
  ipcMain.handle('tab:stop', () => tabManager?.stop());
  ipcMain.handle('tab:devtools', () => tabManager?.toggleDevTools());
  ipcMain.handle('tabs:get-state', () => tabManager?.getSnapshot() ?? { tabs: [], activeTabId: null });
}

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  registerIpcHandlers();
  createMainWindow();

  app.on('activate', () => {
    if (!mainWindow) {
      createMainWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
