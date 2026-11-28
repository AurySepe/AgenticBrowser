import { app, BaseWindow, dialog, WebContentsView } from 'electron';
import fs from 'fs';
import path from 'path';
import type { OpencodeClient, Part, Message } from '@opencode-ai/sdk/v2';
import type {
  OpenCodeAgentItem,
  OpenCodeCommandItem,
  OpenCodeMcpItem,
  OpenCodeMessageView,
  OpenCodeModelOption,
  OpenCodePartView,
  OpenCodeProjectItem,
  OpenCodeResourceItem,
  OpenCodeSessionItem,
  OpenCodeSkillItem,
} from './types.js';

type OpenCodeHost = {
  client: OpencodeClient;
  server: { url: string; close(): void };
};

function formatSessionTitle(rawTitle?: string): string {
  if (!rawTitle) return 'New Chat';
  if (/^New session - \d{4}-\d{2}-\d{2}T/.test(rawTitle)) {
    return 'New Chat';
  }
  return rawTitle;
}

function mapPart(part: Part): OpenCodePartView {
  if (part.type === 'text') {
    return { id: part.id, type: 'text', text: part.text, synthetic: part.synthetic };
  }
  if (part.type === 'file') {
    return {
      id: part.id,
      type: 'file',
      fileName: part.filename || part.url,
      resourceUri: part.source?.type === 'resource' ? part.source.uri : undefined,
    };
  }
  if (part.type === 'reasoning') {
    return { id: part.id, type: 'reasoning', text: part.text };
  }
  if (part.type === 'tool') {
    const state = part.state;
    const toolTitle =
      'title' in state && typeof state.title === 'string' ? state.title : undefined;
    const toolInput =
      'input' in state && state.input && typeof state.input === 'object'
        ? state.input
        : undefined;
    const toolOutput =
      'output' in state && typeof state.output === 'string' ? state.output : undefined;
    const toolError =
      'error' in state && typeof state.error === 'string' ? state.error : undefined;
    return {
      id: part.id,
      type: 'tool',
      toolName: part.tool,
      toolStatus: state.status,
      toolTitle,
      toolInput,
      toolOutput,
      toolError,
    };
  }
  return { id: part.id, type: 'other' };
}

function mapMessage(info: Message, parts: Part[]): OpenCodeMessageView {
  return {
    id: info.id,
    role: info.role,
    createdAt: info.time.created,
    parts: parts.map(mapPart),
  };
}

/**
 * Manages the embedded OpenCode child server and forwards SDK calls & SSE events to the sidebar.
 */
export class OpenCodeService {
  private readonly window: BaseWindow;
  private readonly sidebarView: WebContentsView;
  private host: OpenCodeHost | null = null;
  private initPromise: Promise<OpenCodeHost> | null = null;
  private readonly customProjects = new Map<string, OpenCodeProjectItem>();
  private readonly hiddenProjects = new Set<string>();
  private readonly hiddenProjectsPath: string;
  private readonly streamAborts = new Map<string, AbortController>();
  private readonly unconfirmedSessions = new Map<string, string>();
  private readonly generalDir: string;
  private onDirectorySubscribed?: (directory: string) => Promise<void>;
  private resourceReader?: (
    clientName: string,
    uri: string,
  ) => Promise<{ text: string; mimeType?: string } | null>;

  constructor(window: BaseWindow, sidebarView: WebContentsView) {
    this.window = window;
    this.sidebarView = sidebarView;

    this.generalDir = path.join(app.getPath('userData'), 'general-chat');
    fs.mkdirSync(this.generalDir, { recursive: true });

    this.hiddenProjectsPath = path.join(app.getPath('userData'), 'hidden-projects.json');
    this.loadHiddenProjects();

    const cwd = process.cwd();
    if (!this.hiddenProjects.has(cwd)) {
      this.customProjects.set(cwd, {
        id: cwd,
        name: path.basename(cwd) || cwd,
        directory: cwd,
      });
    }
  }

  private loadHiddenProjects(): void {
    try {
      if (!fs.existsSync(this.hiddenProjectsPath)) return;
      const raw = JSON.parse(fs.readFileSync(this.hiddenProjectsPath, 'utf8'));
      if (Array.isArray(raw)) {
        for (const item of raw) {
          if (typeof item === 'string' && item.trim()) {
            this.hiddenProjects.add(item);
          }
        }
      }
    } catch {
      // Ignore malformed hidden-projects cache
    }
  }

