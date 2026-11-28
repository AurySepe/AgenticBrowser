import {
  ClipboardEvent,
  KeyboardEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type {
  OpenCodeAgentItem,
  OpenCodeCommandItem,
  OpenCodeMcpItem,
  OpenCodeModelOption,
  OpenCodeResourceItem,
  PageMcpItem,
} from '../../../electron/types';
import { McpStatusPicker } from './McpStatusPicker';
import { ModelPicker } from './ModelPicker';

export interface ComposerPendingInsert {
  id: number;
  kind: 'resource' | 'file';
  resource?: OpenCodeResourceItem;
  file?: { path: string; name: string };
}

export interface ComposerPendingDraft {
  id: number;
  text: string;
  resources: OpenCodeResourceItem[];
}

interface ComposerProps {
  text: string;
  activeProjectDir: string;
  pendingInsert: ComposerPendingInsert | null;
  pendingDraft: ComposerPendingDraft | null;
  models: OpenCodeModelOption[];
  commands: OpenCodeCommandItem[];
  agents: OpenCodeAgentItem[];
  resources: OpenCodeResourceItem[];
  pageMcps: PageMcpItem[];
  workspaceMcps: OpenCodeMcpItem[];
  selectedModelKey: string;
  isBusy: boolean;
  disabled: boolean;
  onTextChange: (value: string) => void;
  onConsumePendingInsert: () => void;
  onConsumePendingDraft: () => void;
  onRefreshResources?: () => void;
  onPickFiles: () => void;
  onSelectModel: (key: string) => void;
  onTogglePageMcp: (tabId: string, enabled: boolean) => void;
  onConnectWorkspaceMcp: (name: string) => void;
  onDisconnectWorkspaceMcp: (name: string) => void;
  onOpenCustomizations: () => void;
  onSendPayload: (payload: {
    text: string;
    files: Array<{ path: string; name: string }>;
    resources: OpenCodeResourceItem[];
  }) => void;
  onAbort: () => void;
}

type AutocompleteItem =
  | { id: string; label: string; detail?: string; badge: string; kind: 'command'; value: string }
  | { id: string; label: string; detail?: string; badge: string; kind: 'agent'; value: string }
  | {
      id: string;
      label: string;
      detail?: string;
      badge: string;
      kind: 'resource';
      resource: OpenCodeResourceItem;
    }
  | { id: string; label: string; detail?: string; badge: string; kind: 'file'; value: string };

function createChipElement(
  opts:
    | { kind: 'resource'; resource: OpenCodeResourceItem }
    | { kind: 'file'; file: { path: string; name: string } },
): HTMLSpanElement {
  const span = document.createElement('span');
  span.contentEditable = 'false';
  span.className = opts.kind === 'resource' ? 'inline-chip resource-chip' : 'inline-chip';
  if (opts.kind === 'resource') {
    span.dataset.kind = 'resource';
    span.dataset.payload = JSON.stringify(opts.resource);
    span.title = opts.resource.uri;
    span.textContent = `📄 ${opts.resource.name}`;
  } else {
    span.dataset.kind = 'file';
    span.dataset.payload = JSON.stringify(opts.file);
    span.title = opts.file.path;
    span.textContent = `📎 ${opts.file.name}`;
  }
  return span;
}

function getCaretTextBeforeCursor(editor: HTMLElement): { text: string; node: Node | null; offset: number } {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) {
    return { text: '', node: null, offset: 0 };
  }
  const range = sel.getRangeAt(0);
  if (!editor.contains(range.startContainer)) {
    return { text: '', node: null, offset: 0 };
  }
  if (range.startContainer.nodeType === Node.TEXT_NODE) {
    const val = range.startContainer.textContent ?? '';
    return {
      text: val.slice(0, range.startOffset),
      node: range.startContainer,
      offset: range.startOffset,
    };
  }
  return { text: '', node: range.startContainer, offset: range.startOffset };
}

