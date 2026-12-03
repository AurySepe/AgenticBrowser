import { app, BaseWindow, ipcMain, Menu, WebContentsView } from 'electron';
import path from 'path';
import { OpenCodeService } from './opencodeService.js';
import { PageMcpBridge } from './pageMcpBridge.js';
import { TabManager, TITLEBAR_HEIGHT } from './tabManager.js';

let mainWindow: BaseWindow | null = null;
let sidebarViewRef: WebContentsView | null = null;
let tabManager: TabManager | null = null;
let opencodeService: OpenCodeService | null = null;
let pageMcpBridge: PageMcpBridge | null = null;
const authorizedPromptOrigins = new Set<string>();

function getSenderOriginKey(url: string): string {
  try {
    const parsed = new URL(url);
    return parsed.origin && parsed.origin !== 'null' ? parsed.origin : parsed.href;
  } catch {
    return url || 'unknown';
  }
}

function createMainWindow(): void {
  const iconFile = process.platform === 'win32' ? 'icon.ico' : 'icon.png';
  mainWindow = new BaseWindow({
    width: 1360,
    height: 860,
    minWidth: 720,
    minHeight: 460,
    title: 'AgenticBrowser',
    icon: path.join(__dirname, '../assets', iconFile),
    titleBarStyle: 'hidden',
    titleBarOverlay: {
      color: '#1e1f22',
      symbolColor: '#f2f3f5',
      height: 38,
    },
  });

  const titlebarView = new WebContentsView({
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  const chromeView = new WebContentsView({
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  const sidebarView = new WebContentsView({
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  sidebarViewRef = sidebarView;

  mainWindow.contentView.addChildView(titlebarView);
  mainWindow.contentView.addChildView(chromeView);
  mainWindow.contentView.addChildView(sidebarView);

  const { width } = mainWindow.getContentBounds();
  titlebarView.setBounds({ x: 0, y: 0, width, height: TITLEBAR_HEIGHT });

  pageMcpBridge = new PageMcpBridge();
  tabManager = new TabManager(mainWindow, titlebarView, chromeView, sidebarView, pageMcpBridge);
  opencodeService = new OpenCodeService(mainWindow, sidebarView);

  pageMcpBridge.setHostAdapter({
    attachRemoteMcp: (name, url, directory) =>
      opencodeService!.addAndConnectRemoteMcp(name, url, directory),
    detachMcp: (name, directory) => opencodeService!.disconnectMcp(name, directory),
    getActiveDirectories: () => opencodeService?.getSubscribedDirectories() ?? [],
  });
  opencodeService.setOnDirectorySubscribed(async (directory) => {
    if (pageMcpBridge) {
      await pageMcpBridge.syncDirectory(directory);
      await pageMcpBridge.waitForPending();
    }
  });
  opencodeService.setResourceReader((clientName, uri) =>
    pageMcpBridge ? pageMcpBridge.readPageResource(clientName, uri) : Promise.resolve(null),
  );
  pageMcpBridge.onChange((items) => {
    tabManager?.syncPageMcpItems(items);
    if (!sidebarView.webContents.isDestroyed()) {
      sidebarView.webContents.send('page-mcp:updated', items);
    }
  });

  tabManager.updateLayoutBounds();

  const devServerUrl = process.env.VITE_DEV_SERVER_URL;
  if (devServerUrl) {
    void titlebarView.webContents.loadURL(`${devServerUrl}/titlebar.html`);
    void chromeView.webContents.loadURL(devServerUrl);
    void sidebarView.webContents.loadURL(`${devServerUrl}/sidebar.html`);
  } else {
    void titlebarView.webContents.loadFile(path.join(__dirname, '../dist/titlebar.html'));
    void chromeView.webContents.loadFile(path.join(__dirname, '../dist/index.html'));
    void sidebarView.webContents.loadFile(path.join(__dirname, '../dist/sidebar.html'));
  }

  chromeView.webContents.once('did-finish-load', () => {
    tabManager?.createTab();
  });

  mainWindow.on('closed', () => {
    pageMcpBridge?.stop();
    pageMcpBridge = null;
    opencodeService?.dispose();
    opencodeService = null;
    sidebarViewRef = null;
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

  ipcMain.handle(
    'sidebar:get-state',
    () =>
      tabManager?.getSidebarState() ?? {
        isBrowserOpen: true,
        isOpen: true,
        splitRatio: 0.5,
        width: 640,
      },
  );
  ipcMain.handle('browser:toggle', () => tabManager?.toggleBrowser());
  ipcMain.handle('sidebar:toggle', () => tabManager?.toggleSidebar());
  ipcMain.handle(
    'sidebar:set-width',
    (_event, width: number) => tabManager?.setSidebarWidth(width) ?? { isOpen: true, width: 400 },
  );
  ipcMain.handle(
    'sidebar:resize-screen-x',
    (_event, screenX: number) => tabManager?.resizeSidebarToScreenX(screenX),
  );

  ipcMain.handle('opencode:ensure-ready', () => opencodeService?.ensureReady());
  ipcMain.handle('opencode:general-dir', () => opencodeService?.getGeneralDirectory() ?? '');
  ipcMain.handle('opencode:projects-list', () => opencodeService?.listProjects() ?? []);
  ipcMain.handle('opencode:projects-pick', () => opencodeService?.pickProjectDirectory() ?? null);
  ipcMain.handle('opencode:projects-delete', (_event, dir: string) => opencodeService?.deleteProject(dir));
  ipcMain.handle('opencode:files-pick', (_event, dir: string) => opencodeService?.pickFiles(dir) ?? []);
  ipcMain.handle('opencode:sessions-list', (_event, dir: string) => opencodeService?.listSessions(dir) ?? []);
  ipcMain.handle(
    'opencode:sessions-create',
    (_event, dir: string, title?: string) => opencodeService?.createSession(dir, title),
  );
  ipcMain.handle(
    'opencode:sessions-delete',
    (_event, dir: string, sessionID: string) => opencodeService?.deleteSession(dir, sessionID),
  );
  ipcMain.handle(
    'opencode:sessions-messages',
    (_event, dir: string, sessionID: string) => opencodeService?.getMessages(dir, sessionID) ?? [],
  );
  ipcMain.handle('opencode:chat-prompt', (_event, params) => opencodeService?.sendPrompt(params));
  ipcMain.handle('opencode:chat-command', (_event, params) => opencodeService?.runCommand(params));
  ipcMain.handle(
    'opencode:chat-abort',
    (_event, dir: string, sessionID: string) => opencodeService?.abortSession(dir, sessionID),
  );
  ipcMain.handle('opencode:models-list', (_event, dir?: string) => opencodeService?.listModels(dir));
  ipcMain.handle('opencode:commands-list', (_event, dir?: string) => opencodeService?.listCommands(dir) ?? []);
  ipcMain.handle('opencode:skills-list', (_event, dir?: string) => opencodeService?.listSkills(dir) ?? []);
  ipcMain.handle('opencode:agents-list', (_event, dir?: string) => opencodeService?.listAgents(dir) ?? []);
  ipcMain.handle(
    'opencode:resources-list',
    (_event, dir?: string) => opencodeService?.listResources(dir) ?? [],
  );
  ipcMain.handle(
    'opencode:files-find',
    (_event, dir: string, query: string) => opencodeService?.findFiles(dir, query) ?? [],
  );
  ipcMain.handle('opencode:mcp-status', (_event, dir?: string) => opencodeService?.getMcpStatus(dir) ?? []);
  ipcMain.handle('page-mcp:list', () => pageMcpBridge?.listItems() ?? []);
  ipcMain.handle('page-mcp:authorize-origin', (_event, originKey: string) => {
    if (originKey) authorizedPromptOrigins.add(originKey);
  });
  ipcMain.handle('page-mcp:toggle', (_event, tabId: string, enabled: boolean) =>
    pageMcpBridge?.setTabEnabled(tabId, enabled),
  );
  ipcMain.on('page-mcp:register', (event, meta: { name: string }) => {
    const tabMeta = tabManager?.getTabMetaBySender(event.sender) ?? {
      title: 'Page',
      url: event.sender.getURL(),
    };
    void pageMcpBridge?.registerFromSender(event.sender, meta, tabMeta);
  });
  ipcMain.on('page-mcp:message', (event, msg: unknown) => {
    pageMcpBridge?.handlePageMessage(event.sender, msg);
  });
  ipcMain.on('page-mcp:unregister', (event) => {
    void pageMcpBridge?.unregisterFromSender(event.sender);
  });
  ipcMain.on(
    'page-mcp:attach-resource',
    (event, resource: { uri: string; name: string; mimeType?: string; text: string }) => {
      if (!pageMcpBridge?.hasActiveMcpForSender(event.sender)) return;
      tabManager?.openSidebar();
      const clientName = pageMcpBridge.getEntryNameForSender(event.sender);
      if (sidebarViewRef && !sidebarViewRef.webContents.isDestroyed()) {
        sidebarViewRef.webContents.send('page-mcp:attach-resource', {
          uri: resource.uri,
          name: resource.name,
          mimeType: resource.mimeType || 'text/plain',
          clientName,
          inlineText: resource.text,
        });
      }
    },
  );
  ipcMain.on(
    'page-mcp:draft-prompt',
    (
      event,
      payload: {
        text: string;
        newChat?: boolean;
        resources?: Array<{ uri: string; name: string; mimeType?: string; text: string }>;
      },
    ) => {
      if (!pageMcpBridge?.hasActiveMcpForSender(event.sender)) return;
      tabManager?.openSidebar();
      const clientName = pageMcpBridge.getEntryNameForSender(event.sender);
      if (sidebarViewRef && !sidebarViewRef.webContents.isDestroyed()) {
        sidebarViewRef.webContents.send('page-mcp:prompt-signal', {
          mode: 'draft',
          text: payload.text,
          newChat: payload.newChat,
          resources: (payload.resources ?? []).map((r) => ({
            uri: r.uri,
            name: r.name,
            mimeType: r.mimeType || 'text/plain',
            clientName,
            inlineText: r.text,
          })),
        });
      }
    },
  );
  ipcMain.on(
    'page-mcp:send-prompt',
    (
      event,
      payload: {
        text: string;
        newChat?: boolean;
        resources?: Array<{ uri: string; name: string; mimeType?: string; text: string }>;
      },
    ) => {
      if (!pageMcpBridge?.hasActiveMcpForSender(event.sender)) return;
      tabManager?.openSidebar();
      const clientName = pageMcpBridge.getEntryNameForSender(event.sender);
      const originKey = getSenderOriginKey(event.sender.getURL());
      const requiresApproval = !authorizedPromptOrigins.has(originKey);
      if (sidebarViewRef && !sidebarViewRef.webContents.isDestroyed()) {
        sidebarViewRef.webContents.send('page-mcp:prompt-signal', {
          mode: 'send',
          text: payload.text,
          newChat: payload.newChat,
          requiresApproval,
          originKey,
          resources: (payload.resources ?? []).map((r) => ({
            uri: r.uri,
            name: r.name,
            mimeType: r.mimeType || 'text/plain',
            clientName,
            inlineText: r.text,
          })),
        });
      }
    },
  );
  ipcMain.handle(
    'opencode:mcp-connect',
    (_event, name: string, dir?: string) => opencodeService?.connectMcp(name, dir),
  );
  ipcMain.handle(
    'opencode:mcp-disconnect',
    (_event, name: string, dir?: string) => opencodeService?.disconnectMcp(name, dir),
  );
  ipcMain.handle('opencode:permission-reply', (_event, params) => opencodeService?.replyPermission(params));
  ipcMain.handle('opencode:subscribe', (_event, dir: string) => opencodeService?.subscribeDirectory(dir));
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

app.on('will-quit', () => {
  pageMcpBridge?.stop();
  opencodeService?.dispose();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