  private saveHiddenProjects(): void {
    try {
      fs.writeFileSync(
        this.hiddenProjectsPath,
        JSON.stringify(Array.from(this.hiddenProjects), null, 2),
        'utf8',
      );
    } catch {
      // Ignore write failures
    }
  }

  public getGeneralDirectory(): string {
    return this.generalDir;
  }

  public setOnDirectorySubscribed(handler: (directory: string) => Promise<void>): void {
    this.onDirectorySubscribed = handler;
  }

  public setResourceReader(
    reader: (clientName: string, uri: string) => Promise<{ text: string; mimeType?: string } | null>,
  ): void {
    this.resourceReader = reader;
  }

  public getSubscribedDirectories(): string[] {
    return Array.from(this.streamAborts.keys());
  }

  public async addAndConnectRemoteMcp(
    name: string,
    url: string,
    directory: string,
  ): Promise<void> {
    const client = await this.getClient();
    await client.mcp.add({
      directory,
      name,
      config: {
        type: 'remote',
        url,
        enabled: true,
      },
    });
    await client.mcp.connect({ name, directory });
  }

  public async ensureReady(): Promise<{ ready: boolean; error?: string }> {
    try {
      await this.getClient();
      return { ready: true };
    } catch (err) {
      return {
        ready: false,
        error: err instanceof Error ? err.message : 'Failed to start OpenCode server',
      };
    }
  }

  public dispose(): void {
    for (const [sessionID, directory] of this.unconfirmedSessions.entries()) {
      void this.host?.client.session.delete({ directory, sessionID }).catch(() => {});
    }
    this.unconfirmedSessions.clear();

    for (const controller of this.streamAborts.values()) {
      controller.abort();
    }
    this.streamAborts.clear();
    this.host?.server.close();
    this.host = null;
  }

  public async listProjects(): Promise<OpenCodeProjectItem[]> {
    const merged = new Map<string, OpenCodeProjectItem>(this.customProjects);
    try {
      const client = await this.getClient();
      const res = await client.project.list();
      for (const proj of res.data ?? []) {
        const dir = proj.worktree;
        if (dir && dir !== '/' && dir !== this.generalDir && !this.hiddenProjects.has(dir)) {
          merged.set(dir, {
            id: proj.id,
            name: proj.name || path.basename(dir) || dir,
            directory: dir,
          });
        }
      }
    } catch {
      // Fallback to locally tracked directories if OpenCode is still booting
    }
    return Array.from(merged.values());
  }

  public async pickProjectDirectory(): Promise<OpenCodeProjectItem | null> {
    const result = await dialog.showOpenDialog(this.window, {
      properties: ['openDirectory'],
      title: 'Select project folder',
    });
    if (result.canceled || result.filePaths.length === 0) return null;

    const dir = result.filePaths[0];
    if (this.hiddenProjects.delete(dir)) {
      this.saveHiddenProjects();
    }
    const item: OpenCodeProjectItem = {
      id: dir,
      name: path.basename(dir) || dir,
      directory: dir,
    };
    this.customProjects.set(dir, item);
    return item;
  }

  public async deleteProject(directory: string): Promise<void> {
    this.customProjects.delete(directory);
    this.hiddenProjects.add(directory);
    this.saveHiddenProjects();
    const controller = this.streamAborts.get(directory);
    if (controller) {
      controller.abort();
      this.streamAborts.delete(directory);
    }
  }

  public async pickFiles(directory: string): Promise<Array<{ path: string; name: string }>> {
    const result = await dialog.showOpenDialog(this.window, {
      defaultPath: directory,
      properties: ['openFile', 'multiSelections'],
      title: 'Attach files to message',
    });
    if (result.canceled) return [];
    return result.filePaths.map((filePath) => ({
      path: filePath,
      name: path.basename(filePath),
    }));
  }

  public async listSessions(directory: string): Promise<OpenCodeSessionItem[]> {
    const client = await this.getClient();
    const res = await client.session.list({ directory, roots: true, limit: 30 });
    return (res.data ?? [])
      .filter((s) => !this.unconfirmedSessions.has(s.id))
      .map((s) => ({
        id: s.id,
        title: formatSessionTitle(s.title),
        directory: s.directory,
        updatedAt: s.time.updated,
      }))
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }

