interface SidebarHeaderProps {
  title: string;
  showDrawerButton?: boolean;
  onOpenDrawer: () => void;
  onNewChat: () => void;
}

export function SidebarHeader({
  title,
  showDrawerButton = true,
  onOpenDrawer,
  onNewChat,
}: SidebarHeaderProps) {
  return (
    <header className="sb-header">
      <div className="sb-header-left">
        {showDrawerButton && (
          <button
            type="button"
            className="icon-btn"
            title="Projects and chats menu"
            onClick={onOpenDrawer}
          >
            <DrawerIcon />
          </button>
        )}
        <span className="sb-title" title={title}>
          {title}
        </span>
      </div>

      <div className="sb-header-actions">
        <button
          type="button"
          className="icon-btn"
          title="New conversation"
          onClick={onNewChat}
        >
          <PlusIcon />
        </button>
      </div>
    </header>
  );
}

function DrawerIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M9 3v18" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}
