import { useEffect, useRef, useState } from 'react';
import { Streamdown } from 'streamdown';
import 'streamdown/styles.css';
import type { OpenCodeMessageView, OpenCodePartView } from '../../../electron/types';

interface MessageListProps {
  messages: OpenCodeMessageView[];
  isBusy: boolean;
}

export function MessageList({ messages, isBusy }: MessageListProps) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isBusy]);

  if (messages.length === 0) {
    return (
      <div className="messages-scroll">
        <div className="empty-state">
          <p style={{ fontWeight: 600, color: 'var(--sb-text)', marginBottom: 6 }}>
            New conversation
          </p>
          <p>
            Write a message below. The agent operates on the selected workspace and active MCP
            servers.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="messages-scroll">
      {messages.map((msg) => {
        if (msg.role === 'user') {
          const text = msg.parts
            .filter((p) => p.type === 'text' && p.text && !p.synthetic)
            .map((p) => p.text)
            .join('\n');
          const attachments = msg.parts.filter((p) => p.type === 'file');
          return (
            <div key={msg.id} className="msg-user">
              {attachments.length > 0 && (
                <div className="msg-user-attachments">
                  {attachments.map((att) => (
                    <span
                      key={att.id}
                      className={`file-chip ${att.resourceUri ? 'resource-chip' : ''}`}
                      title={att.resourceUri || att.fileName}
                    >
                      <span>{att.resourceUri ? `📄 ${att.fileName}` : `📎 ${att.fileName}`}</span>
                    </span>
                  ))}
                </div>
              )}
              {text && <div>{text}</div>}
              {!text && attachments.length === 0 && <div>(Message)</div>}
            </div>
          );
        }

        return (
          <div key={msg.id} className="msg-assistant">
            {msg.parts.map((part) => (
              <AssistantPart key={part.id} part={part} isStreaming={isBusy} />
            ))}
          </div>
        );
      })}

      {isBusy && (
        <div style={{ fontSize: 12, color: 'var(--sb-muted)' }}>Working…</div>
      )}
      <div ref={bottomRef} />
    </div>
  );
}

function AssistantPart({
  part,
  isStreaming,
}: {
  part: OpenCodePartView;
  isStreaming: boolean;
}) {
  const [expanded, setExpanded] = useState(false);

  if (part.type === 'text' && part.text) {
    return (
      <div className="msg-markdown">
        <Streamdown isAnimating={isStreaming}>{part.text}</Streamdown>
      </div>
    );
  }

  if (part.type === 'reasoning' && part.text) {
    return (
      <div className="step-box">
        <button
          type="button"
          className="step-summary"
          onClick={() => setExpanded((prev) => !prev)}
        >
          <span>Reasoning</span>
          <span>{expanded ? '▾' : '▸'}</span>
        </button>
        {expanded && <div className="step-body">{part.text}</div>}
      </div>
    );
  }

  if (part.type === 'tool') {
    const rawName = part.toolName || 'Tool';
    const pageMatch = rawName.match(/^(.+?)__(tab-\d+)_(.+)$/);
    const isPageTool = Boolean(pageMatch);
    const displayName = pageMatch ? pageMatch[3] : part.toolTitle || rawName;
    return (
      <div className="step-box">
        <button
          type="button"
          className="step-summary"
          onClick={() => setExpanded((prev) => !prev)}
        >
          <span className="step-label-row">
            {isPageTool && <span className="step-badge page">Page</span>}
            <span>🔧 {displayName}</span>
          </span>
          <span>{part.toolStatus ?? 'done'}</span>
        </button>
        {expanded && (
          <div className="step-body">
            {pageMatch && (
              <div className="step-meta">
                {pageMatch[1]} · {pageMatch[2]}
              </div>
            )}
            <div className="step-io-label">Input</div>
            <pre className="step-io-pre">
              {part.toolInput && Object.keys(part.toolInput).length > 0
                ? JSON.stringify(part.toolInput, null, 2)
                : '{}'}
            </pre>
            {part.toolOutput !== undefined && (
              <>
                <div className="step-io-label">Output</div>
                <pre className="step-io-pre">{part.toolOutput || '(empty)'}</pre>
              </>
            )}
            {part.toolError !== undefined && (
              <>
                <div className="step-io-label error">Error</div>
                <pre className="step-io-pre error">{part.toolError}</pre>
              </>
            )}
          </div>
        )}
      </div>
    );
  }

  return null;
}
