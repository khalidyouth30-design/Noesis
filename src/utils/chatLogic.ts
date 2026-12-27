import {
  ALL_BRAIN_MODES,
  CREATOR_EMAIL,
  LIMITS,
  TTS_VOICES,
  type BrainMode,
  type ChatMessage,
  type ChatThread,
  type CreativityLevel,
  type DirectnessLevel,
  type FontSizePreference,
  type ResponseLength,
  type ThinkingPolicy,
  type UserSettings,
  type WarmthLevel,
} from '../types';

export interface GroupedChats {
  pinned: ChatThread[];
  today: ChatThread[];
  yesterday: ChatThread[];
  earlier: ChatThread[];
}

const ID_REGEX = /^[a-zA-Z0-9_\-]+$/;

export function isValidFirestoreId(id: string): boolean {
  return typeof id === 'string' && id.length >= 1 && id.length <= 128 && ID_REGEX.test(id);
}

export function generateId(prefix = 'id'): string {
  const random =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${random}`.replace(/[^a-zA-Z0-9_\-]/g, '').slice(0, 64);
}

export function clampString(value: string, maxLength: number): string {
  if (typeof value !== 'string') return '';
  return value.length > maxLength ? value.slice(0, maxLength) : value;
}

export function deriveChatTitle(prompt: string, attachmentNames?: string[]): string {
  const cleaned = prompt.replace(/\s+/g, ' ').trim();
  if (!cleaned) {
    if (attachmentNames && attachmentNames.length > 0) {
      return clampString(`Analysis: ${attachmentNames[0]}`, 60);
    }
    return 'New chat';
  }
  const stripped = cleaned.replace(/^["'`#>*\- ]+/, '').trim() || cleaned;
  if (stripped.length <= 52) return stripped;
  const cut = stripped.slice(0, 52);
  const lastSpace = cut.lastIndexOf(' ');
  const trimmed = lastSpace > 24 ? cut.slice(0, lastSpace) : cut;
  return `${trimmed.replace(/[,.;:!?]+$/, '')}…`;
}

