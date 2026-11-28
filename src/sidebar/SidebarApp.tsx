import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  OpenCodeAgentItem,
  OpenCodeCommandItem,
  OpenCodeMcpItem,
  OpenCodeMessageView,
  OpenCodeModelOption,
  OpenCodePermissionItem,
  OpenCodeProjectItem,
  OpenCodeResourceItem,
  OpenCodeSessionItem,
  OpenCodeSkillItem,
  PageMcpItem,
  PagePromptSignal,
} from '../../electron/types';
import {
  Composer,
  type ComposerPendingDraft,
  type ComposerPendingInsert,
} from './components/Composer';
import { MessageList } from './components/MessageList';
import { NavigationDrawer, type SidebarViewMode } from './components/NavigationDrawer';
import { SidebarHeader } from './components/SidebarHeader';

const MODEL_STORAGE_KEY = 'agenticBrowser.selectedModelKey';
const LAST_CHAT_STORAGE_KEY = 'agenticBrowser.lastChat';

export default function SidebarApp() {
  const bootstrappedRef = useRef(false);
  const [readyState, setReadyState] = useState<{ ready: boolean; error?: string }>({
    ready: false,
  });
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [viewMode, setViewMode] = useState<SidebarViewMode>('chat');
  const [paneWidth, setPaneWidth] = useState(() => window.innerWidth);

  const [projects, setProjects] = useState<OpenCodeProjectItem[]>([]);
  const [generalDir, setGeneralDir] = useState('');
  const [activeProjectDir, setActiveProjectDir] = useState('');
  const [sessionsByProject, setSessionsByProject] = useState<
    Record<string, OpenCodeSessionItem[]>
  >({});
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<OpenCodeMessageView[]>([]);
  const [isBusy, setIsBusy] = useState(false);

  const [models, setModels] = useState<OpenCodeModelOption[]>([]);
  const [selectedModelKey, setSelectedModelKey] = useState('');
  const [commands, setCommands] = useState<OpenCodeCommandItem[]>([]);
  const [skills, setSkills] = useState<OpenCodeSkillItem[]>([]);
  const [agents, setAgents] = useState<OpenCodeAgentItem[]>([]);
  const [resources, setResources] = useState<OpenCodeResourceItem[]>([]);
  const [mcpItems, setMcpItems] = useState<OpenCodeMcpItem[]>([]);
  const [pageMcps, setPageMcps] = useState<PageMcpItem[]>([]);
  const [pendingPermission, setPendingPermission] = useState<OpenCodePermissionItem | null>(
    null,
  );
  const [pendingPagePrompt, setPendingPagePrompt] = useState<PagePromptSignal | null>(null);

  const [promptText, setPromptText] = useState('');
  const [pendingInsert, setPendingInsert] = useState<ComposerPendingInsert | null>(null);
  const [pendingDraft, setPendingDraft] = useState<ComposerPendingDraft | null>(null);
  const insertCounterRef = useRef(0);

  const isResizingRef = useRef(false);

  const loadSessions = useCallback(async (directory: string) => {
    const list = await window.opencodeAPI.listSessions(directory);
    setSessionsByProject((prev) => ({ ...prev, [directory]: list }));
    return list;
  }, []);

  const loadMessages = useCallback(async (directory: string, sessionId: string) => {
    const msgs = await window.opencodeAPI.getMessages(directory, sessionId);
    setMessages(msgs);
  }, []);

  const refreshMcp = useCallback(async (directory?: string) => {
    const [status, pageList, cmdList, skillList, agentList, resourceList] = await Promise.all([
      window.opencodeAPI.getMcpStatus(directory),
      window.opencodeAPI.listPageMcps(),
      window.opencodeAPI.listCommands(directory),
      window.opencodeAPI.listSkills(directory),
      window.opencodeAPI.listAgents(directory),
      window.opencodeAPI.listResources(directory),
    ]);
    setMcpItems(status);
    setPageMcps(pageList);
    setCommands(cmdList);
    setSkills(skillList);
    setAgents(agentList);
    setResources(resourceList);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function bootstrap() {
      const status = await window.opencodeAPI.ensureReady();
      if (cancelled) return;
      setReadyState(status);
      if (!status.ready) return;

      const [gDir, projList, modelData] = await Promise.all([
        window.opencodeAPI.getGeneralDirectory(),
        window.opencodeAPI.listProjects(),
        window.opencodeAPI.listModels(),
      ]);
      if (cancelled) return;

      setGeneralDir(gDir);
      setProjects(projList);
      if (gDir) {
        await window.opencodeAPI.subscribeDirectory(gDir);
        await loadSessions(gDir);
      }
      setModels(modelData.models);
      const savedKey = localStorage.getItem(MODEL_STORAGE_KEY);
      const hasSavedModel =
        savedKey &&
        modelData.models.some((m) => `${m.providerID}::${m.modelID}` === savedKey);

      if (hasSavedModel) {
        setSelectedModelKey(savedKey);
      } else if (modelData.defaultModel) {
        setSelectedModelKey(
          `${modelData.defaultModel.providerID}::${modelData.defaultModel.modelID}`,
        );
      }

      let savedChat: { directory?: string; sessionId?: string | null } | null = null;
      try {
        const raw = localStorage.getItem(LAST_CHAT_STORAGE_KEY);
        if (raw) savedChat = JSON.parse(raw) as { directory?: string; sessionId?: string | null };
      } catch {
        savedChat = null;
      }

      const isValidSavedDir = Boolean(
        savedChat?.directory &&
          (savedChat.directory === gDir ||
            projList.some((p) => p.directory === savedChat?.directory)),
      );
      const targetDir = isValidSavedDir
        ? savedChat!.directory!
        : (projList[0]?.directory ?? gDir);

      if (targetDir) {
        setActiveProjectDir(targetDir);
        await window.opencodeAPI.subscribeDirectory(targetDir);
        const sessions =
          targetDir === gDir
            ? await window.opencodeAPI.listSessions(gDir)
            : await loadSessions(targetDir);
        if (cancelled) return;

        const hasSavedSession =
          savedChat?.directory === targetDir &&
          typeof savedChat.sessionId === 'string' &&
          sessions.some((s) => s.id === savedChat.sessionId);

        const targetSessionId = hasSavedSession
          ? savedChat!.sessionId!
          : savedChat?.directory === targetDir && savedChat.sessionId === null
            ? null
            : (sessions[0]?.id ?? null);

        if (targetSessionId) {
          setActiveSessionId(targetSessionId);
          await loadMessages(targetDir, targetSessionId);
        }
        await refreshMcp(targetDir);
      }

      bootstrappedRef.current = true;
    }

    void bootstrap();
    return () => {
      cancelled = true;
    };
  }, [loadMessages, loadSessions, refreshMcp]);

  useEffect(() => {
    if (!bootstrappedRef.current || !activeProjectDir) return;
    try {
      localStorage.setItem(
        LAST_CHAT_STORAGE_KEY,
        JSON.stringify({ directory: activeProjectDir, sessionId: activeSessionId }),
      );
    } catch {
      // Ignore storage errors
    }
  }, [activeProjectDir, activeSessionId]);

  useEffect(() => {
    const unsubPageMcps = window.opencodeAPI.onPageMcpsUpdated((items) => {
      setPageMcps(items);
      if (activeProjectDir) {
        void refreshMcp(activeProjectDir);
      }
    });
    const unsub = window.opencodeAPI.onEvent((ev) => {
      if (ev.directory !== activeProjectDir) return;

      if (ev.type === 'session.idle') {
        setIsBusy(false);
        if (activeSessionId) {
          void loadMessages(activeProjectDir, activeSessionId);
          void loadSessions(activeProjectDir);
        }
      } else if (ev.type === 'session.updated') {
        void loadSessions(activeProjectDir);
      } else if (
        ev.type === 'message.updated' ||
        ev.type === 'message.part.updated' ||
        ev.type === 'message.part.delta'
      ) {
        if (activeSessionId) {
          void loadMessages(activeProjectDir, activeSessionId);
        }
      } else if (ev.type === 'permission.asked') {
        const payload = ev.payload as { properties?: OpenCodePermissionItem };
        if (payload.properties) {
          setPendingPermission(payload.properties);
        }
      } else if (ev.type === 'mcp.tools.changed') {
        void refreshMcp(activeProjectDir);
      }
    });
    return () => {
      unsubPageMcps();
      unsub();
    };
  }, [activeProjectDir, activeSessionId, loadMessages, loadSessions, refreshMcp]);

  const handleSelectProject = async (directory: string) => {
    setActiveProjectDir(directory);
    await window.opencodeAPI.subscribeDirectory(directory);
    const sessions = await loadSessions(directory);
    if (sessions.length > 0) {
      setActiveSessionId(sessions[0].id);
      await loadMessages(directory, sessions[0].id);
    } else {
      setActiveSessionId(null);
      setMessages([]);
    }
    await refreshMcp(directory);
  };

  const handleAddProject = async () => {
    const item = await window.opencodeAPI.pickProjectDirectory();
    if (!item) return;
    setProjects((prev) => {
      if (prev.some((p) => p.directory === item.directory)) return prev;
      return [item, ...prev];
    });
    await handleSelectProject(item.directory);
  };

  const handleDeleteProject = async (directory: string) => {
    await window.opencodeAPI.deleteProject(directory);
    const remaining = projects.filter((p) => p.directory !== directory);
    setProjects(remaining);
    setSessionsByProject((prev) => {
      const next = { ...prev };
      delete next[directory];
      return next;
    });
    if (activeProjectDir === directory) {
      if (remaining.length > 0) {
        await handleSelectProject(remaining[0].directory);
      } else if (generalDir) {
        await handleNewGeneralChat();
      } else {
        setActiveProjectDir('');
        setActiveSessionId(null);
        setMessages([]);
      }
    }
  };

  const handleNewConversation = () => {
    setActiveSessionId(null);
    setMessages([]);
    setViewMode('chat');
  };

  const handleNewGeneralChat = async () => {
    if (!generalDir) return;
    setActiveProjectDir(generalDir);
    await window.opencodeAPI.subscribeDirectory(generalDir);
    setActiveSessionId(null);
    setMessages([]);
    setViewMode('chat');
  };

  const handleNewChatInProject = async (directory: string) => {
    setActiveProjectDir(directory);
    await window.opencodeAPI.subscribeDirectory(directory);
    await loadSessions(directory);
    setActiveSessionId(null);
    setMessages([]);
    setViewMode('chat');
  };

  const handleDeleteSession = async (directory: string, sessionId: string) => {
    await window.opencodeAPI.deleteSession(directory, sessionId);
    const updated = await loadSessions(directory);
    if (activeSessionId === sessionId) {
      if (updated.length > 0) {
        setActiveSessionId(updated[0].id);
        await loadMessages(directory, updated[0].id);
      } else {
        setActiveSessionId(null);
        setMessages([]);
      }
    }
  };

  const executePrompt = useCallback(
    async (opts: {
      text: string;
      files: Array<{ path: string; name: string }>;
      resourcesToSend: OpenCodeResourceItem[];
      forceNewChat?: boolean;
    }) => {
      if (!activeProjectDir) return;
      let targetSessionId = opts.forceNewChat ? null : activeSessionId;
      if (!targetSessionId) {
        const created = await window.opencodeAPI.createSession(activeProjectDir);
        targetSessionId = created.id;
        setActiveSessionId(targetSessionId);
        if (opts.forceNewChat) {
          setMessages([]);
        }
      }

      const [providerID, modelID] = selectedModelKey.split('::');
      const model = providerID && modelID ? { providerID, modelID } : undefined;

      setIsBusy(true);

      const trimmed = opts.text.trim();
      const cmdMatch = trimmed.match(/^\/([^\s]+)(?:\s+([\s\S]*))?$/);
      if (cmdMatch && commands.some((c) => c.name === cmdMatch[1])) {
        await window.opencodeAPI.runCommand({
          directory: activeProjectDir,
          sessionID: targetSessionId,
          command: cmdMatch[1],
          args: cmdMatch[2] ?? '',
          model,
        });
        return;
      }

      await window.opencodeAPI.sendPrompt({
        directory: activeProjectDir,
        sessionID: targetSessionId,
        text: opts.text,
        files: opts.files,
        resources: opts.resourcesToSend,
        model,
      });
    },
    [activeProjectDir, activeSessionId, commands, selectedModelKey],
  );

  useEffect(() => {
    const unsubAttach = window.opencodeAPI.onAttachResource((res) => {
      setViewMode('chat');
      setPendingInsert({
        id: ++insertCounterRef.current,
        kind: 'resource',
        resource: res,
      });
    });
    const unsubSignal = window.opencodeAPI.onPromptSignal((signal) => {
      setViewMode('chat');
      const incomingResources = signal.resources ?? [];
      if (signal.mode === 'draft') {
        if (signal.newChat) {
          setActiveSessionId(null);
          setMessages([]);
        }
        setPendingDraft({
          id: ++insertCounterRef.current,
          text: signal.text,
          resources: incomingResources,
        });
        return;
      }

      if (signal.mode === 'send' && readyState.ready && activeProjectDir) {
        if (signal.requiresApproval) {
          setPendingPagePrompt(signal);
          return;
        }
        void executePrompt({
          text: signal.text,
          files: [],
          resourcesToSend: incomingResources,
          forceNewChat: signal.newChat,
        });
      }
    });
    return () => {
      unsubAttach();
      unsubSignal();
    };
  }, [activeProjectDir, executePrompt, readyState.ready]);

  useEffect(() => {
    const handleWindowResize = () => setPaneWidth(window.innerWidth);
    window.addEventListener('resize', handleWindowResize);
    return () => window.removeEventListener('resize', handleWindowResize);
  }, []);

  const isDesktopLayout = paneWidth >= 780;

  const activeTitle = useMemo(() => {
    if (viewMode === 'customizations') return 'Customizations (MCP)';
    if (viewMode === 'settings') return 'Settings';
    const current = (sessionsByProject[activeProjectDir] ?? []).find(
      (s) => s.id === activeSessionId,
    );
    return current?.title || 'New Conversation';
  }, [activeProjectDir, activeSessionId, sessionsByProject, viewMode]);

  return (
    <div className={`sidebar-root ${isDesktopLayout ? 'desktop-mode' : ''}`}>
      <div
        className="resize-handle"
        onPointerDown={(e) => {
          isResizingRef.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!isResizingRef.current) return;
          void window.browserAPI.resizeSidebarToScreenX(e.screenX);
        }}
        onPointerUp={(e) => {
          isResizingRef.current = false;
          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
          }
        }}
        onPointerCancel={() => {
          isResizingRef.current = false;
        }}
        title="Drag to resize"
      />

      {isDesktopLayout && (
        <NavigationDrawer
          isOpen={drawerOpen}
          docked
          viewMode={viewMode}
          generalDir={generalDir}
          projects={projects}
          activeProjectDir={activeProjectDir}
          sessionsByProject={sessionsByProject}
          activeSessionId={activeSessionId}
          onClose={() => setDrawerOpen(false)}
          onNewConversation={handleNewConversation}
          onNewGeneralChat={() => void handleNewGeneralChat()}
          onSelectViewMode={setViewMode}
          onSelectProject={(dir) => void handleSelectProject(dir)}
          onNewChatInProject={(dir) => void handleNewChatInProject(dir)}
          onAddProject={() => void handleAddProject()}
          onDeleteProject={(dir) => void handleDeleteProject(dir)}
          onSelectSession={(dir, id) => {
            setActiveProjectDir(dir);
            setActiveSessionId(id);
            void window.opencodeAPI.subscribeDirectory(dir);
            void loadMessages(dir, id);
            void refreshMcp(dir);
          }}
          onDeleteSession={(dir, id) => void handleDeleteSession(dir, id)}
        />
      )}

      <div className="agent-main-col">
        <SidebarHeader
          title={activeTitle}
          showDrawerButton={!isDesktopLayout}
          onOpenDrawer={() => setDrawerOpen(true)}
          onNewChat={handleNewConversation}
        />

      {!readyState.ready && (
        <div className={`sb-status-banner ${readyState.error ? 'error' : ''}`}>
          {readyState.error
            ? `Failed to start OpenCode: ${readyState.error}`
            : 'Starting OpenCode server…'}
        </div>
      )}

      {viewMode === 'chat' && (
        <>
          <MessageList messages={messages} isBusy={isBusy} />

          {pendingPagePrompt && (
            <div className="permission-card">
              <div style={{ fontSize: 12 }}>
                Page requests to run prompt:
              </div>
              <div
                style={{
                  fontSize: 11,
                  color: 'var(--sb-muted)',
                  maxHeight: 54,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {pendingPagePrompt.text}
              </div>
              <div className="permission-actions">
                <button
                  type="button"
                  className="small-btn"
                  onClick={() => {
                    const sig = pendingPagePrompt;
                    setPendingPagePrompt(null);
                    void executePrompt({
                      text: sig.text,
                      files: [],
                      resourcesToSend: sig.resources ?? [],
                      forceNewChat: sig.newChat,
                    });
                  }}
                >
                  Allow once
                </button>
                <button
                  type="button"
                  className="small-btn"
                  onClick={() => {
                    const sig = pendingPagePrompt;
                    setPendingPagePrompt(null);
                    if (sig.originKey) {
                      void window.opencodeAPI.authorizePagePromptOrigin(sig.originKey);
                    }
                    void executePrompt({
                      text: sig.text,
                      files: [],
                      resourcesToSend: sig.resources ?? [],
                      forceNewChat: sig.newChat,
                    });
                  }}
                >
                  Always for this page
                </button>
                <button
                  type="button"
                  className="small-btn"
                  onClick={() => setPendingPagePrompt(null)}
                >
                  Deny
                </button>
              </div>
            </div>
          )}

          {pendingPermission && (
            <div className="permission-card">
              <div style={{ fontSize: 12 }}>
                Permission requested: <strong>{pendingPermission.permission}</strong>
              </div>
              <div className="permission-actions">
                <button
                  type="button"
                  className="small-btn"
                  onClick={() => {
                    void window.opencodeAPI.replyPermission({
                      directory: activeProjectDir,
                      requestID: pendingPermission.id,
                      reply: 'once',
                    });
                    setPendingPermission(null);
                  }}
                >
                  Allow once
                </button>
                <button
                  type="button"
                  className="small-btn"
                  onClick={() => {
                    void window.opencodeAPI.replyPermission({
                      directory: activeProjectDir,
                      requestID: pendingPermission.id,
                      reply: 'reject',
                    });
                    setPendingPermission(null);
                  }}
                >
                  Reject
                </button>
              </div>
            </div>
          )}

          <Composer
            text={promptText}
            activeProjectDir={activeProjectDir}
            pendingInsert={pendingInsert}
            pendingDraft={pendingDraft}
            models={models}
            commands={commands}
            agents={agents}
            resources={resources}
            pageMcps={pageMcps}
            workspaceMcps={mcpItems.filter(
              (m) => !pageMcps.some((p) => p.uniqueName === m.name),
            )}
            selectedModelKey={selectedModelKey}
            isBusy={isBusy}
            disabled={!readyState.ready || !activeProjectDir}
            onTextChange={setPromptText}
            onConsumePendingInsert={() => setPendingInsert(null)}
            onConsumePendingDraft={() => setPendingDraft(null)}
            onRefreshResources={() => {
              if (!activeProjectDir) return;
              void window.opencodeAPI
                .listResources(activeProjectDir)
                .then(setResources)
                .catch(() => {});
            }}
            onPickFiles={() => {
              if (!activeProjectDir) return;
              void window.opencodeAPI.pickFiles(activeProjectDir).then((picked) => {
                if (picked.length > 0) {
                  setPendingInsert({
                    id: ++insertCounterRef.current,
                    kind: 'file',
                    file: picked[0],
                  });
                }
              });
            }}
            onSelectModel={(key) => {
              setSelectedModelKey(key);
              localStorage.setItem(MODEL_STORAGE_KEY, key);
            }}
            onTogglePageMcp={(tabId, enabled) =>
              void window.opencodeAPI.togglePageMcp(tabId, enabled)
            }
            onConnectWorkspaceMcp={(name) =>
              void window.opencodeAPI
                .connectMcp(name, activeProjectDir)
                .then(() => refreshMcp(activeProjectDir))
            }
            onDisconnectWorkspaceMcp={(name) =>
              void window.opencodeAPI
                .disconnectMcp(name, activeProjectDir)
                .then(() => refreshMcp(activeProjectDir))
            }
            onOpenCustomizations={() => setViewMode('customizations')}
            onSendPayload={(payload) => {
              setPromptText('');
              void executePrompt({
                text: payload.text,
                files: payload.files,
                resourcesToSend: payload.resources,
              });
            }}
            onAbort={() => {
              if (activeProjectDir && activeSessionId) {
                void window.opencodeAPI.abortSession(activeProjectDir, activeSessionId);
                setIsBusy(false);
              }
            }}
          />
        </>
      )}

      {viewMode === 'customizations' && (() => {
        const pageMcpNames = new Set(pageMcps.map((p) => p.uniqueName));
        const workspaceMcps = mcpItems.filter((m) => !pageMcpNames.has(m.name));
        return (
          <div className="subview">
            <div className="subview-header">
              <span className="subview-title">Page MCP Servers (Ephemeral)</span>
              <button
                type="button"
                className="small-btn"
                onClick={() => void refreshMcp(activeProjectDir)}
              >
                Refresh
              </button>
            </div>
            {pageMcps.length === 0 ? (
              <div className="card" style={{ color: 'var(--sb-muted)' }}>
                No open tab has registered a page MCP server.
              </div>
            ) : (
              pageMcps.map((pm) => (
                <div key={pm.tabId} className="card">
                  <div className="mcp-row">
                    <strong>{pm.displayName}</strong>
                    <span className={`badge ${pm.status}`}>{pm.status}</span>
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--sb-muted)' }}>
                    Tab: {pm.pageTitle} ({pm.tabId})
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span style={{ fontSize: 11, color: 'var(--sb-muted)' }}>
                      {pm.enabled ? 'Active' : 'Disabled'}
                    </span>
                    <label className="mcp-switch">
                      <input
                        type="checkbox"
                        checked={pm.enabled}
                        onChange={(e) =>
                          void window.opencodeAPI.togglePageMcp(pm.tabId, e.target.checked)
                        }
                      />
                      <span className="mcp-slider" />
                    </label>
                  </div>
                </div>
              ))
            )}

            <div className="subview-header" style={{ marginTop: 8 }}>
              <span className="subview-title">Workspace MCP Servers</span>
            </div>
            {workspaceMcps.length === 0 ? (
              <div className="card" style={{ color: 'var(--sb-muted)' }}>
                No persistent MCP servers configured for this workspace.
              </div>
            ) : (
              workspaceMcps.map((mcp) => (
                <div key={mcp.name} className="card">
                  <div className="mcp-row">
                    <strong>{mcp.name}</strong>
                    <span className={`badge ${mcp.status}`}>{mcp.status}</span>
                  </div>
                  {mcp.error && (
                    <span style={{ fontSize: 11, color: '#ff9496' }}>{mcp.error}</span>
                  )}
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      className="small-btn"
                      onClick={() =>
                        void window.opencodeAPI
                          .connectMcp(mcp.name, activeProjectDir)
                          .then(() => refreshMcp(activeProjectDir))
                      }
                    >
                      Connect
                    </button>
                    <button
                      type="button"
                      className="small-btn"
                      onClick={() =>
                        void window.opencodeAPI
                          .disconnectMcp(mcp.name, activeProjectDir)
                          .then(() => refreshMcp(activeProjectDir))
                      }
                    >
                      Disconnect
                    </button>
                  </div>
                </div>
              ))
            )}

            <div className="subview-header" style={{ marginTop: 8 }}>
              <span className="subview-title">Skills ({skills.length})</span>
            </div>
            {skills.length === 0 ? (
              <div className="card" style={{ color: 'var(--sb-muted)' }}>
                No skills found for this workspace.
              </div>
            ) : (
              skills.map((skill) => (
                <div key={skill.name} className="card">
                  <div className="mcp-row">
                    <strong>/{skill.name}</strong>
                    <span className="badge">skill</span>
                  </div>
                  {skill.description && (
                    <span style={{ fontSize: 12, color: 'var(--sb-muted)' }}>
                      {skill.description}
                    </span>
                  )}
                </div>
              ))
            )}
          </div>
        );
      })()}

      {viewMode === 'settings' && (
        <div className="subview">
          <div className="subview-title">Settings</div>
          <div className="card">
            <div>
              <strong>Active workspace:</strong>
            </div>
            <div style={{ fontSize: 12, color: 'var(--sb-muted)', wordBreak: 'break-all' }}>
              {activeProjectDir || 'None'}
            </div>
            <div style={{ fontSize: 12, color: 'var(--sb-muted)', marginTop: 6 }}>
              Providers, API keys, and OAuth subscriptions are managed through OpenCode
              configuration (`opencode auth login` or `opencode.json`).
            </div>
          </div>
        </div>
      )}

      </div>

      {!isDesktopLayout && (
        <NavigationDrawer
          isOpen={drawerOpen}
          viewMode={viewMode}
          generalDir={generalDir}
          projects={projects}
          activeProjectDir={activeProjectDir}
          sessionsByProject={sessionsByProject}
          activeSessionId={activeSessionId}
          onClose={() => setDrawerOpen(false)}
          onNewConversation={handleNewConversation}
          onNewGeneralChat={() => void handleNewGeneralChat()}
          onSelectViewMode={setViewMode}
          onSelectProject={(dir) => void handleSelectProject(dir)}
          onNewChatInProject={(dir) => void handleNewChatInProject(dir)}
          onAddProject={() => void handleAddProject()}
          onDeleteProject={(dir) => void handleDeleteProject(dir)}
          onSelectSession={(dir, id) => {
            setActiveProjectDir(dir);
            setActiveSessionId(id);
            void window.opencodeAPI.subscribeDirectory(dir);
            void loadMessages(dir, id);
            void refreshMcp(dir);
          }}
          onDeleteSession={(dir, id) => void handleDeleteSession(dir, id)}
        />
      )}
    </div>
  );
}