  public async createSession(directory: string, title?: string): Promise<OpenCodeSessionItem> {
    const client = await this.getClient();
    const res = await client.session.create({ directory, title });
    const s = res.data!;
    this.unconfirmedSessions.set(s.id, directory);
    return {
      id: s.id,
      title: formatSessionTitle(s.title),
      directory: s.directory,
      updatedAt: s.time.updated,
    };
  }

  public async deleteSession(directory: string, sessionID: string): Promise<void> {
    this.unconfirmedSessions.delete(sessionID);
    const client = await this.getClient();
    await client.session.delete({ directory, sessionID });
  }

  public async getMessages(directory: string, sessionID: string): Promise<OpenCodeMessageView[]> {
    const client = await this.getClient();
    const res = await client.session.messages({ directory, sessionID });
    return (res.data ?? []).map((item) => mapMessage(item.info, item.parts));
  }

  public async sendPrompt(params: {
    directory: string;
    sessionID: string;
    text: string;
    files?: Array<{ path: string; name: string }>;
    resources?: OpenCodeResourceItem[];
    model?: { providerID: string; modelID: string };
  }): Promise<void> {
    const client = await this.getClient();
    await this.subscribeDirectory(params.directory);

    const parts: Array<
      | { type: 'text'; text: string }
      | {
          type: 'file';
          mime: string;
          filename: string;
          url: string;
          source?: {
            type: 'resource';
            clientName: string;
            uri: string;
            text: { value: string; start: number; end: number };
          };
        }
    > = [];

    if (params.files?.length) {
      for (const file of params.files) {
        parts.push({
          type: 'file',
          mime: 'text/plain',
          filename: file.name,
          url: `file://${file.path.replace(/\\/g, '/')}`,
        });
      }
    }

    if (params.resources?.length) {
      for (const res of params.resources) {
        let content = res.inlineText;
        let mime = res.mimeType || 'text/plain';
        if (content === undefined && this.resourceReader) {
          const loaded = await this.resourceReader(res.clientName, res.uri);
          if (loaded) {
            content = loaded.text;
            if (loaded.mimeType) mime = loaded.mimeType;
          }
        }
        const safeText = content ?? `Resource URI: ${res.uri}`;
        const encoded = Buffer.from(safeText, 'utf8').toString('base64');
        parts.push({
          type: 'file',
          mime,
          filename: res.name,
          url: `data:${mime};base64,${encoded}`,
          source: {
            type: 'resource',
            clientName: res.clientName,
            uri: res.uri,
            text: { value: safeText, start: 0, end: safeText.length },
          },
        });
      }
    }

    if (params.text.trim()) {
      parts.push({ type: 'text', text: params.text });
    }

    await client.session.promptAsync({
      directory: params.directory,
      sessionID: params.sessionID,
      model: params.model,
      parts,
    });
  }

  public async runCommand(params: {
    directory: string;
    sessionID: string;
    command: string;
    args: string;
    model?: { providerID: string; modelID: string };
  }): Promise<void> {
    const client = await this.getClient();
    await this.subscribeDirectory(params.directory);
    await client.session.command({
      directory: params.directory,
      sessionID: params.sessionID,
      command: params.command,
      arguments: params.args,
      model: params.model ? `${params.model.providerID}/${params.model.modelID}` : undefined,
    });
  }

  public async listCommands(directory?: string): Promise<OpenCodeCommandItem[]> {
    const client = await this.getClient();
    const [cmdRes, skillRes] = await Promise.all([
      client.command.list({ directory }),
      client.app.skills({ directory }),
    ]);

    const items = new Map<string, OpenCodeCommandItem>();
    for (const cmd of cmdRes.data ?? []) {
      items.set(cmd.name, {
        name: cmd.name,
        description: cmd.description,
        kind: 'command',
      });
    }
    for (const skill of skillRes.data ?? []) {
      if (!items.has(skill.name)) {
        items.set(skill.name, {
          name: skill.name,
          description: skill.description,
          kind: 'skill',
        });
      }
    }
    return Array.from(items.values());
  }

  public async listSkills(directory?: string): Promise<OpenCodeSkillItem[]> {
    const client = await this.getClient();
    const res = await client.app.skills({ directory });
    return (res.data ?? []).map((s) => ({
      name: s.name,
      description: s.description,
      location: s.location,
    }));
  }

  public async listAgents(directory?: string): Promise<OpenCodeAgentItem[]> {
    const client = await this.getClient();
    const res = await client.app.agents({ directory });
    return (res.data ?? [])
      .filter((a) => !a.hidden)
      .map((a) => ({
        name: a.name,
        description: a.description,
        mode: a.mode,
      }));
  }

