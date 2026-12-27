import {
  ASTRA_MODEL_NAME,
  ASTRA_SHORT_LABEL,
  NOESIS_36_MODEL_NAME,
  NOESIS_36_SHORT_LABEL,
  PRO_MODEL_NAME,
  PRO_SHORT_LABEL,
  type CodeModelId,
  type StudioModelId,
  type ThinkingPolicy,
} from './utils/modelRegistry';
import type { SelfAwarenessAction, SelfAwarenessPermissions } from './utils/selfAwareness';
import type { AccountMode } from './utils/developerMode';

export type { CodeModelId, StudioModelId, ThinkingPolicy, SelfAwarenessAction, SelfAwarenessPermissions, AccountMode };
export const CREATOR_EMAIL = 'khalidyouth30@gmail.com';
export const APP_VERSION = '4.0';

export type BrainMode = 'noisis08' | 'noesis36' | 'low' | 'mid' | 'high' | 'pro' | 'xhigh' | 'ultra';
export type ResponseTone = 'precise' | 'balanced' | 'creative' | 'concise' | 'socratic';
export type ThemePreference = 'light' | 'dark' | 'system';
export type DirectnessLevel = 'standard' | 'direct' | 'minimal_guardrails';
export type ResponseLength = 'brief' | 'balanced' | 'detailed';
export type WarmthLevel = 'warm' | 'balanced' | 'crisp';
export type CreativityLevel = 'grounded' | 'balanced' | 'inventive';
export type TtsVoice = 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr';
export type FontSizePreference = 'compact' | 'comfortable' | 'large';
export type WorkspaceView = 'chat' | 'ncode' | 'studio';

export type ImageStyle =
  | 'photorealistic'
  | 'cinematic'
  | 'architectural'
  | 'geometric'
  | 'cyber'
  | 'minimal'
  | 'editorial'
  | 'blueprint'
  | 'illustrated';
export type ImageAspectRatio = '1:1' | '16:9' | '9:16';
export type ImagePaletteMood = 'auto' | 'sunset' | 'oceanic' | 'obsidian' | 'emerald' | 'monochrome';

export type VideoTheme = 'cinema_dark' | 'editorial_light' | 'warm_dawn' | 'oceanic_pulse';
export type VideoAspectRatio = '16:9' | '9:16' | '1:1';

export type MemoryCategory = 'preference' | 'project' | 'goal' | 'fact' | 'style';

