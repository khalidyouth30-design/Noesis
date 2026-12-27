import { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Check,
  Database,
  Download,
  Info,
  LogIn,
  LogOut,
  MessageSquare,
  MoreHorizontal,
  Moon,
  PanelLeftClose,
  Pencil,
  Pin,
  PinOff,
  Plus,
  Search,
  Settings,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { APP_VERSION, type ChatThread } from '../types';
import type { AppNotification, OfflineDeveloperAccount } from '../utils/developerMode';
import { filterChats, groupChatsByRecency, isCreatorEmail } from '../utils/chatLogic';
import { NoesisLogo } from './NoesisLogo';
import { PWAInstallButton } from './PWAInstallButton';

interface SidebarProps {
  chats: ChatThread[];
  activeChatId: string | null;
  searchQuery: string;
  user: User | null;
  authReady: boolean;
  isDark: boolean;
  desktopCollapsed: boolean;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
  onCollapseDesktop: () => void;
  onSearchChange: (value: string) => void;
  onNewChat: () => void;
  onSelectChat: (chatId: string) => void;
  onRenameChat: (chatId: string, title: string) => void;
  onTogglePinChat: (chatId: string) => void;
  onExportChat: (chatId: string) => void;
  onDeleteChat: (chatId: string) => void;
  onOpenSettings: () => void;
  onOpenVault?: () => void;
  onOpenPublicInfo: () => void;
  onToggleTheme: () => void;
  onOpenAuth: () => void;
  onSignOut: () => void;
  notifications?: AppNotification[];
  onMarkAllNotificationsRead?: () => void;
  onClearNotifications?: () => void;
  activeOfflineAccount?: OfflineDeveloperAccount | null;
}

interface ChatRowProps {
  chat: ChatThread;
  isActive: boolean;
  onSelect: () => void;
  onRename: (title: string) => void;
  onTogglePin: () => void;
  onExport: () => void;
  onDelete: () => void;
}

function ChatRow({
  chat,
  isActive,
  onSelect,
  onRename,
  onTogglePin,
  onExport,
  onDelete,
}: ChatRowProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(chat.title);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editing) {
      setDraftTitle(chat.title);
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [editing, chat.title]);

  useEffect(() => {
    if (!menuOpen) {
      setConfirmDelete(false);
      return;
    }
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [menuOpen]);

  const commitRename = () => {
    const trimmed = draftTitle.trim();
    setEditing(false);
    if (trimmed && trimmed !== chat.title) {
      onRename(trimmed);
    }
  };

  if (editing) {
    return (
      <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[var(--bg-surface)] border border-[var(--accent)]">
        <input
          ref={inputRef}
          type="text"
          value={draftTitle}
          maxLength={120}
          aria-label="Rename chat"
          onChange={(e) => setDraftTitle(e.target.value)}
          onBlur={commitRename}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commitRename();
            if (e.key === 'Escape') setEditing(false);
          }}
          className="flex-1 min-w-0 bg-transparent text-[13px] text-[var(--text-primary)] outline-none py-1"
        />
        <button
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            commitRename();
          }}
          aria-label="Save title"
          className="p-1 text-[var(--accent-text)] hover:bg-[var(--bg-subtle)] rounded"
        >
          <Check className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  return (
    <div
      ref={menuRef}
      className={`group relative flex items-center rounded-lg transition-colors ${
        isActive
          ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-hairline)]'
          : 'text-[var(--text-secondary)] border border-transparent hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
      }`}
    >
      <button
        type="button"
        onClick={onSelect}
        className="flex-1 min-w-0 flex items-center gap-2.5 px-2.5 py-2 text-left text-[13px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] rounded-lg"
      >
        <MessageSquare className="w-3.5 h-3.5 shrink-0 text-[var(--text-muted)]" />
        <span className="truncate">{chat.title}</span>
      </button>

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setMenuOpen((prev) => !prev);
        }}
        aria-label={`Options for ${chat.title}`}
        aria-expanded={menuOpen}
        className={`mr-1 p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-opacity ${
          menuOpen || isActive ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus-visible:opacity-100'
        }`}
      >
        <MoreHorizontal className="w-3.5 h-3.5" />
      </button>

      {menuOpen && (
        <div
          role="menu"
          className="absolute right-1 top-full mt-1 z-30 w-44 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-lg py-1"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setMenuOpen(false);
              onTogglePin();
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors"
          >
            {chat.pinned ? <PinOff className="w-3.5 h-3.5" /> : <Pin className="w-3.5 h-3.5" />}
            <span>{chat.pinned ? 'Unpin chat' : 'Pin chat'}</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setMenuOpen(false);
              setEditing(true);
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors"
          >
            <Pencil className="w-3.5 h-3.5" />
            <span>Rename</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setMenuOpen(false);
              onExport();
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Markdown</span>
          </button>
          <div className="my-1 border-t border-[var(--border-hairline)]" />
          {confirmDelete ? (
            <div className="px-3 py-1.5 flex items-center justify-between gap-2">
              <span className="text-xs text-red-600 dark:text-red-400 font-medium">Delete?</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onDelete();
                  }}
                  className="px-2 py-1 text-[11px] font-medium rounded bg-red-600 text-white hover:bg-red-700"
                >
                  Yes
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="px-2 py-1 text-[11px] rounded text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                >
                  No
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              role="menuitem"
              onClick={() => setConfirmDelete(true)}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function Sidebar({
  chats,
  activeChatId,
  searchQuery,
  user,
  authReady,
  isDark,
  desktopCollapsed,
  isOpenMobile,
  onCloseMobile,
  onCollapseDesktop,
  onSearchChange,
  onNewChat,
  onSelectChat,
  onRenameChat,
  onTogglePinChat,
  onExportChat,
  onDeleteChat,
  onOpenSettings,
  onOpenVault,
  onOpenPublicInfo,
  onToggleTheme,
  onOpenAuth,
  onSignOut,
  notifications = [],
  onMarkAllNotificationsRead,
  onClearNotifications,
  activeOfflineAccount = null,
}: SidebarProps) {
  const [notifOpen, setNotifOpen] = useState(false);
  const unreadCount = notifications.filter((n) => !n.read).length;
  const filtered = filterChats(chats, searchQuery);
  const grouped = groupChatsByRecency(filtered);

  const renderGroup = (label: string, items: ChatThread[]) => {
    if (items.length === 0) return null;
    return (
      <section key={label} className="space-y-1">
        <h3 className="px-2.5 pt-2 pb-1 text-[11px] font-medium text-[var(--text-muted)] tracking-wide">
          {label}
        </h3>
        {items.map((chat) => (
          <ChatRow
            key={chat.id}
            chat={chat}
            isActive={chat.id === activeChatId}
            onSelect={() => {
              onSelectChat(chat.id);
              onCloseMobile();
            }}
            onRename={(title) => onRenameChat(chat.id, title)}
            onTogglePin={() => onTogglePinChat(chat.id)}
            onExport={() => onExportChat(chat.id)}
            onDelete={() => onDeleteChat(chat.id)}
          />
        ))}
      </section>
    );
  };

  const sidebarContent = (
    <aside
      aria-label="Chats navigation"
      className="flex flex-col h-full w-[268px] bg-[var(--bg-sidebar)] border-r border-[var(--border-hairline)] select-none"
    >
      {/* Brand header */}
      <div className="flex items-center justify-between px-4 h-14 border-b border-[var(--border-hairline)] shrink-0">
        <button
          type="button"
          onClick={() => {
            onNewChat();
            onCloseMobile();
          }}
          className="inline-flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] rounded-md"
        >
          <NoesisLogo size={26} />
          <span className="font-mono text-[11px] text-[var(--text-muted)] whitespace-nowrap">v{APP_VERSION} Nova</span>
        </button>

        <button
          type="button"
          onClick={onCollapseDesktop}
          aria-label="Collapse sidebar"
          className="hidden lg:inline-flex items-center justify-center w-8 h-8 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors"
        >
          <PanelLeftClose className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Primary New Chat + Search */}
      <div className="p-3 space-y-2.5 shrink-0">
        <button
          type="button"
          onClick={() => {
            onNewChat();
            onCloseMobile();
          }}
          className="w-full h-10 flex items-center justify-center gap-2 rounded-lg bg-[var(--text-primary)] text-[var(--bg-surface)] text-[13px] font-medium hover:opacity-90 transition-opacity whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>New chat</span>
        </button>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search chats"
            aria-label="Search chats"
            className="w-full h-9 pl-8 pr-8 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Chat list */}
      <nav className="flex-1 overflow-y-auto px-2.5 pb-3 space-y-1" aria-label="Chat history">
        {filtered.length === 0 ? (
          <div className="px-3 py-8 text-center">
            <p className="text-[13px] text-[var(--text-muted)]">
              {searchQuery ? 'No matching chats.' : 'Your conversations will appear here.'}
            </p>
          </div>
        ) : (
          <>
            {renderGroup('Pinned', grouped.pinned)}
            {renderGroup('Today', grouped.today)}
            {renderGroup('Yesterday', grouped.yesterday)}
            {renderGroup('Earlier', grouped.earlier)}
          </>
        )}
      </nav>

      {/* Bottom utilities & Account */}
      <div className="p-3 border-t border-[var(--border-hairline)] space-y-2 shrink-0 relative">
        <PWAInstallButton compact />
        {notifOpen && (
          <div
            role="dialog"
            aria-label="Notifications"
            className="absolute bottom-full left-2 right-2 mb-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-xl p-3 z-40 space-y-2 max-h-72 flex flex-col"
          >
            <div className="flex items-center justify-between gap-2 shrink-0">
              <p className="text-xs font-semibold text-[var(--text-primary)]">
                Notifications ({notifications.length})
              </p>
              <div className="flex items-center gap-1.5">
                {unreadCount > 0 && onMarkAllNotificationsRead && (
                  <button
                    type="button"
                    onClick={onMarkAllNotificationsRead}
                    className="text-[10.5px] font-medium text-[var(--accent-text)] hover:underline"
                  >
                    Mark read
                  </button>
                )}
                {notifications.length > 0 && onClearNotifications && (
                  <button
                    type="button"
                    onClick={onClearNotifications}
                    className="text-[10.5px] text-[var(--text-muted)] hover:text-red-600"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>
            <div className="overflow-y-auto space-y-1.5">
              {notifications.length === 0 ? (
                <p className="text-[11px] text-[var(--text-muted)] py-3 text-center">
                  No notifications yet.
                </p>
              ) : (
                notifications.slice(0, 12).map((n) => (
                  <div
                    key={n.id}
                    className={`p-2 rounded-lg border text-[11px] space-y-0.5 ${
                      n.read
                        ? 'border-[var(--border-hairline)] bg-[var(--bg-canvas)]/50'
                        : 'border-[var(--accent)]/40 bg-[var(--accent-tint)]/30'
                    }`}
                  >
                    <p className="font-semibold text-[var(--text-primary)]">{n.title}</p>
                    <p className="text-[var(--text-secondary)] leading-snug">{n.body}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              onOpenSettings();
              onCloseMobile();
            }}
            className="flex-1 h-9 flex items-center gap-2 px-2.5 rounded-lg text-[13px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors whitespace-nowrap"
          >
            <Settings className="w-4 h-4 shrink-0" />
            <span>Settings</span>
          </button>

          {onOpenVault && (
            <button
              type="button"
              onClick={() => {
                onOpenVault();
                onCloseMobile();
              }}
              aria-label="Open 512 MB Vault"
              title="512 MB Vault"
              className="h-9 w-9 inline-flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors shrink-0"
            >
              <Database className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            onClick={() => setNotifOpen((v) => !v)}
            aria-label="Open notifications"
            title="Notifications"
            className="relative h-9 w-9 inline-flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors shrink-0"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute top-1.5 right-1.5 min-w-[14px] h-[14px] px-0.5 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-[9px] font-mono font-bold flex items-center justify-center leading-none">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              onOpenPublicInfo();
              onCloseMobile();
            }}
            aria-label="Open public info"
            title="Public Info & Guide"
            className="h-9 w-9 inline-flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors shrink-0"
          >
            <Info className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            className="h-9 w-9 inline-flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors shrink-0"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>

        {activeOfflineAccount ? (
          <div className="flex items-center justify-between gap-2 px-2 py-2 rounded-lg bg-[var(--accent-tint)]/35 border border-[var(--accent)]/30">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-7 h-7 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] flex items-center justify-center text-xs font-semibold shrink-0">
                {activeOfflineAccount.displayName.slice(0, 1).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="text-[12px] font-medium text-[var(--text-primary)] truncate">
                  {activeOfflineAccount.displayName}
                  <span className="ml-1.5 font-mono text-[10px] text-[var(--accent-text)]">
                    Offline
                  </span>
                </p>
                <p className="text-[11px] text-[var(--text-muted)] truncate">
                  {activeOfflineAccount.email}
                </p>
              </div>
            </div>
          </div>
        ) : authReady && user ? (
          <div className="flex items-center justify-between gap-2 px-2 py-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
            <div className="flex items-center gap-2.5 min-w-0">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Account avatar'}
                  referrerPolicy="no-referrer"
                  className="w-7 h-7 rounded-full object-cover shrink-0 bg-[var(--bg-subtle)]"
                />
              ) : (
                <div className="w-7 h-7 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] flex items-center justify-center text-xs font-semibold shrink-0">
                  {(user.displayName || user.email || 'U').slice(0, 1).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-[12px] font-medium text-[var(--text-primary)] truncate">
                  {user.displayName || 'Account'}
                  {isCreatorEmail(user.email) && (
                    <span className="ml-1.5 font-mono text-[10px] font-normal text-[var(--accent-text)]">
                      Creator
                    </span>
                  )}
                </p>
                <p className="text-[11px] text-[var(--text-muted)] truncate">
                  {user.email || 'Synced'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              aria-label="Sign out"
              className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              onOpenAuth();
              onCloseMobile();
            }}
            className="w-full h-10 flex items-center justify-center gap-2 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[13px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors whitespace-nowrap"
          >
            <LogIn className="w-4 h-4 shrink-0" />
            <span>Sign in to sync</span>
          </button>
        )}
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      {!desktopCollapsed && <div className="hidden lg:block h-full shrink-0">{sidebarContent}</div>}

      {/* Mobile slide-over drawer */}
      {isOpenMobile && (
        <div className="lg:hidden fixed inset-0 z-40 flex">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-50 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
