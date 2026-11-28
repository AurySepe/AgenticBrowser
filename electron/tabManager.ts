import { app, BaseWindow, Menu, WebContents, WebContentsView } from 'electron';
import fs from 'fs';
import path from 'path';
import type { PageMcpBridge } from './pageMcpBridge.js';
import { PageMcpItem, SidebarLayoutState, TabState, TabsSnapshot } from './types.js';

export const TITLEBAR_HEIGHT = 38;
export const BROWSER_HEADER_HEIGHT = 82;
const DEFAULT_SPLIT_RATIO = 0.5;
const MIN_PANE_WIDTH = 280;
const DEFAULT_HOME_URL = 'https://www.google.com';

interface TabEntry {
  view: WebContentsView;
  state: TabState;
}

/**
 * Normalizes user input from the address bar into a navigable URL or a Google search query.
 */
export function normalizeUrl(rawInput: string): string {
  const input = rawInput.trim();
  if (!input) return DEFAULT_HOME_URL;

  if (/^[a-zA-Z][a-zA-Z\d+\-.]*:\/\//.test(input)) {
    return input;
  }

  const looksLikeHost =
    !input.includes(' ') &&
    (input.startsWith('localhost') ||
      /^\d{1,3}(\.\d{1,3}){3}(:\d+)?(\/.*)?$/.test(input) ||
      input.includes('.'));

  if (looksLikeHost) {
    const scheme =
      input.startsWith('localhost') || input.startsWith('127.0.0.1') ? 'http://' : 'https://';
    return `${scheme}${input}`;
  }

  return `https://www.google.com/search?q=${encodeURIComponent(input)}`;
}

/**
 * Manages the top titlebar, left Browser Pane (chrome + tabs), and right Agent/Chat Pane.
 */
export class TabManager {
  private readonly window: BaseWindow;
  private readonly titlebarView: WebContentsView;
  private readonly chromeView: WebContentsView;
  private readonly sidebarView: WebContentsView;
  private readonly pageMcpBridge?: PageMcpBridge;
  private readonly tabs = new Map<string, TabEntry>();
  private activeTabId: string | null = null;
  private tabCounter = 0;
  private isBrowserOpen = true;
  private isSidebarOpen = true;
  private splitRatio = DEFAULT_SPLIT_RATIO;
  private readonly layoutStatePath: string;
  private saveLayoutTimer: NodeJS.Timeout | null = null;

  constructor(
    window: BaseWindow,
    titlebarView: WebContentsView,
    chromeView: WebContentsView,
    sidebarView: WebContentsView,
    pageMcpBridge?: PageMcpBridge,
  ) {
    this.window = window;
    this.titlebarView = titlebarView;
    this.chromeView = chromeView;
    this.sidebarView = sidebarView;
    this.pageMcpBridge = pageMcpBridge;
    this.layoutStatePath = path.join(app.getPath('userData'), 'layout-state.json');
    this.loadLayoutState();
    this.syncPaneAttachments();
    this.updateLayoutBounds();

    this.window.on('resize', () => this.updateLayoutBounds());
    this.attachShortcutHandler(this.titlebarView);
    this.attachShortcutHandler(this.chromeView);
    this.attachShortcutHandler(this.sidebarView);
  }

  private loadLayoutState(): void {
    try {
      if (!fs.existsSync(this.layoutStatePath)) return;
      const raw = JSON.parse(fs.readFileSync(this.layoutStatePath, 'utf8')) as {
        splitRatio?: unknown;
        isBrowserOpen?: unknown;
        isSidebarOpen?: unknown;
      };
      if (typeof raw.splitRatio === 'number' && Number.isFinite(raw.splitRatio)) {
        this.splitRatio = Math.max(0.15, Math.min(0.85, raw.splitRatio));
      }
      if (typeof raw.isBrowserOpen === 'boolean' && typeof raw.isSidebarOpen === 'boolean') {
        if (raw.isBrowserOpen || raw.isSidebarOpen) {
          this.isBrowserOpen = raw.isBrowserOpen;
          this.isSidebarOpen = raw.isSidebarOpen;
        }
      }
    } catch {
      // Ignore malformed layout state
    }
  }

  private scheduleSaveLayoutState(): void {
    if (this.saveLayoutTimer) clearTimeout(this.saveLayoutTimer);
    this.saveLayoutTimer = setTimeout(() => {
      this.saveLayoutTimer = null;
      try {
        fs.writeFileSync(
          this.layoutStatePath,
          JSON.stringify(
            {
              splitRatio: this.splitRatio,
              isBrowserOpen: this.isBrowserOpen,
              isSidebarOpen: this.isSidebarOpen,
            },
            null,
            2,
          ),
          'utf8',
        );
      } catch {
        // Ignore write errors
      }
    }, 200);
  }

