import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import {
  DEFAULT_SETTINGS,
  LIMITS,
  type ChatMessage,
  type ChatThread,
  type MemoryItem,
  type SourceCitation,
  type UserSettings,
} from './types';
import { clampString, normalizeBrainMode, sanitizeSettings } from './utils/chatLogic';
import { normalizeMemoryCategory, sanitizeMemoryContent } from './utils/memoryLogic';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

function toEpochMs(value: unknown): number {
  if (value instanceof Timestamp) return value.toMillis();
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  return Date.now();
}

export async function signInWithGoogle(): Promise<User> {
  const credential = await signInWithPopup(auth, googleProvider);
  return credential.user;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

export async function upsertUserProfile(user: User): Promise<void> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  const displayName = clampString(user.displayName || user.email?.split('@')[0] || 'User', LIMITS.DISPLAY_NAME_MAX);
  const email = user.email ? clampString(user.email, 254) : '';
  const photoURL = user.photoURL ? clampString(user.photoURL, 500) : '';

  try {
    const existingSnap = await getDoc(ref);
    if (!existingSnap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        displayName,
        ...(email ? { email } : {}),
        ...(photoURL ? { photoURL } : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        displayName,
        ...(email ? { email } : {}),
        ...(photoURL ? { photoURL } : {}),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadUserSettings(userId: string): Promise<UserSettings | null> {
  const path = `users/${userId}/settings/preferences`;
  try {
    const snap = await getDoc(doc(db, 'users', userId, 'settings', 'preferences'));
    if (!snap.exists()) return null;
    const data = snap.data();
    return sanitizeSettings({
      displayName: typeof data.displayName === 'string' ? data.displayName : DEFAULT_SETTINGS.displayName,
      theme: data.theme,
      fontSize: data.fontSize ?? DEFAULT_SETTINGS.fontSize,
      defaultMode: data.defaultMode,
      webSearchDefault: data.webSearchDefault,
      urlContextDefault: data.urlContextDefault,
      showThinkingDefault: data.showThinkingDefault,
      sendOnEnter: data.sendOnEnter,
      autoTitleChats:
        typeof data.autoTitleChats === 'boolean' ? data.autoTitleChats : DEFAULT_SETTINGS.autoTitleChats,
      neuralVoiceEnabled:
        typeof data.neuralVoiceEnabled === 'boolean'
          ? data.neuralVoiceEnabled
          : DEFAULT_SETTINGS.neuralVoiceEnabled,
      ttsVoice: data.ttsVoice ?? DEFAULT_SETTINGS.ttsVoice,
      tone: data.tone,
      directness: data.directness ?? DEFAULT_SETTINGS.directness,
      responseLength: data.responseLength ?? DEFAULT_SETTINGS.responseLength,
      warmth: data.warmth ?? DEFAULT_SETTINGS.warmth,
      thinkingPolicy: data.thinkingPolicy ?? DEFAULT_SETTINGS.thinkingPolicy,
      creativityLevel: data.creativityLevel ?? DEFAULT_SETTINGS.creativityLevel,
      autoSaveMemories:
        typeof data.autoSaveMemories === 'boolean' ? data.autoSaveMemories : DEFAULT_SETTINGS.autoSaveMemories,
      memoryContextLimit:
        typeof data.memoryContextLimit === 'number'
          ? data.memoryContextLimit
          : DEFAULT_SETTINGS.memoryContextLimit,
      useVaultInChat:
        typeof data.useVaultInChat === 'boolean' ? data.useVaultInChat : DEFAULT_SETTINGS.useVaultInChat,
      showVaultBadge:
        typeof data.showVaultBadge === 'boolean' ? data.showVaultBadge : DEFAULT_SETTINGS.showVaultBadge,
      selfAwarenessEnabled:
        typeof data.selfAwarenessEnabled === 'boolean'
          ? data.selfAwarenessEnabled
          : DEFAULT_SETTINGS.selfAwarenessEnabled,
      selfAwarenessPermissions:
        data.selfAwarenessPermissions && typeof data.selfAwarenessPermissions === 'object'
          ? data.selfAwarenessPermissions
          : DEFAULT_SETTINGS.selfAwarenessPermissions,
      developerModeEnabled:
        typeof data.developerModeEnabled === 'boolean'
          ? data.developerModeEnabled
          : DEFAULT_SETTINGS.developerModeEnabled,
      accountMode: data.accountMode === 'offline' ? 'offline' : DEFAULT_SETTINGS.accountMode,
      activeOfflineAccountId:
        typeof data.activeOfflineAccountId === 'string'
          ? data.activeOfflineAccountId
          : DEFAULT_SETTINGS.activeOfflineAccountId,
      notificationsEnabled:
        typeof data.notificationsEnabled === 'boolean'
          ? data.notificationsEnabled
          : DEFAULT_SETTINGS.notificationsEnabled,
      notifyOnTaskComplete:
        typeof data.notifyOnTaskComplete === 'boolean'
          ? data.notifyOnTaskComplete
          : DEFAULT_SETTINGS.notifyOnTaskComplete,
      notifyOnStudioDone:
        typeof data.notifyOnStudioDone === 'boolean'
          ? data.notifyOnStudioDone
          : DEFAULT_SETTINGS.notifyOnStudioDone,
      notifyOnFocusStep:
        typeof data.notifyOnFocusStep === 'boolean'
          ? data.notifyOnFocusStep
          : DEFAULT_SETTINGS.notifyOnFocusStep,
      reduceMotion:
        typeof data.reduceMotion === 'boolean' ? data.reduceMotion : DEFAULT_SETTINGS.reduceMotion,
      autoRunProjects:
        typeof data.autoRunProjects === 'boolean' ? data.autoRunProjects : DEFAULT_SETTINGS.autoRunProjects,
      compactCodeFont: Boolean(data.compactCodeFont),
      aboutUser: typeof data.aboutUser === 'string' ? data.aboutUser : '',
      responseInstructions:
        typeof data.responseInstructions === 'string' ? data.responseInstructions : '',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveUserSettings(userId: string, settings: UserSettings): Promise<void> {
  const clean = sanitizeSettings(settings);
  const path = `users/${userId}/settings/preferences`;
  try {
    await setDoc(doc(db, 'users', userId, 'settings', 'preferences'), {
      ownerId: userId,
      displayName: clean.displayName,
      theme: clean.theme,
      fontSize: clean.fontSize,
      defaultMode: clean.defaultMode,
      webSearchDefault: clean.webSearchDefault,
      urlContextDefault: clean.urlContextDefault,
      showThinkingDefault: clean.showThinkingDefault,
      sendOnEnter: clean.sendOnEnter,
      autoTitleChats: clean.autoTitleChats,
      neuralVoiceEnabled: clean.neuralVoiceEnabled,
      ttsVoice: clean.ttsVoice,
      tone: clean.tone,
      directness: clean.directness,
      responseLength: clean.responseLength,
      warmth: clean.warmth,
      thinkingPolicy: clean.thinkingPolicy,
      creativityLevel: clean.creativityLevel,
      autoSaveMemories: clean.autoSaveMemories,
      memoryContextLimit: clean.memoryContextLimit,
      autoRunProjects: clean.autoRunProjects,
      compactCodeFont: clean.compactCodeFont,
      aboutUser: clean.aboutUser,
      responseInstructions: clean.responseInstructions,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadUserMemories(userId: string): Promise<MemoryItem[]> {
  const path = `users/${userId}/memories`;
  try {
    const q = query(
      collection(db, 'users', userId, 'memories'),
      where('ownerId', '==', userId),
      orderBy('updatedAt', 'desc'),
      limit(LIMITS.MEMORIES_MAX)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: data.id || d.id,
        ownerId: data.ownerId,
        content: sanitizeMemoryContent(data.content),
        category: normalizeMemoryCategory(data.category),
        pinned: Boolean(data.pinned),
        createdAt: toEpochMs(data.createdAt),
        updatedAt: toEpochMs(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveUserMemory(memory: MemoryItem): Promise<void> {
  const path = `users/${memory.ownerId}/memories/${memory.id}`;
  const cleanContent = sanitizeMemoryContent(memory.content);
  if (!cleanContent) return;
  try {
    await setDoc(doc(db, 'users', memory.ownerId, 'memories', memory.id), {
      id: memory.id,
      ownerId: memory.ownerId,
      content: cleanContent,
      category: normalizeMemoryCategory(memory.category),
      pinned: Boolean(memory.pinned),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateUserMemory(
  userId: string,
  memoryId: string,
  patch: Partial<Pick<MemoryItem, 'content' | 'category' | 'pinned'>>
): Promise<void> {
  const path = `users/${userId}/memories/${memoryId}`;
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (typeof patch.content === 'string') {
    payload.content = sanitizeMemoryContent(patch.content);
  }
  if (patch.category) {
    payload.category = normalizeMemoryCategory(patch.category);
  }
  if (typeof patch.pinned === 'boolean') {
    payload.pinned = patch.pinned;
  }
  try {
    await updateDoc(doc(db, 'users', userId, 'memories', memoryId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteUserMemory(userId: string, memoryId: string): Promise<void> {
  const path = `users/${userId}/memories/${memoryId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'memories', memoryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteAllUserMemories(userId: string): Promise<void> {
  const memories = await loadUserMemories(userId);
  if (memories.length === 0) return;
  const path = `users/${userId}/memories`;
  try {
    const batch = writeBatch(db);
    for (const mem of memories) {
      batch.delete(doc(db, 'users', userId, 'memories', mem.id));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function loadUserChats(userId: string): Promise<ChatThread[]> {
  const path = 'chats';
  try {
    const q = query(
      collection(db, 'chats'),
      where('ownerId', '==', userId),
      orderBy('updatedAt', 'desc'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: data.id || d.id,
        ownerId: data.ownerId,
        title: data.title || 'New chat',
        mode: normalizeBrainMode(data.mode, true),
        pinned: Boolean(data.pinned),
        messageCount: typeof data.messageCount === 'number' ? data.messageCount : 0,
        lastMessagePreview: typeof data.lastMessagePreview === 'string' ? data.lastMessagePreview : '',
        createdAt: toEpochMs(data.createdAt),
        updatedAt: toEpochMs(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createUserChat(chat: ChatThread): Promise<void> {
  const path = `chats/${chat.id}`;
  try {
    await setDoc(doc(db, 'chats', chat.id), {
      id: chat.id,
      ownerId: chat.ownerId,
      title: clampString(chat.title.trim() || 'New chat', LIMITS.CHAT_TITLE_MAX),
      mode: chat.mode,
      pinned: Boolean(chat.pinned),
      messageCount: Math.max(0, Math.min(5000, Math.floor(chat.messageCount))),
      lastMessagePreview: clampString(chat.lastMessagePreview || '', LIMITS.PREVIEW_MAX),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateUserChat(
  chatId: string,
  patch: Partial<Pick<ChatThread, 'title' | 'pinned' | 'mode' | 'messageCount' | 'lastMessagePreview'>>
): Promise<void> {
  const path = `chats/${chatId}`;
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (typeof patch.title === 'string') {
    payload.title = clampString(patch.title.trim() || 'Untitled chat', LIMITS.CHAT_TITLE_MAX);
  }
  if (typeof patch.pinned === 'boolean') {
    payload.pinned = patch.pinned;
  }
  if (patch.mode) {
    payload.mode = patch.mode;
  }
  if (typeof patch.messageCount === 'number') {
    payload.messageCount = Math.max(0, Math.min(5000, Math.floor(patch.messageCount)));
  }
  if (typeof patch.lastMessagePreview === 'string') {
    payload.lastMessagePreview = clampString(patch.lastMessagePreview, LIMITS.PREVIEW_MAX);
  }
  try {
    await updateDoc(doc(db, 'chats', chatId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function loadChatMessages(chatId: string, userId: string): Promise<ChatMessage[]> {
  const path = `chats/${chatId}/messages`;
  try {
    const q = query(
      collection(db, 'chats', chatId, 'messages'),
      where('ownerId', '==', userId),
      orderBy('createdAt', 'asc'),
      limit(200)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: data.id || d.id,
        chatId: data.chatId || chatId,
        ownerId: data.ownerId,
        role: data.role === 'assistant' ? 'assistant' : 'user',
        content: typeof data.content === 'string' ? data.content : '',
        thinking: typeof data.thinking === 'string' ? data.thinking : undefined,
        thinkingDurationMs:
          typeof data.thinkingDurationMs === 'number' ? data.thinkingDurationMs : undefined,
        mode: normalizeBrainMode(data.mode, true),
        modelName: typeof data.modelName === 'string' ? data.modelName : undefined,
        sources: Array.isArray(data.sources) ? (data.sources as SourceCitation[]) : undefined,
        attachmentNames: Array.isArray(data.attachmentNames)
          ? (data.attachmentNames as string[])
          : undefined,
        createdAt: toEpochMs(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveChatMessage(message: ChatMessage): Promise<void> {
  const path = `chats/${message.chatId}/messages/${message.id}`;
  const payload: Record<string, unknown> = {
    id: message.id,
    chatId: message.chatId,
    ownerId: message.ownerId,
    role: message.role,
    content: clampString(message.content, LIMITS.MESSAGE_CONTENT_MAX),
    mode: message.mode,
    createdAt: serverTimestamp(),
  };

  if (message.thinking && message.thinking.trim()) {
    payload.thinking = clampString(message.thinking, LIMITS.THINKING_MAX);
  }
  if (typeof message.thinkingDurationMs === 'number' && Number.isFinite(message.thinkingDurationMs)) {
    payload.thinkingDurationMs = Math.max(0, Math.min(600000, message.thinkingDurationMs));
  }
  if (message.modelName) {
    payload.modelName = clampString(message.modelName, LIMITS.MODEL_NAME_MAX);
  }
  if (message.sources && message.sources.length > 0) {
    payload.sources = message.sources.slice(0, LIMITS.SOURCES_MAX).map((s) => ({
      url: clampString(s.url, 1000),
      ...(s.title ? { title: clampString(s.title, 300) } : {}),
    }));
  }
  if (message.attachmentNames && message.attachmentNames.length > 0) {
    payload.attachmentNames = message.attachmentNames
      .slice(0, LIMITS.ATTACHMENTS_MAX)
      .map((n) => clampString(n, LIMITS.ATTACHMENT_NAME_MAX));
  }

  try {
    await setDoc(doc(db, 'chats', message.chatId, 'messages', message.id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteUserChatWithMessages(chatId: string, userId: string): Promise<void> {
  const path = `chats/${chatId}`;
  try {
    const msgsQuery = query(
      collection(db, 'chats', chatId, 'messages'),
      where('ownerId', '==', userId),
      limit(200)
    );
    const msgsSnap = await getDocs(msgsQuery);
    const batch = writeBatch(db);
    for (const msgDoc of msgsSnap.docs) {
      batch.delete(msgDoc.ref);
    }
    batch.delete(doc(db, 'chats', chatId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteSingleMessage(chatId: string, messageId: string): Promise<void> {
  const path = `chats/${chatId}/messages/${messageId}`;
  try {
    await deleteDoc(doc(db, 'chats', chatId, 'messages', messageId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteAllUserChats(userId: string): Promise<void> {
  const chats = await loadUserChats(userId);
  for (const chat of chats) {
    await deleteUserChatWithMessages(chat.id, userId);
  }
}