export interface MemoryItem {
  id: string;
  ownerId: string;
  content: string;
  category: MemoryCategory;
  pinned?: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface SourceCitation {
  title?: string;
  url: string;
}

export interface AttachmentPayload {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  /** Base64 encoded payload without data: prefix (for images/PDFs/audio) */
  dataBase64?: string;
  /** Plain text content (for .txt, .md, .csv, code files) */
  textContent?: string;
  /** Preview object URL for images in current session */
  previewUrl?: string;
}

export interface ChatMessage {
  id: string;
  chatId: string;
  ownerId: string;
  role: 'user' | 'assistant';
  content: string;
  thinking?: string;
  thinkingDurationMs?: number;
  mode: BrainMode;
  modelName?: string;
  sources?: SourceCitation[];
  attachmentNames?: string[];
  actionCard?: SelfAwarenessAction;
  isBlueprint?: boolean;
  isAutomatedCheckIn?: boolean;
  createdAt: number;
  isStreaming?: boolean;
  error?: string;
}

export interface ChatThread {
  id: string;
  ownerId: string;
  title: string;
  mode: BrainMode;
  pinned: boolean;
  messageCount: number;
  lastMessagePreview: string;
  createdAt: number;
  updatedAt: number;
}

export interface UserSettings {
  displayName: string;
  theme: ThemePreference;
  fontSize: FontSizePreference;
  defaultMode: BrainMode;
  webSearchDefault: boolean;
  urlContextDefault: boolean;
  showThinkingDefault: boolean;
  sendOnEnter: boolean;
  autoTitleChats: boolean;
  neuralVoiceEnabled: boolean;
  ttsVoice: TtsVoice;
  tone: ResponseTone;
  directness: DirectnessLevel;
  responseLength: ResponseLength;
  warmth: WarmthLevel;
  thinkingPolicy: ThinkingPolicy;
  creativityLevel: CreativityLevel;
  autoSaveMemories: boolean;
  memoryContextLimit: number;
  useVaultInChat: boolean;
  showVaultBadge: boolean;
  selfAwarenessEnabled: boolean;
  selfAwarenessPermissions: SelfAwarenessPermissions;
  developerModeEnabled: boolean;
  accountMode: AccountMode;
  activeOfflineAccountId: string;
  notificationsEnabled: boolean;
  notifyOnTaskComplete: boolean;
  notifyOnStudioDone: boolean;
  notifyOnFocusStep: boolean;
  reduceMotion: boolean;
  autoRunProjects: boolean;
  compactCodeFont: boolean;
  aboutUser: string;
  responseInstructions: string;
  updatedAt?: number;
}

export interface StoryboardScene {
  heading: string;
  caption: string;
  accentColor: string;
  durationSec: number;
}

export interface StoryboardPlan {
  title: string;
  subtitle: string;
  scenes: StoryboardScene[];
  modelName?: string;
}

export interface ProjectFile {
  path: string;
  content: string;
  language: string;
  previousContent?: string;
  pendingContent?: string;
  pendingSummary?: string;
}

export interface NcodeProject {
  id: string;
  name: string;
  description: string;
  templateId: string;
  files: ProjectFile[];
  updatedAt: number;
}

export interface FocusTaskStep {
  id: string;
  title: string;
  status: 'pending' | 'active' | 'done' | 'failed';
  summary?: string;
  completedAt?: number;
}

export interface FocusSession {
  id: string;
  goal: string;
  durationMinutes: number; // 0 = continuous until finished
  status: 'idle' | 'running' | 'paused' | 'completed' | 'stopped';
  startedAt: number;
  elapsedMs: number;
  autoApplyEdits: boolean;
  steps: FocusTaskStep[];
  iterations: number;
  lastError?: string;
}

export interface CodeFileEdit {
  path: string;
  content: string;
  summary: string;
  action: 'update' | 'create';
}

export interface CodeAgentMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  thinking?: string;
  thinkingDurationMs?: number;
  modelName?: string;
  steps?: string[];
  edits?: CodeFileEdit[];
  teamStages?: Array<{
    role: 'architect' | 'builder' | 'reviewer';
    title: string;
    status: 'pending' | 'active' | 'done' | 'repaired';
    summary: string;
  }>;
  swarmAgents?: import('./utils/multiAgentTeam').SwarmAgentNode[];
  totalLinesWritten?: number;
  error?: string;
  createdAt: number;
}

export const LIMITS = {
  DISPLAY_NAME_MAX: 80,
  CHAT_TITLE_MAX: 120,
  PREVIEW_MAX: 200,
  ABOUT_USER_MAX: 1500,
  RESPONSE_INSTRUCTIONS_MAX: 1500,
  MESSAGE_CONTENT_MAX: 100000,
  THINKING_MAX: 50000,
  MODEL_NAME_MAX: 64,
  MEMORY_CONTENT_MAX: 500,
  MEMORIES_MAX: 100,
  SOURCES_MAX: 20,
  ATTACHMENTS_MAX: 5,
  ATTACHMENT_NAME_MAX: 200,
  ATTACHMENT_MAX_BYTES: 6 * 1024 * 1024, // 6 MB per file
} as const;

export const DEFAULT_SETTINGS: UserSettings = {
  displayName: 'Guest',
  theme: 'light',
  fontSize: 'comfortable',
  defaultMode: 'noisis08',
  webSearchDefault: false,
  urlContextDefault: false,
  showThinkingDefault: true,
  sendOnEnter: true,
  autoTitleChats: true,
  neuralVoiceEnabled: true,
  ttsVoice: 'Kore',
  tone: 'balanced',
  directness: 'direct',
  responseLength: 'balanced',
  warmth: 'warm',
  thinkingPolicy: 'free',
  creativityLevel: 'balanced',
  autoSaveMemories: true,
  memoryContextLimit: 15,
  useVaultInChat: true,
  showVaultBadge: true,
  selfAwarenessEnabled: false,
  selfAwarenessPermissions: {
    externalApps: true,
    notifications: true,
    clipboard: true,
    haptics: true,
    deviceInfo: true,
  },
  developerModeEnabled: false,
  accountMode: 'live',
  activeOfflineAccountId: '',
  notificationsEnabled: true,
  notifyOnTaskComplete: true,
  notifyOnStudioDone: true,
  notifyOnFocusStep: true,
  reduceMotion: false,
  autoRunProjects: true,
  compactCodeFont: false,
  aboutUser: '',
  responseInstructions: '',
};