  public getSnapshot(): TabsSnapshot {
    return {
      tabs: Array.from(this.tabs.values()).map((entry) => ({ ...entry.state })),
      activeTabId: this.activeTabId,
    };
  }

  public getSidebarState(): SidebarLayoutState {
    const { width } = this.window.getContentBounds();
    return {
      isBrowserOpen: this.isBrowserOpen,
      isOpen: this.isSidebarOpen,
      splitRatio: this.splitRatio,
      width: Math.round(width * (1 - this.splitRatio)),
    };
  }

  public toggleBrowser(): SidebarLayoutState {
    if (this.isBrowserOpen && !this.isSidebarOpen) {
      this.isSidebarOpen = true;
    }
    this.isBrowserOpen = !this.isBrowserOpen;
    this.syncPaneAttachments();
    this.updateLayoutBounds();
    this.emitSidebarUpdated();
    this.scheduleSaveLayoutState();
    return this.getSidebarState();
  }

  public toggleSidebar(): SidebarLayoutState {
    if (this.isSidebarOpen && !this.isBrowserOpen) {
      this.isBrowserOpen = true;
    }
    this.isSidebarOpen = !this.isSidebarOpen;
    this.syncPaneAttachments();
    this.updateLayoutBounds();
    this.emitSidebarUpdated();
    this.scheduleSaveLayoutState();
    return this.getSidebarState();
  }

  public openSidebar(): SidebarLayoutState {
    if (!this.isSidebarOpen) {
      this.isSidebarOpen = true;
      this.syncPaneAttachments();
      this.updateLayoutBounds();
      this.emitSidebarUpdated();
      this.scheduleSaveLayoutState();
    }
    return this.getSidebarState();
  }

  public setSidebarWidth(rawWidth: number): SidebarLayoutState {
    const { width } = this.window.getContentBounds();
    if (width > MIN_PANE_WIDTH * 2) {
      const clampedSidebar = Math.max(
        MIN_PANE_WIDTH,
        Math.min(width - MIN_PANE_WIDTH, Math.round(rawWidth)),
      );
      this.splitRatio = (width - clampedSidebar) / width;
      this.updateLayoutBounds();
      this.emitSidebarUpdated();
      this.scheduleSaveLayoutState();
    }
    return this.getSidebarState();
  }

  public resizeSidebarToScreenX(screenX: number): SidebarLayoutState {
    const bounds = this.window.getContentBounds();
    const newWidth = bounds.x + bounds.width - screenX;
    return this.setSidebarWidth(newWidth);
  }

