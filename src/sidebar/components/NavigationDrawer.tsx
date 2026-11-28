import { useEffect, useState } from 'react';
import type { OpenCodeProjectItem, OpenCodeSessionItem } from '../../../electron/types';

export type SidebarViewMode = 'chat' | 'customizations' | 'settings';

interface NavigationDrawerProps {
  isOpen: boolean;
  docked?: boolean;
  viewMode: SidebarViewMode;
  generalDir: string;
  projects: OpenCodeProjectItem[];
  activeProjectDir: string;
  sessionsByProject: Record<string, OpenCodeSessionItem[]>;
  activeSessionId: string | null;
  onClose: () => void;
  onNewConversation: () => void;
  onNewGeneralChat: () => void;
  onSelectViewMode: (mode: SidebarViewMode) => void;
  onSelectProject: (directory: string) => void;
  onNewChatInProject: (directory: string) => void;
  onAddProject: () => void;
  onDeleteProject: (directory: string) => void;
  onSelectSession: (directory: string, sessionId: string) => void;
  onDeleteSession: (directory: string, sessionId: string) => void;
}

export function NavigationDrawer({
  isOpen,
  docked = false,
  viewMode,
  generalDir,
  projects,
  activeProjectDir,
  sessionsByProject,
  activeSessionId,
  onClose,
  onNewConversation,
  onNewGeneralChat,
  onSelectViewMode,
  onSelectProject,
  onNewChatInProject,
  onAddProject,
  onDeleteProject,
  onSelectSession,
  onDeleteSession,
}: NavigationDrawerProps) {
  const [expandedDirs, setExpandedDirs] = useState<Record<string, boolean>>({});
  const [pendingDeleteProject, setPendingDeleteProject] = useState<OpenCodeProjectItem | null>(
    null,
  );

  useEffect(() => {
    if (activeProjectDir) {
      setExpandedDirs((prev) =>
        prev[activeProjectDir] === undefined ? { ...prev, [activeProjectDir]: true } : prev,
      );
    }
  }, [activeProjectDir]);

  if (!docked && !isOpen) return null;

  const toggleProject = (directory: string) => {
    setExpandedDirs((prev) => ({
      ...prev,
      [directory]: !(prev[directory] ?? directory === activeProjectDir),
    }));
  };

  const panelContent = (
    <aside
      className={docked ? 'drawer-panel docked' : 'drawer-panel'}
      onClick={(e) => e.stopPropagation()}
    >
      {!docked && (
        <div className="drawer-top">
          <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--sb-muted)' }}>
            AgenticBrowser
          </span>
          <button type="button" className="icon-btn" onClick={onClose} title="Close menu">
            ✕
          </button>
        </div>
      )}

        <button
          type="button"
          className="drawer-nav-btn"
          onClick={() => {
            onNewConversation();
            onClose();
          }}
        >
          <span>＋</span>
          <span>New Conversation</span>
        </button>

        <button
          type="button"
          className="drawer-nav-btn"
          onClick={() => {
            onNewGeneralChat();
            onClose();
          }}
        >
          <span>💬</span>
          <span>General Chat</span>
        </button>

        <button
          type="button"
          className={`drawer-nav-btn ${viewMode === 'customizations' ? 'active' : ''}`}
          onClick={() => {
            onSelectViewMode('customizations');
            onClose();
          }}
        >
          <span>⚙</span>
          <span>Customizations (MCP)</span>
        </button>

        {generalDir && (sessionsByProject[generalDir]?.length ?? 0) > 0 && (
          <div className="project-group">
            <div className="drawer-section-header">
              <span>General Chats</span>
            </div>
            {(sessionsByProject[generalDir] ?? []).map((session) => (
              <div
                key={session.id}
                className={`session-row ${session.id === activeSessionId ? 'active' : ''}`}
              >
                <button
                  type="button"
                  className="session-item"
                  onClick={() => {
                    onSelectSession(generalDir, session.id);
                    onSelectViewMode('chat');
                    onClose();
                  }}
                >
                  {session.title}
                </button>
                <button
                  type="button"
                  className="session-delete-btn"
                  title="Delete chat"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteSession(generalDir, session.id);
                  }}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="drawer-section-header">
          <span>Projects</span>
          <button
            type="button"
            className="icon-btn"
            style={{ width: 22, height: 22 }}
            title="Add project folder"
            onClick={onAddProject}
          >
            ＋
          </button>
        </div>

        {projects.map((proj) => {
          const isCurrentProj = proj.directory === activeProjectDir;
          const isExpanded = expandedDirs[proj.directory] ?? isCurrentProj;
          const sessions = sessionsByProject[proj.directory] ?? [];
          return (
            <div key={proj.directory} className="project-group">
              <div className={`project-row ${isCurrentProj ? 'active' : ''}`}>
                <button
                  type="button"
                  className="project-toggle"
                  onClick={() => {
                    if (!isCurrentProj) {
                      onSelectProject(proj.directory);
                      setExpandedDirs((prev) => ({ ...prev, [proj.directory]: true }));
                    } else {
                      toggleProject(proj.directory);
                    }
                  }}
                >
                  <span className="project-chevron">{isExpanded ? '▾' : '▸'}</span>
                  <span className="project-name">📁 {proj.name}</span>
                </button>
                <span className="project-actions">
                  <span className="project-count">{sessions.length}</span>
                  <button
                    type="button"
                    className="project-new-btn"
                    title={`New chat in ${proj.name}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onNewChatInProject(proj.directory);
                      onClose();
                    }}
                  >
                    ＋
                  </button>
                  <button
                    type="button"
                    className="project-delete-btn"
                    title={`Remove project ${proj.name}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      setPendingDeleteProject(proj);
                    }}
                  >
                    ×
                  </button>
                </span>
              </div>
              {isExpanded &&
                sessions.map((session) => (
                  <div
                    key={session.id}
                    className={`session-row ${session.id === activeSessionId ? 'active' : ''}`}
                  >
                    <button
                      type="button"
                      className="session-item"
                      onClick={() => {
                        onSelectSession(proj.directory, session.id);
                        onSelectViewMode('chat');
                        onClose();
                      }}
                    >
                      {session.title}
                    </button>
                    <button
                      type="button"
                      className="session-delete-btn"
                      title="Delete chat"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteSession(proj.directory, session.id);
                      }}
                    >
                      ×
                    </button>
                  </div>
                ))}
            </div>
          );
        })}

      <div className="drawer-footer">
        <button
          type="button"
          className={`drawer-nav-btn ${viewMode === 'settings' ? 'active' : ''}`}
          onClick={() => {
            onSelectViewMode('settings');
            onClose();
          }}
        >
          <span>☰</span>
          <span>Settings</span>
        </button>
      </div>
    </aside>
  );

  const confirmDialog = pendingDeleteProject && (
    <div
      className="confirm-backdrop"
      onClick={(e) => {
        e.stopPropagation();
        setPendingDeleteProject(null);
      }}
    >
      <div className="confirm-dialog" onClick={(e) => e.stopPropagation()}>
        <div className="confirm-title">Remove project?</div>
        <div className="confirm-body">
          Remove <strong>{pendingDeleteProject.name}</strong> from your project list? Files on disk
          will not be deleted.
        </div>
        <div className="confirm-path" title={pendingDeleteProject.directory}>
          {pendingDeleteProject.directory}
        </div>
        <div className="confirm-actions">
          <button
            type="button"
            className="confirm-btn cancel"
            onClick={() => setPendingDeleteProject(null)}
          >
            Cancel
          </button>
          <button
            type="button"
            className="confirm-btn danger"
            onClick={() => {
              const targetDir = pendingDeleteProject.directory;
              setPendingDeleteProject(null);
              onDeleteProject(targetDir);
            }}
          >
            Remove
          </button>
        </div>
      </div>
    </div>
  );

  if (docked) {
    return (
      <>
        {panelContent}
        {confirmDialog}
      </>
    );
  }

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      {panelContent}
      {confirmDialog}
    </div>
  );
}