function serializeEditor(editor: HTMLElement): {
  text: string;
  files: Array<{ path: string; name: string }>;
  resources: OpenCodeResourceItem[];
} {
  const files: Array<{ path: string; name: string }> = [];
  const resources: OpenCodeResourceItem[] = [];
  const parts: string[] = [];

  const walk = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      parts.push(node.textContent ?? '');
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const el = node as HTMLElement;

    if (el.dataset.kind === 'resource' && el.dataset.payload) {
      try {
        const res = JSON.parse(el.dataset.payload) as OpenCodeResourceItem;
        if (!resources.some((r) => r.uri === res.uri && r.clientName === res.clientName)) {
          resources.push(res);
        }
        parts.push(`@${res.name}`);
      } catch {
        // ignore invalid chip
      }
      return;
    }

    if (el.dataset.kind === 'file' && el.dataset.payload) {
      try {
        const file = JSON.parse(el.dataset.payload) as { path: string; name: string };
        if (!files.some((f) => f.path === file.path)) {
          files.push(file);
        }
        parts.push(`@${file.name}`);
      } catch {
        // ignore invalid chip
      }
      return;
    }

    if (el.tagName === 'BR') {
      parts.push('\n');
      return;
    }

    const isBlock = el.tagName === 'DIV' || el.tagName === 'P';
    if (isBlock && parts.length > 0 && !parts[parts.length - 1].endsWith('\n')) {
      parts.push('\n');
    }
    for (const child of Array.from(el.childNodes)) {
      walk(child);
    }
  };

  for (const child of Array.from(editor.childNodes)) {
    walk(child);
  }

  return {
    text: parts.join('').replace(/\u00A0/g, ' ').trim(),
    files,
    resources,
  };
}

