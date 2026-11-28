export interface TabState {
  id: string;
  title: string;
  url: string;
  favicon: string | null;
  isLoading: boolean;
  canGoBack: boolean;
  canGoForward: boolean;
  hasMcp?: boolean;
  mcpName?: string;
}

export interface PageMcpItem {
  tabId: string;
  uniqueName: string;
  displayName: string;
  pageTitle: string;
  pageUrl: string;
  enabled: boolean;
  status: 'connected' | 'disabled' | 'error';
}

export interface TabsSnapshot {
  tabs: TabState[];
  activeTabId: string | null;
}

export interface SidebarLayoutState {
  isBrowserOpen: boolean;
  isOpen: boolean;
  splitRatio: number;
  width: number;
}

export interface OpenCodeProjectItem {
  id: string;
  name: string;
  directory: string;
}

export interface OpenCodeSessionItem {
  id: string;
  title: string;
  directory: string;
  updatedAt: number;
}

export interface OpenCodeModelOption {
  providerID: string;
  providerName: string;
  modelID: string;
  modelName: string;
  family?: string;
}

export interface OpenCodeMcpItem {
  name: string;
  status: string;
  error?: string;
}

export interface OpenCodeCommandItem {
  name: string;
  description?: string;
  kind: 'command' | 'skill';
}

export interface OpenCodeSkillItem {
  name: string;
  description?: string;
  location: string;
}

export interface OpenCodeAgentItem {
  name: string;
  description?: string;
  mode: string;
}

export interface OpenCodeResourceItem {
  uri: string;
  name: string;
  description?: string;
  mimeType?: string;
  clientName: string;
  inlineText?: string;
}

export interface PagePromptSignal {
  mode: 'draft' | 'send';
  text: string;
  newChat?: boolean;
  resources?: OpenCodeResourceItem[];
  requiresApproval?: boolean;
  originKey?: string;
}

export interface OpenCodePartView {
  id: string;
  type: 'text' | 'reasoning' | 'tool' | 'file' | 'other';
  text?: string;
  synthetic?: boolean;
  fileName?: string;
  resourceUri?: string;
  toolName?: string;
  toolStatus?: string;
  toolTitle?: string;
  toolInput?: Record<string, unknown>;
  toolOutput?: string;
  toolError?: string;
}

export interface OpenCodeMessageView {
  id: string;
  role: 'user' | 'assistant';
  createdAt: number;
  parts: OpenCodePartView[];
}

export interface OpenCodePermissionItem {
  id: string;
  sessionID: string;
  permission: string;
  patterns: string[];
}

export interface OpenCodeStreamEvent {
  type: string;
  directory: string;
  payload: unknown;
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

  getSidebarState: () => Promise<SidebarLayoutState>;
  toggleBrowser: () => Promise<SidebarLayoutState>;
  toggleSidebar: () => Promise<SidebarLayoutState>;
  setSidebarWidth: (width: number) => Promise<SidebarLayoutState>;
  resizeSidebarToScreenX: (screenX: number) => Promise<SidebarLayoutState>;
  onSidebarUpdated: (callback: (state: SidebarLayoutState) => void) => () => void;
}

export interface OpenCodeAPI {
  ensureReady: () => Promise<{ ready: boolean; error?: string }>;
  getGeneralDirectory: () => Promise<string>;
  listProjects: () => Promise<OpenCodeProjectItem[]>;
  pickProjectDirectory: () => Promise<OpenCodeProjectItem | null>;
  deleteProject: (directory: string) => Promise<void>;
  pickFiles: (directory: string) => Promise<Array<{ path: string; name: string }>>;
  listSessions: (directory: string) => Promise<OpenCodeSessionItem[]>;
  createSession: (directory: string, title?: string) => Promise<OpenCodeSessionItem>;
  deleteSession: (directory: string, sessionID: string) => Promise<void>;
  getMessages: (directory: string, sessionID: string) => Promise<OpenCodeMessageView[]>;
  sendPrompt: (params: {
    directory: string;
    sessionID: string;
    text: string;
    files?: Array<{ path: string; name: string }>;
    resources?: OpenCodeResourceItem[];
    model?: { providerID: string; modelID: string };
  }) => Promise<void>;
  runCommand: (params: {
    directory: string;
    sessionID: string;
    command: string;
    args: string;
    model?: { providerID: string; modelID: string };
  }) => Promise<void>;
  abortSession: (directory: string, sessionID: string) => Promise<void>;
  listModels: (directory?: string) => Promise<{
    models: OpenCodeModelOption[];
    defaultModel?: { providerID: string; modelID: string };
  }>;
  listCommands: (directory?: string) => Promise<OpenCodeCommandItem[]>;
  listSkills: (directory?: string) => Promise<OpenCodeSkillItem[]>;
  listAgents: (directory?: string) => Promise<OpenCodeAgentItem[]>;
  listResources: (directory?: string) => Promise<OpenCodeResourceItem[]>;
  findFiles: (directory: string, query: string) => Promise<string[]>;
  getMcpStatus: (directory?: string) => Promise<OpenCodeMcpItem[]>;
  listPageMcps: () => Promise<PageMcpItem[]>;
  togglePageMcp: (tabId: string, enabled: boolean) => Promise<void>;
  onPageMcpsUpdated: (callback: (items: PageMcpItem[]) => void) => () => void;
  connectMcp: (name: string, directory?: string) => Promise<void>;
  disconnectMcp: (name: string, directory?: string) => Promise<void>;
  replyPermission: (params: {
    directory: string;
    requestID: string;
    reply: 'once' | 'always' | 'reject';
  }) => Promise<void>;
  subscribeDirectory: (directory: string) => Promise<void>;
  onEvent: (callback: (event: OpenCodeStreamEvent) => void) => () => void;
  onAttachResource: (callback: (resource: OpenCodeResourceItem) => void) => () => void;
  onPromptSignal: (callback: (signal: PagePromptSignal) => void) => () => void;
  authorizePagePromptOrigin: (originKey: string) => Promise<void>;
}
