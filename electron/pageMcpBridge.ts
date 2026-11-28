import http from 'node:http';
import type { WebContents } from 'electron';
import type { PageMcpItem } from './types.js';

interface PendingRequest {
  res: http.ServerResponse;
  timer: NodeJS.Timeout;
}

interface PageMcpEntry {
  tabId: string;
  webContents: WebContents;
  displayName: string;
  uniqueName: string;
  pageTitle: string;
  pageUrl: string;
  enabled: boolean;
  status: 'connected' | 'disabled' | 'error';
  pending: Map<string, PendingRequest>;
  sseClients: Set<http.ServerResponse>;
  attachedDirs: Set<string>;
}

export interface PageMcpHostAdapter {
  attachRemoteMcp: (name: string, url: string, directory: string) => Promise<void>;
  detachMcp: (name: string, directory: string) => Promise<void>;
  getActiveDirectories: () => string[];
}

function sanitizeServerName(name: string): string {
  const cleaned = name
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'page-app';
}

/**
 * Bridges page-embedded MCP servers (via tabPreload IPC) to OpenCode over per-tab local HTTP endpoints.
 */
export class PageMcpBridge {
  private server: http.Server | null = null;
  private port = 0;
  private readonly entriesByTab = new Map<string, PageMcpEntry>();
  private readonly tabIdByWebContentsId = new Map<number, string>();
  private hostAdapter: PageMcpHostAdapter | null = null;
  private onChangeCallback: ((items: PageMcpItem[]) => void) | null = null;
  private readonly inflightOps = new Set<Promise<void>>();
  private readonly refreshTimers = new Map<string, NodeJS.Timeout>();
  private readonly internalPending = new Map<
    string,
    { resolve: (msg: unknown) => void; timer: NodeJS.Timeout }
  >();
  private internalReqCounter = 0;

  public async start(): Promise<void> {
    if (this.server) return;
    this.server = http.createServer((req, res) => {
      void this.handleHttpRequest(req, res);
    });

    await new Promise<void>((resolve, reject) => {
      this.server!.once('error', reject);
      this.server!.listen(0, '127.0.0.1', () => {
        const address = this.server!.address();
        if (address && typeof address === 'object') {
          this.port = address.port;
        }
        resolve();
      });
    });
  }

  public stop(): void {
    for (const timer of this.refreshTimers.values()) {
      clearTimeout(timer);
    }
    this.refreshTimers.clear();
    for (const tabId of Array.from(this.entriesByTab.keys())) {
      void this.unregisterTab(tabId);
    }
    this.server?.close();
    this.server = null;
    this.port = 0;
  }

  public setHostAdapter(adapter: PageMcpHostAdapter): void {
    this.hostAdapter = adapter;
  }

  public onChange(callback: (items: PageMcpItem[]) => void): void {
    this.onChangeCallback = callback;
  }

  public bindTab(tabId: string, webContents: WebContents): void {
    this.tabIdByWebContentsId.set(webContents.id, tabId);
  }

  public unbindTab(webContentsId: number): void {
    const tabId = this.tabIdByWebContentsId.get(webContentsId);
    this.tabIdByWebContentsId.delete(webContentsId);
    if (tabId) {
      void this.unregisterTab(tabId);
    }
  }

  public updateTabMeta(tabId: string, meta: { title?: string; url?: string }): void {
    const entry = this.entriesByTab.get(tabId);
    if (!entry) return;
    if (meta.title !== undefined) entry.pageTitle = meta.title;
    if (meta.url !== undefined) entry.pageUrl = meta.url;
    this.emitChange();
  }

  public hasActiveMcpForSender(sender: WebContents): boolean {
    const tabId = this.tabIdByWebContentsId.get(sender.id);
    if (!tabId) return false;
    const entry = this.entriesByTab.get(tabId);
    return Boolean(entry && entry.enabled);
  }

