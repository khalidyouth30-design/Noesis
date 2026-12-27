import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Bell,
  Bookmark,
  Brain,
  Check,
  Code2,
  Compass,
  Database,
  Download,
  ExternalLink,
  FileText,
  HardDrive,
  Image as ImageIcon,
  Info,
  Lock,
  LogIn,
  LogOut,
  Pin,
  Plus,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Upload,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { EpisodicGraphPanel } from './EpisodicGraphPanel';
import { PWAInstallButton } from './PWAInstallButton';
import type { EpisodeKind, EpisodicGraph } from '../utils/episodicGraph';
import {
  ALL_BRAIN_MODES,
  APP_VERSION,
  BRAIN_MODE_META,
  CREATIVITY_META,
  DIRECTNESS_META,
  LENGTH_META,
  LIMITS,
  MEMORY_CATEGORY_META,
  THINKING_POLICY_META,
  TONE_META,
  TTS_VOICES,
  WARMTH_META,
  type CreativityLevel,
  type DirectnessLevel,
  type FontSizePreference,
  type MemoryCategory,
  type MemoryItem,
  type ResponseLength,
  type ResponseTone,
  type ThemePreference,
  type ThinkingPolicy,
  type UserSettings,
  type WarmthLevel,
} from '../types';
import { isCreatorOnlyMode } from '../utils/chatLogic';
import {
  computeVaultUsage,
  formatVaultSize,
  VAULT_MAX_BYTES,
  type VaultItem,
  type VaultItemKind,
} from '../utils/vaultStorage';
import {
  DEFAULT_SELF_AWARENESS_PERMISSIONS,
  gatherDeviceStatusSummary,
  type SelfAwarenessPermissions,
} from '../utils/selfAwareness';
import {
  type AppNotification,
  type OfflineDeveloperAccount,
} from '../utils/developerMode';
import {
  ASTRA_MODEL_NAME,
  NOESIS_36_MODEL_NAME,
  NCODE_BRAND_NAME,
  PRO_MODEL_NAME,
  STUDIO_BRAND_NAME,
} from '../utils/modelRegistry';
import { DepthBars } from './ThinkingTracePanel';

export type SettingsTab =
  | 'general'
  | 'brain'
  | 'vault'
  | 'memories'
  | 'selfawareness'
  | 'developer'
  | 'notifications'
  | 'instructions'
  | 'info'
  | 'data';

interface SettingsModalProps {
  open: boolean;
  initialTab?: SettingsTab;
  onClose: () => void;
  settings: UserSettings;
  user: User | null;
  isCreator: boolean;
  guestChatCount: number;
  totalChatCount: number;
  memories: MemoryItem[];
  vaultItems?: VaultItem[];
  onUploadVaultFiles?: (files: FileList | File[]) => Promise<void> | void;
  onDeleteVaultItem?: (id: string) => Promise<void> | void;
  onTogglePinVaultItem?: (id: string) => Promise<void> | void;
  onClearVault?: () => Promise<void> | void;
  offlineAccounts?: OfflineDeveloperAccount[];
  activeOfflineAccount?: OfflineDeveloperAccount | null;
  onCreateOfflineAccount?: (input: {
    displayName: string;
    email?: string;
    role: 'creator' | 'developer' | 'tester';
    notes?: string;
  }) => void;
  onSwitchOfflineAccount?: (accountId: string | null) => void;
  onDeleteOfflineAccount?: (accountId: string) => void;
  notifications?: AppNotification[];
  onTestNotification?: () => void;
  onRequestBrowserNotifications?: () => Promise<string> | void;
  onClearNotifications?: () => void;
  onSaveSettings: (next: UserSettings) => void;
  onAddMemory: (content: string, category: MemoryCategory) => Promise<void> | void;
  onTogglePinMemory: (memoryId: string) => Promise<void> | void;
  onDeleteMemory: (memoryId: string) => Promise<void> | void;
  onClearAllMemories: () => Promise<void> | void;
  onOpenAuth: () => void;
  onSignOut: () => void;
  onImportGuestChats: () => Promise<void>;
  onExportAllChats: () => void;
  onDeleteAllChats: () => Promise<void>;
  episodicGraph?: EpisodicGraph;
  onAddEpisode?: (input: { kind: EpisodeKind; title: string; content: string }) => void;
  onDeleteEpisode?: (id: string) => void;
  onClearEpisodicGraph?: () => void;
  acmEnabled?: boolean;
  onToggleAcm?: (enabled: boolean) => void;
  proactiveCheckInsEnabled?: boolean;
  onToggleProactiveCheckIns?: (enabled: boolean) => void;
  onPreviewCheckIn?: () => void;
  onResumeInChat?: (prompt: string) => void;
  onOpenInNcode?: () => void;
}