  public async findFiles(directory: string, query: string): Promise<string[]> {
    const client = await this.getClient();
    const res = await client.find.files({ directory, query, limit: 15 });
    return res.data ?? [];
  }

  public async listResources(directory?: string): Promise<OpenCodeResourceItem[]> {
    const client = await this.getClient();
    const res = await client.experimental.resource.list({ directory });
    const map = res.data ?? {};
    return Object.values(map).map((r) => ({
      uri: r.uri,
      name: r.name,
      description: r.description,
      mimeType: r.mimeType,
      clientName: r.client,
    }));
  }

  public async abortSession(directory: string, sessionID: string): Promise<void> {
    const client = await this.getClient();
    await client.session.abort({ directory, sessionID });
  }

  public async listModels(directory?: string): Promise<{
    models: OpenCodeModelOption[];
    defaultModel?: { providerID: string; modelID: string };
  }> {
    const client = await this.getClient();
    const res = await client.provider.list({ directory });
    const data = res.data;
    if (!data) return { models: [] };

    const connectedSet = new Set(data.connected ?? []);
    const activeProviders =
      connectedSet.size > 0
        ? data.all.filter((p) => connectedSet.has(p.id))
        : data.all;

    const models: OpenCodeModelOption[] = [];
    for (const provider of activeProviders) {
      for (const [modelID, model] of Object.entries(provider.models)) {
        models.push({
          providerID: provider.id,
          providerName: provider.name,
          modelID,
          modelName: model.name || modelID,
          family: model.family,
        });
      }
    }

    let defaultModel: { providerID: string; modelID: string } | undefined;
    const defaultEntries = Object.entries(data.default ?? {}).filter(([providerID]) =>
      connectedSet.size === 0 || connectedSet.has(providerID),
    );
    if (defaultEntries.length > 0) {
      const [providerID, modelID] = defaultEntries[0];
      defaultModel = { providerID, modelID };
    } else if (models.length > 0) {
      defaultModel = { providerID: models[0].providerID, modelID: models[0].modelID };
    }

    return { models, defaultModel };
  }

  public async getMcpStatus(directory?: string): Promise<OpenCodeMcpItem[]> {
    const client = await this.getClient();
    const res = await client.mcp.status({ directory });
    const map = res.data ?? {};
    return Object.entries(map).map(([name, info]) => ({
      name,
      status: info.status,
      error: 'error' in info ? info.error : undefined,
    }));
  }

  public async connectMcp(name: string, directory?: string): Promise<void> {
    const client = await this.getClient();
    await client.mcp.connect({ name, directory });
  }

  public async disconnectMcp(name: string, directory?: string): Promise<void> {
    const client = await this.getClient();
    await client.mcp.disconnect({ name, directory });
  }

  public async replyPermission(params: {
    directory: string;
    requestID: string;
    reply: 'once' | 'always' | 'reject';
  }): Promise<void> {
    const client = await this.getClient();
    await client.permission.reply(params);
  }

  public async subscribeDirectory(directory: string): Promise<void> {
    await this.onDirectorySubscribed?.(directory);
    if (this.streamAborts.has(directory)) return;
    const client = await this.getClient();
    const controller = new AbortController();
    this.streamAborts.set(directory, controller);

    void (async () => {
      try {
        const sse = await client.event.subscribe(
          { directory },
          { signal: controller.signal },
        );
        for await (const event of sse.stream) {
          if (controller.signal.aborted) break;
          if (event.type === 'session.idle') {
            const props = event.properties as { sessionID?: string } | undefined;
            if (props?.sessionID) {
              this.unconfirmedSessions.delete(props.sessionID);
            }
          }
          if (!this.sidebarView.webContents.isDestroyed()) {
            this.sidebarView.webContents.send('opencode:event', {
              type: event.type,
              directory,
              payload: event,
            });
          }
        }
      } catch {
        // Stream closed or aborted
      } finally {
        this.streamAborts.delete(directory);
      }
    })();
  }

  private async getClient(): Promise<OpencodeClient> {
    if (this.host) return this.host.client;
    if (!this.initPromise) {
      this.initPromise = (async () => {
        const { createOpencode } = await import('@opencode-ai/sdk/v2');
        const created = await createOpencode({
          hostname: '127.0.0.1',
          port: 0,
        });
        this.host = created;
        return created;
      })();
    }
    const host = await this.initPromise;
    return host.client;
  }
}
