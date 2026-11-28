import { contextBridge, ipcRenderer } from 'electron';

type MessageHandler = (msg: unknown) => void;

export interface PageResourcePayload {
  uri: string;
  name: string;
  mimeType?: string;
  text: string;
}

export interface PagePromptPayload {
  text: string;
  newChat?: boolean;
  resources?: PageResourcePayload[];
}

let activeHandler: MessageHandler | null = null;
let isRegistered = false;

ipcRenderer.on('page-mcp:to-page', (_event, msg: unknown) => {
  if (activeHandler) {
    activeHandler(msg);
  }
});

contextBridge.exposeInMainWorld('agenticMcp', {
  connect(meta: { name: string }, onMessage: MessageHandler) {
    activeHandler = onMessage;
    isRegistered = true;
    ipcRenderer.send('page-mcp:register', {
      name: typeof meta?.name === 'string' && meta.name.trim() ? meta.name.trim() : 'page-app',
    });

    return {
      send(msg: unknown) {
        if (!isRegistered) return;
        ipcRenderer.send('page-mcp:message', msg);
      },
      disconnect() {
        if (!isRegistered) return;
        isRegistered = false;
        activeHandler = null;
        ipcRenderer.send('page-mcp:unregister');
      },
    };
  },

  attachResource(resource: PageResourcePayload) {
    ipcRenderer.send('page-mcp:attach-resource', resource);
  },

  draftPrompt(payload: PagePromptPayload) {
    ipcRenderer.send('page-mcp:draft-prompt', payload);
  },

  sendPrompt(payload: PagePromptPayload) {
    ipcRenderer.send('page-mcp:send-prompt', payload);
  },
});
