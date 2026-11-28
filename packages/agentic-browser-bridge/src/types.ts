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

export interface AgenticMcpConnection {
  send(msg: unknown): void;
  disconnect(): void;
}

export interface AgenticMcpGlobal {
  connect(meta: { name: string }, onMessage: (msg: unknown) => void): AgenticMcpConnection;
  attachResource(resource: PageResourcePayload): void;
  draftPrompt(payload: PagePromptPayload): void;
  sendPrompt(payload: PagePromptPayload): void;
}

declare global {
  interface Window {
    agenticMcp?: AgenticMcpGlobal;
  }
}
