import { KeyboardEvent, useEffect, useMemo, useRef, useState } from 'react';
import type {
  OpenCodeAgentItem,
  OpenCodeCommandItem,
  OpenCodeMcpItem,
  OpenCodeModelOption,
  PageMcpItem,
} from '../../../electron/types';
import { McpStatusPicker } from './McpStatusPicker';
import { ModelPicker } from './ModelPicker';

interface ComposerProps {
  text: string;
  activeProjectDir: string;
  attachedFiles: Array<{ path: string; name: string }>;
  models: OpenCodeModelOption[];
  commands: OpenCodeCommandItem[];
  agents: OpenCodeAgentItem[];
  pageMcps: PageMcpItem[];
  workspaceMcps: OpenCodeMcpItem[];
  selectedModelKey: string;
  isBusy: boolean;
  disabled: boolean;
  onTextChange: (value: string) => void;
  onPickFiles: () => void;
  onAttachFile: (file: { path: string; name: string }) => void;
  onRemoveFile: (path: string) => void;
  onSelectModel: (key: string) => void;
  onTogglePageMcp: (tabId: string, enabled: boolean) => void;
  onConnectWorkspaceMcp: (name: string) => void;
  onDisconnectWorkspaceMcp: (name: string) => void;
  onOpenCustomizations: () => void;
  onSend: () => void;
  onAbort: () => void;
}

type AutocompleteItem =
  | { id: string; label: string; detail?: string; badge: string; kind: 'command'; value: string }
  | { id: string; label: string; detail?: string; badge: string; kind: 'agent'; value: string }
  | { id: string; label: string; detail?: string; badge: string; kind: 'file'; value: string };

