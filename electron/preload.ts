import { contextBridge, ipcRenderer } from 'electron';
import { BrowserAPI, TabsSnapshot } from './types';

const api: BrowserAPI = {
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
};

contextBridge.exposeInMainWorld('browserAPI', api);