  public getEntryNameForSender(sender: WebContents): string {
    const tabId = this.tabIdByWebContentsId.get(sender.id);
    if (!tabId) return 'page-app';
    return this.entriesByTab.get(tabId)?.uniqueName ?? `page__${tabId}`;
  }

  public async readPageResource(
    uniqueName: string,
    uri: string,
  ): Promise<{ text: string; mimeType?: string } | null> {
    const entry = Array.from(this.entriesByTab.values()).find(
      (e) => e.uniqueName === uniqueName && e.enabled && !e.webContents.isDestroyed(),
    );
    if (!entry) return null;

    const reqId = `internal-res-${++this.internalReqCounter}`;
    const response = await new Promise<unknown>((resolve) => {
      const timer = setTimeout(() => {
        this.internalPending.delete(reqId);
        resolve(null);
      }, 10000);
      this.internalPending.set(reqId, { resolve, timer });
      entry.webContents.send('page-mcp:to-page', {
        jsonrpc: '2.0',
        id: reqId,
        method: 'resources/read',
        params: { uri },
      });
    });

    const parsed = response as {
      result?: { contents?: Array<{ text?: string; mimeType?: string }> };
    } | null;
    const first = parsed?.result?.contents?.[0];
    if (!first || typeof first.text !== 'string') return null;
    return { text: first.text, mimeType: first.mimeType };
  }

  public listItems(): PageMcpItem[] {
    return Array.from(this.entriesByTab.values()).map((e) => ({
      tabId: e.tabId,
      uniqueName: e.uniqueName,
      displayName: e.displayName,
      pageTitle: e.pageTitle,
      pageUrl: e.pageUrl,
      enabled: e.enabled,
      status: e.status,
    }));
  }

  public async registerFromSender(
    sender: WebContents,
    meta: { name: string },
    tabMeta: { title: string; url: string },
  ): Promise<void> {
    const tabId = this.tabIdByWebContentsId.get(sender.id);
    if (!tabId) return;

    await this.start();
    if (this.entriesByTab.has(tabId)) {
      await this.unregisterTab(tabId);
    }

    const displayName = meta.name || 'page-app';
    const uniqueName = `${sanitizeServerName(displayName)}__${tabId}`;
    const entry: PageMcpEntry = {
      tabId,
      webContents: sender,
      displayName,
      uniqueName,
      pageTitle: tabMeta.title || 'Page',
      pageUrl: tabMeta.url || '',
      enabled: true,
      status: 'connected',
      pending: new Map(),
      sseClients: new Set(),
      attachedDirs: new Set(),
    };
    this.entriesByTab.set(tabId, entry);
    this.emitChange();

    const dirs = this.hostAdapter?.getActiveDirectories() ?? [];
    const op = (async () => {
      for (const dir of dirs) {
        await this.attachEntryToDirectory(entry, dir);
      }
    })();
    this.inflightOps.add(op);
    try {
      await op;
    } finally {
      this.inflightOps.delete(op);
    }
  }

  public async setTabEnabled(tabId: string, enabled: boolean): Promise<void> {
    const entry = this.entriesByTab.get(tabId);
    if (!entry || entry.enabled === enabled) return;

    entry.enabled = enabled;
    if (!enabled) {
      this.closeEntryStreams(entry);
      if (this.hostAdapter) {
        for (const dir of entry.attachedDirs) {
          await this.hostAdapter.detachMcp(entry.uniqueName, dir).catch(() => {});
        }
      }
      entry.attachedDirs.clear();
      entry.status = 'disabled';
      this.emitChange();
      return;
    }

    entry.status = 'connected';
    this.emitChange();
    const dirs = this.hostAdapter?.getActiveDirectories() ?? [];
    const op = (async () => {
      for (const dir of dirs) {
        if (!entry.attachedDirs.has(dir)) {
          await this.attachEntryToDirectory(entry, dir);
        }
      }
    })();
    this.inflightOps.add(op);
    try {
      await op;
    } finally {
      this.inflightOps.delete(op);
    }
  }

