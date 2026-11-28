import type { Transport, TransportSendOptions } from '@modelcontextprotocol/sdk/shared/transport.js';
import type { JSONRPCMessage } from '@modelcontextprotocol/sdk/types.js';
import { getAgenticMcp } from './bridge.js';
import type { AgenticMcpConnection } from './types.js';

export interface AgenticBrowserTransportOptions {
  /**
   * Display/server name registered in AgenticBrowser's MCP status list.
   */
  name: string;
}

/**
 * Official `@modelcontextprotocol/sdk` Transport backed by `window.agenticMcp.connect`.
 */
export class AgenticBrowserTransport implements Transport {
  private readonly name: string;
  private connection: AgenticMcpConnection | null = null;

  public onmessage?: (message: JSONRPCMessage) => void;
  public onclose?: () => void;
  public onerror?: (error: Error) => void;
  public sessionId?: string;

  constructor(options: AgenticBrowserTransportOptions) {
    this.name = options.name;
  }

  public async start(): Promise<void> {
    if (this.connection) return;

    const api = getAgenticMcp();
    if (!api) {
      const error = new Error(
        'window.agenticMcp is not available. Open this app inside AgenticBrowser to connect.'
      );
      this.onerror?.(error);
      throw error;
    }

    this.connection = api.connect({ name: this.name }, (msg) => {
      if (!msg || typeof msg !== 'object') {
        this.onerror?.(new Error('Received invalid JSON-RPC message from AgenticBrowser.'));
        return;
      }
      this.onmessage?.(msg as JSONRPCMessage);
    });
  }

  public async send(message: JSONRPCMessage, _options?: TransportSendOptions): Promise<void> {
    if (!this.connection) {
      const error = new Error('AgenticBrowserTransport is not started.');
      this.onerror?.(error);
      throw error;
    }
    this.connection.send(message);
  }

  public async close(): Promise<void> {
    if (!this.connection) return;
    const conn = this.connection;
    this.connection = null;
    conn.disconnect();
    this.onclose?.();
  }
}