export function Composer({
  text,
  activeProjectDir,
  pendingInsert,
  pendingDraft,
  models,
  commands,
  agents,
  resources,
  pageMcps,
  workspaceMcps,
  selectedModelKey,
  isBusy,
  disabled,
  onTextChange,
  onConsumePendingInsert,
  onConsumePendingDraft,
  onRefreshResources,
  onPickFiles,
  onSelectModel,
  onTogglePageMcp,
  onConnectWorkspaceMcp,
  onDisconnectWorkspaceMcp,
  onOpenCustomizations,
  onSendPayload,
  onAbort,
}: ComposerProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const wasAtOpenRef = useRef(false);
  const [trigger, setTrigger] = useState<{
    type: '/' | '@';
    query: string;
    node: Node | null;
    startOffset: number;
    endOffset: number;
  } | null>(null);
  const [fileMatches, setFileMatches] = useState<string[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [dismissedKey, setDismissedKey] = useState<string | null>(null);
  const [hasContent, setHasContent] = useState(false);
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});

  const syncFromDom = useCallback(() => {
    const editor = editorRef.current;
    if (!editor) return;
    const serialized = serializeEditor(editor);
    const nonEmpty =
      serialized.text.length > 0 ||
      serialized.files.length > 0 ||
      serialized.resources.length > 0;
    setHasContent(nonEmpty);
    onTextChange(serialized.text);

    const { text: before, node, offset } = getCaretTextBeforeCursor(editor);
    const slashMatch = editor.textContent?.trimStart().startsWith('/')
      ? before.match(/^\/([^\s]*)$/)
      : null;
    if (slashMatch) {
      setTrigger({
        type: '/',
        query: slashMatch[1],
        node,
        startOffset: 0,
        endOffset: offset,
      });
      return;
    }

    const atMatch = before.match(/(?:^|\s)@([^\s]*)$/);
    if (atMatch) {
      const token = `@${atMatch[1]}`;
      setTrigger({
        type: '@',
        query: atMatch[1],
        node,
        startOffset: offset - token.length,
        endOffset: offset,
      });
      return;
    }

    setTrigger(null);
  }, [onTextChange]);

  // Sync external text changes (e.g. draftPrompt or clearing after send)
  useEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;
    const current = serializeEditor(editor).text;
    if (text === '' && current !== '') {
      editor.innerHTML = '';
      setHasContent(false);
      setTrigger(null);
    } else if (text !== '' && current !== text && document.activeElement !== editor) {
      editor.textContent = text;
      setHasContent(true);
    }
  }, [text]);

  // Insert chips pushed from outside (attachResource, draftPrompt, pickFiles)
  useEffect(() => {
    if (!pendingInsert) return;
    const editor = editorRef.current;
    if (!editor) return;

    const chip =
      pendingInsert.kind === 'resource' && pendingInsert.resource
        ? createChipElement({ kind: 'resource', resource: pendingInsert.resource })
        : pendingInsert.file
          ? createChipElement({ kind: 'file', file: pendingInsert.file })
          : null;

    if (chip) {
      const sel = window.getSelection();
      const range =
        sel && sel.rangeCount > 0 && editor.contains(sel.getRangeAt(0).startContainer)
          ? sel.getRangeAt(0)
          : (() => {
              const r = document.createRange();
              r.selectNodeContents(editor);
              r.collapse(false);
              return r;
            })();

      const space = document.createTextNode(' ');
      range.insertNode(space);
      range.insertNode(chip);
      range.setStartAfter(space);
      range.collapse(true);
      sel?.removeAllRanges();
      sel?.addRange(range);
      syncFromDom();
    }
    onConsumePendingInsert();
  }, [onConsumePendingInsert, pendingInsert, syncFromDom]);

  // Apply atomic draftPrompt (text + resources)
  useEffect(() => {
    if (!pendingDraft) return;
    const editor = editorRef.current;
    if (!editor) return;

    editor.innerHTML = '';
    for (const res of pendingDraft.resources) {
      editor.appendChild(createChipElement({ kind: 'resource', resource: res }));
      editor.appendChild(document.createTextNode(' '));
    }
    if (pendingDraft.text) {
      editor.appendChild(document.createTextNode(pendingDraft.text));
    }

    const range = document.createRange();
    range.selectNodeContents(editor);
    range.collapse(false);
    const sel = window.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(range);
    editor.focus();

    syncFromDom();
    onConsumePendingDraft();
  }, [onConsumePendingDraft, pendingDraft, syncFromDom]);

  useEffect(() => {
    const isAtOpen = trigger?.type === '@';
    if (isAtOpen && !wasAtOpenRef.current) {
      onRefreshResources?.();
    }
    wasAtOpenRef.current = isAtOpen;
  }, [onRefreshResources, trigger?.type]);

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

  const suggestionGroups = useMemo((): Array<{
    key: string;
    title: string;
    items: AutocompleteItem[];
  }> => {
    if (!trigger) return [];
    const q = trigger.query.toLowerCase();

    if (trigger.type === '/') {
      const cmdItems: AutocompleteItem[] = commands
        .filter((c) => c.name.toLowerCase().includes(q))
        .slice(0, 20)
        .map((c) => ({
          id: `cmd-${c.name}`,
          label: `/${c.name}`,
          detail: c.description,
          badge: c.kind === 'skill' ? 'skill' : 'cmd',
          kind: 'command',
          value: c.name,
        }));
      return cmdItems.length > 0
        ? [{ key: 'commands', title: 'Commands & Skills', items: cmdItems }]
        : [];
    }

    const resourceItems: AutocompleteItem[] = resources
      .filter(
        (r) =>
          r.name.toLowerCase().includes(q) ||
          r.uri.toLowerCase().includes(q) ||
          (r.description ?? '').toLowerCase().includes(q),
      )
      .slice(0, 30)
      .map((r) => ({
        id: `res-${r.clientName}-${r.uri}`,
        label: r.name,
        detail: r.description || r.uri,
        badge: r.mimeType?.split('/').pop() || 'resource',
        kind: 'resource',
        resource: r,
      }));

    const agentItems: AutocompleteItem[] = agents
      .filter((a) => a.name.toLowerCase().includes(q))
      .slice(0, 10)
      .map((a) => ({
        id: `agent-${a.name}`,
        label: `@${a.name}`,
        detail: a.description,
        badge: 'agent',
        kind: 'agent',
        value: a.name,
      }));

    const fileItems: AutocompleteItem[] = fileMatches.slice(0, 15).map((relPath) => ({
      id: `file-${relPath}`,
      label: relPath,
      badge: 'file',
      kind: 'file',
      value: relPath,
    }));

    const groups: Array<{ key: string; title: string; items: AutocompleteItem[] }> = [];
    if (resourceItems.length > 0) {
      groups.push({ key: 'resources', title: 'MCP Resources', items: resourceItems });
    }
    if (agentItems.length > 0) {
      groups.push({ key: 'agents', title: 'Agents', items: agentItems });
    }
    if (fileItems.length > 0) {
      groups.push({ key: 'files', title: 'Files', items: fileItems });
    }
    return groups;
  }, [agents, commands, fileMatches, resources, trigger]);

  const suggestions = useMemo(
    () =>
      suggestionGroups.flatMap((group) =>
        collapsedGroups[group.key] ? [] : group.items,
      ),
    [collapsedGroups, suggestionGroups],
  );

  useEffect(() => {
    setSelectedIndex(0);
    setDismissedKey(null);
  }, [trigger?.type, trigger?.query]);

  useEffect(() => {
    if (selectedIndex >= suggestions.length && suggestions.length > 0) {
      setSelectedIndex(0);
    }
  }, [selectedIndex, suggestions.length]);

  const isMenuVisible =
    Boolean(trigger) &&
    suggestionGroups.length > 0 &&
    dismissedKey !== `${trigger?.type}:${trigger?.startOffset}`;

  useEffect(() => {
    if (!isMenuVisible) return;
    const activeItem = suggestions[selectedIndex];
    if (!activeItem) return;
    itemRefs.current[activeItem.id]?.scrollIntoView({ block: 'nearest' });
  }, [isMenuVisible, selectedIndex, suggestions]);

  const applySuggestion = (item: AutocompleteItem) => {
    const editor = editorRef.current;
    if (!editor || !trigger || !trigger.node || trigger.node.nodeType !== Node.TEXT_NODE) return;

    const textNode = trigger.node as Text;
    const range = document.createRange();
    range.setStart(textNode, trigger.startOffset);
    range.setEnd(textNode, trigger.endOffset);
    range.deleteContents();

    if (item.kind === 'command') {
      const node = document.createTextNode(`/${item.value} `);
      range.insertNode(node);
      range.setStartAfter(node);
    } else if (item.kind === 'agent') {
      const node = document.createTextNode(`@${item.value} `);
      range.insertNode(node);
      range.setStartAfter(node);
    } else if (item.kind === 'resource') {
      const chip = createChipElement({ kind: 'resource', resource: item.resource });
      const space = document.createTextNode(' ');
      range.insertNode(space);
      range.insertNode(chip);
      range.setStartAfter(space);
    } else {
      const sep = activeProjectDir.includes('\\') ? '\\' : '/';
      const fullPath = `${activeProjectDir}${sep}${item.value.replace(/\//g, sep)}`;
      const name = item.value.split(/[\\/]/).pop() || item.value;
      const chip = createChipElement({ kind: 'file', file: { path: fullPath, name } });
      const space = document.createTextNode(' ');
      range.insertNode(space);
      range.insertNode(chip);
      range.setStartAfter(space);
    }

    range.collapse(true);
    const sel = window.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(range);
    editor.focus();
    setTrigger(null);
    syncFromDom();
  };

  const triggerSend = () => {
    const editor = editorRef.current;
    if (!editor || isBusy || disabled) return;
    const payload = serializeEditor(editor);
    if (!payload.text && payload.files.length === 0 && payload.resources.length === 0) return;
    editor.innerHTML = '';
    setHasContent(false);
    setTrigger(null);
    onSendPayload(payload);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (isMenuVisible) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (suggestions.length > 0) {
          setSelectedIndex((prev) => (prev + 1) % suggestions.length);
        }
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (suggestions.length > 0) {
          setSelectedIndex((prev) => (prev - 1 + suggestions.length) % suggestions.length);
        }
        return;
      }
      if (e.key === 'Tab' || (e.key === 'Enter' && !e.shiftKey)) {
        if (suggestions[selectedIndex]) {
          e.preventDefault();
          applySuggestion(suggestions[selectedIndex]);
          return;
        }
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        if (trigger) setDismissedKey(`${trigger.type}:${trigger.startOffset}`);
        return;
      }
    }

    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      triggerSend();
    }
  };

  const handlePaste = (e: ClipboardEvent<HTMLDivElement>) => {
    e.preventDefault();
    const plain = e.clipboardData.getData('text/plain');
    document.execCommand('insertText', false, plain);
  };

  return (
    <div className="composer-wrap">
      <div className="composer-box">
        {isMenuVisible && (
          <div className="autocomplete-popover">
            {(() => {
              let flatIdx = 0;
              return suggestionGroups.map((group) => {
                const isCollapsed = Boolean(collapsedGroups[group.key]);
                return (
                  <div key={group.key} className="autocomplete-group">
                    {suggestionGroups.length > 1 && (
                      <button
                        type="button"
                        className="autocomplete-group-header"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          setCollapsedGroups((prev) => ({
                            ...prev,
                            [group.key]: !prev[group.key],
                          }));
                        }}
                      >
                        <span>
                          {isCollapsed ? '▸' : '▾'} {group.title}
                        </span>
                        <span className="autocomplete-group-count">{group.items.length}</span>
                      </button>
                    )}
                    {!isCollapsed &&
                      group.items.map((item) => {
                        const idx = flatIdx++;
                        return (
                          <button
                            key={item.id}
                            ref={(el) => {
                              itemRefs.current[item.id] = el;
                            }}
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
                        );
                      })}
                  </div>
                );
              });
            })()}
          </div>
        )}

        <div className="composer-editor-wrap">
          {!hasContent && (
            <div className="composer-placeholder">
              Ask anything... (/ commands, @ resources, files or agents)
            </div>
          )}
          <div
            ref={editorRef}
            className="composer-input composer-editor"
            contentEditable={!disabled}
            suppressContentEditableWarning
            onInput={syncFromDom}
            onClick={syncFromDom}
            onKeyUp={syncFromDom}
            onKeyDown={handleKeyDown}
            onPaste={handlePaste}
          />
        </div>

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
              disabled={disabled || !hasContent}
              onClick={triggerSend}
            >
              ↑
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
