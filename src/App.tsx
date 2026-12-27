import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { Brain, Code2, LogIn, Menu, MessageSquare, Palette, PanelLeftOpen, Settings } from 'lucide-react';
import {
  auth,
  createUserChat,
  deleteAllUserChats,
  deleteAllUserMemories,
  deleteUserChatWithMessages,
  deleteUserMemory,
  loadChatMessages,
  loadUserChats,
  loadUserMemories,
  loadUserSettings,
  saveChatMessage,
  saveUserMemory,
  saveUserSettings,
  signInWithGoogle,
  signOutUser,
  updateUserChat,
  updateUserMemory,
  upsertUserProfile,
} from './firebase';
import {
  ALL_BRAIN_MODES,
  DEFAULT_SETTINGS,
  BRAIN_MODE_META,
  LIMITS,
  type AttachmentPayload,
  type BrainMode,
  type ChatMessage,
  type ChatThread,
  type MemoryCategory,
  type MemoryItem,
  type NcodeProject,
  type UserSettings,
  type WorkspaceView,
} from './types';
import {
  buildMessagePreview,
  deriveChatTitle,
  exportChatToMarkdown,
  extractRunnableHtmlFromMarkdown,
  generateId,
  isCreatorEmail,
  isCreatorOnlyMode,
  normalizeBrainMode,
  sanitizeSettings,
} from './utils/chatLogic';
import {
  detectMemoryCandidatesFromPrompt,
  isDuplicateMemory,
  normalizeMemoryCategory,
  sanitizeMemoryContent,
  selectRelevantMemories,
} from './utils/memoryLogic';
import {
  createEmptyGraph,
  deleteEpisodeNode,
  detectEpisodesFromTurn,
  formatEpisodicContext,
  LTEM_STORAGE_KEY,
  queryEpisodicGraph,
  recordEpisode,
  sanitizeGraph,
  type EpisodeKind,
  type EpisodicGraph,
} from './utils/episodicGraph';
import {
  PROACTIVE_CHECKIN_STORAGE_KEY,
  PROACTIVE_IDLE_DELAY_MS,
  buildProactiveCheckIn,
  shouldTriggerCheckIn,
  splitIntoTypingChunks,
} from './utils/proactiveCheckIn';
import {
  clearVaultForOwner,
  deleteVaultItem,
  loadVaultItems,
  saveVaultItem,
  selectRelevantVaultItems,
  vaultItemFromBrowserFile,
  type VaultItem,
} from './utils/vaultStorage';
import {
  DEFAULT_SELF_AWARENESS_PERMISSIONS,
  gatherDeviceStatusSummary,
  parseSelfAwarenessCommand,
  triggerSafeAnchorLaunch,
} from './utils/selfAwareness';
import {
  createNotificationItem,
  createOfflineAccount,
  loadOfflineAccounts,
  NOTIFICATIONS_STORAGE_KEY,
  requestBrowserNotificationPermission,
  saveOfflineAccounts,
  sendBrowserNotificationIfPermitted,
  type AppNotification,
  type OfflineDeveloperAccount,
} from './utils/developerMode';
import { NCODE_BRAND_NAME, STUDIO_BRAND_NAME } from './utils/modelRegistry';
import {
  extractMemoriesFromMessage,
  generateChatTitle,
  streamChatCompletion,
  synthesizeSpeech,
} from './services/chatApi';
import { AuthModal } from './components/AuthModal';
import { BrainInspector } from './components/BrainInspector';
import { CameraModal } from './components/CameraModal';
import { ChatComposer } from './components/ChatComposer';
import { CompareChatView } from './components/CompareChatView';
import { LiveVoiceOverlay } from './components/LiveVoiceOverlay';
import { MediaStudio } from './components/MediaStudio';
import { MessageItem } from './components/MessageItem';
import { NcodeWorkbench } from './components/NcodeWorkbench';
import { NoesisLogo } from './components/NoesisLogo';
import { OfflineIndicator } from './components/OfflineIndicator';
import { SettingsModal, type SettingsTab } from './components/SettingsModal';
import { Sidebar } from './components/Sidebar';
import { WelcomeScreen } from './components/WelcomeScreen';
import {
  buildWinnerMessage,
  createCompareSession,
  updateCompareColumn,
  type CompareSessionState,
  type CompareSide,
} from './utils/compareChat';

const STORAGE_KEYS = {
  settings: 'noesis.settings.v2',
  guestChats: 'noesis.guest.chats.v1',
  guestMessages: 'noesis.guest.messages.v1',
  guestMemories: 'noesis.guest.memories.v1',
};

function readJsonStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJsonStorage(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota errors
  }
}

function triggerDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);

  const [settings, setSettings] = useState<UserSettings>(() =>
    sanitizeSettings({ ...DEFAULT_SETTINGS, ...readJsonStorage<Partial<UserSettings>>(STORAGE_KEYS.settings, {}) })
  );
  const [systemDark, setSystemDark] = useState<boolean>(() =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : false
  );

  // Guest chats/messages stored in localStorage
  const [guestChats, setGuestChats] = useState<ChatThread[]>(() =>
    readJsonStorage<ChatThread[]>(STORAGE_KEYS.guestChats, [])
  );
  const [guestMessages, setGuestMessages] = useState<Record<string, ChatMessage[]>>(() =>
    readJsonStorage<Record<string, ChatMessage[]>>(STORAGE_KEYS.guestMessages, {})
  );

  // Cloud chats/messages stored in Firestore
  const [cloudChats, setCloudChats] = useState<ChatThread[]>([]);
  const [cloudMessages, setCloudMessages] = useState<Record<string, ChatMessage[]>>({});

  // Persistent memories (localStorage for guests, Firestore for signed-in users)
  const [guestMemories, setGuestMemories] = useState<MemoryItem[]>(() =>
    readJsonStorage<MemoryItem[]>(STORAGE_KEYS.guestMemories, [])
  );
  const [cloudMemories, setCloudMemories] = useState<MemoryItem[]>([]);

  // v2.6 512 MB IndexedDB Vault
  const [vaultItems, setVaultItems] = useState<VaultItem[]>([]);

  // v2.6 Developer Mode offline accounts & Notifications
  const [offlineAccounts, setOfflineAccounts] = useState<OfflineDeveloperAccount[]>(() =>
    loadOfflineAccounts()
  );
  const [notifications, setNotifications] = useState<AppNotification[]>(() =>
    readJsonStorage<AppNotification[]>(NOTIFICATIONS_STORAGE_KEY, [])
  );

  // v3.0 XP Persistent Long-Term Episodic Memory (L-TEM) knowledge graph
  const [episodicGraph, setEpisodicGraph] = useState<EpisodicGraph>(() =>
    sanitizeGraph(readJsonStorage<unknown>(LTEM_STORAGE_KEY, createEmptyGraph()))
  );
  // v3.0 XP Internal Adversarial Critic Module (ACM)
  const [acmEnabled, setAcmEnabled] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem('noesis.acm.enabled.v1');
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  // Optional automated idle check-ins (clearly labeled, not real consciousness)
  const [proactiveCheckInsEnabled, setProactiveCheckInsEnabled] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem(PROACTIVE_CHECKIN_STORAGE_KEY);
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const sentCheckInForRef = useRef<string | null>(null);
  const checkInTypingTimerRef = useRef<number | null>(null);

  // v4.0 Nova Live Voice & Side-by-Side Compare state
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const [compareLeftMode, setCompareLeftMode] = useState<BrainMode>('noisis08');
  const [compareRightMode, setCompareRightMode] = useState<BrainMode>('mid');
  const [compareSession, setCompareSession] = useState<CompareSessionState | null>(null);
  const compareAbortRef = useRef<{ left?: AbortController; right?: AbortController }>({});

  // PWA App Shortcut deep links (?shortcut=chat|ncode|studio|voice)
  useEffect(() => {
    try {
      const shortcut = new URLSearchParams(window.location.search).get('shortcut');
      if (shortcut === 'ncode') setWorkspaceView('ncode');
      else if (shortcut === 'studio') setWorkspaceView('studio');
      else if (shortcut === 'voice') {
        setWorkspaceView('chat');
        setVoiceOpen(true);
      } else if (shortcut === 'chat') {
        setWorkspaceView('chat');
      }
      if (shortcut) {
        const url = new URL(window.location.href);
        url.searchParams.delete('shortcut');
        window.history.replaceState({}, '', url.toString());
      }
    } catch {
      // ignore URL parse errors
    }
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(LTEM_STORAGE_KEY, JSON.stringify(episodicGraph));
    } catch {
      // ignore storage quota errors
    }
  }, [episodicGraph]);

  useEffect(() => {
    try {
      window.localStorage.setItem('noesis.acm.enabled.v1', String(acmEnabled));
    } catch {
      // ignore storage quota errors
    }
  }, [acmEnabled]);

  useEffect(() => {
    try {
      window.localStorage.setItem(PROACTIVE_CHECKIN_STORAGE_KEY, String(proactiveCheckInsEnabled));
    } catch {
      // ignore storage quota errors
    }
  }, [proactiveCheckInsEnabled]);

  useEffect(() => {
    return () => {
      if (checkInTypingTimerRef.current !== null) {
        window.clearInterval(checkInTypingTimerRef.current);
      }
    };
  }, []);

  const handleAddEpisode = useCallback((input: { kind: EpisodeKind; title: string; content: string }) => {
    setEpisodicGraph((prev) => recordEpisode(prev, input));
  }, []);
  const handleDeleteEpisode = useCallback((id: string) => {
    setEpisodicGraph((prev) => deleteEpisodeNode(prev, id));
  }, []);
  const handleClearEpisodicGraph = useCallback(() => {
    setEpisodicGraph(createEmptyGraph());
  }, []);

  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [prompt, setPrompt] = useState('');
  const [attachments, setAttachments] = useState<AttachmentPayload[]>([]);

  const [mode, setMode] = useState<BrainMode>(settings.defaultMode);
  const [webSearch, setWebSearch] = useState<boolean>(settings.webSearchDefault);
  const [urlContext, setUrlContext] = useState<boolean>(settings.urlContextDefault);

  const [isGenerating, setIsGenerating] = useState(false);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [loadingMessages, setLoadingMessages] = useState(false);

  const [workspaceView, setWorkspaceView] = useState<WorkspaceView>('chat');
  const [pendingLaunchProject, setPendingLaunchProject] = useState<NcodeProject | null>(null);
  const [sidebarOpenMobile, setSidebarOpenMobile] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [inspectorMessageId, setInspectorMessageId] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsInitialTab, setSettingsInitialTab] = useState<SettingsTab>('general');
  const [authOpen, setAuthOpen] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [toast, setToast] = useState('');

  const abortControllerRef = useRef<AbortController | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const chats = user ? cloudChats : guestChats;
  const messagesMap = user ? cloudMessages : guestMessages;
  const memories = user ? cloudMemories : guestMemories;
  const activeChat = useMemo(
    () => chats.find((c) => c.id === activeChatId) || null,
    [chats, activeChatId]
  );
  const activeMessages = activeChatId ? messagesMap[activeChatId] || [] : [];

  const activeOfflineAccount = useMemo(() => {
    if (!settings.developerModeEnabled || settings.accountMode !== 'offline') return null;
    if (!settings.activeOfflineAccountId) return offlineAccounts[0] || null;
    return offlineAccounts.find((a) => a.id === settings.activeOfflineAccountId) || offlineAccounts[0] || null;
  }, [settings.developerModeEnabled, settings.accountMode, settings.activeOfflineAccountId, offlineAccounts]);

  const isCreator = useMemo(
    () => isCreatorEmail(user?.email) || activeOfflineAccount?.role === 'creator',
    [user?.email, activeOfflineAccount]
  );
  const vaultOwnerId = activeOfflineAccount?.id || user?.uid || 'guest';
  const isDark = settings.theme === 'dark' || (settings.theme === 'system' && systemDark);

  const showToast = useCallback((text: string) => {
    setToast(text);
    window.setTimeout(() => setToast(''), 2800);
  }, []);

  const pushNotification = useCallback(
    (title: string, body: string, kind: AppNotification['kind'] = 'info', allowBrowser = true) => {
      const item = createNotificationItem(title, body, kind);
      setNotifications((prev) => [item, ...prev].slice(0, 50));
      showToast(`${title}: ${body}`.slice(0, 90));
      if (allowBrowser && settings.notificationsEnabled) {
        sendBrowserNotificationIfPermitted(title, body);
      }
    },
    [settings.notificationsEnabled, showToast]
  );

  // Sync dark mode class and font size preference on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [isDark]);

  useEffect(() => {
    const sizeMap = { compact: '14px', comfortable: '15.5px', large: '17px' };
    document.documentElement.style.fontSize = sizeMap[settings.fontSize] || '15.5px';
  }, [settings.fontSize]);

  // Watch system theme changes
  useEffect(() => {
    if (!window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  // Persist guest data and local settings
  useEffect(() => {
    writeJsonStorage(STORAGE_KEYS.settings, settings);
  }, [settings]);

  useEffect(() => {
    writeJsonStorage(STORAGE_KEYS.guestChats, guestChats);
  }, [guestChats]);

  useEffect(() => {
    writeJsonStorage(STORAGE_KEYS.guestMessages, guestMessages);
  }, [guestMessages]);

  useEffect(() => {
    writeJsonStorage(STORAGE_KEYS.guestMemories, guestMemories);
  }, [guestMemories]);

  useEffect(() => {
    saveOfflineAccounts(offlineAccounts);
  }, [offlineAccounts]);

  useEffect(() => {
    writeJsonStorage(NOTIFICATIONS_STORAGE_KEY, notifications);
  }, [notifications]);

  useEffect(() => {
    if (settings.reduceMotion) {
      document.documentElement.classList.add('reduce-motion');
    } else {
      document.documentElement.classList.remove('reduce-motion');
    }
  }, [settings.reduceMotion]);

  // Load 512 MB IndexedDB Vault items whenever owner changes
  useEffect(() => {
    let cancelled = false;
    void loadVaultItems(vaultOwnerId).then((items) => {
      if (!cancelled) setVaultItems(items);
    });
    return () => {
      cancelled = true;
    };
  }, [vaultOwnerId]);

  // Firebase Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);

      if (nextUser) {
        try {
          await upsertUserProfile(nextUser);
          const [remoteSettings, remoteChats, remoteMemories] = await Promise.all([
            loadUserSettings(nextUser.uid),
            loadUserChats(nextUser.uid),
            loadUserMemories(nextUser.uid).catch(() => [] as MemoryItem[]),
          ]);
          if (remoteSettings) {
            setSettings(remoteSettings);
            setMode(remoteSettings.defaultMode);
            setWebSearch(remoteSettings.webSearchDefault);
            setUrlContext(remoteSettings.urlContextDefault);
          } else {
            const initial = sanitizeSettings({
              ...settings,
              displayName: nextUser.displayName || settings.displayName || 'User',
            });
            setSettings(initial);
            await saveUserSettings(nextUser.uid, initial);
          }
          setCloudChats(remoteChats);
          setCloudMemories(remoteMemories);
          setActiveChatId(null);
        } catch (err) {
          console.error('Failed to sync account:', err);
          showToast('Signed in, but cloud sync encountered an issue.');
        }
      } else {
        setCloudChats([]);
        setCloudMessages({});
        setCloudMemories([]);
        setMode((prev) => (isCreatorOnlyMode(prev) ? 'high' : prev));
      }
    });
    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Load messages when selecting a cloud chat
  useEffect(() => {
    if (!user || !activeChatId) return;
    if (Object.prototype.hasOwnProperty.call(cloudMessages, activeChatId)) return;
    let cancelled = false;
    setLoadingMessages(true);
    loadChatMessages(activeChatId, user.uid)
      .then((msgs) => {
        if (!cancelled) {
          setCloudMessages((prev) => ({ ...prev, [activeChatId]: msgs }));
        }
      })
      .catch(() => {
        if (!cancelled) {
          setCloudMessages((prev) =>
            Object.prototype.hasOwnProperty.call(prev, activeChatId)
              ? prev
              : { ...prev, [activeChatId]: [] }
          );
          showToast('Could not load chat messages.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingMessages(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user, activeChatId, cloudMessages, showToast]);

  // Auto-scroll on message update
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [activeMessages.length, isGenerating]);

  // Stop speech and audio when leaving chat
  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      if (audioUrlRef.current) {
        URL.revokeObjectURL(audioUrlRef.current);
        audioUrlRef.current = null;
      }
      abortControllerRef.current?.abort();
    };
  }, []);

  const setChatsState = useCallback(
    (updater: (prev: ChatThread[]) => ChatThread[]) => {
      if (user) {
        setCloudChats(updater);
      } else {
        setGuestChats(updater);
      }
    },
    [user]
  );

  const setMessagesForChat = useCallback(
    (chatId: string, updater: (prev: ChatMessage[]) => ChatMessage[]) => {
      if (user) {
        setCloudMessages((prev) => ({ ...prev, [chatId]: updater(prev[chatId] || []) }));
      } else {
        setGuestMessages((prev) => ({ ...prev, [chatId]: updater(prev[chatId] || []) }));
      }
    },
    [user]
  );

  const runProactiveCheckInStream = useCallback(
    (forcePreview = false) => {
      if (checkInTypingTimerRef.current !== null) {
        window.clearInterval(checkInTypingTimerRef.current);
        checkInTypingTimerRef.current = null;
      }

      let targetChatId = activeChatId;
      if (!targetChatId) {
        if (!forcePreview) return;
        const newId = `checkin_${Date.now().toString(36)}`;
        const newThread: ChatThread = {
          id: newId,
          ownerId: user?.uid || 'guest',
          title: 'Automated check-in',
          mode,
          pinned: false,
          messageCount: 1,
          lastMessagePreview: 'Automated check-in',
          createdAt: Date.now(),
          updatedAt: Date.now(),
        };
        setChatsState((prev) => [newThread, ...prev]);
        setActiveChatId(newId);
        targetChatId = newId;
      }

      const currentMsgs = messagesMap[targetChatId] || [];
      const lastUserMsg = [...currentMsgs].reverse().find((m) => m.role === 'user');
      const topEp = [...episodicGraph.nodes].sort((a, b) => b.strength - a.strength || b.updatedAt - a.updatedAt)[0];
      const text = buildProactiveCheckIn({
        lastUserMessage: lastUserMsg?.content,
        topEpisodeTitle: topEp?.title,
        topEpisodeKind: topEp?.kind,
        displayName: settings.displayName || activeOfflineAccount?.displayName || user?.displayName || undefined,
      });

      const msgId = `auto_checkin_${Date.now().toString(36)}`;
      const msg: ChatMessage = {
        id: msgId,
        chatId: targetChatId,
        ownerId: user?.uid || 'guest',
        role: 'assistant',
        content: '',
        mode,
        modelName: '3.5 XP',
        isAutomatedCheckIn: true,
        isStreaming: true,
        createdAt: Date.now(),
      };

      setMessagesForChat(targetChatId, (prev) => [...prev, msg]);
      const chunks = splitIntoTypingChunks(text);
      let idx = 0;
      let built = '';

      checkInTypingTimerRef.current = window.setInterval(() => {
        if (idx >= chunks.length) {
          if (checkInTypingTimerRef.current !== null) {
            window.clearInterval(checkInTypingTimerRef.current);
            checkInTypingTimerRef.current = null;
          }
          setMessagesForChat(targetChatId!, (prev) =>
            prev.map((m) => (m.id === msgId ? { ...m, content: text, isStreaming: false } : m))
          );
          return;
        }
        built += chunks[idx];
        idx += 1;
        const snapshot = built;
        setMessagesForChat(targetChatId!, (prev) =>
          prev.map((m) => (m.id === msgId ? { ...m, content: snapshot } : m))
        );
      }, 42);
    },
    [
      activeChatId,
      activeOfflineAccount?.displayName,
      episodicGraph.nodes,
      messagesMap,
      mode,
      setChatsState,
      setMessagesForChat,
      settings.displayName,
      user?.displayName,
      user?.uid,
    ]
  );

  // Schedule at most one automated check-in after 45s idle in an open chat
  useEffect(() => {
    const lastMsg = activeMessages[activeMessages.length - 1];
    if (!lastMsg || !activeChatId) return;
    const baseGate = {
      enabled: proactiveCheckInsEnabled,
      workspaceView,
      isGenerating,
      hasActiveChat: Boolean(activeChatId),
      lastMessageId: lastMsg.id,
      lastMessageRole: lastMsg.role,
      lastMessageAt: lastMsg.createdAt,
      lastIsAutomatedCheckIn: Boolean(lastMsg.isAutomatedCheckIn),
      sentForMessageId: sentCheckInForRef.current,
    };
    if (!shouldTriggerCheckIn({ ...baseGate, now: lastMsg.createdAt + PROACTIVE_IDLE_DELAY_MS })) {
      return;
    }
    const elapsed = Date.now() - lastMsg.createdAt;
    const waitMs = Math.max(800, PROACTIVE_IDLE_DELAY_MS - elapsed);
    const timer = window.setTimeout(() => {
      if (shouldTriggerCheckIn({ ...baseGate, now: Date.now() })) {
        sentCheckInForRef.current = lastMsg.id;
        runProactiveCheckInStream(false);
      }
    }, waitMs);
    return () => window.clearTimeout(timer);
  }, [
    activeChatId,
    activeMessages,
    isGenerating,
    proactiveCheckInsEnabled,
    runProactiveCheckInStream,
    workspaceView,
  ]);

  const handleNewChat = useCallback(() => {
    abortControllerRef.current?.abort();
    setIsGenerating(false);
    setWorkspaceView('chat');
    setActiveChatId(null);
    setPrompt('');
    setAttachments([]);
    setMode(normalizeBrainMode(settings.defaultMode, isCreator));
    setWebSearch(settings.webSearchDefault);
    setUrlContext(settings.urlContextDefault);
    setInspectorMessageId(null);
  }, [settings.defaultMode, settings.webSearchDefault, settings.urlContextDefault, isCreator]);

  const handleSelectChat = useCallback(
    (chatId: string) => {
      const target = chats.find((c) => c.id === chatId);
      setWorkspaceView('chat');
      setActiveChatId(chatId);
      if (target) setMode(target.mode);
      setInspectorMessageId(null);
    },
    [chats]
  );

  const handleRenameChat = useCallback(
    async (chatId: string, title: string) => {
      setChatsState((prev) =>
        prev.map((c) => (c.id === chatId ? { ...c, title, updatedAt: Date.now() } : c))
      );
      if (user) {
        try {
          await updateUserChat(chatId, { title });
        } catch {
          showToast('Could not save chat title.');
        }
      }
    },
    [setChatsState, user, showToast]
  );

  const handleTogglePinChat = useCallback(
    async (chatId: string) => {
      const current = chats.find((c) => c.id === chatId);
      if (!current) return;
      const nextPinned = !current.pinned;
      setChatsState((prev) =>
        prev.map((c) => (c.id === chatId ? { ...c, pinned: nextPinned, updatedAt: Date.now() } : c))
      );
      if (user) {
        try {
          await updateUserChat(chatId, { pinned: nextPinned });
        } catch {
          showToast('Could not update pin state.');
        }
      }
    },
    [chats, setChatsState, user, showToast]
  );

  const handleExportChat = useCallback(
    (chatId: string) => {
      const chat = chats.find((c) => c.id === chatId);
      if (!chat) return;
      const msgs = messagesMap[chatId] || [];
      const md = exportChatToMarkdown(chat, msgs);
      const safeName = chat.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 48) || 'chat';
      triggerDownload(`${safeName}.md`, md, 'text/markdown;charset=utf-8');
    },
    [chats, messagesMap]
  );

  const handleDeleteChat = useCallback(
    async (chatId: string) => {
      setChatsState((prev) => prev.filter((c) => c.id !== chatId));
      if (user) {
        setCloudMessages((prev) => {
          const next = { ...prev };
          delete next[chatId];
          return next;
        });
        try {
          await deleteUserChatWithMessages(chatId, user.uid);
        } catch {
          showToast('Could not delete chat from cloud.');
        }
      } else {
        setGuestMessages((prev) => {
          const next = { ...prev };
          delete next[chatId];
          return next;
        });
      }
      if (activeChatId === chatId) setActiveChatId(null);
    },
    [activeChatId, setChatsState, user, showToast]
  );

  const handleSaveSettings = useCallback(
    async (next: UserSettings) => {
      const clean = sanitizeSettings(next);
      setSettings(clean);
      if (user) {
        try {
          await saveUserSettings(user.uid, clean);
        } catch {
          showToast('Settings saved locally, cloud sync failed.');
        }
      }
    },
    [user, showToast]
  );

  const openSettingsAt = useCallback((initialTab: SettingsTab) => {
    setSettingsInitialTab(initialTab);
    setSettingsOpen(true);
  }, []);

  const handleAddMemory = useCallback(
    async (rawContent: string, rawCategory: MemoryCategory = 'fact', silent = false) => {
      const content = sanitizeMemoryContent(rawContent);
      if (content.length < 4) return;
      const category = normalizeMemoryCategory(rawCategory);
      const current = user ? cloudMemories : guestMemories;
      if (current.length >= LIMITS.MEMORIES_MAX || isDuplicateMemory(current, content)) {
        if (!silent && isDuplicateMemory(current, content)) {
          showToast('That memory is already saved.');
        }
        return;
      }
      const now = Date.now();
      const item: MemoryItem = {
        id: generateId('mem'),
        ownerId: user?.uid || 'guest',
        content,
        category,
        pinned: false,
        createdAt: now,
        updatedAt: now,
      };
      if (user) {
        setCloudMemories((prev) => [item, ...prev]);
        try {
          await saveUserMemory(item);
        } catch {
          showToast('Saved locally; cloud memory sync failed.');
        }
      } else {
        setGuestMemories((prev) => [item, ...prev]);
      }
      if (!silent) showToast('Saved to memories.');
    },
    [user, cloudMemories, guestMemories, showToast]
  );

  const handleTogglePinMemory = useCallback(
    async (memoryId: string) => {
      const list = user ? cloudMemories : guestMemories;
      const target = list.find((m) => m.id === memoryId);
      if (!target) return;
      const nextPinned = !target.pinned;
      if (user) {
        setCloudMemories((prev) =>
          prev.map((m) => (m.id === memoryId ? { ...m, pinned: nextPinned, updatedAt: Date.now() } : m))
        );
        try {
          await updateUserMemory(user.uid, memoryId, { pinned: nextPinned });
        } catch {
          showToast('Could not update memory pin.');
        }
      } else {
        setGuestMemories((prev) =>
          prev.map((m) => (m.id === memoryId ? { ...m, pinned: nextPinned, updatedAt: Date.now() } : m))
        );
      }
    },
    [user, cloudMemories, guestMemories, showToast]
  );

  const handleDeleteMemory = useCallback(
    async (memoryId: string) => {
      if (user) {
        setCloudMemories((prev) => prev.filter((m) => m.id !== memoryId));
        try {
          await deleteUserMemory(user.uid, memoryId);
        } catch {
          showToast('Could not delete memory.');
        }
      } else {
        setGuestMemories((prev) => prev.filter((m) => m.id !== memoryId));
      }
    },
    [user, showToast]
  );

  const handleClearAllMemories = useCallback(async () => {
    if (user) {
      setCloudMemories([]);
      try {
        await deleteAllUserMemories(user.uid);
      } catch {
        showToast('Could not clear memories.');
      }
    } else {
      setGuestMemories([]);
    }
    showToast('All memories cleared.');
  }, [user, showToast]);

  // 512 MB Vault handlers
  const handleUploadVaultFiles = useCallback(
    async (files: FileList | File[]) => {
      const list = Array.from(files);
      for (const file of list) {
        const item = await vaultItemFromBrowserFile(file, vaultOwnerId);
        await saveVaultItem(item);
        setVaultItems((prev) => [item, ...prev.filter((i) => i.id !== item.id)]);
      }
      showToast(`Saved ${list.length} item${list.length === 1 ? '' : 's'} to 512 MB Vault.`);
    },
    [vaultOwnerId, showToast]
  );

  const handleSaveAttachmentToVault = useCallback(
    async (att: AttachmentPayload) => {
      try {
        const now = Date.now();
        const isPhoto = att.mimeType.startsWith('image/');
        const dataUrl =
          isPhoto && att.dataBase64 ? `data:${att.mimeType};base64,${att.dataBase64}` : att.previewUrl;
        const textContent = !isPhoto && att.textContent ? att.textContent.slice(0, 120000) : undefined;
        const item: VaultItem = {
          id: generateId('vault'),
          ownerId: vaultOwnerId,
          kind: isPhoto ? 'photo' : 'file',
          name: att.name,
          mimeType: att.mimeType,
          sizeBytes: att.size || (att.dataBase64?.length || textContent?.length || 0),
          dataUrl,
          textContent,
          pinned: false,
          createdAt: now,
          updatedAt: now,
        };
        await saveVaultItem(item);
        setVaultItems((prev) => [item, ...prev]);
        showToast(`Saved "${att.name}" to your 512 MB Vault.`);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Could not save attachment to Vault.');
      }
    },
    [vaultOwnerId, showToast]
  );

  const handleTogglePinVaultItem = useCallback(
    async (id: string) => {
      const target = vaultItems.find((i) => i.id === id);
      if (!target) return;
      const updated: VaultItem = { ...target, pinned: !target.pinned, updatedAt: Date.now() };
      await saveVaultItem(updated);
      setVaultItems((prev) => prev.map((i) => (i.id === id ? updated : i)));
    },
    [vaultItems]
  );

  const handleDeleteVaultItem = useCallback(async (id: string) => {
    await deleteVaultItem(id);
    setVaultItems((prev) => prev.filter((i) => i.id !== id));
  }, []);

  const handleClearVault = useCallback(async () => {
    await clearVaultForOwner(vaultOwnerId);
    setVaultItems([]);
    showToast('512 MB Vault cleared.');
  }, [vaultOwnerId, showToast]);

  // Developer Mode offline accounts handlers
  const handleCreateOfflineAccount = useCallback(
    (input: { displayName: string; email?: string; role: 'creator' | 'developer' | 'tester'; notes?: string }) => {
      const created = createOfflineAccount(input);
      setOfflineAccounts((prev) => [created, ...prev]);
      void handleSaveSettings({
        ...settings,
        developerModeEnabled: true,
        accountMode: 'offline',
        activeOfflineAccountId: created.id,
      });
      pushNotification('Offline Account Active', `${created.displayName} (${created.role})`, 'success', false);
    },
    [settings, handleSaveSettings, pushNotification]
  );

  const handleSwitchOfflineAccount = useCallback(
    (accountId: string | null) => {
      if (!accountId) {
        void handleSaveSettings({ ...settings, accountMode: 'live', activeOfflineAccountId: '' });
        showToast('Switched to Live Account mode.');
        return;
      }
      const target = offlineAccounts.find((a) => a.id === accountId);
      if (!target) return;
      void handleSaveSettings({
        ...settings,
        developerModeEnabled: true,
        accountMode: 'offline',
        activeOfflineAccountId: target.id,
      });
      showToast(`Switched to offline profile: ${target.displayName}`);
    },
    [offlineAccounts, settings, handleSaveSettings, showToast]
  );

  const handleDeleteOfflineAccount = useCallback(
    (accountId: string) => {
      setOfflineAccounts((prev) => prev.filter((a) => a.id !== accountId));
      if (settings.activeOfflineAccountId === accountId) {
        void handleSaveSettings({ ...settings, activeOfflineAccountId: '', accountMode: 'live' });
      }
    },
    [settings, handleSaveSettings]
  );

  // Notifications handlers
  const handleMarkAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const handleClearNotifications = useCallback(() => {
    setNotifications([]);
  }, []);

  const handleLaunchHtmlInNcode = useCallback(
    (bundle: { html: string; css?: string; js?: string }, title: string) => {
      const files: NcodeProject['files'] = [
        { path: 'index.html', language: 'html', content: bundle.html },
      ];
      if (bundle.css) {
        files.push({ path: 'styles.css', language: 'css', content: bundle.css });
      }
      if (bundle.js) {
        files.push({ path: 'app.js', language: 'javascript', content: bundle.js });
      }
      const project: NcodeProject = {
        id: generateId('proj'),
        name: title.slice(0, 48) || 'Launched App',
        description: 'Launched from Noesis 3.5 XP chat',
        templateId: 'chat-launch',
        files,
        updatedAt: Date.now(),
      };
      setPendingLaunchProject(project);
      setWorkspaceView('ncode');
    },
    []
  );

  const handleLaunchBlueprintInNcode = useCallback(
    (blueprintMarkdown: string, title: string) => {
      const extracted = extractRunnableHtmlFromMarkdown(blueprintMarkdown);
      const files: NcodeProject['files'] = [
        {
          path: 'BLUEPRINT.md',
          language: 'markdown',
          content: blueprintMarkdown,
        },
      ];
      if (extracted) {
        files.unshift({ path: 'index.html', language: 'html', content: extracted.html });
        if (extracted.css) files.push({ path: 'styles.css', language: 'css', content: extracted.css });
        if (extracted.js) files.push({ path: 'app.js', language: 'javascript', content: extracted.js });
      } else {
        const safeTitle = title.replace(/[<>]/g, '').slice(0, 60) || 'Noesis 3.6 Blueprint';
        files.unshift({
          path: 'index.html',
          language: 'html',
          content: `<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="UTF-8" />\n<meta name="viewport" content="width=device-width,initial-scale=1" />\n<title>${safeTitle}</title>\n<style>\nbody{font-family:system-ui,sans-serif;max-width:780px;margin:2rem auto;padding:0 1.25rem;line-height:1.6;background:#f9f8f6;color:#171717}\n.card{background:#fff;border:1px solid #e5e5e5;border-radius:14px;padding:1.5rem;box-shadow:0 2px 12px rgba(0,0,0,.04)}\nh1{margin:0 0 .5rem;font-size:1.5rem}p{color:#525252;margin:.5rem 0}\npre{background:#18181b;color:#f4f4f5;padding:1rem;border-radius:10px;overflow:auto;font-size:.82rem}\n</style>\n</head>\n<body>\n<div class="card">\n<h1>${safeTitle}</h1>\n<p>Scaffolded from your Noesis 3.6 blueprint. Open <strong>BLUEPRINT.md</strong> in the file tree and ask ${NCODE_BRAND_NAME} to build each milestone!</p>\n</div>\n</body>\n</html>`,
        });
      }
      const project: NcodeProject = {
        id: generateId('proj'),
        name: title.slice(0, 48) || 'Noesis 3.6 Blueprint',
        description: 'Blueprint scaffolded from Noesis 3.6',
        templateId: 'noesis36-blueprint',
        files,
        updatedAt: Date.now(),
      };
      setPendingLaunchProject(project);
      setWorkspaceView('ncode');
      showToast(`Blueprint opened in ${NCODE_BRAND_NAME}.`);
    },
    [showToast]
  );

  const handleToggleTheme = useCallback(() => {
    const nextTheme = isDark ? 'light' : 'dark';
    void handleSaveSettings({ ...settings, theme: nextTheme });
  }, [isDark, settings, handleSaveSettings]);

  const handleToggleSpeak = useCallback(
    async (msg: ChatMessage) => {
      // Stop any ongoing browser or neural audio playback
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      if (audioUrlRef.current) {
        URL.revokeObjectURL(audioUrlRef.current);
        audioUrlRef.current = null;
      }

      if (speakingMessageId === msg.id) {
        setSpeakingMessageId(null);
        return;
      }

      const plain = msg.content
        .replace(/```[\s\S]*?```/g, ' code block ')
        .replace(/[#*_`>]+/g, '')
        .trim();
      if (!plain) return;

      setSpeakingMessageId(msg.id);

      if (settings.neuralVoiceEnabled) {
        try {
          const wavBlob = await synthesizeSpeech(plain.slice(0, 3000), settings.ttsVoice);
          const url = URL.createObjectURL(wavBlob);
          audioUrlRef.current = url;
          const audio = new Audio(url);
          audioRef.current = audio;
          audio.onended = () => {
            setSpeakingMessageId(null);
            if (audioUrlRef.current === url) {
              URL.revokeObjectURL(url);
              audioUrlRef.current = null;
            }
          };
          audio.onerror = () => setSpeakingMessageId(null);
          await audio.play();
          return;
        } catch {
          // Fall back silently to browser speechSynthesis
        }
      }

      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        setSpeakingMessageId(null);
        showToast('Speech playback is not supported in this browser.');
        return;
      }
      const utterance = new SpeechSynthesisUtterance(plain);
      utterance.onend = () => setSpeakingMessageId(null);
      utterance.onerror = () => setSpeakingMessageId(null);
      window.speechSynthesis.speak(utterance);
    },
    [speakingMessageId, settings.neuralVoiceEnabled, settings.ttsVoice, showToast]
  );

  const runPrompt = useCallback(
    async (
      rawPrompt: string,
      selectedMode: BrainMode,
      selectedAttachments: AttachmentPayload[],
      existingChatId?: string | null,
      historyOverride?: ChatMessage[]
    ) => {
      const trimmedPrompt = rawPrompt.trim();
      if (!trimmedPrompt && selectedAttachments.length === 0) return;

      const ownerId = user?.uid || 'guest';
      const now = Date.now();
      let chatId = existingChatId || null;
      const isNewChat = !chatId;

      const priorMessages = historyOverride ?? (chatId ? messagesMap[chatId] || [] : []);
      if (!chatId) {
        chatId = generateId('chat');
      }

      const safeMode = normalizeBrainMode(selectedMode, isCreator);
      const userMsg: ChatMessage = {
        id: generateId('msg'),
        chatId,
        ownerId,
        role: 'user',
        content: trimmedPrompt || `Attached ${selectedAttachments.map((a) => a.name).join(', ')}`,
        mode: safeMode,
        attachmentNames:
          selectedAttachments.length > 0 ? selectedAttachments.map((a) => a.name) : undefined,
        createdAt: now,
      };

      const assistantMsgId = generateId('msg');
      const assistantPlaceholder: ChatMessage = {
        id: assistantMsgId,
        chatId,
        ownerId,
        role: 'assistant',
        content: '',
        thinking: '',
        mode: safeMode,
        modelName: BRAIN_MODE_META[safeMode].label,
        createdAt: now + 1,
        isStreaming: true,
      };

      // Seed messages BEFORE setting activeChatId so the cloud load effect never races
      // against a parent chat document that has not finished writing to Firestore yet.
      setMessagesForChat(chatId, (prev) => {
        const base = historyOverride ? historyOverride : prev;
        return [...base, userMsg, assistantPlaceholder];
      });
      setPrompt('');
      setAttachments([]);
      setIsGenerating(true);

      // Start Firestore chat creation in parallel so it never stalls the first AI token.
      let chatReadyPromise: Promise<boolean> = Promise.resolve(true);
      if (isNewChat) {
        const initialChat: ChatThread = {
          id: chatId,
          ownerId,
          title: deriveChatTitle(
            trimmedPrompt,
            selectedAttachments.map((a) => a.name)
          ),
          mode: safeMode,
          pinned: false,
          messageCount: 0,
          lastMessagePreview: buildMessagePreview(trimmedPrompt),
          createdAt: now,
          updatedAt: now,
        };
        setChatsState((prev) => [initialChat, ...prev]);
        setActiveChatId(chatId);
        if (user) {
          chatReadyPromise = createUserChat(initialChat)
            .then(() => {
              void saveChatMessage(userMsg).catch(() => {});
              return true;
            })
            .catch(() => {
              showToast('Could not save chat thread to cloud.');
              return false;
            });
        }
      } else if (user) {
        void saveChatMessage(userMsg).catch(() => {});
      }

      const controller = new AbortController();
      abortControllerRef.current = controller;

      let accText = '';
      let accThinking = '';
      let finalSources = [] as NonNullable<ChatMessage['sources']>;
      let finalDuration = 0;
      let finalModelName = assistantPlaceholder.modelName || 'Noesis';
      let errorText = '';

      // Auto-capture helpful memories in background (non-blocking)
      if (settings.autoSaveMemories && trimmedPrompt) {
        const quickCandidates = detectMemoryCandidatesFromPrompt(trimmedPrompt);
        for (const cand of quickCandidates) {
          void handleAddMemory(cand.content, cand.category, true);
        }
        if (quickCandidates.length === 0 && trimmedPrompt.length >= 24 && trimmedPrompt.length <= 700) {
          void extractMemoriesFromMessage(trimmedPrompt).then((extracted) => {
            for (const cand of extracted.slice(0, 2)) {
              void handleAddMemory(cand.content, cand.category, true);
            }
          });
        }
      }

      // Self-Awareness permission-gated device command interception
      const selfAwarenessAction =
        settings.selfAwarenessEnabled && trimmedPrompt
          ? parseSelfAwarenessCommand(trimmedPrompt)
          : null;

      if (selfAwarenessAction) {
        const perms = {
          ...DEFAULT_SELF_AWARENESS_PERMISSIONS,
          ...(settings.selfAwarenessPermissions || {}),
        };
        const allowed =
          selfAwarenessAction.requiresPermission === 'none' ||
          Boolean(perms[selfAwarenessAction.requiresPermission]);

        let replyText = '';
        if (!allowed) {
          replyText = `I understood **${selfAwarenessAction.label}**, but that permission is currently disabled in **Settings → Self-Awareness**. Enable it there anytime and try again.`;
        } else {
          if (selfAwarenessAction.type === 'open_url' && selfAwarenessAction.url) {
            triggerSafeAnchorLaunch(selfAwarenessAction.url);
            replyText = `${selfAwarenessAction.description} If your browser blocked the popup, tap **Open link** below.`;
          } else if (selfAwarenessAction.type === 'notify') {
            pushNotification(
              'Noesis Reminder',
              selfAwarenessAction.message || selfAwarenessAction.description,
              'action',
              true
            );
            replyText = `Sent notification: **${selfAwarenessAction.message || selfAwarenessAction.description}**`;
          } else if (selfAwarenessAction.type === 'vibrate') {
            if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
              navigator.vibrate([120, 60, 120]);
              replyText = 'Triggered a quick haptic buzz on your device.';
            } else {
              replyText = 'This browser/device does not support vibration, so no buzz was triggered.';
            }
          } else if (selfAwarenessAction.type === 'device_status') {
            const statusSummary = await gatherDeviceStatusSummary();
            replyText = `Here is your live device status:\n\n${statusSummary}`;
          } else if (selfAwarenessAction.type === 'switch_theme') {
            void handleSaveSettings({
              ...settings,
              theme: selfAwarenessAction.target === 'dark' ? 'dark' : 'light',
            });
            replyText = `Switched appearance to **${selfAwarenessAction.target === 'dark' ? 'Dark' : 'Light'} Mode**.`;
          } else if (selfAwarenessAction.type === 'switch_workspace') {
            if (selfAwarenessAction.target === 'ncode' || selfAwarenessAction.target === 'studio') {
              setWorkspaceView(selfAwarenessAction.target);
            }
            replyText = selfAwarenessAction.description;
          } else if (selfAwarenessAction.type === 'open_settings') {
            openSettingsAt((selfAwarenessAction.target || 'general') as SettingsTab);
            replyText = selfAwarenessAction.description;
          } else {
            replyText = selfAwarenessAction.description;
          }
        }

        const actionMsg: ChatMessage = {
          ...assistantPlaceholder,
          content: replyText,
          modelName: 'Self-Awareness',
          actionCard: allowed ? selfAwarenessAction : undefined,
          isStreaming: false,
        };
        setMessagesForChat(chatId, (prev) =>
          prev.map((m) => (m.id === assistantMsgId ? actionMsg : m))
        );
        setIsGenerating(false);
        const newCount = priorMessages.length + 2;
        setChatsState((prev) =>
          prev.map((c) =>
            c.id === chatId
              ? { ...c, messageCount: newCount, lastMessagePreview: buildMessagePreview(replyText), updatedAt: Date.now() }
              : c
          )
        );
        return;
      }

      const relevantMemories = selectRelevantMemories(
        memories,
        trimmedPrompt,
        settings.memoryContextLimit
      );

      // v2.6 512 MB Vault integration: share matching/pinned photos & file excerpts with Noesis
      const vaultSelection = settings.useVaultInChat
        ? selectRelevantVaultItems(vaultItems, trimmedPrompt, 2, 3)
        : { photos: [] as VaultItem[], files: [] as VaultItem[] };
      const vaultFilesPayload = vaultSelection.files.map((f) => ({
        name: f.name,
        kind: f.kind,
        textContent: f.textContent ? f.textContent.slice(0, 4000) : undefined,
        note: f.note,
      }));
      const vaultPhotoAttachments: AttachmentPayload[] = vaultSelection.photos
        .map((photo): AttachmentPayload | null => {
          const commaIdx = (photo.dataUrl || '').indexOf(',');
          const b64 = commaIdx >= 0 ? photo.dataUrl!.slice(commaIdx + 1) : '';
          if (!b64) return null;
          return {
            id: `vault_${photo.id}`,
            name: `[Vault] ${photo.name}`,
            mimeType: photo.mimeType || 'image/png',
            dataBase64: b64,
            previewUrl: photo.dataUrl,
            size: photo.sizeBytes,
          };
        })
        .filter((a): a is AttachmentPayload => a !== null);

      const mergedAttachments = [...selectedAttachments, ...vaultPhotoAttachments].slice(0, 6);
      const selfAwarenessSummary = settings.selfAwarenessEnabled
        ? `Self-Awareness Mode is ON (device time: ${new Date().toLocaleString()}). Permissions: ${Object.entries(
            { ...DEFAULT_SELF_AWARENESS_PERMISSIONS, ...(settings.selfAwarenessPermissions || {}) }
          )
            .filter(([, v]) => v)
            .map(([k]) => k)
            .join(', ') || 'none'}.`
        : undefined;

      try {
        const idToken = user ? await user.getIdToken() : undefined;
        const maxClientAttempts = 2;
        for (let attemptIdx = 0; attemptIdx < maxClientAttempts; attemptIdx++) {
          if (controller.signal.aborted) break;
          errorText = '';
          if (attemptIdx > 0) accThinking = '';
          await streamChatCompletion({
            prompt: userMsg.content,
            mode: safeMode,
            webSearch,
            urlContext,
            tone: settings.tone,
            directness: settings.directness,
            responseLength: settings.responseLength,
            warmth: settings.warmth,
            thinkingPolicy: settings.thinkingPolicy,
            creativityLevel: settings.creativityLevel,
            memories: relevantMemories.map((m) => ({ content: m.content, category: m.category })),
            episodicContext: formatEpisodicContext(queryEpisodicGraph(episodicGraph, trimmedPrompt, 6)) || undefined,
            adversarialCritic: acmEnabled,
            vaultFiles: vaultFilesPayload.length > 0 ? vaultFilesPayload : undefined,
            selfAwarenessSummary,
            aboutUser: settings.aboutUser,
            responseInstructions: settings.responseInstructions,
            displayName: activeOfflineAccount?.displayName || user?.displayName || settings.displayName,
            idToken,
            history: priorMessages
              .filter((m) => !m.error && m.content.trim())
              .map((m) => ({ role: m.role, content: m.content })),
            attachments: mergedAttachments,
            signal: controller.signal,
            onMeta: (meta) => {
              finalModelName = meta.modelName;
              setMessagesForChat(chatId!, (prev) =>
                prev.map((m) =>
                  m.id === assistantMsgId ? { ...m, modelName: meta.modelName, mode: meta.mode } : m
                )
              );
            },
            onThought: (delta) => {
              accThinking += delta;
              setMessagesForChat(chatId!, (prev) =>
                prev.map((m) => (m.id === assistantMsgId ? { ...m, thinking: accThinking } : m))
              );
            },
            onText: (delta) => {
              accText += delta;
              setMessagesForChat(chatId!, (prev) =>
                prev.map((m) => (m.id === assistantMsgId ? { ...m, content: accText } : m))
              );
            },
            onSources: (sources) => {
              finalSources = sources;
              setMessagesForChat(chatId!, (prev) =>
                prev.map((m) => (m.id === assistantMsgId ? { ...m, sources } : m))
              );
            },
            onDone: (payload) => {
              finalModelName = payload.modelName;
              finalDuration = payload.thinkingDurationMs;
              if (payload.sources.length > 0) finalSources = payload.sources;
            },
            onError: (msg) => {
              errorText = msg;
            },
          });

          if (accText || controller.signal.aborted) break;
          if (errorText && /api key|permission|reserved for the creator/i.test(errorText)) break;
        }
      } catch (err) {
        if ((err as Error)?.name !== 'AbortError') {
          errorText = err instanceof Error ? err.message : 'Unable to reach the AI service.';
        }
      } finally {
        abortControllerRef.current = null;
        setIsGenerating(false);
      }

      const finalAssistantMsg: ChatMessage = {
        ...assistantPlaceholder,
        content: accText,
        thinking: accThinking || undefined,
        thinkingDurationMs: finalDuration || undefined,
        modelName: finalModelName,
        isBlueprint: safeMode === 'noesis36' && Boolean(accText),
        sources: finalSources.length > 0 ? finalSources : undefined,
        isStreaming: false,
        error: errorText || (!accText && !controller.signal.aborted ? 'No response was returned.' : undefined),
      };

      setMessagesForChat(chatId, (prev) =>
        prev.map((m) => (m.id === assistantMsgId ? finalAssistantMsg : m))
      );

      const newCount = priorMessages.length + 2;
      const preview = buildMessagePreview(accText || userMsg.content);
      setChatsState((prev) =>
        prev.map((c) =>
          c.id === chatId
            ? { ...c, messageCount: newCount, lastMessagePreview: preview, mode: safeMode, updatedAt: Date.now() }
            : c
        )
      );

      if (user) {
        void chatReadyPromise.then((ready) => {
          if (!ready) return;
          if (!finalAssistantMsg.error && finalAssistantMsg.content) {
            void saveChatMessage(finalAssistantMsg).catch(() => {});
          }
          void updateUserChat(chatId!, {
            messageCount: newCount,
            lastMessagePreview: preview,
            mode: safeMode,
          }).catch(() => {});
        });
      }

      // Auto-title new chat with fast Gemini title endpoint
      if (isNewChat && settings.autoTitleChats && trimmedPrompt && !errorText) {
        void generateChatTitle(trimmedPrompt).then((generatedTitle) => {
          if (generatedTitle) {
            void handleRenameChat(chatId!, generatedTitle);
          }
        });
      }

      // Automatically learn durable project/bug/style episodes into L-TEM graph
      if (!errorText && accText && settings.autoSaveMemories) {
        const drafts = detectEpisodesFromTurn(trimmedPrompt, accText);
        if (drafts.length > 0) {
          setEpisodicGraph((prev) => drafts.reduce((g, d) => recordEpisode(g, d), prev));
        }
      }

      // Send completion notification for deep/Pro/blueprint tasks if enabled
      if (
        !errorText &&
        accText &&
        settings.notificationsEnabled &&
        settings.notifyOnTaskComplete &&
        (safeMode === 'pro' || safeMode === 'ultra' || safeMode === 'noesis36' || finalDuration > 4500)
      ) {
        pushNotification(
          `${finalModelName} ready`,
          buildMessagePreview(accText).slice(0, 120),
          'success',
          true
        );
      }
    },
    [
      user,
      isCreator,
      messagesMap,
      memories,
      episodicGraph,
      acmEnabled,
      vaultItems,
      activeOfflineAccount,
      webSearch,
      urlContext,
      settings,
      setChatsState,
      setMessagesForChat,
      showToast,
      pushNotification,
      handleSaveSettings,
      handleRenameChat,
      handleAddMemory,
      openSettingsAt,
    ]
  );

  const availableCompareModes = useMemo(
    () => ALL_BRAIN_MODES.filter((m) => isCreator || !isCreatorOnlyMode(m)),
    [isCreator]
  );

  const runCompareColumn = useCallback(
    async (side: CompareSide, promptText: string, colMode: BrainMode) => {
      compareAbortRef.current[side]?.abort();
      const ctrl = new AbortController();
      compareAbortRef.current[side] = ctrl;
      const safeColMode = normalizeBrainMode(colMode, isCreator);
      const idToken = user ? await user.getIdToken().catch(() => undefined) : undefined;
      const relevantMemories = selectRelevantMemories(memories, promptText, settings.memoryContextLimit);
      const historySource = activeChatId ? messagesMap[activeChatId] || [] : [];

      setCompareSession((prev) =>
        prev
          ? updateCompareColumn(prev, side, (col) => ({
              ...col,
              mode: safeColMode,
              content: '',
              thinking: '',
              error: undefined,
              status: 'streaming',
            }))
          : prev
      );

      let accContent = '';
      let accThought = '';
      try {
        await streamChatCompletion({
          prompt: promptText,
          mode: safeColMode,
          webSearch,
          urlContext,
          tone: settings.tone,
          directness: settings.directness,
          responseLength: settings.responseLength,
          warmth: settings.warmth,
          thinkingPolicy: settings.thinkingPolicy,
          creativityLevel: settings.creativityLevel,
          memories: relevantMemories.map((m) => ({ content: m.content, category: m.category })),
          episodicContext: formatEpisodicContext(queryEpisodicGraph(episodicGraph, promptText, 6)) || undefined,
          adversarialCritic: acmEnabled,
          aboutUser: settings.aboutUser,
          responseInstructions: settings.responseInstructions,
          displayName: activeOfflineAccount?.displayName || user?.displayName || settings.displayName,
          idToken,
          history: historySource
            .filter((m) => !m.error && m.content.trim())
            .slice(-10)
            .map((m) => ({ role: m.role, content: m.content })),
          attachments: [],
          signal: ctrl.signal,
          onMeta: (meta) => {
            setCompareSession((prev) =>
              prev ? updateCompareColumn(prev, side, (c) => ({ ...c, modelName: meta.modelName })) : prev
            );
          },
          onThought: (delta) => {
            accThought += delta;
            setCompareSession((prev) =>
              prev ? updateCompareColumn(prev, side, (c) => ({ ...c, thinking: accThought })) : prev
            );
          },
          onText: (delta) => {
            accContent += delta;
            setCompareSession((prev) =>
              prev ? updateCompareColumn(prev, side, (c) => ({ ...c, content: accContent })) : prev
            );
          },
          onDone: (payload) => {
            setCompareSession((prev) =>
              prev
                ? updateCompareColumn(prev, side, (c) => ({
                    ...c,
                    modelName: payload.modelName,
                    thinkingDurationMs: payload.thinkingDurationMs,
                    totalDurationMs: payload.totalDurationMs,
                    sources: payload.sources,
                    status: 'done',
                  }))
                : prev
            );
          },
          onError: (msg) => {
            setCompareSession((prev) =>
              prev ? updateCompareColumn(prev, side, (c) => ({ ...c, status: 'error', error: msg })) : prev
            );
          },
        });
      } catch (err) {
        if ((err as Error)?.name !== 'AbortError') {
          setCompareSession((prev) =>
            prev
              ? updateCompareColumn(prev, side, (c) => ({
                  ...c,
                  status: 'error',
                  error: err instanceof Error ? err.message : 'Compare request failed.',
                }))
              : prev
          );
        }
      }
    },
    [
      isCreator,
      user,
      memories,
      settings,
      activeChatId,
      messagesMap,
      webSearch,
      urlContext,
      episodicGraph,
      acmEnabled,
      activeOfflineAccount,
    ]
  );

  const handleStartCompare = useCallback(
    (promptText: string) => {
      const cleaned = promptText.trim();
      if (!cleaned) return;
      setPrompt('');
      setCompareSession(createCompareSession(cleaned, compareLeftMode, compareRightMode));
      void Promise.allSettled([
        runCompareColumn('left', cleaned, compareLeftMode),
        runCompareColumn('right', cleaned, compareRightMode),
      ]);
    },
    [compareLeftMode, compareRightMode, runCompareColumn]
  );

  const handleKeepCompareWinner = useCallback(
    (side: CompareSide) => {
      if (!compareSession) return;
      const now = Date.now();
      const ownerId = user?.uid || 'guest';
      let targetChatId = activeChatId;
      if (!targetChatId) {
        targetChatId = generateId('chat');
        const newChat: ChatThread = {
          id: targetChatId,
          ownerId,
          title: deriveChatTitle(compareSession.prompt, []),
          mode: compareSession[side].mode,
          pinned: false,
          messageCount: 0,
          lastMessagePreview: buildMessagePreview(compareSession[side].content),
          createdAt: now,
          updatedAt: now,
        };
        setChatsState((prev) => [newChat, ...prev]);
        setActiveChatId(targetChatId);
        if (user) void createUserChat(newChat).catch(() => {});
      }
      const userMsg: ChatMessage = {
        id: generateId('msg'),
        chatId: targetChatId,
        ownerId,
        role: 'user',
        content: compareSession.prompt,
        mode: compareSession[side].mode,
        createdAt: now,
      };
      const winMsg = buildWinnerMessage(
        compareSession,
        side,
        targetChatId,
        ownerId,
        BRAIN_MODE_META[compareSession[side].mode].label,
        now + 1
      );
      if (!winMsg) return;
      setMessagesForChat(targetChatId, (prev) => [...prev, userMsg, winMsg]);
      if (user) {
        void saveChatMessage(userMsg).catch(() => {});
        void saveChatMessage(winMsg).catch(() => {});
      }
      setCompareSession((prev) => (prev ? { ...prev, promotedSide: side } : null));
      showToast(`Kept ${BRAIN_MODE_META[compareSession[side].mode].label} answer in chat.`);
    },
    [activeChatId, compareSession, setChatsState, setMessagesForChat, showToast, user]
  );

  const handleVoiceTurn = useCallback(
    async (transcript: string): Promise<string> => {
      const cleaned = transcript.trim();
      if (!cleaned) return '';
      const ownerId = user?.uid || 'guest';
      let targetChatId = activeChatId;
      const now = Date.now();
      const safeMode = normalizeBrainMode(mode, isCreator);
      if (!targetChatId) {
        targetChatId = generateId('chat');
        const newChat: ChatThread = {
          id: targetChatId,
          ownerId,
          title: deriveChatTitle(cleaned, []),
          mode: safeMode,
          pinned: false,
          messageCount: 0,
          lastMessagePreview: buildMessagePreview(cleaned),
          createdAt: now,
          updatedAt: now,
        };
        setChatsState((prev) => [newChat, ...prev]);
        setActiveChatId(targetChatId);
        if (user) void createUserChat(newChat).catch(() => {});
      }
      const userMsg: ChatMessage = {
        id: generateId('msg'),
        chatId: targetChatId,
        ownerId,
        role: 'user',
        content: cleaned,
        mode: safeMode,
        createdAt: now,
      };
      const assistantMsgId = generateId('msg');
      const placeholder: ChatMessage = {
        id: assistantMsgId,
        chatId: targetChatId,
        ownerId,
        role: 'assistant',
        content: '',
        mode: safeMode,
        modelName: BRAIN_MODE_META[safeMode].label,
        createdAt: now + 1,
        isStreaming: true,
      };
      const history = targetChatId ? (messagesMap[targetChatId] || []).slice(-10) : [];
      setMessagesForChat(targetChatId, (prev) => [...prev, userMsg, placeholder]);
      const idToken = user ? await user.getIdToken().catch(() => undefined) : undefined;
      let reply = '';
      await streamChatCompletion({
        prompt: cleaned,
        mode: safeMode,
        webSearch,
        urlContext,
        tone: settings.tone,
        directness: settings.directness,
        responseLength: 'brief',
        warmth: settings.warmth,
        thinkingPolicy: settings.thinkingPolicy,
        creativityLevel: settings.creativityLevel,
        memories: selectRelevantMemories(memories, cleaned, settings.memoryContextLimit).map((m) => ({
          content: m.content,
          category: m.category,
        })),
        episodicContext: formatEpisodicContext(queryEpisodicGraph(episodicGraph, cleaned, 4)) || undefined,
        adversarialCritic: false,
        aboutUser: settings.aboutUser,
        responseInstructions: settings.responseInstructions,
        displayName: activeOfflineAccount?.displayName || user?.displayName || settings.displayName,
        idToken,
        history: history.filter((m) => !m.error && m.content.trim()).map((m) => ({ role: m.role, content: m.content })),
        attachments: [],
        onText: (delta) => {
          reply += delta;
          setMessagesForChat(targetChatId!, (prev) =>
            prev.map((m) => (m.id === assistantMsgId ? { ...m, content: reply } : m))
          );
        },
        onError: (msg) => {
          reply = msg;
        },
      });
      const finalMsg: ChatMessage = { ...placeholder, content: reply || 'I missed that — try saying it again.', isStreaming: false };
      setMessagesForChat(targetChatId, (prev) =>
        prev.map((m) => (m.id === assistantMsgId ? finalMsg : m))
      );
      if (user) {
        void saveChatMessage(userMsg).catch(() => {});
        void saveChatMessage(finalMsg).catch(() => {});
      }
      return finalMsg.content;
    },
    [
      activeChatId,
      activeOfflineAccount,
      episodicGraph,
      isCreator,
      memories,
      messagesMap,
      mode,
      setChatsState,
      setMessagesForChat,
      settings,
      urlContext,
      user,
      webSearch,
    ]
  );

  const handleSend = () => {
    if (compareOpen) {
      handleStartCompare(prompt);
      return;
    }
    void runPrompt(prompt, mode, attachments, activeChatId);
  };

  const handleStop = () => {
    abortControllerRef.current?.abort();
    compareAbortRef.current.left?.abort();
    compareAbortRef.current.right?.abort();
    setIsGenerating(false);
  };

  const handleRegenerate = () => {
    if (!activeChatId || isGenerating) return;
    const list = messagesMap[activeChatId] || [];
    const lastUserIdx = [...list].map((m) => m.role).lastIndexOf('user');
    if (lastUserIdx === -1) return;
    const lastUserMsg = list[lastUserIdx];
    const historyBefore = list.slice(0, lastUserIdx);
    void runPrompt(lastUserMsg.content, mode, [], activeChatId, historyBefore);
  };

  const handleImportGuestChats = async () => {
    if (!user || guestChats.length === 0) return;
    for (const gc of guestChats) {
      const migratedChat: ChatThread = { ...gc, ownerId: user.uid };
      await createUserChat(migratedChat);
      const msgs = guestMessages[gc.id] || [];
      for (const m of msgs) {
        await saveChatMessage({ ...m, ownerId: user.uid });
      }
    }
    const refreshed = await loadUserChats(user.uid);
    setCloudChats(refreshed);
    setGuestChats([]);
    setGuestMessages({});
  };

  const handleExportAllChats = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      chats: chats.map((c) => ({
        ...c,
        messages: messagesMap[c.id] || [],
      })),
    };
    triggerDownload(
      `noesis-chats-${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify(payload, null, 2),
      'application/json'
    );
  };

  const handleDeleteAllChats = async () => {
    if (user) {
      await deleteAllUserChats(user.uid);
      setCloudChats([]);
      setCloudMessages({});
    } else {
      setGuestChats([]);
      setGuestMessages({});
    }
    setActiveChatId(null);
  };

  const hasCustomInstructions = Boolean(
    settings.aboutUser.trim() || settings.responseInstructions.trim()
  );

  const lastAssistantId = [...activeMessages]
    .reverse()
    .find((m) => m.role === 'assistant')?.id;

  return (
    <div className="h-screen w-full flex overflow-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Sidebar */}
      <Sidebar
        chats={chats}
        activeChatId={activeChatId}
        searchQuery={searchQuery}
        user={user}
        authReady={authReady}
        isDark={isDark}
        desktopCollapsed={sidebarCollapsed}
        isOpenMobile={sidebarOpenMobile}
        onCloseMobile={() => setSidebarOpenMobile(false)}
        onCollapseDesktop={() => setSidebarCollapsed(true)}
        onSearchChange={setSearchQuery}
        onNewChat={handleNewChat}
        onSelectChat={handleSelectChat}
        onRenameChat={handleRenameChat}
        onTogglePinChat={handleTogglePinChat}
        onExportChat={handleExportChat}
        onDeleteChat={handleDeleteChat}
        onOpenSettings={() => openSettingsAt('general')}
        onOpenVault={() => openSettingsAt('vault')}
        onOpenPublicInfo={() => openSettingsAt('info')}
        onToggleTheme={handleToggleTheme}
        onOpenAuth={() => setAuthOpen(true)}
        onSignOut={() => void signOutUser()}
        notifications={notifications}
        onMarkAllNotificationsRead={handleMarkAllNotificationsRead}
        onClearNotifications={handleClearNotifications}
        activeOfflineAccount={activeOfflineAccount}
      />

      {/* Main Workspace */}
      <div className="flex-1 min-w-0 flex flex-col h-full">
        {/* Clean single-row Top Bar */}
        <header className="h-14 px-3 sm:px-4 flex items-center justify-between gap-2 sm:gap-4 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] shrink-0">
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpenMobile(true)}
              aria-label="Open navigation menu"
              className="lg:hidden w-9 h-9 inline-flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>

            {sidebarCollapsed && (
              <div className="hidden lg:flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setSidebarCollapsed(false)}
                  aria-label="Expand sidebar"
                  className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                >
                  <PanelLeftOpen className="w-4 h-4" />
                </button>
                <NoesisLogo size={24} />
              </div>
            )}

            <span className="hidden sm:inline truncate font-display text-[15px] font-semibold text-[var(--text-primary)]">
              {workspaceView === 'ncode'
                ? NCODE_BRAND_NAME
                : workspaceView === 'studio'
                  ? STUDIO_BRAND_NAME
                  : activeChat
                    ? activeChat.title
                    : sidebarCollapsed
                      ? ''
                      : 'New chat'}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Chat / NCODE 2.0 Nova / Studio 3.0 workspace toggle */}
            <div
              role="tablist"
              aria-label="Workspace mode"
              className="inline-flex items-center p-0.5 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-hairline)] shrink-0"
            >
              <button
                type="button"
                role="tab"
                aria-label="Chat"
                aria-selected={workspaceView === 'chat'}
                onClick={() => setWorkspaceView('chat')}
                className={`h-7 inline-flex items-center gap-1.5 px-2 sm:px-2.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  workspaceView === 'chat'
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Chat</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-label={NCODE_BRAND_NAME}
                aria-selected={workspaceView === 'ncode'}
                onClick={() => setWorkspaceView('ncode')}
                className={`h-7 inline-flex items-center gap-1.5 px-2 sm:px-2.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  workspaceView === 'ncode'
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Code2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{NCODE_BRAND_NAME}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-label={STUDIO_BRAND_NAME}
                aria-selected={workspaceView === 'studio'}
                onClick={() => setWorkspaceView('studio')}
                className={`h-7 inline-flex items-center gap-1.5 px-2 sm:px-2.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  workspaceView === 'studio'
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Palette className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{STUDIO_BRAND_NAME}</span>
              </button>
            </div>

            {workspaceView === 'chat' && (
              <button
                type="button"
                onClick={() => setInspectorOpen((prev) => !prev)}
                aria-pressed={inspectorOpen}
                aria-label="Toggle thinking brain inspector"
                className={`h-9 inline-flex items-center gap-1.5 px-2.5 sm:px-3 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                  inspectorOpen
                    ? 'bg-[var(--accent-tint)] border-[var(--accent)]/40 text-[var(--accent-text)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
                }`}
              >
                <Brain className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Brain</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => openSettingsAt('general')}
              aria-label="Open settings"
              className="h-9 w-9 inline-flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors shrink-0"
            >
              <Settings className="w-4 h-4" />
            </button>

            {authReady && !user && (
              <button
                type="button"
                onClick={() => setAuthOpen(true)}
                className="h-9 inline-flex items-center gap-1.5 px-3.5 rounded-lg bg-[var(--text-primary)] text-[var(--bg-surface)] text-xs font-medium hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign in</span>
              </button>
            )}
          </div>
        </header>

        {/* Main workspace content */}
        {workspaceView === 'ncode' ? (
          <NcodeWorkbench
            defaultMode={mode}
            showThinkingDefault={settings.showThinkingDefault}
            autoRunProjects={settings.autoRunProjects}
            compactCodeFont={settings.compactCodeFont}
            isCreator={isCreator}
            memories={memories}
            pendingLaunchProject={pendingLaunchProject}
            onConsumedPendingProject={() => setPendingLaunchProject(null)}
            getIdToken={async () => (user ? user.getIdToken() : undefined)}
            onNotify={showToast}
          />
        ) : workspaceView === 'studio' ? (
          <MediaStudio
            onNotify={showToast}
            onStudioComplete={(title, bestScore, attempts) => {
              if (settings.notificationsEnabled && settings.notifyOnStudioDone) {
                pushNotification(
                  `${STUDIO_BRAND_NAME} complete`,
                  `"${title.slice(0, 48)}" scored ${bestScore}/100 across ${attempts} ${attempts === 1 ? 'try' : 'tries'}.`,
                  'success',
                  true
                );
              }
            }}
          />
        ) : (
          <main className="flex-1 min-h-0 flex flex-col">
            {compareOpen ? (
              <div className="flex-1 overflow-y-auto">
                <CompareChatView
                  leftMode={compareLeftMode}
                  rightMode={compareRightMode}
                  availableModes={availableCompareModes}
                  session={compareSession}
                  onChangeLeftMode={setCompareLeftMode}
                  onChangeRightMode={setCompareRightMode}
                  onKeepWinner={handleKeepCompareWinner}
                  onRetrySide={(side) => {
                    if (compareSession) {
                      void runCompareColumn(
                        side,
                        compareSession.prompt,
                        side === 'left' ? compareLeftMode : compareRightMode
                      );
                    }
                  }}
                  onClose={() => {
                    compareAbortRef.current.left?.abort();
                    compareAbortRef.current.right?.abort();
                    setCompareOpen(false);
                  }}
                />
              </div>
            ) : !activeChat && activeMessages.length === 0 ? (
              <WelcomeScreen
                displayName={activeOfflineAccount?.displayName || user?.displayName || settings.displayName}
                isCreator={isCreator}
                onSelectStarter={(starterPrompt, starterMode) => {
                  setMode(starterMode);
                  void runPrompt(starterPrompt, starterMode, [], null);
                }}
                onOpenNcode={() => setWorkspaceView('ncode')}
                onOpenStudio={() => setWorkspaceView('studio')}
                onOpenVault={() => openSettingsAt('vault')}
                onOpenPublicInfo={() => openSettingsAt('info')}
              />
            ) : (
              <div className="flex-1 overflow-y-auto px-4 md:px-6">
                <div className="max-w-[820px] mx-auto py-4 space-y-2">
                  {loadingMessages && activeMessages.length === 0 ? (
                    <p className="text-sm text-[var(--text-muted)] py-12 text-center">
                      Loading conversation…
                    </p>
                  ) : (
                    activeMessages.map((msg) => (
                      <MessageItem
                        key={msg.id}
                        message={msg}
                        showThinkingByDefault={settings.showThinkingDefault}
                        isLastAssistant={msg.id === lastAssistantId}
                        isSpeaking={speakingMessageId === msg.id}
                        onToggleSpeak={(m) => void handleToggleSpeak(m)}
                        onInspectBrain={(m) => {
                          setInspectorMessageId(m.id);
                          setInspectorOpen(true);
                        }}
                        onLaunchInNcode={handleLaunchHtmlInNcode}
                        onLaunchBlueprintInNcode={handleLaunchBlueprintInNcode}
                        onSaveMemory={(text) => void handleAddMemory(text, 'fact', false)}
                        onRegenerate={msg.id === lastAssistantId ? handleRegenerate : undefined}
                        onRetry={msg.error ? handleRegenerate : undefined}
                      />
                    ))
                  )}
                  <div ref={messagesEndRef} className="h-4" />
                </div>
              </div>
            )}

            {/* Persistent Composer */}
            <ChatComposer
              prompt={prompt}
              mode={mode}
              webSearch={webSearch}
              urlContext={urlContext}
              sendOnEnter={settings.sendOnEnter}
              isGenerating={isGenerating}
              isCreator={isCreator}
              attachments={attachments}
              onPromptChange={setPrompt}
              onModeChange={setMode}
              onLockedModeClick={(m) =>
                showToast(`${BRAIN_MODE_META[m].label} is reserved for the Creator account.`)
              }
              onToggleWebSearch={() => setWebSearch((prev) => !prev)}
              onToggleUrlContext={() => setUrlContext((prev) => !prev)}
              onOpenCamera={() => setCameraOpen(true)}
              onOpenCodeMode={() => setWorkspaceView('ncode')}
              onOpenStudio={() => setWorkspaceView('studio')}
              onOpenVoice={() => setVoiceOpen(true)}
              onToggleCompare={() => setCompareOpen((prev) => !prev)}
              compareOpen={compareOpen}
              onOpenVault={() => openSettingsAt('vault')}
              onSaveAttachmentToVault={(att) => void handleSaveAttachmentToVault(att)}
              vaultCount={settings.showVaultBadge ? vaultItems.length : 0}
              selfAwarenessEnabled={settings.selfAwarenessEnabled}
              onAddAttachments={(files) => setAttachments((prev) => [...prev, ...files].slice(0, 5))}
              onRemoveAttachment={(id) => setAttachments((prev) => prev.filter((a) => a.id !== id))}
              onSend={handleSend}
              onStop={handleStop}
            />
          </main>
        )}
      </div>

      {/* Right Brain Inspector Drawer */}
      <BrainInspector
        open={workspaceView === 'chat' && inspectorOpen}
        onClose={() => setInspectorOpen(false)}
        mode={mode}
        tone={settings.tone}
        warmth={settings.warmth}
        thinkingPolicy={settings.thinkingPolicy}
        creativityLevel={settings.creativityLevel}
        directness={settings.directness}
        responseLength={settings.responseLength}
        memoriesCount={memories.length}
        webSearch={webSearch}
        urlContext={urlContext}
        messages={activeMessages}
        selectedMessageId={inspectorMessageId}
        onSelectMessage={setInspectorMessageId}
        hasCustomInstructions={hasCustomInstructions}
        isCreator={isCreator}
      />

      {/* Modals */}
      <SettingsModal
        open={settingsOpen}
        initialTab={settingsInitialTab}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        user={user}
        isCreator={isCreator}
        guestChatCount={guestChats.length}
        totalChatCount={chats.length}
        memories={memories}
        vaultItems={vaultItems}
        onUploadVaultFiles={handleUploadVaultFiles}
        onDeleteVaultItem={handleDeleteVaultItem}
        onTogglePinVaultItem={handleTogglePinVaultItem}
        onClearVault={handleClearVault}
        offlineAccounts={offlineAccounts}
        activeOfflineAccount={activeOfflineAccount}
        onCreateOfflineAccount={handleCreateOfflineAccount}
        onSwitchOfflineAccount={handleSwitchOfflineAccount}
        onDeleteOfflineAccount={handleDeleteOfflineAccount}
        notifications={notifications}
        episodicGraph={episodicGraph}
        onAddEpisode={handleAddEpisode}
        onDeleteEpisode={handleDeleteEpisode}
        onClearEpisodicGraph={handleClearEpisodicGraph}
        acmEnabled={acmEnabled}
        onToggleAcm={setAcmEnabled}
        proactiveCheckInsEnabled={proactiveCheckInsEnabled}
        onToggleProactiveCheckIns={setProactiveCheckInsEnabled}
        onPreviewCheckIn={() => {
          setSettingsOpen(false);
          setWorkspaceView('chat');
          runProactiveCheckInStream(true);
        }}
        onResumeInChat={(resumePrompt) => {
          setWorkspaceView('chat');
          setCompareOpen(false);
          setPrompt(resumePrompt);
        }}
        onOpenInNcode={() => setWorkspaceView('ncode')}
        onTestNotification={() =>
          pushNotification(
            'Noesis Notification Test',
            `Live alerts are working in Noesis v${settings.accountMode === 'offline' ? '4.0 Nova (Offline Dev)' : '4.0 Nova'}.`,
            'info',
            true
          )
        }
        onRequestBrowserNotifications={async () => {
          const res = await requestBrowserNotificationPermission();
          showToast(
            res === 'granted'
              ? 'Browser notifications enabled.'
              : res === 'denied'
                ? 'Browser notifications were blocked.'
                : 'Browser notifications unavailable.'
          );
          return res;
        }}
        onClearNotifications={handleClearNotifications}
        onSaveSettings={handleSaveSettings}
        onAddMemory={handleAddMemory}
        onTogglePinMemory={handleTogglePinMemory}
        onDeleteMemory={handleDeleteMemory}
        onClearAllMemories={handleClearAllMemories}
        onOpenAuth={() => setAuthOpen(true)}
        onSignOut={() => void signOutUser()}
        onImportGuestChats={handleImportGuestChats}
        onExportAllChats={handleExportAllChats}
        onDeleteAllChats={handleDeleteAllChats}
      />

      <LiveVoiceOverlay
        open={voiceOpen}
        modeLabel={BRAIN_MODE_META[mode].label}
        mode={mode}
        voice={settings.ttsVoice}
        useNeuralVoice={settings.neuralVoiceEnabled}
        onClose={() => setVoiceOpen(false)}
        onSubmitVoiceTurn={handleVoiceTurn}
      />

      <OfflineIndicator />

      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        onGoogleSignIn={async () => {
          await signInWithGoogle();
        }}
      />

      <CameraModal
        open={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onCapture={(attachment) => {
          setWorkspaceView('chat');
          setAttachments((prev) => [...prev, attachment].slice(0, 5));
          showToast('Photo attached. Ask Noesis anything about it.');
        }}
      />

      {/* Lightweight toast notice */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-lg bg-[var(--text-primary)] text-[var(--bg-surface)] text-xs font-medium shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