export function buildMessagePreview(text: string): string {
  const compact = text
    .replace(/```[\s\S]*?```/g, '[code]')
    .replace(/[#*_`>]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!compact) return '';
  return compact.length <= LIMITS.PREVIEW_MAX - 1
    ? compact
    : `${compact.slice(0, LIMITS.PREVIEW_MAX - 4).trim()}…`;
}

export function filterChats(chats: ChatThread[], query: string): ChatThread[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return chats;
  return chats.filter(
    (chat) =>
      chat.title.toLowerCase().includes(normalized) ||
      chat.lastMessagePreview.toLowerCase().includes(normalized)
  );
}

export function groupChatsByRecency(chats: ChatThread[], nowMs: number = Date.now()): GroupedChats {
  const sorted = [...chats].sort((a, b) => b.updatedAt - a.updatedAt);

  const nowDate = new Date(nowMs);
  const startOfToday = new Date(
    nowDate.getFullYear(),
    nowDate.getMonth(),
    nowDate.getDate()
  ).getTime();
  const startOfYesterday = startOfToday - 24 * 60 * 60 * 1000;

  const grouped: GroupedChats = {
    pinned: [],
    today: [],
    yesterday: [],
    earlier: [],
  };

  for (const chat of sorted) {
    if (chat.pinned) {
      grouped.pinned.push(chat);
    } else if (chat.updatedAt >= startOfToday) {
      grouped.today.push(chat);
    } else if (chat.updatedAt >= startOfYesterday) {
      grouped.yesterday.push(chat);
    } else {
      grouped.earlier.push(chat);
    }
  }

  return grouped;
}

export function isSafeUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function formatDuration(ms?: number): string {
  if (typeof ms !== 'number' || !Number.isFinite(ms) || ms <= 0) return '';
  if (ms < 1000) return `${Math.round(ms)}ms`;
  const seconds = ms / 1000;
  return seconds < 10 ? `${seconds.toFixed(1)}s` : `${Math.round(seconds)}s`;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function splitThinkingSteps(thinking: string): string[] {
  if (!thinking || !thinking.trim()) return [];
  return thinking
    .split(/\n{2,}/)
    .map((chunk) => chunk.trim())
    .filter(Boolean);
}

export function isCreatorEmail(email?: string | null): boolean {
  return typeof email === 'string' && email.trim().toLowerCase() === CREATOR_EMAIL.toLowerCase();
}

export function isCreatorOnlyMode(mode: BrainMode): boolean {
  return mode === 'xhigh' || mode === 'ultra';
}

export function normalizeBrainMode(input: unknown, allowCreator = true): BrainMode {
  if (input === 'quick') return 'low';
  if (input === 'balanced') return 'mid';
  if (input === 'deep') return 'high';
  if (typeof input === 'string') {
    const normalized = input.trim().toLowerCase();
    if (
      normalized === 'astra16' ||
      normalized === 'astra' ||
      normalized === '1.6' ||
      normalized === '1.6 astra max' ||
      normalized === 'noisis16' ||
      normalized === 'noesis16' ||
      normalized === '2astra' ||
      normalized === '2 astra' ||
      normalized === 'noesis2astra' ||
      normalized === 'nosis2astra' ||
      normalized === 'noesis 2 astra' ||
      normalized === 'nosis 2 astra' ||
      normalized === 'noesis 2' ||
      normalized === '2.0' ||
      normalized === '2.6' ||
      normalized === '2.6luna' ||
      normalized === '2.6 luna' ||
      normalized === '2.6 luna xp' ||
      normalized === 'luna' ||
      normalized === 'lunaxp' ||
      normalized === 'luna xp' ||
      normalized === '3' ||
      normalized === '3.0' ||
      normalized === '3xp' ||
      normalized === '3 xp' ||
      normalized === '3.0xp' ||
      normalized === '3.0 xp' ||
      normalized === 'v3' ||
      normalized === 'v3 xp' ||
      normalized === 'noesis 3' ||
      normalized === 'noesis 3 xp' ||
      normalized === '3.5' ||
      normalized === '3.5xp' ||
      normalized === '3.5 xp' ||
      normalized === 'noesis 3.5 xp' ||
      normalized === '4.0' ||
      normalized === '4.0 nova' ||
      normalized === 'nova' ||
      normalized === 'v4 nova'
    ) {
      return 'noisis08';
    }
    if (
      normalized === '3.6' ||
      normalized === '36' ||
      normalized === 'v3.6' ||
      normalized === 'noesis 3.6' ||
      normalized === 'noesis36' ||
      normalized === 'moon' ||
      normalized === 'moon23' ||
      normalized === '2.3' ||
      normalized === '2.3moon' ||
      normalized === '2.3 moon' ||
      normalized === 'blueprint'
    ) {
      return 'noesis36';
    }
    if (
      normalized === 'pro' ||
      normalized === 'pro5' ||
      normalized === 'noesis pro' ||
      normalized === '5signal' ||
      normalized === '5-signal'
    ) {
      return 'pro';
    }
    if ((ALL_BRAIN_MODES as string[]).includes(normalized)) {
      const mode = normalized as BrainMode;
      if (!allowCreator && isCreatorOnlyMode(mode)) return 'high';
      return mode;
    }
  }
  return 'mid';
}

export function sanitizeSvgMarkup(raw: string): string {
  if (!raw || typeof raw !== 'string') return '';
  let svg = raw.trim();
  const match = svg.match(/<svg[\s\S]*?<\/svg>/i);
  if (!match) return '';
  svg = match[0];
  svg = svg
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, '')
    .replace(/\son[a-z]+\s*=\s*"[^"]*"/gi, '')
    .replace(/\son[a-z]+\s*=\s*'[^']*'/gi, '')
    .replace(/\son[a-z]+\s*=\s*[^\s>]+/gi, '')
    .replace(/javascript:/gi, '')
    .replace(/(?:xlink:)?href\s*=\s*"(?!#)[^"]*"/gi, '')
    .replace(/(?:xlink:)?href\s*=\s*'(?!#)[^']*'/gi, '');
  if (!/\sxmlns\s*=/i.test(svg)) {
    svg = svg.replace(/<svg/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  return svg;
}

export function sanitizeSettings(input: UserSettings): UserSettings {
  const validThemes = ['light', 'dark', 'system'] as const;
  const validTones = ['precise', 'balanced', 'creative', 'concise', 'socratic'] as const;
  const validDirectness: DirectnessLevel[] = ['standard', 'direct', 'minimal_guardrails'];
  const validLengths: ResponseLength[] = ['brief', 'balanced', 'detailed'];
  const validFontSizes: FontSizePreference[] = ['compact', 'comfortable', 'large'];
  const validWarmth: WarmthLevel[] = ['warm', 'balanced', 'crisp'];
  const validThinkingPolicy: ThinkingPolicy[] = ['free', 'balanced', 'focused'];
  const validCreativity: CreativityLevel[] = ['grounded', 'balanced', 'inventive'];

  const rawMemLimit = Number(input.memoryContextLimit);
  const memoryContextLimit = Number.isFinite(rawMemLimit)
    ? Math.max(5, Math.min(30, Math.round(rawMemLimit)))
    : 15;

  return {
    displayName: clampString((input.displayName || '').trim() || 'User', LIMITS.DISPLAY_NAME_MAX),
    theme: validThemes.includes(input.theme) ? input.theme : 'light',
    fontSize: validFontSizes.includes(input.fontSize) ? input.fontSize : 'comfortable',
    defaultMode: normalizeBrainMode(input.defaultMode, true),
    webSearchDefault: Boolean(input.webSearchDefault),
    urlContextDefault: Boolean(input.urlContextDefault),
    showThinkingDefault: Boolean(input.showThinkingDefault),
    sendOnEnter: Boolean(input.sendOnEnter),
    autoTitleChats: input.autoTitleChats === undefined ? true : Boolean(input.autoTitleChats),
    neuralVoiceEnabled:
      input.neuralVoiceEnabled === undefined ? true : Boolean(input.neuralVoiceEnabled),
    ttsVoice: TTS_VOICES.includes(input.ttsVoice) ? input.ttsVoice : 'Kore',
    tone: validTones.includes(input.tone) ? input.tone : 'balanced',
    directness: validDirectness.includes(input.directness) ? input.directness : 'direct',
    responseLength: validLengths.includes(input.responseLength) ? input.responseLength : 'balanced',
    warmth: validWarmth.includes(input.warmth) ? input.warmth : 'warm',
    thinkingPolicy: validThinkingPolicy.includes(input.thinkingPolicy) ? input.thinkingPolicy : 'free',
    creativityLevel: validCreativity.includes(input.creativityLevel) ? input.creativityLevel : 'balanced',
    autoSaveMemories: input.autoSaveMemories === undefined ? true : Boolean(input.autoSaveMemories),
    memoryContextLimit,
    useVaultInChat: input.useVaultInChat === undefined ? true : Boolean(input.useVaultInChat),
    showVaultBadge: input.showVaultBadge === undefined ? true : Boolean(input.showVaultBadge),
    selfAwarenessEnabled: Boolean(input.selfAwarenessEnabled),
    selfAwarenessPermissions: {
      externalApps:
        input.selfAwarenessPermissions?.externalApps === undefined
          ? true
          : Boolean(input.selfAwarenessPermissions.externalApps),
      notifications:
        input.selfAwarenessPermissions?.notifications === undefined
          ? true
          : Boolean(input.selfAwarenessPermissions.notifications),
      clipboard:
        input.selfAwarenessPermissions?.clipboard === undefined
          ? true
          : Boolean(input.selfAwarenessPermissions.clipboard),
      haptics:
        input.selfAwarenessPermissions?.haptics === undefined
          ? true
          : Boolean(input.selfAwarenessPermissions.haptics),
      deviceInfo:
        input.selfAwarenessPermissions?.deviceInfo === undefined
          ? true
          : Boolean(input.selfAwarenessPermissions.deviceInfo),
    },
    developerModeEnabled: Boolean(input.developerModeEnabled),
    accountMode: input.accountMode === 'offline' ? 'offline' : 'live',
    activeOfflineAccountId: clampString(input.activeOfflineAccountId || '', 64),
    notificationsEnabled:
      input.notificationsEnabled === undefined ? true : Boolean(input.notificationsEnabled),
    notifyOnTaskComplete:
      input.notifyOnTaskComplete === undefined ? true : Boolean(input.notifyOnTaskComplete),
    notifyOnStudioDone:
      input.notifyOnStudioDone === undefined ? true : Boolean(input.notifyOnStudioDone),
    notifyOnFocusStep:
      input.notifyOnFocusStep === undefined ? true : Boolean(input.notifyOnFocusStep),
    reduceMotion: Boolean(input.reduceMotion),
    autoRunProjects: input.autoRunProjects === undefined ? true : Boolean(input.autoRunProjects),
    compactCodeFont: Boolean(input.compactCodeFont),
    aboutUser: clampString(input.aboutUser || '', LIMITS.ABOUT_USER_MAX),
    responseInstructions: clampString(
      input.responseInstructions || '',
      LIMITS.RESPONSE_INSTRUCTIONS_MAX
    ),
  };
}

export function exportChatToMarkdown(chat: ChatThread, messages: ChatMessage[]): string {
  const lines: string[] = [
    `# ${chat.title}`,
    '',
    `Mode: ${chat.mode} | Updated: ${new Date(chat.updatedAt).toISOString()}`,
    '',
    '---',
    '',
  ];

  for (const msg of messages) {
    lines.push(msg.role === 'user' ? '## You' : '## Noesis 3.5 XP');
    lines.push('');
    if (msg.role === 'assistant' && msg.thinking && msg.thinking.trim()) {
      lines.push('<details>');
      lines.push(
        `<summary>Thinking trace${msg.thinkingDurationMs ? ` (${formatDuration(msg.thinkingDurationMs)})` : ''}</summary>`
      );
      lines.push('');
      lines.push(msg.thinking.trim());
      lines.push('');
      lines.push('</details>');
      lines.push('');
    }
    lines.push(msg.content);
    if (msg.sources && msg.sources.length > 0) {
      lines.push('');
      lines.push('**Sources:**');
      for (const source of msg.sources) {
        if (isSafeUrl(source.url)) {
          lines.push(`- [${source.title || source.url}](${source.url})`);
        }
      }
    }
    lines.push('');
  }

  return lines.join('\n').trim() + '\n';
}

export function extractDomain(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname.replace(/^www\./, '');
  } catch {
    return rawUrl;
  }
}

export function detectLanguageFromFilename(filename: string): string {
  const ext = filename.split('.').pop()?.toLowerCase() || '';
  const map: Record<string, string> = {
    ts: 'typescript',
    tsx: 'tsx',
    js: 'javascript',
    jsx: 'jsx',
    py: 'python',
    html: 'html',
    css: 'css',
    json: 'json',
    md: 'markdown',
    sql: 'sql',
    rs: 'rust',
    go: 'go',
    java: 'java',
    c: 'c',
    cpp: 'cpp',
    h: 'c',
    cs: 'csharp',
    rb: 'ruby',
    php: 'php',
    sh: 'bash',
    yaml: 'yaml',
    yml: 'yaml',
    xml: 'xml',
  };
  return map[ext] || 'text';
}

export interface DiffLine {
  type: 'same' | 'added' | 'removed';
  text: string;
  oldLine?: number;
  newLine?: number;
}

export function computeSimpleDiff(before: string, after: string): {
  lines: DiffLine[];
  added: number;
  removed: number;
} {
  const a = before.replace(/\r\n/g, '\n').split('\n');
  const b = after.replace(/\r\n/g, '\n').split('\n');
  const lines: DiffLine[] = [];
  let added = 0;
  let removed = 0;

  if (a.length * b.length > 250000) {
    const maxLen = Math.max(a.length, b.length);
    for (let i = 0; i < maxLen; i++) {
      if (a[i] === b[i]) {
        lines.push({ type: 'same', text: a[i] ?? '', oldLine: i + 1, newLine: i + 1 });
      } else {
        if (i < a.length) {
          lines.push({ type: 'removed', text: a[i], oldLine: i + 1 });
          removed += 1;
        }
        if (i < b.length) {
          lines.push({ type: 'added', text: b[i], newLine: i + 1 });
          added += 1;
        }
      }
    }
    return { lines, added, removed };
  }

  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }

  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      lines.push({ type: 'same', text: a[i], oldLine: i + 1, newLine: j + 1 });
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      lines.push({ type: 'removed', text: a[i], oldLine: i + 1 });
      removed += 1;
      i += 1;
    } else {
      lines.push({ type: 'added', text: b[j], newLine: j + 1 });
      added += 1;
      j += 1;
    }
  }
  while (i < m) {
    lines.push({ type: 'removed', text: a[i], oldLine: i + 1 });
    removed += 1;
    i += 1;
  }
  while (j < n) {
    lines.push({ type: 'added', text: b[j], newLine: j + 1 });
    added += 1;
    j += 1;
  }

  return { lines, added, removed };
}

export function extractFirstCodeBlock(markdown: string): string | null {
  const match = markdown.match(/```[a-zA-Z0-9_+\-#.]*\s*\n([\s\S]*?)```/);
  return match ? match[1].replace(/\n$/, '') : null;
}

export function extractRunnableHtmlFromMarkdown(markdown: string): {
  html: string;
  css?: string;
  js?: string;
} | null {
  const blockRe = /```([a-zA-Z0-9_+\-#.]*)\s*\n([\s\S]*?)```/g;
  let html = '';
  let css = '';
  let js = '';
  let m: RegExpExecArray | null;
  while ((m = blockRe.exec(markdown)) !== null) {
    const lang = (m[1] || '').toLowerCase();
    const code = m[2].replace(/\n$/, '');
    if ((lang === 'html' || lang === 'htm' || /<!doctype html|<html/i.test(code)) && !html) {
      html = code;
    } else if (lang === 'css' && !css) {
      css = code;
    } else if ((lang === 'js' || lang === 'javascript') && !js) {
      js = code;
    }
  }
  if (!html) return null;
  return { html, ...(css ? { css } : {}), ...(js ? { js } : {}) };
}