  public handlePageMessage(sender: WebContents, msg: unknown): void {
    const tabId = this.tabIdByWebContentsId.get(sender.id);
    if (!tabId) return;
    const entry = this.entriesByTab.get(tabId);
    if (!entry) return;

    const obj = msg as { id?: string | number | null; method?: string } | null;
    if (obj && obj.id !== undefined && obj.id !== null) {
      const key = String(obj.id);
      const internal = this.internalPending.get(key);
      if (internal) {
        this.internalPending.delete(key);
        clearTimeout(internal.timer);
        internal.resolve(msg);
        return;
      }
      const pending = entry.pending.get(key);
      if (pending) {
        entry.pending.delete(key);
        clearTimeout(pending.timer);
        if (!pending.res.writableEnded) {
          pending.res.writeHead(200, { 'Content-Type': 'application/json' });
          pending.res.end(JSON.stringify(msg));
        }
        return;
      }
    }

    // Server-initiated notification -> push to any open SSE listeners
    const serialized = `event: message\ndata: ${JSON.stringify(msg)}\n\n`;
    for (const sseRes of entry.sseClients) {
      if (!sseRes.writableEnded) {
        sseRes.write(serialized);
      }
    }

    if (obj?.method === 'notifications/tools/list_changed') {
      this.scheduleEntryRefresh(tabId);
      this.emitChange();
    } else if (obj?.method === 'notifications/resources/list_changed') {
      this.emitChange();
    }
  }

  public async unregisterFromSender(sender: WebContents): Promise<void> {
    const tabId = this.tabIdByWebContentsId.get(sender.id);
    if (!tabId) return;
    await this.unregisterTab(tabId);
  }

  private closeEntryStreams(entry: PageMcpEntry): void {
    for (const pending of entry.pending.values()) {
      clearTimeout(pending.timer);
      if (!pending.res.writableEnded) {
        pending.res.writeHead(503, { 'Content-Type': 'application/json' });
        pending.res.end(JSON.stringify({ error: 'Page MCP disconnected' }));
      }
    }
    entry.pending.clear();

    for (const sseRes of entry.sseClients) {
      if (!sseRes.writableEnded) {
        sseRes.end();
      }
    }
    entry.sseClients.clear();
  }

  public async unregisterTab(tabId: string): Promise<void> {
    const refreshTimer = this.refreshTimers.get(tabId);
    if (refreshTimer) {
      clearTimeout(refreshTimer);
      this.refreshTimers.delete(tabId);
    }
    const entry = this.entriesByTab.get(tabId);
    if (!entry) return;
    this.entriesByTab.delete(tabId);

    this.closeEntryStreams(entry);

    if (this.hostAdapter) {
      for (const dir of entry.attachedDirs) {
        await this.hostAdapter.detachMcp(entry.uniqueName, dir).catch(() => {});
      }
    }
    entry.attachedDirs.clear();
    this.emitChange();
  }

  public async waitForPending(): Promise<void> {
    if (this.inflightOps.size > 0) {
      await Promise.allSettled(Array.from(this.inflightOps));
    }
  }

  public async syncDirectory(directory: string): Promise<void> {
    const op = (async () => {
      for (const entry of this.entriesByTab.values()) {
        if (entry.enabled && !entry.attachedDirs.has(directory)) {
          await this.attachEntryToDirectory(entry, directory);
        }
      }
    })();
    this.inflightOps.add(op);
    try {
      await op;
    } finally {
      this.inflightOps.delete(op);
    }
  }

  private scheduleEntryRefresh(tabId: string): void {
    const existing = this.refreshTimers.get(tabId);
    if (existing) clearTimeout(existing);
    const timer = setTimeout(() => {
      this.refreshTimers.delete(tabId);
      void this.refreshEntry(tabId);
    }, 100);
    this.refreshTimers.set(tabId, timer);
  }

