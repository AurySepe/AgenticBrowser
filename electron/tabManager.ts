import { BaseWindow, Menu, WebContentsView } from 'electron';
import { TabState, TabsSnapshot } from './types';

export const HEADER_HEIGHT = 82;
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
 * Manages browser tab WebContentsViews, layout bounds, navigation events, and shortcuts.
 */
export class TabManager {
  private readonly window: BaseWindow;
  private readonly chromeView: WebContentsView;
  private readonly tabs = new Map<string, TabEntry>();
  private activeTabId: string | null = null;
  private tabCounter = 0;

  constructor(window: BaseWindow, chromeView: WebContentsView) {
    this.window = window;
    this.chromeView = chromeView;

    this.window.on('resize', () => this.updateLayoutBounds());
    this.attachShortcutHandler(this.chromeView);
  }

  public getSnapshot(): TabsSnapshot {
    return {
      tabs: Array.from(this.tabs.values()).map((entry) => ({ ...entry.state })),
      activeTabId: this.activeTabId,
    };
  }

  public createTab(initialUrl = DEFAULT_HOME_URL): string {
    const id = `tab-${++this.tabCounter}`;
    const targetUrl = normalizeUrl(initialUrl);

    const view = new WebContentsView({
      webPreferences: {
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
      },
    });

    const state: TabState = {
      id,
      title: 'Nuovo tab',
      url: targetUrl,
      favicon: null,
      isLoading: true,
      canGoBack: false,
      canGoForward: false,
    };

    const entry: TabEntry = { view, state };
    this.tabs.set(id, entry);

    this.wireTabEvents(id, entry);
    this.attachShortcutHandler(view);
    this.switchTab(id);

    void view.webContents.loadURL(targetUrl);
    return id;
  }

  public switchTab(tabId: string): void {
    if (!this.tabs.has(tabId)) return;
    this.activeTabId = tabId;

    for (const [id, entry] of this.tabs.entries()) {
      if (id === tabId) {
        this.window.contentView.addChildView(entry.view);
      } else {
        this.window.contentView.removeChildView(entry.view);
      }
    }

    this.updateLayoutBounds();
    this.emitTabsUpdated();
  }

  public closeTab(tabId: string): void {
    const entry = this.tabs.get(tabId);
    if (!entry) return;

    const keys = Array.from(this.tabs.keys());
    const closingIndex = keys.indexOf(tabId);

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
    this.chromeView.setBounds({ x: 0, y: 0, width, height: HEADER_HEIGHT });

    const active = this.getActiveEntry();
    if (active) {
      active.view.setBounds({
        x: 0,
        y: HEADER_HEIGHT,
        width,
        height: Math.max(0, height - HEADER_HEIGHT),
      });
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
      this.emitTabsUpdated();
    });

    wc.on('page-favicon-updated', (_event, favicons) => {
      entry.state.favicon = favicons[0] ?? null;
      this.emitTabsUpdated();
    });

    wc.on('did-start-loading', () => {
      entry.state.isLoading = true;
      this.emitTabsUpdated();
    });

    wc.on('did-stop-loading', () => {
      entry.state.isLoading = false;
      this.syncNavigationState(entry);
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
          label: 'Indietro',
          enabled: wc.navigationHistory.canGoBack(),
          click: () => wc.navigationHistory.goBack(),
        },
        {
          label: 'Avanti',
          enabled: wc.navigationHistory.canGoForward(),
          click: () => wc.navigationHistory.goForward(),
        },
        {
          label: 'Ricarica',
          click: () => wc.reload(),
        },
        { type: 'separator' },
        ...(params.linkURL
          ? [
              {
                label: 'Apri link in un nuovo tab',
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
          label: 'Ispeziona elemento',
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
}
