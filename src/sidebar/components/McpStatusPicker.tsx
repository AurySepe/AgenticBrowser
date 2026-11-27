import { useEffect, useMemo, useRef, useState } from 'react';
import type { OpenCodeMcpItem, PageMcpItem } from '../../../electron/types';

interface McpStatusPickerProps {
  pageMcps: PageMcpItem[];
  workspaceMcps: OpenCodeMcpItem[];
  onTogglePageMcp: (tabId: string, enabled: boolean) => void;
  onConnectWorkspaceMcp: (name: string) => void;
  onDisconnectWorkspaceMcp: (name: string) => void;
  onOpenCustomizations: () => void;
}

export function McpStatusPicker({
  pageMcps,
  workspaceMcps,
  onTogglePageMcp,
  onConnectWorkspaceMcp,
  onDisconnectWorkspaceMcp,
  onOpenCustomizations,
}: McpStatusPickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const pageCount = useMemo(
    () => pageMcps.filter((p) => p.enabled && p.status === 'connected').length,
    [pageMcps],
  );
  const globalCount = useMemo(
    () => workspaceMcps.filter((m) => m.status === 'connected').length,
    [workspaceMcps],
  );

  useEffect(() => {
    if (!isOpen) return;
    const handleOutsideClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    window.addEventListener('mousedown', handleOutsideClick);
    return () => window.removeEventListener('mousedown', handleOutsideClick);
  }, [isOpen]);

  return (
    <div className="mcp-picker" ref={containerRef}>
      <button
        type="button"
        className={`mcp-trigger ${pageCount + globalCount > 0 ? 'has-active' : ''}`}
        onClick={() => setIsOpen((prev) => !prev)}
        title="Active MCP servers"
      >
        {pageCount === 0 && globalCount === 0 ? (
          <span className="mcp-pill-part">
            <span className="mcp-dot off" />
            <span>0 MCP</span>
          </span>
        ) : (
          <>
            {pageCount > 0 && (
              <span className="mcp-pill-part">
                <span className="mcp-dot page" />
                <span>{pageCount} Page</span>
              </span>
            )}
            {globalCount > 0 && (
              <span className="mcp-pill-part">
                <span className="mcp-dot global" />
                <span>{globalCount} Global</span>
              </span>
            )}
          </>
        )}
      </button>

      {isOpen && (
        <div className="mcp-popover">
          <div className="mcp-popover-section">
            <div className="mcp-popover-header">
              <span>Page MCPs (Ephemeral)</span>
              <span className="badge connected">{pageCount}</span>
            </div>
            {pageMcps.length === 0 ? (
              <div className="mcp-popover-empty">No open tab exposes an MCP server.</div>
            ) : (
              pageMcps.map((pm) => (
                <div
                  key={pm.tabId}
                  className={`mcp-popover-item ${pm.enabled ? 'page' : ''}`}
                >
                  <div className="mcp-popover-info">
                    <div className="mcp-popover-name">
                      <span className={`mcp-dot ${pm.enabled ? 'page' : 'off'}`} />
                      <span>{pm.displayName}</span>
                    </div>
                    <div className="mcp-popover-sub">
                      {pm.pageTitle} · {pm.tabId}
                    </div>
                  </div>
                  <label className="mcp-switch" title={pm.enabled ? 'Disable' : 'Enable'}>
                    <input
                      type="checkbox"
                      checked={pm.enabled}
                      onChange={(e) => onTogglePageMcp(pm.tabId, e.target.checked)}
                    />
                    <span className="mcp-slider" />
                  </label>
                </div>
              ))
            )}
          </div>

          <div className="mcp-popover-section">
            <div className="mcp-popover-header">
              <span>Workspace / Global MCPs</span>
              <span className="badge">{globalCount}</span>
            </div>
            {workspaceMcps.length === 0 ? (
              <div className="mcp-popover-empty">No persistent MCP servers configured.</div>
            ) : (
              workspaceMcps.map((mcp) => {
                const isConnected = mcp.status === 'connected';
                return (
                  <div key={mcp.name} className="mcp-popover-item">
                    <div className="mcp-popover-info">
                      <div className="mcp-popover-name">
                        <span className={`mcp-dot ${isConnected ? 'global' : 'off'}`} />
                        <span>{mcp.name}</span>
                      </div>
                      <div className="mcp-popover-sub">{mcp.status}</div>
                    </div>
                    <label
                      className="mcp-switch"
                      title={isConnected ? 'Disconnect' : 'Connect'}
                    >
                      <input
                        type="checkbox"
                        checked={isConnected}
                        onChange={(e) =>
                          e.target.checked
                            ? onConnectWorkspaceMcp(mcp.name)
                            : onDisconnectWorkspaceMcp(mcp.name)
                        }
                      />
                      <span className="mcp-slider" />
                    </label>
                  </div>
                );
              })
            )}
          </div>

          <button
            type="button"
            className="mcp-popover-footer-btn"
            onClick={() => {
              setIsOpen(false);
              onOpenCustomizations();
            }}
          >
            Manage in Customizations →
          </button>
        </div>
      )}
    </div>
  );
}
