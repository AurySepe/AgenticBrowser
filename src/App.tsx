import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import type { TabState, TabsSnapshot } from '../electron/types';

export default function App() {
  const [snapshot, setSnapshot] = useState<TabsSnapshot>({ tabs: [], activeTabId: null });
  const [urlInput, setUrlInput] = useState('');
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const urlInputRef = useRef<HTMLInputElement>(null);

  const activeTab: TabState | undefined = useMemo(
    () => snapshot.tabs.find((t) => t.id === snapshot.activeTabId),
    [snapshot],
  );

  useEffect(() => {
    void window.browserAPI.getTabsState().then(setSnapshot);
    void window.browserAPI.getSidebarState().then((s) => setIsSidebarOpen(s.isOpen));
    const unsubTabs = window.browserAPI.onTabsUpdated(setSnapshot);
    const unsubSidebar = window.browserAPI.onSidebarUpdated((s) => setIsSidebarOpen(s.isOpen));
    const unsubFocus = window.browserAPI.onFocusUrlBar(() => {
      urlInputRef.current?.focus();
      urlInputRef.current?.select();
    });

    return () => {
      unsubTabs();
      unsubSidebar();
      unsubFocus();
    };
  }, []);

  useEffect(() => {
    if (activeTab && document.activeElement !== urlInputRef.current) {
      setUrlInput(activeTab.url);
    }
  }, [activeTab?.id, activeTab?.url]);

  const handleSubmitUrl = (e: FormEvent) => {
    e.preventDefault();
    void window.browserAPI.navigate(urlInput);
    urlInputRef.current?.blur();
  };

  return (
    <header className="browser-chrome">
      <div className="tab-bar" role="tablist">
        {snapshot.tabs.map((tab) => {
          const isActive = tab.id === snapshot.activeTabId;
          return (
            <div
              key={tab.id}
              role="tab"
              aria-selected={isActive}
              className={`tab ${isActive ? 'active' : ''}`}
              onClick={() => void window.browserAPI.switchTab(tab.id)}
              title={tab.title}
            >
              <span className="tab-icon">
                {tab.isLoading ? (
                  <span className="spinner" />
                ) : tab.favicon ? (
                  <img src={tab.favicon} alt="" />
                ) : (
                  <GlobeIcon />
                )}
              </span>
              <span className="tab-title">{tab.title}</span>
              {tab.hasMcp && (
                <span className="tab-mcp-badge" title={`MCP Server: ${tab.mcpName ?? 'active'}`}>
                  MCP
                </span>
              )}
              <button
                type="button"
                className="tab-close"
                aria-label="Close tab"
                onClick={(e) => {
                  e.stopPropagation();
                  void window.browserAPI.closeTab(tab.id);
                }}
              >
                <CloseIcon />
              </button>
            </div>
          );
        })}

        <button
          type="button"
          className="new-tab-btn"
          title="New Tab (Ctrl+T)"
          onClick={() => void window.browserAPI.createTab()}
        >
          <PlusIcon />
        </button>
      </div>

      <div className="nav-bar">
        <button
          type="button"
          className="nav-btn"
          title="Back"
          disabled={!activeTab?.canGoBack}
          onClick={() => void window.browserAPI.goBack()}
        >
          <BackIcon />
        </button>

        <button
          type="button"
          className="nav-btn"
          title="Forward"
          disabled={!activeTab?.canGoForward}
          onClick={() => void window.browserAPI.goForward()}
        >
          <ForwardIcon />
        </button>

        <button
          type="button"
          className="nav-btn"
          title={activeTab?.isLoading ? 'Stop' : 'Reload (Ctrl+R)'}
          onClick={() =>
            void (activeTab?.isLoading ? window.browserAPI.stop() : window.browserAPI.reload())
          }
        >
          {activeTab?.isLoading ? <CloseIcon /> : <ReloadIcon />}
        </button>

        <form className="url-form" onSubmit={handleSubmitUrl}>
          <input
            ref={urlInputRef}
            type="text"
            className="url-input"
            value={urlInput}
            placeholder="Search Google or enter URL"
            onChange={(e) => setUrlInput(e.target.value)}
            onFocus={(e) => e.target.select()}
          />
        </form>

        <button
          type="button"
          className="nav-btn"
          title="DevTools (F12)"
          onClick={() => void window.browserAPI.openDevTools()}
        >
          <CodeIcon />
        </button>

        <button
          type="button"
          className={`nav-btn ${isSidebarOpen ? 'active' : ''}`}
          title="Toggle Agent Sidebar (Ctrl+B)"
          onClick={() => void window.browserAPI.toggleSidebar()}
        >
          <SidebarIcon />
        </button>
      </div>
    </header>
  );
}

function GlobeIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="10" />
      <path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  );
}

function BackIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="m15 18-6-6 6-6" />
    </svg>
  );
}

function ForwardIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="m9 18 6-6-6-6" />
    </svg>
  );
}

function ReloadIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M21 12a9 9 0 1 1-2.64-6.36" />
      <path d="M21 3v6h-6" />
    </svg>
  );
}

function CodeIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="m16 18 6-6-6-6M8 6l-6 6 6 6" />
    </svg>
  );
}

function SidebarIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M15 3v18" />
    </svg>
  );
}