export const BRAIN_MODE_META: Record<
  BrainMode,
  {
    label: string;
    shortLabel: string;
    description: string;
    depthBars: number;
    creatorOnly?: boolean;
    bigSignal?: boolean;
  }
> = {
  noisis08: {
    label: ASTRA_MODEL_NAME,
    shortLabel: ASTRA_SHORT_LABEL,
    description: 'Flagship 3.5 XP super-brain with self-verified reasoning, coding mastery & L-TEM memory.',
    depthBars: 3,
  },
  noesis36: {
    label: NOESIS_36_MODEL_NAME,
    shortLabel: NOESIS_36_SHORT_LABEL,
    description: '4× upgraded 3.6 engine: always-high reasoning, auto ACM critic, full prototypes & build-ready blueprints.',
    depthBars: 4,
  },
  low: {
    label: 'Low',
    shortLabel: 'Low',
    description: 'Non-thinking instant mode (<1.5s) for crisp direct answers and quick edits.',
    depthBars: 1,
  },
  mid: {
    label: 'Mid',
    shortLabel: 'Mid',
    description: 'Balanced light-thinking mode (2–3s) for clear, structured everyday answers.',
    depthBars: 2,
  },
  high: {
    label: 'High',
    shortLabel: 'High',
    description: 'Deep multi-angle reasoning for math, science, logic, and architecture.',
    depthBars: 3,
  },
  pro: {
    label: PRO_MODEL_NAME,
    shortLabel: PRO_SHORT_LABEL,
    description: '5-SIGNAL BIG deep thinking engine with multi-pass verification and first-principles mastery.',
    depthBars: 5,
    bigSignal: true,
  },
  xhigh: {
    label: 'XHigh',
    shortLabel: 'XHigh',
    description: 'Creator-only self-verifying deep reasoning across hard problems and edge cases.',
    depthBars: 4,
    creatorOnly: true,
  },
  ultra: {
    label: 'Ultra',
    shortLabel: 'Ultra',
    description: 'Creator-only ALL-POWER 3.5 XP deep dive with full first-principles analysis.',
    depthBars: 5,
    creatorOnly: true,
    bigSignal: true,
  },
};

export const ALL_BRAIN_MODES: BrainMode[] = [
  'noisis08',
  'noesis36',
  'low',
  'mid',
  'high',
  'pro',
  'xhigh',
  'ultra',
];

export const TONE_META: Record<ResponseTone, { label: string; description: string }> = {
  precise: { label: 'Precise', description: 'Exact, rigorous, and methodical.' },
  balanced: { label: 'Balanced', description: 'Clear, adaptable, and natural.' },
  creative: { label: 'Creative', description: 'Expressive, original, and exploratory.' },
  concise: { label: 'Concise', description: 'Direct and tight with minimal filler.' },
  socratic: { label: 'Socratic', description: 'Guides understanding with sharp questions.' },
};

export const WARMTH_META: Record<WarmthLevel, { label: string; description: string }> = {
  warm: {
    label: 'Warm & Human',
    description: 'Empathetic, encouraging, natural, and genuinely thoughtful like a smart friend.',
  },
  balanced: {
    label: 'Balanced',
    description: 'Friendly, calm, and clear without overdoing enthusiasm.',
  },
  crisp: {
    label: 'Crisp & Cool',
    description: 'Minimal small talk, pure analytical signal.',
  },
};

export const THINKING_POLICY_META: Record<ThinkingPolicy, { label: string; description: string }> = {
  free: {
    label: 'Free Thinking',
    description: 'Thinks openly with visible reasoning steps on meaningful questions.',
  },
  balanced: {
    label: 'Balanced',
    description: 'Shows reasoning on complex questions while staying nimble on simple ones.',
  },
  focused: {
    label: 'Ultra-Fast',
    description: 'Prioritizes instant replies with minimal thinking overhead.',
  },
};

export const CREATIVITY_META: Record<CreativityLevel, { label: string; description: string }> = {
  grounded: { label: 'Grounded', description: 'Conservative, fact-first, practical.' },
  balanced: { label: 'Balanced', description: 'Strong synthesis with fresh ideas.' },
  inventive: { label: 'Inventive', description: 'Bold analogies, unexpected angles, big imagination.' },
};