  private async refreshEntry(tabId: string): Promise<void> {
    const entry = this.entriesByTab.get(tabId);
    if (!entry || !entry.enabled || entry.webContents.isDestroyed() || !this.hostAdapter) return;
    if (entry.pending.size > 0) {
      this.scheduleEntryRefresh(tabId);
      return;
    }

    const dirs = Array.from(
      new Set([...entry.attachedDirs, ...this.hostAdapter.getActiveDirectories()]),
    );
    const op = (async () => {
      for (const dir of dirs) {
        if (!entry.enabled || entry.webContents.isDestroyed() || this.entriesByTab.get(tabId) !== entry) {
          return;
        }
        if (entry.attachedDirs.has(dir)) {
          await this.hostAdapter!.detachMcp(entry.uniqueName, dir).catch(() => {});
          entry.attachedDirs.delete(dir);
        }
        await this.attachEntryToDirectory(entry, dir);
      }
    })();

    this.inflightOps.add(op);
    try {
      await op;
    } finally {
      this.inflightOps.delete(op);
    }
  }

  private async attachEntryToDirectory(entry: PageMcpEntry, directory: string): Promise<void> {
    if (!this.hostAdapter || !this.port) return;
    const url = `http://127.0.0.1:${this.port}/mcp/${encodeURIComponent(entry.tabId)}`;
    try {
      await this.hostAdapter.attachRemoteMcp(entry.uniqueName, url, directory);
      entry.attachedDirs.add(directory);
      entry.status = 'connected';
    } catch {
      entry.status = 'error';
    }
    this.emitChange();
  }

  private async handleHttpRequest(
    req: http.IncomingMessage,
    res: http.ServerResponse,
  ): Promise<void> {
    const urlPath = (req.url || '').split('?')[0];
    const match = urlPath.match(/^\/mcp\/([^/]+)$/);
    if (!match) {
      res.writeHead(404);
      res.end('Not Found');
      return;
    }

    const tabId = decodeURIComponent(match[1]);
    const entry = this.entriesByTab.get(tabId);
    if (!entry || entry.webContents.isDestroyed()) {
      res.writeHead(404);
      res.end('Page MCP not found');
      return;
    }

    if (req.method === 'GET') {
      res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
      });
      res.write(': connected\n\n');
      entry.sseClients.add(res);
      req.on('close', () => {
        entry.sseClients.delete(res);
      });
      return;
    }

    if (req.method === 'DELETE') {
      res.writeHead(204);
      res.end();
      return;
    }

    if (req.method !== 'POST') {
      res.writeHead(405);
      res.end('Method Not Allowed');
      return;
    }

    const body = await readJsonBody(req);
    if (!body || typeof body !== 'object') {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Invalid JSON-RPC payload' }));
      return;
    }

    const rpc = body as { id?: string | number | null };
    if (rpc.id === undefined || rpc.id === null) {
      // JSON-RPC notification -> forward and ack immediately
      entry.webContents.send('page-mcp:to-page', body);
      res.writeHead(202);
      res.end();
      return;
    }

    const key = String(rpc.id);
    const timer = setTimeout(() => {
      entry.pending.delete(key);
      if (!res.writableEnded) {
        res.writeHead(504, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            jsonrpc: '2.0',
            id: rpc.id,
            error: { code: -32000, message: 'Page MCP request timed out' },
          }),
        );
      }
    }, 30000);

    entry.pending.set(key, { res, timer });
    entry.webContents.send('page-mcp:to-page', body);
  }

  private emitChange(): void {
    this.onChangeCallback?.(this.listItems());
  }
}

function readJsonBody(req: http.IncomingMessage): Promise<unknown> {
  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => chunks.push(chunk));
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve(text ? JSON.parse(text) : null);
      } catch {
        resolve(null);
      }
    });
    req.on('error', () => resolve(null));
  });
}