export function Composer({
  text,
  activeProjectDir,
  attachedFiles,
  models,
  commands,
  agents,
  pageMcps,
  workspaceMcps,
  selectedModelKey,
  isBusy,
  disabled,
  onTextChange,
  onPickFiles,
  onAttachFile,
  onRemoveFile,
  onSelectModel,
  onTogglePageMcp,
  onConnectWorkspaceMcp,
  onDisconnectWorkspaceMcp,
  onOpenCustomizations,
  onSend,
  onAbort,
}: ComposerProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [cursorPos, setCursorPos] = useState(0);
  const [fileMatches, setFileMatches] = useState<string[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [dismissedTrigger, setDismissedTrigger] = useState<string | null>(null);

  const trigger = useMemo(() => {
    const beforeCursor = text.slice(0, cursorPos);
    const slashMatch = beforeCursor.match(/^\/([^\s]*)$/);
    if (slashMatch) {
      return { type: '/' as const, query: slashMatch[1], start: 0, end: cursorPos };
    }
    const atMatch = beforeCursor.match(/(?:^|\s)@([^\s]*)$/);
    if (atMatch) {
      const token = `@${atMatch[1]}`;
      const start = beforeCursor.length - token.length;
      return { type: '@' as const, query: atMatch[1], start, end: cursorPos };
    }
    return null;
  }, [text, cursorPos]);

  useEffect(() => {
    if (!trigger || trigger.type !== '@' || !activeProjectDir) {
      setFileMatches([]);
      return;
    }
    let cancelled = false;
    void window.opencodeAPI.findFiles(activeProjectDir, trigger.query).then((files) => {
      if (!cancelled) setFileMatches(files);
    });
    return () => {
      cancelled = true;
    };
  }, [activeProjectDir, trigger?.type, trigger?.query]);

  const suggestions: AutocompleteItem[] = useMemo(() => {
    if (!trigger) return [];
    const q = trigger.query.toLowerCase();

    if (trigger.type === '/') {
      return commands
        .filter((c) => c.name.toLowerCase().includes(q))
        .slice(0, 12)
        .map((c) => ({
          id: `cmd-${c.name}`,
          label: `/${c.name}`,
          detail: c.description,
          badge: c.kind === 'skill' ? 'skill' : 'cmd',
          kind: 'command',
          value: c.name,
        }));
    }

    const agentItems: AutocompleteItem[] = agents
      .filter((a) => a.name.toLowerCase().includes(q))
      .slice(0, 5)
      .map((a) => ({
        id: `agent-${a.name}`,
        label: `@${a.name}`,
        detail: a.description,
        badge: 'agent',
        kind: 'agent',
        value: a.name,
      }));

    const fileItems: AutocompleteItem[] = fileMatches.slice(0, 10).map((relPath) => ({
      id: `file-${relPath}`,
      label: relPath,
      badge: 'file',
      kind: 'file',
      value: relPath,
    }));

    return [...agentItems, ...fileItems];
  }, [agents, commands, fileMatches, trigger]);

  useEffect(() => {
    setSelectedIndex(0);
    setDismissedTrigger(null);
  }, [trigger?.type, trigger?.query]);

  const isMenuVisible =
    Boolean(trigger) &&
    suggestions.length > 0 &&
    dismissedTrigger !== `${trigger?.type}:${trigger?.start}`;

  const applySuggestion = (item: AutocompleteItem) => {
    if (!trigger) return;
    const before = text.slice(0, trigger.start);
    const after = text.slice(trigger.end);

    if (item.kind === 'command') {
      const next = `/${item.value} ${after.trimStart()}`;
      onTextChange(next);
      setCursorPos(item.value.length + 2);
    } else if (item.kind === 'agent') {
      const inserted = `@${item.value} `;
      onTextChange(`${before}${inserted}${after}`);
      setCursorPos(before.length + inserted.length);
    } else {
      const sep = activeProjectDir.includes('\\') ? '\\' : '/';
      const fullPath = `${activeProjectDir}${sep}${item.value.replace(/\//g, sep)}`;
      const name = item.value.split(/[\\/]/).pop() || item.value;
      onAttachFile({ path: fullPath, name });
      onTextChange(`${before}${after}`.replace(/\s{2,}/g, ' '));
      setCursorPos(before.length);
    }
    textareaRef.current?.focus();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (isMenuVisible) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => (prev + 1) % suggestions.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) => (prev - 1 + suggestions.length) % suggestions.length);
        return;
      }
      if (e.key === 'Tab' || (e.key === 'Enter' && !e.shiftKey)) {
        e.preventDefault();
        applySuggestion(suggestions[selectedIndex]);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        if (trigger) setDismissedTrigger(`${trigger.type}:${trigger.start}`);
        return;
      }
    }

    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!isBusy && !disabled && (text.trim() || attachedFiles.length > 0)) {
        onSend();
      }
    }
  };

  return (
    <div className="composer-wrap">
      <div className="composer-box">
        {isMenuVisible && (
          <div className="autocomplete-popover">
            {suggestions.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                className={`autocomplete-item ${idx === selectedIndex ? 'active' : ''}`}
                onMouseEnter={() => setSelectedIndex(idx)}
                onMouseDown={(e) => {
                  e.preventDefault();
                  applySuggestion(item);
                }}
              >
                <div className="autocomplete-main">
                  <span className="autocomplete-label">{item.label}</span>
                  {item.detail && <span className="autocomplete-desc">{item.detail}</span>}
                </div>
                <span className="autocomplete-badge">{item.badge}</span>
              </button>
            ))}
          </div>
        )}

        {attachedFiles.length > 0 && (
          <div className="attached-files">
            {attachedFiles.map((file) => (
              <span key={file.path} className="file-chip">
                <span>{file.name}</span>
                <button type="button" onClick={() => onRemoveFile(file.path)}>
                  ×
                </button>
              </span>
            ))}
          </div>
        )}

        <textarea
          ref={textareaRef}
          className="composer-input"
          placeholder="Ask anything... (/ commands, @ files or agents)"
          value={text}
          disabled={disabled}
          onChange={(e) => {
            onTextChange(e.target.value);
            setCursorPos(e.target.selectionStart ?? e.target.value.length);
          }}
          onClick={(e) => setCursorPos(e.currentTarget.selectionStart ?? text.length)}
          onKeyUp={(e) => setCursorPos(e.currentTarget.selectionStart ?? text.length)}
          onKeyDown={handleKeyDown}
        />

        <div className="composer-toolbar">
          <div className="composer-left">
            <button
              type="button"
              className="icon-btn"
              title="Attach project files"
              onClick={onPickFiles}
              disabled={disabled}
            >
              ＋
            </button>

            <ModelPicker
              models={models}
              selectedModelKey={selectedModelKey}
              disabled={disabled}
              onSelectModel={onSelectModel}
            />

            <McpStatusPicker
              pageMcps={pageMcps}
              workspaceMcps={workspaceMcps}
              onTogglePageMcp={onTogglePageMcp}
              onConnectWorkspaceMcp={onConnectWorkspaceMcp}
              onDisconnectWorkspaceMcp={onDisconnectWorkspaceMcp}
              onOpenCustomizations={onOpenCustomizations}
            />
          </div>

          {isBusy ? (
            <button
              type="button"
              className="send-btn stop"
              title="Stop"
              onClick={onAbort}
            >
              ■
            </button>
          ) : (
            <button
              type="button"
              className="send-btn"
              title="Send"
              disabled={disabled || (!text.trim() && attachedFiles.length === 0)}
              onClick={onSend}
            >
              ↑
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