export const DIRECTNESS_META: Record<DirectnessLevel, { label: string; description: string }> = {
  standard: { label: 'Standard', description: 'Balanced tone with helpful context and nuance.' },
  direct: { label: 'Direct', description: 'Straight to the point with minimal preamble.' },
  minimal_guardrails: {
    label: 'Open & Candid',
    description: 'Honest, frank, non-preachy prose that treats you like a capable adult.',
  },
};

export const LENGTH_META: Record<ResponseLength, { label: string }> = {
  brief: { label: 'Brief' },
  balanced: { label: 'Balanced' },
  detailed: { label: 'Detailed' },
};

export const MEMORY_CATEGORY_META: Record<MemoryCategory, { label: string }> = {
  preference: { label: 'Preference' },
  project: { label: 'Project' },
  goal: { label: 'Goal' },
  fact: { label: 'About you' },
  style: { label: 'Style' },
};

export const IMAGE_STYLE_META: Record<ImageStyle, { label: string; description: string }> = {
  photorealistic: {
    label: 'Photorealistic',
    description: 'Smooth natural light, volumetric atmosphere, rich surface shading & soft depth.',
  },
  cinematic: { label: 'Cinematic', description: 'Atmospheric depth, lighting shafts, rich drama.' },
  architectural: { label: 'Architectural', description: 'Crisp curved forms, daylight shading & reflections.' },
  geometric: { label: 'Geometric', description: 'Bold abstract shapes and layered color planes.' },
  cyber: { label: 'Cyber Neon', description: 'Dark-ground luminous grids and glowing accents.' },
  minimal: { label: 'Minimal Icon', description: 'Clean emblem mark on a pure open canvas.' },
  editorial: { label: 'Editorial', description: 'Expressive composition with crisp typography.' },
  blueprint: { label: 'Blueprint', description: 'Technical cyan schematic with precision callouts.' },
  illustrated: { label: 'Illustrated', description: 'Warm storytelling layers and soft shading.' },
};

export const IMAGE_PALETTE_META: Record<ImagePaletteMood, { label: string; hint: string }> = {
  auto: { label: 'Auto', hint: 'Choose the most striking harmonious palette for the subject.' },
  sunset: { label: 'Warm Sunset', hint: 'Amber, coral, deep plum, soft gold highlights.' },
  oceanic: { label: 'Oceanic', hint: 'Deep navy, teal, seafoam cyan, crisp ivory.' },
  obsidian: { label: 'Obsidian Neon', hint: 'Matte charcoal, electric cyan, violet, warm amber.' },
  emerald: { label: 'Forest Emerald', hint: 'Pine green, moss, sage, sunlit cream.' },
  monochrome: { label: 'Monochrome', hint: 'Graphite, slate, silver, paper white with one subtle accent.' },
};

export const VIDEO_THEME_META: Record<
  VideoTheme,
  { label: string; bgStart: string; bgEnd: string; ink: string; muted: string; track: string }
> = {
  cinema_dark: {
    label: 'Cinema Dark',
    bgStart: '#0b0e13',
    bgEnd: '#19222d',
    ink: '#f8fafc',
    muted: 'rgba(226,232,240,0.86)',
    track: 'rgba(255,255,255,0.16)',
  },
  editorial_light: {
    label: 'Editorial Light',
    bgStart: '#f8fafc',
    bgEnd: '#e6edf2',
    ink: '#0f172a',
    muted: 'rgba(30,41,59,0.82)',
    track: 'rgba(15,23,42,0.14)',
  },
  warm_dawn: {
    label: 'Warm Dawn',
    bgStart: '#1f1512',
    bgEnd: '#3b241d',
    ink: '#fff7ed',
    muted: 'rgba(255,237,213,0.86)',
    track: 'rgba(255,237,213,0.2)',
  },
  oceanic_pulse: {
    label: 'Oceanic Pulse',
    bgStart: '#06202b',
    bgEnd: '#0f4c5c',
    ink: '#f0fdfa',
    muted: 'rgba(204,251,241,0.88)',
    track: 'rgba(204,251,241,0.2)',
  },
};

export const TTS_VOICES: TtsVoice[] = ['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr'];
