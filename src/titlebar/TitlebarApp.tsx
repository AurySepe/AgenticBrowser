import { useEffect, useState } from 'react';
import type { SidebarLayoutState } from '../../electron/types';

export default function TitlebarApp() {
  const [layout, setLayout] = useState<SidebarLayoutState>({
    isBrowserOpen: true,
    isOpen: true,
    splitRatio: 0.5,
    width: 640,
  });

  useEffect(() => {
    void window.browserAPI.getSidebarState().then(setLayout);
    return window.browserAPI.onSidebarUpdated(setLayout);
  }, []);

  return (
    <div className="titlebar">
      <div className="titlebar-brand">
        <span className="brand-dot" />
        <span>AgenticBrowser</span>
      </div>

      <div className="titlebar-toggles">
        <button
          type="button"
          className={`pane-toggle-btn ${layout.isBrowserOpen ? 'active' : ''}`}
          onClick={() => void window.browserAPI.toggleBrowser()}
          title="Toggle Browser Pane (Ctrl+Shift+B)"
        >
          <BrowserPaneIcon />
          <span>Browser</span>
        </button>

        <button
          type="button"
          className={`pane-toggle-btn ${layout.isOpen ? 'active' : ''}`}
          onClick={() => void window.browserAPI.toggleSidebar()}
          title="Toggle Agent Pane (Ctrl+B)"
        >
          <AgentPaneIcon />
          <span>Agent</span>
        </button>
      </div>
    </div>
  );
}

function BrowserPaneIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M9 3v18" />
    </svg>
  );
}

function AgentPaneIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M15 3v18" />
    </svg>
  );
}