function ToggleRow({
  id,
  label,
  description,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-4 py-2.5">
      <div className="space-y-0.5 min-w-0">
        <label htmlFor={id} className="block text-sm font-medium text-[var(--text-primary)] cursor-pointer">
          {label}
        </label>
        <p className="text-xs text-[var(--text-muted)] leading-relaxed">{description}</p>
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors ${
          checked
            ? 'bg-[var(--accent)] border-[var(--accent)]'
            : 'bg-[var(--bg-subtle)] border-[var(--border-strong)]'
        }`}
      >
        <span
          className={`inline-block h-4 w-4 rounded-full bg-white shadow-xs transition-transform ${
            checked ? 'translate-x-6' : 'translate-x-1'
          }`}
        />
      </button>
    </div>
  );
}

const MEMORY_CATEGORIES: MemoryCategory[] = ['preference', 'project', 'goal', 'fact', 'style'];

export function SettingsModal({
  open,
  initialTab = 'general',
  onClose,
  settings,
  user,
  isCreator,
  guestChatCount,
  totalChatCount,
  memories,
  vaultItems = [],
  onUploadVaultFiles,
  onDeleteVaultItem,
  onTogglePinVaultItem,
  onClearVault,
  offlineAccounts = [],
  activeOfflineAccount = null,
  onCreateOfflineAccount,
  onSwitchOfflineAccount,
  onDeleteOfflineAccount,
  notifications = [],
  onTestNotification,
  onRequestBrowserNotifications,
  onClearNotifications,
  onSaveSettings,
  onAddMemory,
  onTogglePinMemory,
  onDeleteMemory,
  onClearAllMemories,
  onOpenAuth,
  onSignOut,
  onImportGuestChats,
  onExportAllChats,
  onDeleteAllChats,
  episodicGraph,
  onAddEpisode,
  onDeleteEpisode,
  onClearEpisodicGraph,
  acmEnabled = true,
  onToggleAcm,
  proactiveCheckInsEnabled = true,
  onToggleProactiveCheckIns,
  onPreviewCheckIn,
  onResumeInChat,
  onOpenInNcode,
}: SettingsModalProps) {
  const [tab, setTab] = useState<SettingsTab>(initialTab);
  const [draft, setDraft] = useState<UserSettings>(settings);
  const [savedNotice, setSavedNotice] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmClearMemories, setConfirmClearMemories] = useState(false);
  const [confirmClearVault, setConfirmClearVault] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState('');

  // Memory management state
  const [newMemoryText, setNewMemoryText] = useState('');
  const [newMemoryCat, setNewMemoryCat] = useState<MemoryCategory>('preference');
  const [memorySearch, setMemorySearch] = useState('');
  const [memoryNotice, setMemoryNotice] = useState('');

  // Vault state
  const vaultFileInputRef = useRef<HTMLInputElement>(null);
  const [vaultFilter, setVaultFilter] = useState<'all' | VaultItemKind>('all');
  const [vaultUploading, setVaultUploading] = useState(false);
  const [vaultNotice, setVaultNotice] = useState('');

  // Self-awareness state
  const [deviceStatusText, setDeviceStatusText] = useState('');
  const [checkingDevice, setCheckingDevice] = useState(false);

  // Developer Mode offline account form state
  const [devName, setDevName] = useState('');
  const [devEmail, setDevEmail] = useState('');
  const [devRole, setDevRole] = useState<'creator' | 'developer' | 'tester'>('developer');
  const [devNotes, setDevNotes] = useState('');
  const [devNotice, setDevNotice] = useState('');

  // Notifications state
  const [browserNotifPerm, setBrowserNotifPerm] = useState<string>(() =>
    typeof window !== 'undefined' && typeof Notification !== 'undefined'
      ? Notification.permission
      : 'unsupported'
  );

  const prevOpenRef = useRef(false);

  useEffect(() => {
    if (open && !prevOpenRef.current) {
      setTab(initialTab);
      setDraft(settings);
      setSavedNotice(false);
      setConfirmClear(false);
      setConfirmClearMemories(false);
      setConfirmClearVault(false);
      setActionMessage('');
      setMemoryNotice('');
      setMemorySearch('');
      setVaultNotice('');
      setDevNotice('');
      setBrowserNotifPerm(
        typeof window !== 'undefined' && typeof Notification !== 'undefined'
          ? Notification.permission
          : 'unsupported'
      );
    }
    prevOpenRef.current = open;
  }, [open, settings, initialTab]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const filteredMemories = useMemo(() => {
    const q = memorySearch.trim().toLowerCase();
    const sorted = [...memories].sort(
      (a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || b.updatedAt - a.updatedAt
    );
    if (!q) return sorted;
    return sorted.filter(
      (m) => m.content.toLowerCase().includes(q) || MEMORY_CATEGORY_META[m.category].label.toLowerCase().includes(q)
    );
  }, [memories, memorySearch]);

  const vaultUsage = useMemo(() => computeVaultUsage(vaultItems, VAULT_MAX_BYTES), [vaultItems]);
  const filteredVaultItems = useMemo(() => {
    if (vaultFilter === 'all') return vaultItems;
    return vaultItems.filter((item) => item.kind === vaultFilter);
  }, [vaultItems, vaultFilter]);

  const unreadNotifCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  if (!open) return null;

  const handleSave = () => {
    onSaveSettings(draft);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2000);
  };

  const handleCreateMemory = async () => {
    const trimmed = newMemoryText.trim();
    if (!trimmed) return;
    await onAddMemory(trimmed, newMemoryCat);
    setNewMemoryText('');
    setMemoryNotice('Saved to your memories.');
    window.setTimeout(() => setMemoryNotice(''), 2000);
  };

  const handleImport = async () => {
    setBusyAction('import');
    setActionMessage('');
    try {
      await onImportGuestChats();
      setActionMessage('Local chats imported to your account.');
    } catch {
      setActionMessage('Unable to import local chats right now.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleClearAll = async () => {
    setBusyAction('clear');
    setActionMessage('');
    try {
      await onDeleteAllChats();
      setConfirmClear(false);
      setActionMessage('All chats cleared.');
    } catch {
      setActionMessage('Could not delete chats right now.');
    } finally {
      setBusyAction(null);
    }
  };

  const tabs: Array<{ id: SettingsTab; label: string; icon: typeof SlidersHorizontal }> = [
    { id: 'general', label: 'General', icon: SlidersHorizontal },
    { id: 'brain', label: 'Brain & Pro', icon: Brain },
    { id: 'vault', label: 'Vault (512 MB)', icon: HardDrive },
    { id: 'memories', label: 'Memories', icon: Bookmark },
    { id: 'selfawareness', label: 'Self-Awareness', icon: Compass },
    { id: 'developer', label: 'Developer Mode', icon: Code2 },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'instructions', label: 'Instructions', icon: FileText },
    { id: 'info', label: 'Public Info', icon: Info },
    { id: 'data', label: 'Account & Data', icon: Database },
  ];

  const themes: Array<{ value: ThemePreference; label: string }> = [
    { value: 'light', label: 'Light' },
    { value: 'dark', label: 'Dark' },
    { value: 'system', label: 'System' },
  ];

  const fontSizes: Array<{ value: FontSizePreference; label: string }> = [
    { value: 'compact', label: 'Compact' },
    { value: 'comfortable', label: 'Comfortable' },
    { value: 'large', label: 'Large' },
  ];

  const warmthLevels: WarmthLevel[] = ['warm', 'balanced', 'crisp'];
  const thinkingPolicies: ThinkingPolicy[] = ['free', 'balanced', 'focused'];
  const creativityLevels: CreativityLevel[] = ['grounded', 'balanced', 'inventive'];
  const tones: ResponseTone[] = ['precise', 'balanced', 'creative', 'concise', 'socratic'];
  const directnessLevels: DirectnessLevel[] = ['standard', 'direct', 'minimal_guardrails'];
  const lengths: ResponseLength[] = ['brief', 'balanced', 'detailed'];
  const showSaveButton = tab !== 'data' && tab !== 'info';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[88vh] rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="h-14 px-5 flex items-center justify-between border-b border-[var(--border-hairline)] shrink-0">
          <h2 id="settings-modal-title" className="font-display text-lg font-semibold text-[var(--text-primary)]">
            Settings <span className="font-mono text-xs font-normal text-[var(--text-muted)] ml-1">v{APP_VERSION}</span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 flex flex-col md:flex-row">
          {/* Nav tabs */}
          <nav
            aria-label="Settings sections"
            className="flex md:flex-col gap-1 p-3 md:w-52 border-b md:border-b-0 md:border-r border-[var(--border-hairline)] bg-[var(--bg-sidebar)] overflow-x-auto shrink-0"
          >
            {tabs.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-hairline)]'
                      : 'text-[var(--text-secondary)] border border-transparent hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  {item.id === 'memories' && memories.length > 0 && (
                    <span className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                      {memories.length}
                    </span>
                  )}
                  {item.id === 'vault' && vaultItems.length > 0 && (
                    <span className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                      {vaultItems.length}
                    </span>
                  )}
                  {item.id === 'notifications' && unreadNotifCount > 0 && (
                    <span className="font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[var(--accent)] text-[var(--accent-fg)] tabular-nums">
                      {unreadNotifCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Active tab content */}
          <div className="flex-1 overflow-y-auto p-5 md:p-6 space-y-5">
            {tab === 'general' && (
              <div className="space-y-5">
                <div className="space-y-1.5">
                  <label htmlFor="setting-display-name" className="block text-sm font-medium text-[var(--text-primary)]">
                    Display name
                  </label>
                  <input
                    id="setting-display-name"
                    type="text"
                    maxLength={LIMITS.DISPLAY_NAME_MAX}
                    value={draft.displayName}
                    onChange={(e) => setDraft({ ...draft, displayName: e.target.value })}
                    placeholder="How should Noesis greet you?"
                    className="w-full h-10 px-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                  />
                </div>

                <div className="space-y-2">
                  <p className="text-sm font-medium text-[var(--text-primary)]">Appearance</p>
                  <div className="inline-flex p-1 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-hairline)]">
                    {themes.map((t) => (
                      <button
                        key={t.value}
                        type="button"
                        onClick={() => setDraft({ ...draft, theme: t.value })}
                        className={`px-4 py-1.5 rounded-md text-xs font-medium transition-colors ${
                          draft.theme === t.value
                            ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-sm font-medium text-[var(--text-primary)]">Text size</p>
                  <div className="inline-flex p-1 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-hairline)]">
                    {fontSizes.map((s) => (
                      <button
                        key={s.value}
                        type="button"
                        onClick={() => setDraft({ ...draft, fontSize: s.value })}
                        className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors ${
                          draft.fontSize === s.value
                            ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="divide-y divide-[var(--border-hairline)] border-t border-b border-[var(--border-hairline)]">
                  <ToggleRow
                    id="setting-show-thinking"
                    label="Expand thinking brain while streaming"
                    description="Automatically open the free-thinking reasoning trace while Noesis works through a question."
                    checked={draft.showThinkingDefault}
                    onChange={(v) => setDraft({ ...draft, showThinkingDefault: v })}
                  />
                  {onToggleAcm && (
                    <ToggleRow
                      id="setting-acm-critic"
                      label="Internal Adversarial Critic (ACM)"
                      description="Stress-tests complex code, math, security & Pro drafts for bugs, edge cases, and race conditions before replying."
                      checked={acmEnabled}
                      onChange={onToggleAcm}
                    />
                  )}
                  {onToggleProactiveCheckIns && (
                    <div className="py-3.5 space-y-2">
                      <div className="flex items-start justify-between gap-4">
                        <div className="min-w-0">
                          <label
                            htmlFor="setting-proactive-checkin"
                            className="block text-sm font-medium text-[var(--text-primary)] cursor-pointer"
                          >
                            Automated check-ins
                          </label>
                          <p className="text-xs text-[var(--text-muted)] mt-0.5 leading-relaxed">
                            Optional idle timer that types a clearly labeled, context-aware check-in bubble in open chats (software reminder, not real consciousness).
                          </p>
                        </div>
                        <button
                          id="setting-proactive-checkin"
                          type="button"
                          role="switch"
                          aria-checked={proactiveCheckInsEnabled}
                          onClick={() => onToggleProactiveCheckIns(!proactiveCheckInsEnabled)}
                          className={`relative shrink-0 mt-0.5 w-10 h-6 rounded-full transition-colors ${
                            proactiveCheckInsEnabled ? 'bg-[var(--accent)]' : 'bg-[var(--border-strong)]'
                          }`}
                        >
                          <span
                            className={`block w-4.5 h-4.5 rounded-full bg-white shadow-sm transition-transform ${
                              proactiveCheckInsEnabled ? 'translate-x-5' : 'translate-x-0.5'
                            }`}
                          />
                        </button>
                      </div>
                      {onPreviewCheckIn && (
                        <button
                          type="button"
                          onClick={onPreviewCheckIn}
                          className="h-7 px-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] transition-colors"
                        >
                          Preview check-in now
                        </button>
                      )}
                    </div>
                  )}
                  <ToggleRow
                    id="setting-send-enter"
                    label="Send on Enter"
                    description="Press Enter to send messages, or Shift+Enter for a new line. Turn off to use Ctrl/Cmd+Enter."
                    checked={draft.sendOnEnter}
                    onChange={(v) => setDraft({ ...draft, sendOnEnter: v })}
                  />
                  <ToggleRow
                    id="setting-auto-title"
                    label="Auto-title new chats"
                    description="Generate short, descriptive sidebar titles after your first message."
                    checked={draft.autoTitleChats}
                    onChange={(v) => setDraft({ ...draft, autoTitleChats: v })}
                  />
                  <ToggleRow
                    id="setting-auto-run"
                    label={`Auto-run launched projects in ${NCODE_BRAND_NAME}`}
                    description="Open the live preview immediately when launching an app from chat or switching templates."
                    checked={draft.autoRunProjects}
                    onChange={(v) => setDraft({ ...draft, autoRunProjects: v })}
                  />
                  <ToggleRow
                    id="setting-compact-code"
                    label="Compact code font"
                    description={`Show more lines at once in the ${NCODE_BRAND_NAME} editor and console.`}
                    checked={draft.compactCodeFont}
                    onChange={(v) => setDraft({ ...draft, compactCodeFont: v })}
                  />
                  <ToggleRow
                    id="setting-reduce-motion"
                    label="Reduce interface motion"
                    description="Minimize non-essential transitions and subtle glow animations."
                    checked={draft.reduceMotion}
                    onChange={(v) => setDraft({ ...draft, reduceMotion: v })}
                  />
                  <ToggleRow
                    id="setting-neural-voice"
                    label="Neural voice read-aloud"
                    description="Use neural speech audio when clicking Read on messages, falling back to browser voice if needed."
                    checked={draft.neuralVoiceEnabled}
                    onChange={(v) => setDraft({ ...draft, neuralVoiceEnabled: v })}
                  />
                </div>

                {draft.neuralVoiceEnabled && (
                  <div className="space-y-2">
                    <label htmlFor="setting-tts-voice" className="block text-sm font-medium text-[var(--text-primary)]">
                      Read-aloud voice
                    </label>
                    <select
                      id="setting-tts-voice"
                      value={draft.ttsVoice}
                      onChange={(e) =>
                        setDraft({ ...draft, ttsVoice: e.target.value as UserSettings['ttsVoice'] })
                      }
                      className="w-full sm:w-56 h-10 px-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                    >
                      {TTS_VOICES.map((v) => (
                        <option key={v} value={v}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            )}

            {tab === 'brain' && (
              <div className="space-y-6">
                <div className="space-y-2">
                  <p className="text-sm font-medium text-[var(--text-primary)]">Noesis {APP_VERSION} model lineup</p>
                  <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] divide-y divide-[var(--border-hairline)] text-xs">
                    <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                      <span className="text-[var(--text-secondary)]">Flagship Reasoning</span>
                      <span className="font-medium text-[var(--text-primary)]">{ASTRA_MODEL_NAME}</span>
                    </div>
                    <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                      <span className="text-[var(--text-secondary)]">Deep Multi-Pass Mode</span>
                      <span className="font-medium text-[var(--text-primary)] inline-flex items-center gap-2">
                        <DepthBars level={5} big count={5} />
                        {PRO_MODEL_NAME} (5-Signal BIG)
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                      <span className="text-[var(--text-secondary)]">Project Blueprints</span>
                      <span className="font-medium text-[var(--text-primary)]">{NOESIS_36_MODEL_NAME}</span>
                    </div>
                    <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                      <span className="text-[var(--text-secondary)]">Coding &amp; Device Files</span>
                      <span className="font-medium text-[var(--text-primary)]">{NCODE_BRAND_NAME} Fast / Max</span>
                    </div>
                    <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                      <span className="text-[var(--text-secondary)]">5-Try Self-Critique Media</span>
                      <span className="font-medium text-[var(--text-primary)]">{STUDIO_BRAND_NAME} Fast / Max</span>
                    </div>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <p className="text-sm font-medium text-[var(--text-primary)]">Warmth &amp; human feel</p>
                  <div className="grid sm:grid-cols-3 gap-2">
                    {warmthLevels.map((lvl) => {
                      const active = draft.warmth === lvl;
                      return (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() => setDraft({ ...draft, warmth: lvl })}
                          className={`text-left p-3 rounded-xl border transition-colors ${
                            active
                              ? 'border-[var(--accent)] bg-[var(--accent-tint)]/60'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)]'
                          }`}
                        >
                          <p className="text-xs font-semibold text-[var(--text-primary)]">
                            {WARMTH_META[lvl].label}
                          </p>
                          <p className="text-[11px] text-[var(--text-muted)] mt-1 leading-snug">
                            {WARMTH_META[lvl].description}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2.5">
                  <p className="text-sm font-medium text-[var(--text-primary)]">Thinking freedom</p>
                  <div className="grid sm:grid-cols-3 gap-2">
                    {thinkingPolicies.map((pol) => {
                      const active = draft.thinkingPolicy === pol;
                      return (
                        <button
                          key={pol}
                          type="button"
                          onClick={() => setDraft({ ...draft, thinkingPolicy: pol })}
                          className={`text-left p-3 rounded-xl border transition-colors ${
                            active
                              ? 'border-[var(--accent)] bg-[var(--accent-tint)]/60'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)]'
                          }`}
                        >
                          <p className="text-xs font-semibold text-[var(--text-primary)]">
                            {THINKING_POLICY_META[pol].label}
                          </p>
                          <p className="text-[11px] text-[var(--text-muted)] mt-1 leading-snug">
                            {THINKING_POLICY_META[pol].description}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2.5">
                  <p className="text-sm font-medium text-[var(--text-primary)]">Default reasoning mode</p>
                  <div className="grid gap-2">
                    {ALL_BRAIN_MODES.map((m) => {
                      const active = draft.defaultMode === m;
                      const locked = isCreatorOnlyMode(m) && !isCreator;
                      return (
                        <button
                          key={m}
                          type="button"
                          disabled={locked}
                          onClick={() => setDraft({ ...draft, defaultMode: m })}
                          className={`text-left p-3 rounded-xl border transition-colors disabled:opacity-55 disabled:cursor-not-allowed ${
                            active
                              ? 'border-[var(--accent)] bg-[var(--accent-tint)]/60'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                              <DepthBars
                                level={BRAIN_MODE_META[m].depthBars}
                                big={Boolean(BRAIN_MODE_META[m].bigSignal)}
                                count={BRAIN_MODE_META[m].bigSignal ? 5 : 3}
                              />
                              {BRAIN_MODE_META[m].label}
                              {locked && <Lock className="w-3.5 h-3.5 text-[var(--text-muted)]" />}
                            </span>
                            {active && <Check className="w-4 h-4 text-[var(--accent-text)]" />}
                          </div>
                          <p className="text-xs text-[var(--text-secondary)] mt-1">
                            {BRAIN_MODE_META[m].description}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <p className="text-sm font-medium text-[var(--text-primary)]">Creativity</p>
                    <div className="inline-flex p-1 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-hairline)]">
                      {creativityLevels.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setDraft({ ...draft, creativityLevel: c })}
                          className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                            draft.creativityLevel === c
                              ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          {CREATIVITY_META[c].label}
                        </button>
                      ))}
                    </div>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      {CREATIVITY_META[draft.creativityLevel].description}
                    </p>
                  </div>

                  <div className="space-y-2">
                    <p className="text-sm font-medium text-[var(--text-primary)]">Response length</p>
                    <div className="inline-flex p-1 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-hairline)]">
                      {lengths.map((len) => (
                        <button
                          key={len}
                          type="button"
                          onClick={() => setDraft({ ...draft, responseLength: len })}
                          className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors ${
                            draft.responseLength === len
                              ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          {LENGTH_META[len].label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <p className="text-sm font-medium text-[var(--text-primary)]">Freedom &amp; directness</p>
                  <div className="grid sm:grid-cols-3 gap-2">
                    {directnessLevels.map((lvl) => {
                      const active = draft.directness === lvl;
                      return (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() => setDraft({ ...draft, directness: lvl })}
                          className={`text-left p-3 rounded-xl border transition-colors ${
                            active
                              ? 'border-[var(--accent)] bg-[var(--accent-tint)]/60'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)]'
                          }`}
                        >
                          <p className="text-xs font-semibold text-[var(--text-primary)]">
                            {DIRECTNESS_META[lvl].label}
                          </p>
                          <p className="text-[11px] text-[var(--text-muted)] mt-1 leading-snug">
                            {DIRECTNESS_META[lvl].description}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2.5">
                  <p className="text-sm font-medium text-[var(--text-primary)]">Response tone</p>
                  <div className="flex flex-wrap gap-2">
                    {tones.map((t) => {
                      const active = draft.tone === t;
                      return (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setDraft({ ...draft, tone: t })}
                          className={`px-3 py-2 rounded-lg text-xs font-medium border transition-colors ${
                            active
                              ? 'bg-[var(--accent)] text-[var(--accent-fg)] border-[var(--accent)]'
                              : 'bg-[var(--bg-canvas)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          {TONE_META[t].label}
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-xs text-[var(--text-muted)]">{TONE_META[draft.tone].description}</p>
                </div>

                <div className="divide-y divide-[var(--border-hairline)] border-t border-b border-[var(--border-hairline)]">
                  <ToggleRow
                    id="setting-web-search"
                    label="Web search grounding"
                    description="Enable live web search by default for up-to-date facts and clickable source citations."
                    checked={draft.webSearchDefault}
                    onChange={(v) => setDraft({ ...draft, webSearchDefault: v })}
                  />
                  <ToggleRow
                    id="setting-url-context"
                    label="Automatic link reading"
                    description="Allow Noesis to inspect web links you paste directly into prompts."
                    checked={draft.urlContextDefault}
                    onChange={(v) => setDraft({ ...draft, urlContextDefault: v })}
                  />
                </div>
              </div>
            )}

            {tab === 'vault' && (
              <div className="space-y-5">
                <div className="p-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-[var(--text-primary)]">512 MB Local Vault</p>
                      <p className="text-xs text-[var(--text-muted)]">
                        Store photos, files, and memory snapshots on this device so Noesis can see and reference them in chat.
                      </p>
                    </div>
                    <span className="font-mono text-xs font-semibold text-[var(--accent-text)] tabular-nums shrink-0">
                      {formatVaultSize(vaultUsage.usedBytes)} / 512 MB
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-[var(--bg-subtle)] overflow-hidden border border-[var(--border-hairline)]">
                    <div
                      className="h-full bg-[var(--accent)] transition-all duration-300"
                      style={{ width: `${Math.max(vaultUsage.usedBytes > 0 ? 1 : 0, vaultUsage.percent)}%` }}
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[11px] font-mono text-[var(--text-muted)] tabular-nums">
                    <span>Photos: {vaultUsage.photoCount} ({formatVaultSize(vaultUsage.photoBytes)})</span>
                    <span>Files: {vaultUsage.fileCount} ({formatVaultSize(vaultUsage.fileBytes)})</span>
                    <span>Snapshots: {vaultUsage.memoryCount} ({formatVaultSize(vaultUsage.memoryBytes)})</span>
                  </div>
                </div>

                <div className="divide-y divide-[var(--border-hairline)] border-t border-b border-[var(--border-hairline)]">
                  <ToggleRow
                    id="setting-vault-in-chat"
                    label="Use Vault in chat"
                    description="Automatically share relevant pinned or matching Vault photos and file excerpts with Noesis when answering."
                    checked={draft.useVaultInChat}
                    onChange={(v) => setDraft({ ...draft, useVaultInChat: v })}
                  />
                  <ToggleRow
                    id="setting-vault-badge"
                    label="Show Vault count in composer"
                    description="Display how many Vault items are available from the chat Plugins menu."
                    checked={draft.showVaultBadge}
                    onChange={(v) => setDraft({ ...draft, showVaultBadge: v })}
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <input
                      ref={vaultFileInputRef}
                      type="file"
                      multiple
                      accept="image/*,.txt,.md,.json,.csv,.js,.ts,.tsx,.jsx,.py,.html,.css,.sql,.xml,.yaml,.yml,.log,.pdf"
                      className="sr-only"
                      onChange={async (e) => {
                        const files = e.target.files;
                        if (!files || files.length === 0 || !onUploadVaultFiles) return;
                        setVaultUploading(true);
                        setVaultNotice('');
                        try {
                          await onUploadVaultFiles(files);
                          setVaultNotice(`Added ${files.length} item${files.length === 1 ? '' : 's'} to your 512 MB Vault.`);
                        } catch (err) {
                          setVaultNotice(err instanceof Error ? err.message : 'Could not save file to Vault.');
                        } finally {
                          setVaultUploading(false);
                          e.target.value = '';
                        }
                      }}
                    />
                    <button
                      type="button"
                      disabled={vaultUploading || !onUploadVaultFiles}
                      onClick={() => vaultFileInputRef.current?.click()}
                      className="h-9 px-3.5 inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-medium hover:bg-[var(--accent-hover)] disabled:opacity-50"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>{vaultUploading ? 'Saving…' : 'Upload photos or files'}</span>
                    </button>

                    <div className="inline-flex p-0.5 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-hairline)]">
                      {(['all', 'photo', 'file', 'memory'] as const).map((kind) => (
                        <button
                          key={kind}
                          type="button"
                          onClick={() => setVaultFilter(kind)}
                          className={`px-2.5 py-1 rounded-md text-xs font-medium capitalize transition-colors ${
                            vaultFilter === kind
                              ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          {kind === 'all' ? 'All' : kind === 'memory' ? 'Memories' : `${kind}s`}
                        </button>
                      ))}
                    </div>
                  </div>

                  {vaultItems.length > 0 && onClearVault && (
                    confirmClearVault ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={async () => {
                            await onClearVault();
                            setConfirmClearVault(false);
                            setVaultNotice('Vault cleared.');
                          }}
                          className="h-8 px-2.5 rounded-lg bg-red-600 text-white text-xs font-medium hover:bg-red-700"
                        >
                          Confirm clear
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmClearVault(false)}
                          className="h-8 px-2.5 rounded-lg border border-[var(--border-hairline)] text-xs text-[var(--text-secondary)]"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmClearVault(true)}
                        className="h-8 px-2.5 inline-flex items-center gap-1 rounded-lg border border-red-300 dark:border-red-900/60 text-xs text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Clear Vault</span>
                      </button>
                    )
                  )}
                </div>

                {vaultNotice && (
                  <p className="text-xs text-[var(--accent-text)] font-medium" role="status">
                    {vaultNotice}
                  </p>
                )}

                {filteredVaultItems.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[var(--border-hairline)] py-8 px-4 text-center">
                    <p className="text-sm font-medium text-[var(--text-primary)]">Your 512 MB Vault is ready</p>
                    <p className="text-xs text-[var(--text-muted)] mt-1">
                      Upload photos or files from your phone or computer — pin items you always want Noesis to see.
                    </p>
                  </div>
                ) : (
                  <div className="grid sm:grid-cols-2 gap-2.5">
                    {filteredVaultItems.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-start gap-3 p-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]"
                      >
                        {item.kind === 'photo' && item.dataUrl ? (
                          <img
                            src={item.dataUrl}
                            alt={item.name}
                            className="w-12 h-12 rounded-lg object-cover border border-[var(--border-hairline)] shrink-0"
                          />
                        ) : (
                          <div className="w-12 h-12 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-hairline)] flex items-center justify-center shrink-0 text-[var(--text-muted)]">
                            {item.kind === 'photo' ? (
                              <ImageIcon className="w-5 h-5" />
                            ) : (
                              <FileText className="w-5 h-5" />
                            )}
                          </div>
                        )}
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <p className="text-xs font-semibold text-[var(--text-primary)] truncate" title={item.name}>
                            {item.name}
                          </p>
                          <p className="text-[11px] font-mono text-[var(--text-muted)]">
                            {item.kind.toUpperCase()} · {formatVaultSize(item.sizeBytes)}
                            {item.pinned ? ' · Pinned' : ''}
                          </p>
                          {item.textContent && (
                            <p className="text-[11px] text-[var(--text-secondary)] line-clamp-1">
                              {item.textContent.slice(0, 80)}
                            </p>
                          )}
                        </div>
                        <div className="flex flex-col gap-1 shrink-0">
                          {onTogglePinVaultItem && (
                            <button
                              type="button"
                              onClick={() => void onTogglePinVaultItem(item.id)}
                              aria-label={item.pinned ? 'Unpin vault item' : 'Pin vault item'}
                              className={`w-7 h-7 inline-flex items-center justify-center rounded-md border transition-colors ${
                                item.pinned
                                  ? 'border-[var(--accent)] text-[var(--accent-text)] bg-[var(--accent-tint)]/60'
                                  : 'border-transparent text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                              }`}
                            >
                              <Pin className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {onDeleteVaultItem && (
                            <button
                              type="button"
                              onClick={() => void onDeleteVaultItem(item.id)}
                              aria-label="Delete vault item"
                              className="w-7 h-7 inline-flex items-center justify-center rounded-md text-[var(--text-muted)] hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {tab === 'memories' && (
              <div className="space-y-5">
                <div className="divide-y divide-[var(--border-hairline)] border-b border-[var(--border-hairline)] pb-1">
                  <ToggleRow
                    id="setting-auto-save-memories"
                    label="Automatically save helpful memories"
                    description={
                      user
                        ? 'Remember your name, preferences, goals, and ongoing projects in your private cloud account.'
                        : 'Remember your preferences, goals, and projects locally in this browser. Sign in to sync across devices.'
                    }
                    checked={draft.autoSaveMemories}
                    onChange={(v) => setDraft({ ...draft, autoSaveMemories: v })}
                  />
                  <div className="py-3 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <label htmlFor="setting-memory-limit" className="block text-sm font-medium text-[var(--text-primary)]">
                        Memories recalled per chat
                      </label>
                      <p className="text-xs text-[var(--text-muted)]">
                        Pinned memories are always prioritized first.
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <input
                        id="setting-memory-limit"
                        type="range"
                        min={3}
                        max={30}
                        step={1}
                        value={draft.memoryContextLimit}
                        onChange={(e) => setDraft({ ...draft, memoryContextLimit: Number(e.target.value) })}
                        className="w-28 accent-[var(--accent)]"
                      />
                      <span className="font-mono text-xs font-medium text-[var(--text-primary)] tabular-nums w-6 text-right">
                        {draft.memoryContextLimit}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Add memory form */}
                <div className="p-3.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] space-y-2.5">
                  <p className="text-xs font-semibold text-[var(--text-primary)]">Add a memory manually</p>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={newMemoryText}
                      onChange={(e) => setNewMemoryText(e.target.value)}
                      maxLength={LIMITS.MEMORY_CONTENT_MAX}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          void handleCreateMemory();
                        }
                      }}
                      placeholder="Example: I love dark minimal UI and TypeScript projects"
                      aria-label="New memory text"
                      className="flex-1 h-9 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                    />
                    <select
                      value={newMemoryCat}
                      onChange={(e) => setNewMemoryCat(e.target.value as MemoryCategory)}
                      aria-label="Memory category"
                      className="h-9 px-2.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)]"
                    >
                      {MEMORY_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {MEMORY_CATEGORY_META[cat].label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={!newMemoryText.trim()}
                      onClick={() => void handleCreateMemory()}
                      className="h-9 px-3.5 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-medium hover:bg-[var(--accent-hover)] disabled:opacity-50 shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Save</span>
                    </button>
                  </div>
                  {memoryNotice && (
                    <p className="text-xs text-[var(--accent-text)] font-medium" role="status">
                      {memoryNotice}
                    </p>
                  )}
                </div>

                {/* Search + Clear header */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="relative flex-1 min-w-[180px]">
                    <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="search"
                      value={memorySearch}
                      onChange={(e) => setMemorySearch(e.target.value)}
                      placeholder="Filter saved memories…"
                      aria-label="Filter saved memories"
                      className="w-full h-8 pl-8 pr-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                    />
                  </div>
                  {memories.length > 0 && (
                    confirmClearMemories ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={async () => {
                            await onClearAllMemories();
                            setConfirmClearMemories(false);
                          }}
                          className="h-8 px-2.5 rounded-lg bg-red-600 text-white text-xs font-medium hover:bg-red-700"
                        >
                          Confirm clear
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmClearMemories(false)}
                          className="h-8 px-2.5 rounded-lg border border-[var(--border-hairline)] text-xs text-[var(--text-secondary)]"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmClearMemories(true)}
                        className="h-8 px-2.5 inline-flex items-center gap-1 rounded-lg border border-red-300 dark:border-red-900/60 text-xs text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Clear all</span>
                      </button>
                    )
                  )}
                </div>

                {/* Memories list */}
                {filteredMemories.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[var(--border-hairline)] py-8 px-4 text-center">
                    <p className="text-sm font-medium text-[var(--text-primary)]">
                      {memories.length === 0 ? 'No saved memories yet' : 'No matching memories'}
                    </p>
                    <p className="text-xs text-[var(--text-muted)] mt-1">
                      Tell Noesis things like &ldquo;Remember I prefer Python&rdquo; or add one above.
                    </p>
                  </div>
                ) : (
                  <ul className="space-y-2">
                    {filteredMemories.map((mem) => (
                      <li
                        key={mem.id}
                        className="flex items-start justify-between gap-3 p-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]"
                      >
                        <div className="min-w-0 space-y-1">
                          <p className="text-xs text-[var(--text-primary)] leading-relaxed break-words">
                            {mem.content}
                          </p>
                          <p className="text-[11px] text-[var(--text-muted)] font-mono">
                            {MEMORY_CATEGORY_META[mem.category].label}
                            {mem.pinned ? ' · Pinned' : ''}
                          </p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => void onTogglePinMemory(mem.id)}
                            aria-label={mem.pinned ? 'Unpin memory' : 'Pin memory'}
                            title={mem.pinned ? 'Unpin memory' : 'Pin memory'}
                            className={`w-7 h-7 inline-flex items-center justify-center rounded-md border transition-colors ${
                              mem.pinned
                                ? 'border-[var(--accent)] text-[var(--accent-text)] bg-[var(--accent-tint)]/60'
                                : 'border-transparent text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            <Pin className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void onDeleteMemory(mem.id)}
                            aria-label="Delete memory"
                            title="Delete memory"
                            className="w-7 h-7 inline-flex items-center justify-center rounded-md text-[var(--text-muted)] hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}

                {episodicGraph && onAddEpisode && onDeleteEpisode && onClearEpisodicGraph && (
                  <EpisodicGraphPanel
                    graph={episodicGraph}
                    onAddNode={onAddEpisode}
                    onDeleteNode={onDeleteEpisode}
                    onClearGraph={onClearEpisodicGraph}
                    onResumeInChat={onResumeInChat ? (p) => { onClose(); onResumeInChat(p); } : undefined}
                    onOpenInNcode={onOpenInNcode ? () => { onClose(); onOpenInNcode(); } : undefined}
                  />
                )}
              </div>
            )}

            {tab === 'selfawareness' && (() => {
              const perms: SelfAwarenessPermissions = {
                ...DEFAULT_SELF_AWARENESS_PERMISSIONS,
                ...(draft.selfAwarenessPermissions || {}),
              };
              const setPerm = (key: keyof SelfAwarenessPermissions, val: boolean) =>
                setDraft({
                  ...draft,
                  selfAwarenessPermissions: { ...perms, [key]: val },
                });

              return (
                <div className="space-y-5">
                  <div className="p-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] space-y-1.5">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-[var(--accent-text)]" />
                      <p className="text-sm font-semibold text-[var(--text-primary)]">Self-Awareness Mode</p>
                    </div>
                    <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                      With your permission, Noesis understands direct device commands in chat — such as{' '}
                      <span className="font-mono text-[var(--text-secondary)]">open YouTube</span>,{' '}
                      <span className="font-mono text-[var(--text-secondary)]">notify me drink water</span>,{' '}
                      <span className="font-mono text-[var(--text-secondary)]">vibrate</span>,{' '}
                      <span className="font-mono text-[var(--text-secondary)]">device status</span>, or{' '}
                      <span className="font-mono text-[var(--text-secondary)]">dark mode</span>.
                    </p>
                  </div>

                  <div className="divide-y divide-[var(--border-hairline)] border-t border-b border-[var(--border-hairline)]">
                    <ToggleRow
                      id="setting-sa-enabled"
                      label="Enable Self-Awareness Mode"
                      description="Intercept safe device & app-launch commands you explicitly send in chat."
                      checked={draft.selfAwarenessEnabled}
                      onChange={(v) => setDraft({ ...draft, selfAwarenessEnabled: v })}
                    />
                    <ToggleRow
                      id="setting-sa-apps"
                      label="Open external apps & links"
                      description="Prepare safe clickable cards to launch YouTube, Google, GitHub, Spotify, Maps, and more."
                      checked={perms.externalApps}
                      onChange={(v) => setPerm('externalApps', v)}
                    />
                    <ToggleRow
                      id="setting-sa-notifs"
                      label="Send notifications"
                      description="Allow chat commands like 'notify me...' to trigger real device and in-app notifications."
                      checked={perms.notifications}
                      onChange={(v) => setPerm('notifications', v)}
                    />
                    <ToggleRow
                      id="setting-sa-clipboard"
                      label="Clipboard helper"
                      description="Allow copying command results and device summaries when requested."
                      checked={perms.clipboard}
                      onChange={(v) => setPerm('clipboard', v)}
                    />
                    <ToggleRow
                      id="setting-sa-haptics"
                      label="Phone haptics & vibration"
                      description="Trigger short vibration feedback on supported phones and browsers."
                      checked={perms.haptics}
                      onChange={(v) => setPerm('haptics', v)}
                    />
                    <ToggleRow
                      id="setting-sa-device"
                      label="Read basic device status"
                      description="Let Noesis check local time, online state, viewport, battery (if exposed), and storage quota."
                      checked={perms.deviceInfo}
                      onChange={(v) => setPerm('deviceInfo', v)}
                    />
                  </div>

                  <div className="grid sm:grid-cols-2 gap-3">
                    <div className="p-3.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] space-y-2.5">
                      <p className="text-xs font-semibold text-[var(--text-primary)]">Test safe app launch</p>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        Verify how Self-Awareness launches external apps using a safe new-tab card.
                      </p>
                      <a
                        href="https://www.youtube.com"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-medium hover:bg-[var(--accent-hover)]"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Open YouTube</span>
                      </a>
                    </div>

                    <div className="p-3.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] space-y-2.5">
                      <p className="text-xs font-semibold text-[var(--text-primary)]">Check device status</p>
                      <button
                        type="button"
                        disabled={checkingDevice}
                        onClick={async () => {
                          setCheckingDevice(true);
                          const summary = await gatherDeviceStatusSummary();
                          setDeviceStatusText(summary);
                          setCheckingDevice(false);
                        }}
                        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                      >
                        <Activity className="w-3.5 h-3.5" />
                        <span>{checkingDevice ? 'Checking…' : 'Inspect device'}</span>
                      </button>
                      {deviceStatusText && (
                        <p className="text-[11px] font-mono text-[var(--text-secondary)] leading-relaxed break-words">
                          {deviceStatusText}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              );
            })()}

            {tab === 'developer' && (
              <div className="space-y-5">
                <div className="divide-y divide-[var(--border-hairline)] border-b border-[var(--border-hairline)]">
                  <ToggleRow
                    id="setting-dev-mode"
                    label="Enable Developer Mode"
                    description="Unlock live vs offline account switching, local profile testing, and runtime diagnostics."
                    checked={draft.developerModeEnabled}
                    onChange={(v) => setDraft({ ...draft, developerModeEnabled: v })}
                  />
                </div>

                <div className="space-y-2.5">
                  <p className="text-sm font-medium text-[var(--text-primary)]">Account mode</p>
                  <div className="grid sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setDraft({ ...draft, accountMode: 'live', activeOfflineAccountId: '' });
                        onSwitchOfflineAccount?.(null);
                      }}
                      className={`text-left p-3.5 rounded-xl border transition-colors ${
                        draft.accountMode === 'live'
                          ? 'border-[var(--accent)] bg-[var(--accent-tint)]/60'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
                          <UserCheck className="w-3.5 h-3.5" />
                          Live Account
                        </span>
                        {draft.accountMode === 'live' && <Check className="w-3.5 h-3.5 text-[var(--accent-text)]" />}
                      </div>
                      <p className="text-[11px] text-[var(--text-muted)] mt-1">
                        {user ? `Connected as ${user.email || user.displayName}` : 'Use Google Sign-In with cloud sync.'}
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setDraft({ ...draft, accountMode: 'offline', developerModeEnabled: true })}
                      className={`text-left p-3.5 rounded-xl border transition-colors ${
                        draft.accountMode === 'offline'
                          ? 'border-[var(--accent)] bg-[var(--accent-tint)]/60'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
                          <Users className="w-3.5 h-3.5" />
                          Offline Accounts
                        </span>
                        {draft.accountMode === 'offline' && <Check className="w-3.5 h-3.5 text-[var(--accent-text)]" />}
                      </div>
                      <p className="text-[11px] text-[var(--text-muted)] mt-1">
                        Switch between local developer, creator, or tester profiles without cloud sign-in.
                      </p>
                    </button>
                  </div>
                </div>

                {/* Create offline account */}
                <div className="p-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] space-y-3">
                  <p className="text-xs font-semibold text-[var(--text-primary)]">Create offline developer account</p>
                  <div className="grid sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={devName}
                      onChange={(e) => setDevName(e.target.value)}
                      placeholder="Display name (e.g. Khalid Dev)"
                      aria-label="Offline account name"
                      className="h-9 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                    />
                    <input
                      type="email"
                      value={devEmail}
                      onChange={(e) => setDevEmail(e.target.value)}
                      placeholder="Email (optional)"
                      aria-label="Offline account email"
                      className="h-9 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                    />
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <select
                      value={devRole}
                      onChange={(e) => setDevRole(e.target.value as 'creator' | 'developer' | 'tester')}
                      aria-label="Offline account role"
                      className="h-9 px-2.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)]"
                    >
                      <option value="developer">Developer</option>
                      <option value="tester">Tester</option>
                      <option value="creator">Creator (local preview)</option>
                    </select>
                    <input
                      type="text"
                      value={devNotes}
                      onChange={(e) => setDevNotes(e.target.value)}
                      placeholder="Notes (optional)"
                      aria-label="Offline account notes"
                      className="flex-1 h-9 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                    />
                    <button
                      type="button"
                      disabled={!devName.trim() || !onCreateOfflineAccount}
                      onClick={() => {
                        if (!devName.trim() || !onCreateOfflineAccount) return;
                        onCreateOfflineAccount({
                          displayName: devName.trim(),
                          email: devEmail.trim() || undefined,
                          role: devRole,
                          notes: devNotes.trim() || undefined,
                        });
                        setDraft({ ...draft, developerModeEnabled: true, accountMode: 'offline' });
                        setDevName('');
                        setDevEmail('');
                        setDevNotes('');
                        setDevNotice('Offline account created and activated.');
                      }}
                      className="h-9 px-3.5 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-medium hover:bg-[var(--accent-hover)] disabled:opacity-50 shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Create</span>
                    </button>
                  </div>
                  {devNotice && (
                    <p className="text-xs text-[var(--accent-text)] font-medium" role="status">
                      {devNotice}
                    </p>
                  )}
                </div>

                {/* Offline accounts list */}
                {offlineAccounts.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-[var(--text-primary)]">Saved offline accounts</p>
                    <ul className="space-y-2">
                      {offlineAccounts.map((acc) => {
                        const isActive = activeOfflineAccount?.id === acc.id && draft.accountMode === 'offline';
                        return (
                          <li
                            key={acc.id}
                            className={`flex items-center justify-between gap-3 p-3 rounded-xl border ${
                              isActive
                                ? 'border-[var(--accent)] bg-[var(--accent-tint)]/50'
                                : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)]'
                            }`}
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                                {acc.displayName}{' '}
                                <span className="font-mono text-[10px] font-normal uppercase text-[var(--text-muted)] ml-1">
                                  {acc.role}
                                </span>
                              </p>
                              <p className="text-[11px] font-mono text-[var(--text-muted)] truncate">
                                {acc.email}
                              </p>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  onSwitchOfflineAccount?.(acc.id);
                                  setDraft({
                                    ...draft,
                                    developerModeEnabled: true,
                                    accountMode: 'offline',
                                    activeOfflineAccountId: acc.id,
                                  });
                                }}
                                className={`h-7 px-2.5 rounded-md text-xs font-medium border transition-colors ${
                                  isActive
                                    ? 'bg-[var(--accent)] text-[var(--accent-fg)] border-[var(--accent)]'
                                    : 'border-[var(--border-strong)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
                                }`}
                              >
                                {isActive ? 'Active' : 'Use'}
                              </button>
                              {onDeleteOfflineAccount && (
                                <button
                                  type="button"
                                  onClick={() => onDeleteOfflineAccount(acc.id)}
                                  aria-label={`Delete ${acc.displayName}`}
                                  className="w-7 h-7 inline-flex items-center justify-center rounded-md text-[var(--text-muted)] hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}

                {/* Diagnostics */}
                <div className="p-3.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] space-y-1.5">
                  <p className="text-xs font-semibold text-[var(--text-primary)]">Runtime diagnostics</p>
                  <div className="grid sm:grid-cols-2 gap-x-4 gap-y-1 text-[11px] font-mono text-[var(--text-muted)]">
                    <span>Version: Noesis v{APP_VERSION} Nova</span>
                    <span>Network: {typeof navigator !== 'undefined' && navigator.onLine ? 'Online' : 'Offline'}</span>
                    <span>Mode: {draft.accountMode === 'offline' ? 'Offline Dev' : 'Live Cloud'}</span>
                    <span>Vault Used: {formatVaultSize(vaultUsage.usedBytes)} / 512 MB</span>
                    <span>Chats Loaded: {totalChatCount}</span>
                    <span>Memories Saved: {memories.length}</span>
                  </div>
                </div>
              </div>
            )}

            {tab === 'notifications' && (
              <div className="space-y-5">
                <div className="p-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <p className="text-sm font-semibold text-[var(--text-primary)]">Device &amp; App Notifications</p>
                    <p className="text-xs text-[var(--text-muted)] font-mono">
                      Browser permission: {browserNotifPerm}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={async () => {
                        if (onRequestBrowserNotifications) {
                          const perm = await onRequestBrowserNotifications();
                          if (typeof perm === 'string') setBrowserNotifPerm(perm);
                        }
                      }}
                      className="h-8 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                    >
                      Enable browser alerts
                    </button>
                    <button
                      type="button"
                      onClick={() => onTestNotification?.()}
                      className="h-8 px-3 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-medium hover:bg-[var(--accent-hover)]"
                    >
                      Send test
                    </button>
                  </div>
                </div>

                <div className="divide-y divide-[var(--border-hairline)] border-t border-b border-[var(--border-hairline)]">
                  <ToggleRow
                    id="setting-notif-enabled"
                    label="Enable notifications"
                    description="Deliver in-app alerts and browser notifications when permission is granted."
                    checked={draft.notificationsEnabled}
                    onChange={(v) => setDraft({ ...draft, notificationsEnabled: v })}
                  />
                  <ToggleRow
                    id="setting-notif-task"
                    label="Notify when tasks finish"
                    description="Send an alert when long reasoning replies or Self-Awareness reminders complete."
                    checked={draft.notifyOnTaskComplete}
                    onChange={(v) => setDraft({ ...draft, notifyOnTaskComplete: v })}
                  />
                  <ToggleRow
                    id="setting-notif-studio"
                    label={`Notify when ${STUDIO_BRAND_NAME} finishes`}
                    description="Show the winning score and attempt count after the 5-try self-critique finishes."
                    checked={draft.notifyOnStudioDone}
                    onChange={(v) => setDraft({ ...draft, notifyOnStudioDone: v })}
                  />
                  <ToggleRow
                    id="setting-notif-focus"
                    label={`Notify on ${NCODE_BRAND_NAME} focus milestones`}
                    description="Keep you posted during long-running autonomous build sessions."
                    checked={draft.notifyOnFocusStep}
                    onChange={(v) => setDraft({ ...draft, notifyOnFocusStep: v })}
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-[var(--text-primary)]">
                      Recent notifications ({notifications.length})
                    </p>
                    {notifications.length > 0 && onClearNotifications && (
                      <button
                        type="button"
                        onClick={onClearNotifications}
                        className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      >
                        Clear history
                      </button>
                    )}
                  </div>
                  {notifications.length === 0 ? (
                    <p className="text-xs text-[var(--text-muted)] py-5 text-center rounded-xl border border-dashed border-[var(--border-hairline)]">
                      No notifications yet. Click &ldquo;Send test&rdquo; above to preview one.
                    </p>
                  ) : (
                    <ul className="space-y-1.5 max-h-56 overflow-y-auto">
                      {notifications.slice(0, 20).map((n) => (
                        <li
                          key={n.id}
                          className="p-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-semibold text-[var(--text-primary)] truncate">{n.title}</p>
                            <span className="text-[10px] font-mono text-[var(--text-muted)] shrink-0">
                              {new Date(n.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                          <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">{n.body}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}

            {tab === 'instructions' && (
              <div className="space-y-5">
                <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                  Custom instructions are sent with every chat so {ASTRA_MODEL_NAME}, {NOESIS_36_MODEL_NAME}, and {PRO_MODEL_NAME} adapt to your goals, background, and preferred style.
                </p>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label htmlFor="setting-about-user" className="text-sm font-medium text-[var(--text-primary)]">
                      What should Noesis know about you?
                    </label>
                    <span className="text-xs font-mono text-[var(--text-muted)] tabular-nums">
                      {draft.aboutUser.length}/{LIMITS.ABOUT_USER_MAX}
                    </span>
                  </div>
                  <textarea
                    id="setting-about-user"
                    rows={4}
                    maxLength={LIMITS.ABOUT_USER_MAX}
                    value={draft.aboutUser}
                    onChange={(e) => setDraft({ ...draft, aboutUser: e.target.value })}
                    placeholder="Example: I build web apps, love warm clear explanations, and enjoy creative problem solving."
                    className="w-full p-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)] leading-relaxed focus:outline-none focus:border-[var(--accent)] resize-y"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label htmlFor="setting-response-instructions" className="text-sm font-medium text-[var(--text-primary)]">
                      How should Noesis respond?
                    </label>
                    <span className="text-xs font-mono text-[var(--text-muted)] tabular-nums">
                      {draft.responseInstructions.length}/{LIMITS.RESPONSE_INSTRUCTIONS_MAX}
                    </span>
                  </div>
                  <textarea
                    id="setting-response-instructions"
                    rows={4}
                    maxLength={LIMITS.RESPONSE_INSTRUCTIONS_MAX}
                    value={draft.responseInstructions}
                    onChange={(e) => setDraft({ ...draft, responseInstructions: e.target.value })}
                    placeholder="Example: Be encouraging and direct, give runnable code when helpful, and challenge weak assumptions kindly."
                    className="w-full p-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)] leading-relaxed focus:outline-none focus:border-[var(--accent)] resize-y"
                  />
                </div>
              </div>
            )}

            {tab === 'info' && (
              <div className="space-y-6 text-sm">
                <div className="space-y-1.5">
                  <h3 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                    Noesis v{APP_VERSION} Nova — Public Guide
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    Noesis v{APP_VERSION} Nova (featuring {ASTRA_MODEL_NAME}) brings together Live Voice Conversation, Side-by-Side Chat Compare, {PRO_MODEL_NAME} 5-Signal BIG thinking, {NOESIS_36_MODEL_NAME}, {NCODE_BRAND_NAME} 50-agent coding swarm with CRTS sandbox, {STUDIO_BRAND_NAME} with interactive layers, L-TEM memory timelines, and offline-first PWA install.
                  </p>
                </div>

                <div className="grid sm:grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] space-y-1">
                    <p className="text-xs font-semibold text-[var(--text-primary)]">{ASTRA_MODEL_NAME}, Voice &amp; Compare</p>
                    <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                      Flagship reasoning with hands-free live voice turn-taking and side-by-side comparison to pick the strongest answer across modes.
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] space-y-1">
                    <p className="text-xs font-semibold text-[var(--text-primary)]">{NOESIS_36_MODEL_NAME} &amp; {PRO_MODEL_NAME}</p>
                    <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                      {NOESIS_36_MODEL_NAME} combines always-high reasoning, automatic ACM stress-testing, and build-ready blueprints; {PRO_MODEL_NAME} delivers 5-Signal BIG multi-pass rigor for hard problems.
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] space-y-1">
                    <p className="text-xs font-semibold text-[var(--text-primary)]">{NCODE_BRAND_NAME} (Multi-Agent Team)</p>
                    <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                      Coordinated Architect → Builder → Reviewer &amp; CRTS sandbox team with live handoff cards, static diagnostics, auto-repair, and HTML export.
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] space-y-1">
                    <p className="text-xs font-semibold text-[var(--text-primary)]">{STUDIO_BRAND_NAME} &amp; Image 1.1 Pro</p>
                    <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                      Photorealistic 5-try self-critique rendering paired with a non-destructive Layer Stack (blend modes, opacity, adjustments, undo/redo, PNG export).
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-semibold text-[var(--text-primary)] uppercase tracking-wider font-mono">
                    Privacy &amp; Data Ownership
                  </p>
                  <ul className="space-y-1.5 text-xs text-[var(--text-secondary)] list-disc pl-4 leading-relaxed">
                    <li>Your 512 MB Vault, L-TEM graph &amp; timelines, Studio layers, and offline accounts stay privately on this device.</li>
                    <li>Self-Awareness actions always ask for permission and use safe clickable cards instead of silent redirects.</li>
                    <li>Projects run inside an isolated CRTS sandbox and iframe so untrusted code cannot access files, network, or cookies.</li>
                    <li>Noesis is honest AI software—automated check-ins are clearly labeled as reminders, not real consciousness.</li>
                  </ul>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-semibold text-[var(--text-primary)] uppercase tracking-wider font-mono">
                    What&rsquo;s New in v{APP_VERSION} Nova
                  </p>
                  <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] divide-y divide-[var(--border-hairline)] text-xs">
                    <div className="px-3.5 py-2.5 flex justify-between gap-3">
                      <span className="font-medium text-[var(--text-primary)]">Live Voice &amp; Chat Compare</span>
                      <span className="text-[var(--text-muted)] text-right">Hands-free voice loop + dual-mode side-by-side compare</span>
                    </div>
                    <div className="px-3.5 py-2.5 flex justify-between gap-3">
                      <span className="font-medium text-[var(--text-primary)]">NCODE 2.0 Nova Multi-Agent Team</span>
                      <span className="text-[var(--text-muted)] text-right">Architect → Builder → Reviewer with live CRTS checks</span>
                    </div>
                    <div className="px-3.5 py-2.5 flex justify-between gap-3">
                      <span className="font-medium text-[var(--text-primary)]">Studio 3.0 with Interactive Layers</span>
                      <span className="text-[var(--text-muted)] text-right">Blend modes, opacity, adjustments, undo/redo &amp; PNG export</span>
                    </div>
                    <div className="px-3.5 py-2.5 flex justify-between gap-3">
                      <span className="font-medium text-[var(--text-primary)]">L-TEM Project Timelines &amp; PWA</span>
                      <span className="text-[var(--text-muted)] text-right">Chronological memory view + offline install &amp; shortcuts</span>
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-semibold text-[var(--text-primary)] uppercase tracking-wider font-mono">
                    Shortcuts
                  </p>
                  <div className="grid sm:grid-cols-2 gap-2 text-xs text-[var(--text-secondary)]">
                    <div className="flex justify-between px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
                      <span>Send message</span>
                      <span className="font-mono text-[var(--text-muted)]">Enter / Ctrl+Enter</span>
                    </div>
                    <div className="flex justify-between px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
                      <span>New line</span>
                      <span className="font-mono text-[var(--text-muted)]">Shift+Enter</span>
                    </div>
                    <div className="flex justify-between px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
                      <span>Close modal</span>
                      <span className="font-mono text-[var(--text-muted)]">Esc</span>
                    </div>
                    <div className="flex justify-between px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
                      <span>Run NCODE prompt</span>
                      <span className="font-mono text-[var(--text-muted)]">Ctrl/Cmd+Enter</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {tab === 'data' && (
              <div className="space-y-5">
                <div className="p-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1 min-w-0">
                    <p className="text-sm font-semibold text-[var(--text-primary)]">
                      {user ? user.displayName || 'Google Account' : 'Guest session'}
                    </p>
                    <p className="text-xs text-[var(--text-muted)] truncate">
                      {user
                        ? `${user.email || 'Signed in'} · Chats, memories, and settings sync across devices.`
                        : 'Chats and memories are stored in this browser until you sign in to sync.'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <PWAInstallButton />
                  {user ? (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onSignOut();
                      }}
                      className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] shrink-0"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Sign out
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenAuth();
                      }}
                      className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-medium hover:bg-[var(--accent-hover)] shrink-0"
                    >
                      <LogIn className="w-3.5 h-3.5" />
                      Sign in with Google
                    </button>
                  )}
                  </div>
                </div>

                {user && guestChatCount > 0 && (
                  <div className="p-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-medium text-[var(--text-primary)]">
                        Import local guest chats ({guestChatCount})
                      </p>
                      <p className="text-xs text-[var(--text-muted)]">
                        Move conversations started before sign-in into your cloud account.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={handleImport}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] disabled:opacity-50 shrink-0"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      {busyAction === 'import' ? 'Importing…' : 'Import'}
                    </button>
                  </div>
                )}

                <div className="space-y-3 pt-1">
                  <div className="flex items-center justify-between gap-4 py-2 border-b border-[var(--border-hairline)]">
                    <div>
                      <p className="text-sm font-medium text-[var(--text-primary)]">Export chat history</p>
                      <p className="text-xs text-[var(--text-muted)] tabular-nums">
                        Download all {totalChatCount} conversation{totalChatCount === 1 ? '' : 's'} as JSON.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={totalChatCount === 0}
                      onClick={onExportAllChats}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] disabled:opacity-50 shrink-0"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Export
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-4 py-2">
                    <div>
                      <p className="text-sm font-medium text-red-600 dark:text-red-400">Delete all chats</p>
                      <p className="text-xs text-[var(--text-muted)]">
                        Permanently remove your saved conversation history.
                      </p>
                    </div>
                    {confirmClear ? (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={busyAction !== null}
                          onClick={handleClearAll}
                          className="px-3 py-2 rounded-lg bg-red-600 text-white text-xs font-medium hover:bg-red-700 disabled:opacity-50"
                        >
                          {busyAction === 'clear' ? 'Deleting…' : 'Confirm delete'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmClear(false)}
                          className="px-3 py-2 rounded-lg border border-[var(--border-hairline)] text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={totalChatCount === 0}
                        onClick={() => setConfirmClear(true)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-red-300 dark:border-red-900/60 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 disabled:opacity-50 shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Clear all
                      </button>
                    )}
                  </div>
                </div>

                {actionMessage && (
                  <p className="text-xs text-[var(--accent-text)] font-medium" role="status">
                    {actionMessage}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-[var(--border-hairline)] bg-[var(--bg-sidebar)] flex items-center justify-between gap-3 shrink-0">
          <span className="text-xs text-[var(--accent-text)] font-medium" role="status">
            {savedNotice ? 'Settings saved.' : ''}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors"
            >
              Close
            </button>
            {showSaveButton && (
              <button
                type="button"
                onClick={handleSave}
                className="px-4 py-2 rounded-lg text-xs font-medium bg-[var(--accent)] text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] transition-colors"
              >
                Save changes
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