  public createTab(initialUrl = DEFAULT_HOME_URL): string {
    const id = `tab-${++this.tabCounter}`;
    const targetUrl = normalizeUrl(initialUrl);

    const view = new WebContentsView({
      webPreferences: {
        preload: path.join(__dirname, 'tabPreload.js'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
      },
    });

    const state: TabState = {
      id,
      title: 'New Tab',
      url: targetUrl,
      favicon: null,
      isLoading: true,
      canGoBack: false,
      canGoForward: false,
      hasMcp: false,
    };

    const entry: TabEntry = { view, state };
    this.tabs.set(id, entry);
    this.pageMcpBridge?.bindTab(id, view.webContents);

    this.wireTabEvents(id, entry);
    this.attachShortcutHandler(view);
    this.switchTab(id);

    void view.webContents.loadURL(targetUrl);
    return id;
  }

  public switchTab(tabId: string): void {
    if (!this.tabs.has(tabId)) return;
    this.activeTabId = tabId;

    this.syncPaneAttachments();
    this.updateLayoutBounds();
    this.emitTabsUpdated();
  }

  public getTabMetaBySender(sender: WebContents): { title: string; url: string } {
    for (const entry of this.tabs.values()) {
      if (entry.view.webContents.id === sender.id) {
        return { title: entry.state.title, url: entry.state.url };
      }
    }
    return { title: 'Page', url: sender.getURL() };
  }

  public syncPageMcpItems(items: PageMcpItem[]): void {
    const byTab = new Map(items.map((item) => [item.tabId, item]));
    let changed = false;
    for (const [id, entry] of this.tabs.entries()) {
      const mcp = byTab.get(id);
      const nextHas = Boolean(mcp && mcp.enabled);
      const nextName = mcp?.displayName;
      if (entry.state.hasMcp !== nextHas || entry.state.mcpName !== nextName) {
        entry.state.hasMcp = nextHas;
        entry.state.mcpName = nextName;
        changed = true;
      }
    }
    if (changed) {
      this.emitTabsUpdated();
    }
  }

  public closeTab(tabId: string): void {
    const entry = this.tabs.get(tabId);
    if (!entry) return;

    const keys = Array.from(this.tabs.keys());
    const closingIndex = keys.indexOf(tabId);

    this.pageMcpBridge?.unbindTab(entry.view.webContents.id);
    this.window.contentView.removeChildView(entry.view);
    if (!entry.view.webContents.isDestroyed()) {
      entry.view.webContents.close();
    }
    this.tabs.delete(tabId);

    if (this.tabs.size === 0) {
      this.activeTabId = null;
      this.createTab(DEFAULT_HOME_URL);
      return;
    }

    if (this.activeTabId === tabId) {
      const remainingKeys = Array.from(this.tabs.keys());
      const nextIndex = Math.min(closingIndex, remainingKeys.length - 1);
      this.switchTab(remainingKeys[nextIndex]);
      return;
    }

    this.emitTabsUpdated();
  }

  public navigateActive(rawUrl: string): void {
    const entry = this.getActiveEntry();
    if (!entry) return;
    const targetUrl = normalizeUrl(rawUrl);
    void entry.view.webContents.loadURL(targetUrl);
  }

  public goBack(): void {
    const entry = this.getActiveEntry();
    if (entry && entry.view.webContents.navigationHistory.canGoBack()) {
      entry.view.webContents.navigationHistory.goBack();
    }
  }

  public goForward(): void {
    const entry = this.getActiveEntry();
    if (entry && entry.view.webContents.navigationHistory.canGoForward()) {
      entry.view.webContents.navigationHistory.goForward();
    }
  }

  public reload(): void {
    const entry = this.getActiveEntry();
    entry?.view.webContents.reload();
  }

  public stop(): void {
    const entry = this.getActiveEntry();
    entry?.view.webContents.stop();
  }

  public toggleDevTools(): void {
    const entry = this.getActiveEntry();
    if (!entry) return;
    const wc = entry.view.webContents;
    if (wc.isDevToolsOpened()) {
      wc.closeDevTools();
    } else {
      wc.openDevTools({ mode: 'right' });
    }
  }

  public updateLayoutBounds(): void {
    const { width, height } = this.window.getContentBounds();
    const bodyY = TITLEBAR_HEIGHT;
    const bodyHeight = Math.max(0, height - TITLEBAR_HEIGHT);

    this.titlebarView.setBounds({ x: 0, y: 0, width, height: TITLEBAR_HEIGHT });

    let browserWidth = 0;
    let sidebarWidth = 0;

    if (this.isBrowserOpen && this.isSidebarOpen) {
      browserWidth = Math.max(
        MIN_PANE_WIDTH,
        Math.min(width - MIN_PANE_WIDTH, Math.round(width * this.splitRatio)),
      );
      sidebarWidth = Math.max(0, width - browserWidth);
    } else if (this.isBrowserOpen) {
      browserWidth = width;
    } else if (this.isSidebarOpen) {
      sidebarWidth = width;
    }

    if (this.isBrowserOpen) {
      this.chromeView.setBounds({
        x: 0,
        y: bodyY,
        width: browserWidth,
        height: BROWSER_HEADER_HEIGHT,
      });

      const active = this.getActiveEntry();
      if (active) {
        active.view.setBounds({
          x: 0,
          y: bodyY + BROWSER_HEADER_HEIGHT,
          width: browserWidth,
          height: Math.max(0, bodyHeight - BROWSER_HEADER_HEIGHT),
        });
      }
    }

    if (this.isSidebarOpen) {
      this.sidebarView.setBounds({
        x: browserWidth,
        y: bodyY,
        width: sidebarWidth,
        height: bodyHeight,
      });
    }
  }

  private syncPaneAttachments(): void {
    if (this.isBrowserOpen) {
      this.window.contentView.addChildView(this.chromeView);
      for (const [id, entry] of this.tabs.entries()) {
        if (id === this.activeTabId) {
          this.window.contentView.addChildView(entry.view);
        } else {
          this.window.contentView.removeChildView(entry.view);
        }
      }
    } else {
      this.window.contentView.removeChildView(this.chromeView);
      for (const entry of this.tabs.values()) {
        this.window.contentView.removeChildView(entry.view);
      }
    }

    if (this.isSidebarOpen) {
      this.window.contentView.addChildView(this.sidebarView);
    } else {
      this.window.contentView.removeChildView(this.sidebarView);
    }
  }

  private getActiveEntry(): TabEntry | undefined {
    if (!this.activeTabId) return undefined;
    return this.tabs.get(this.activeTabId);
  }

  private syncNavigationState(entry: TabEntry): void {
    const wc = entry.view.webContents;
    entry.state.url = wc.getURL() || entry.state.url;
    entry.state.canGoBack = wc.navigationHistory.canGoBack();
    entry.state.canGoForward = wc.navigationHistory.canGoForward();
  }

  private wireTabEvents(tabId: string, entry: TabEntry): void {
    const wc = entry.view.webContents;

    wc.on('page-title-updated', (_event, title) => {
      entry.state.title = title || entry.state.url;
      this.pageMcpBridge?.updateTabMeta(tabId, { title: entry.state.title });
      this.emitTabsUpdated();
    });

    wc.on('page-favicon-updated', (_event, favicons) => {
      entry.state.favicon = favicons[0] ?? null;
      this.emitTabsUpdated();
    });

    wc.on('did-start-navigation', (_event, _url, isInPlace, isMainFrame) => {
      if (isMainFrame && !isInPlace) {
        void this.pageMcpBridge?.unregisterTab(tabId);
      }
    });

    wc.on('render-process-gone', () => {
      void this.pageMcpBridge?.unregisterTab(tabId);
    });

    wc.on('did-start-loading', () => {
      entry.state.isLoading = true;
      this.emitTabsUpdated();
    });

    wc.on('did-stop-loading', () => {
      entry.state.isLoading = false;
      this.syncNavigationState(entry);
      this.pageMcpBridge?.updateTabMeta(tabId, {
        title: entry.state.title,
        url: entry.state.url,
      });
      this.emitTabsUpdated();
    });

    wc.on('did-navigate', (_event, url) => {
      entry.state.url = url;
      this.syncNavigationState(entry);
      this.emitTabsUpdated();
    });

    wc.on('did-navigate-in-page', (_event, url) => {
      entry.state.url = url;
      this.syncNavigationState(entry);
      this.emitTabsUpdated();
    });

    wc.setWindowOpenHandler(({ url }) => {
      if (url) {
        this.createTab(url);
      }
      return { action: 'deny' };
    });

    wc.on('context-menu', (_event, params) => {
      const menu = Menu.buildFromTemplate([
        {
          label: 'Back',
          enabled: wc.navigationHistory.canGoBack(),
          click: () => wc.navigationHistory.goBack(),
        },
        {
          label: 'Forward',
          enabled: wc.navigationHistory.canGoForward(),
          click: () => wc.navigationHistory.goForward(),
        },
        {
          label: 'Reload',
          click: () => wc.reload(),
        },
        { type: 'separator' },
        ...(params.linkURL
          ? [
              {
                label: 'Open link in new tab',
                click: () => this.createTab(params.linkURL),
              },
              { type: 'separator' as const },
            ]
          : []),
        { role: 'cut', visible: params.isEditable },
        { role: 'copy', enabled: Boolean(params.selectionText) },
        { role: 'paste', visible: params.isEditable },
        { type: 'separator' },
        {
          label: 'Inspect Element',
          click: () => wc.inspectElement(params.x, params.y),
        },
      ]);
      menu.popup();
    });

    wc.on('destroyed', () => {
      this.tabs.delete(tabId);
    });
  }

  private attachShortcutHandler(view: WebContentsView): void {
    view.webContents.on('before-input-event', (event, input) => {
      if (input.type !== 'keyDown') return;

      const isMod = input.control || input.meta;
      const key = input.key.toLowerCase();

      if (isMod && key === 't') {
        event.preventDefault();
        this.createTab();
      } else if (isMod && key === 'w') {
        event.preventDefault();
        if (this.activeTabId) this.closeTab(this.activeTabId);
      } else if (isMod && key === 'l') {
        event.preventDefault();
        this.chromeView.webContents.send('browser:focus-url');
      } else if (isMod && input.shift && key === 'b') {
        event.preventDefault();
        this.toggleBrowser();
      } else if (isMod && key === 'b') {
        event.preventDefault();
        this.toggleSidebar();
      } else if ((isMod && key === 'r') || input.key === 'F5') {
        event.preventDefault();
        this.reload();
      } else if (input.key === 'F12') {
        event.preventDefault();
        this.toggleDevTools();
      }
    });
  }

  private emitTabsUpdated(): void {
    if (!this.chromeView.webContents.isDestroyed()) {
      this.chromeView.webContents.send('tabs:updated', this.getSnapshot());
    }
  }

  private emitSidebarUpdated(): void {
    const state = this.getSidebarState();
    for (const view of [this.titlebarView, this.chromeView, this.sidebarView]) {
      if (!view.webContents.isDestroyed()) {
        view.webContents.send('sidebar:updated', state);
      }
    }
  }
}
