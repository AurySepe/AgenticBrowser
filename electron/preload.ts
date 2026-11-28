import { contextBridge, ipcRenderer } from 'electron';
import {
  BrowserAPI,
  OpenCodeAPI,
  OpenCodeResourceItem,
  OpenCodeStreamEvent,
  PageMcpItem,
  PagePromptSignal,
  SidebarLayoutState,
  TabsSnapshot,
} from './types.js';

const browserAPI: BrowserAPI = {
  createTab: (url?: string) => ipcRenderer.invoke('tab:create', url),
  switchTab: (tabId: string) => ipcRenderer.invoke('tab:switch', tabId),
  closeTab: (tabId: string) => ipcRenderer.invoke('tab:close', tabId),
  navigate: (url: string) => ipcRenderer.invoke('tab:navigate', url),
  goBack: () => ipcRenderer.invoke('tab:back'),
  goForward: () => ipcRenderer.invoke('tab:forward'),
  reload: () => ipcRenderer.invoke('tab:reload'),
  stop: () => ipcRenderer.invoke('tab:stop'),
  openDevTools: () => ipcRenderer.invoke('tab:devtools'),
  getTabsState: () => ipcRenderer.invoke('tabs:get-state'),
  onTabsUpdated: (callback) => {
    const listener = (_event: Electron.IpcRendererEvent, snapshot: TabsSnapshot) => {
      callback(snapshot);
    };
    ipcRenderer.on('tabs:updated', listener);
    return () => ipcRenderer.removeListener('tabs:updated', listener);
  },
  onFocusUrlBar: (callback) => {
    const listener = () => callback();
    ipcRenderer.on('browser:focus-url', listener);
    return () => ipcRenderer.removeListener('browser:focus-url', listener);
  },

  getSidebarState: () => ipcRenderer.invoke('sidebar:get-state'),
  toggleBrowser: () => ipcRenderer.invoke('browser:toggle'),
  toggleSidebar: () => ipcRenderer.invoke('sidebar:toggle'),
  setSidebarWidth: (width: number) => ipcRenderer.invoke('sidebar:set-width', width),
  resizeSidebarToScreenX: (screenX: number) =>
    ipcRenderer.invoke('sidebar:resize-screen-x', screenX),
  onSidebarUpdated: (callback) => {
    const listener = (_event: Electron.IpcRendererEvent, state: SidebarLayoutState) => {
      callback(state);
    };
    ipcRenderer.on('sidebar:updated', listener);
    return () => ipcRenderer.removeListener('sidebar:updated', listener);
  },
};

const opencodeAPI: OpenCodeAPI = {
  ensureReady: () => ipcRenderer.invoke('opencode:ensure-ready'),
  getGeneralDirectory: () => ipcRenderer.invoke('opencode:general-dir'),
  listProjects: () => ipcRenderer.invoke('opencode:projects-list'),
  pickProjectDirectory: () => ipcRenderer.invoke('opencode:projects-pick'),
  deleteProject: (directory) => ipcRenderer.invoke('opencode:projects-delete', directory),
  pickFiles: (directory) => ipcRenderer.invoke('opencode:files-pick', directory),
  listSessions: (directory) => ipcRenderer.invoke('opencode:sessions-list', directory),
  createSession: (directory, title) => ipcRenderer.invoke('opencode:sessions-create', directory, title),
  deleteSession: (directory, sessionID) => ipcRenderer.invoke('opencode:sessions-delete', directory, sessionID),
  getMessages: (directory, sessionID) => ipcRenderer.invoke('opencode:sessions-messages', directory, sessionID),
  sendPrompt: (params) => ipcRenderer.invoke('opencode:chat-prompt', params),
  runCommand: (params) => ipcRenderer.invoke('opencode:chat-command', params),
  abortSession: (directory, sessionID) => ipcRenderer.invoke('opencode:chat-abort', directory, sessionID),
  listModels: (directory) => ipcRenderer.invoke('opencode:models-list', directory),
  listCommands: (directory) => ipcRenderer.invoke('opencode:commands-list', directory),
  listSkills: (directory) => ipcRenderer.invoke('opencode:skills-list', directory),
  listAgents: (directory) => ipcRenderer.invoke('opencode:agents-list', directory),
  listResources: (directory) => ipcRenderer.invoke('opencode:resources-list', directory),
  findFiles: (directory, query) => ipcRenderer.invoke('opencode:files-find', directory, query),
  getMcpStatus: (directory) => ipcRenderer.invoke('opencode:mcp-status', directory),
  listPageMcps: () => ipcRenderer.invoke('page-mcp:list'),
  togglePageMcp: (tabId, enabled) => ipcRenderer.invoke('page-mcp:toggle', tabId, enabled),
  onPageMcpsUpdated: (callback) => {
    const listener = (_event: Electron.IpcRendererEvent, items: PageMcpItem[]) => {
      callback(items);
    };
    ipcRenderer.on('page-mcp:updated', listener);
    return () => ipcRenderer.removeListener('page-mcp:updated', listener);
  },
  connectMcp: (name, directory) => ipcRenderer.invoke('opencode:mcp-connect', name, directory),
  disconnectMcp: (name, directory) => ipcRenderer.invoke('opencode:mcp-disconnect', name, directory),
  replyPermission: (params) => ipcRenderer.invoke('opencode:permission-reply', params),
  subscribeDirectory: (directory) => ipcRenderer.invoke('opencode:subscribe', directory),
  onEvent: (callback) => {
    const listener = (_event: Electron.IpcRendererEvent, payload: OpenCodeStreamEvent) => {
      callback(payload);
    };
    ipcRenderer.on('opencode:event', listener);
    return () => ipcRenderer.removeListener('opencode:event', listener);
  },
  onAttachResource: (callback) => {
    const listener = (_event: Electron.IpcRendererEvent, resource: OpenCodeResourceItem) => {
      callback(resource);
    };
    ipcRenderer.on('page-mcp:attach-resource', listener);
    return () => ipcRenderer.removeListener('page-mcp:attach-resource', listener);
  },
  onPromptSignal: (callback) => {
    const listener = (_event: Electron.IpcRendererEvent, signal: PagePromptSignal) => {
      callback(signal);
    };
    ipcRenderer.on('page-mcp:prompt-signal', listener);
    return () => ipcRenderer.removeListener('page-mcp:prompt-signal', listener);
  },
  authorizePagePromptOrigin: (originKey) =>
    ipcRenderer.invoke('page-mcp:authorize-origin', originKey),
};

contextBridge.exposeInMainWorld('browserAPI', browserAPI);
contextBridge.exposeInMainWorld('opencodeAPI', opencodeAPI);
