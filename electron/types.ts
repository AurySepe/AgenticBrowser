export interface TabState {
  id: string;
  title: string;
  url: string;
  favicon: string | null;
  isLoading: boolean;
  canGoBack: boolean;
  canGoForward: boolean;
}

export interface TabsSnapshot {
  tabs: TabState[];
  activeTabId: string | null;
}

export interface BrowserAPI {
  createTab: (url?: string) => Promise<string>;
  switchTab: (tabId: string) => Promise<void>;
  closeTab: (tabId: string) => Promise<void>;
  navigate: (url: string) => Promise<void>;
  goBack: () => Promise<void>;
  goForward: () => Promise<void>;
  reload: () => Promise<void>;
  stop: () => Promise<void>;
  openDevTools: () => Promise<void>;
  getTabsState: () => Promise<TabsSnapshot>;
  onTabsUpdated: (callback: (snapshot: TabsSnapshot) => void) => () => void;
  onFocusUrlBar: (callback: () => void) => () => void;
}
