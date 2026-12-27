export const ASTRA_MODEL_NAME = '3.5 XP';
export const ASTRA_SHORT_LABEL = '3.5 XP';
export const NOESIS_36_MODEL_NAME = 'Noesis 3.6';
export const NOESIS_36_SHORT_LABEL = '3.6';
export const PRO_MODEL_NAME = 'Noesis Pro';
export const PRO_SHORT_LABEL = 'Pro';
export const NCODE_BRAND_NAME = 'NCODE 2.0 Nova';
export const STUDIO_BRAND_NAME = 'Studio 3.0';
export const IMAGE_PRO_MODEL_NAME = 'Image 1.1 Pro';

export type ChatModelMode = 'noisis08' | 'noesis36' | 'low' | 'mid' | 'high' | 'pro' | 'xhigh' | 'ultra';
export type FastThinkingLevel = 'minimal' | 'low' | 'medium' | 'high';
export type ThinkingPolicy = 'free' | 'balanced' | 'focused';
export type ChatEngineTier = 'astra' | 'core' | 'v36' | 'pro';
export type CodeModelId = 'code_fast' | 'code_max';
export type StudioModelId = 'image_1_1_pro' | 'studio_max' | 'studio_fast';

export interface ResolvedChatModelConfig {
  model: string;
  thinkingLevel: FastThinkingLevel;
  displayLabel: string;
  engineTier: ChatEngineTier;
  includeThoughtSummaries: boolean;
  targetSpeedLabel: string;
}

export interface DedicatedModelSpec<Id extends string> {
  id: Id;
  name: string;
  shortLabel: string;
  description: string;
  backendModel: string;
  thinkingLevel: FastThinkingLevel;
  targetSpeedLabel: string;
}

export interface ChatToolSpec {
  type: 'google_search' | 'url_context';
}

export interface ChatAttemptSpec {
  model: string;
  tools: ChatToolSpec[];
  displayLabel: string;
  thinkingLevel: FastThinkingLevel;
  includeThoughtSummaries: boolean;
  timeoutMs: number;
  note?: string;
}

export const FAST_BACKEND_MODEL = 'gemini-3.5-flash-lite';
export const SUPER_BACKEND_MODEL = 'gemini-3.5-flash-lite';

export const CODE_MODELS: Record<CodeModelId, DedicatedModelSpec<CodeModelId>> = {
  code_fast: {
    id: 'code_fast',
    name: 'NCODE 2.0 Nova Fast',
    shortLabel: 'Nova Fast',
    description: 'Rapid builds, live console bug fixes & CRTS checks (3–8s).',
    backendModel: FAST_BACKEND_MODEL,
    thinkingLevel: 'medium',
    targetSpeedLabel: '3–8s',
  },
  code_max: {
    id: 'code_max',
    name: 'NCODE 2.0 Nova · 50-Agent Swarm',
    shortLabel: '50-Agent Swarm',
    description: '50 specialist agents across 5 squads building deep multi-file apps in parallel + CRTS repair.',
    backendModel: SUPER_BACKEND_MODEL,
    thinkingLevel: 'high',
    targetSpeedLabel: '8–22s',
  },
};

export const ALL_CODE_MODEL_IDS: CodeModelId[] = ['code_max', 'code_fast'];

export const STUDIO_MODELS: Record<StudioModelId, DedicatedModelSpec<StudioModelId>> = {
  image_1_1_pro: {
    id: 'image_1_1_pro',
    name: IMAGE_PRO_MODEL_NAME,
    shortLabel: 'Image 1.1 Pro',
    description: 'Smooth realistic atmospheric renderer with Focus Mode, volumetric light & 5-try polish.',
    backendModel: SUPER_BACKEND_MODEL,
    thinkingLevel: 'high',
    targetSpeedLabel: '3–8s',
  },
  studio_max: {
    id: 'studio_max',
    name: 'Studio 3.0 Max',
    shortLabel: 'Studio 3.0 Max',
    description: '5-attempt self-critique loop with layered canvas polish.',
    backendModel: SUPER_BACKEND_MODEL,
    thinkingLevel: 'medium',
    targetSpeedLabel: '3–7s',
  },
  studio_fast: {
    id: 'studio_fast',
    name: 'Studio 3.0 Fast',
    shortLabel: 'Studio 3.0 Fast',
    description: 'Quick art-directed atmospheric scenes ready for layers (1–4s).',
    backendModel: FAST_BACKEND_MODEL,
    thinkingLevel: 'low',
    targetSpeedLabel: '1–4s',
  },
};

export const ALL_STUDIO_MODEL_IDS: StudioModelId[] = ['image_1_1_pro', 'studio_max', 'studio_fast'];

export const CHAT_MODEL_CONFIGS: Record<ChatModelMode, ResolvedChatModelConfig> = {
  noisis08: {
    model: SUPER_BACKEND_MODEL,
    thinkingLevel: 'high',
    displayLabel: ASTRA_MODEL_NAME,
    engineTier: 'astra',
    includeThoughtSummaries: true,
    targetSpeedLabel: '3–7s',
  },
  noesis36: {
    model: SUPER_BACKEND_MODEL,
    thinkingLevel: 'high',
    displayLabel: NOESIS_36_MODEL_NAME,
    engineTier: 'v36',
    includeThoughtSummaries: true,
    targetSpeedLabel: '3–7s',
  },
  low: {
    model: FAST_BACKEND_MODEL,
    thinkingLevel: 'minimal',
    displayLabel: 'Noesis 3.5 XP Low',
    engineTier: 'core',
    includeThoughtSummaries: false,
    targetSpeedLabel: '<1.5s',
  },
  mid: {
    model: FAST_BACKEND_MODEL,
    thinkingLevel: 'low',
    displayLabel: 'Noesis 3.5 XP Mid',
    engineTier: 'core',
    includeThoughtSummaries: true,
    targetSpeedLabel: '2–3s',
  },
  high: {
    model: SUPER_BACKEND_MODEL,
    thinkingLevel: 'high',
    displayLabel: 'Noesis 3.5 XP High',
    engineTier: 'core',
    includeThoughtSummaries: true,
    targetSpeedLabel: '4–8s',
  },
  pro: {
    model: SUPER_BACKEND_MODEL,
    thinkingLevel: 'high',
    displayLabel: `${PRO_MODEL_NAME} · 5-Signal`,
    engineTier: 'pro',
    includeThoughtSummaries: true,
    targetSpeedLabel: '6–12s',
  },
  xhigh: {
    model: SUPER_BACKEND_MODEL,
    thinkingLevel: 'high',
    displayLabel: 'Noesis 3.5 XP XHigh',
    engineTier: 'core',
    includeThoughtSummaries: true,
    targetSpeedLabel: '5–10s',
  },
  ultra: {
    model: SUPER_BACKEND_MODEL,
    thinkingLevel: 'high',
    displayLabel: `${ASTRA_MODEL_NAME} · Ultra`,
    engineTier: 'astra',
    includeThoughtSummaries: true,
    targetSpeedLabel: '6–12s',
  },
};

const COMPLEX_PROMPT_RE =
  /\b(prove|proof|derive|theorem|architect|blueprint|algorithm|debug|compare|analyz|step by step|refactor|optimize|security|edge case|differential|integral|circuit|concurrency|distributed|puzzle|riddle|solve|calculate|equation|why|explain|design|fix|review|build|create|plan|strategy|decide|think|deep|idea|brainstorm|science|history|philosophy|psychology|math|physics|finance|health|advice)\b/i;

const MATH_OR_CODE_RE = /```|[=+\-*/^√]|[{};]|function\b|class\b|const\b|SELECT\b|\d+\s*[x×÷]\s*\d+/i;

const CASUAL_GREETING_RE = /^(hi|hey|hello|yo|sup|thanks|thank you|ok|okay|cool|nice|gm|gn|bye|how are you)[\s!.?]*$/i;

export function resolveChatModelConfig(mode: ChatModelMode): ResolvedChatModelConfig {
  return CHAT_MODEL_CONFIGS[mode];
}

export function resolveAutoThinking(
  mode: ChatModelMode,
  prompt: string,
  hasAttachments: boolean,
  policy: ThinkingPolicy = 'free'
): { thinkingLevel: FastThinkingLevel; includeThoughtSummaries: boolean } {
  const trimmed = (prompt || '').trim();
  const isCasual =
    !hasAttachments &&
    (CASUAL_GREETING_RE.test(trimmed) ||
      (trimmed.length <= 22 && !MATH_OR_CODE_RE.test(trimmed) && !COMPLEX_PROMPT_RE.test(trimmed)));
  const isComplex =
    hasAttachments ||
    trimmed.length > 90 ||
    COMPLEX_PROMPT_RE.test(trimmed) ||
    MATH_OR_CODE_RE.test(trimmed);

  // Low is ALWAYS a true non-thinking, zero-overhead instant mode.
  if (mode === 'low') {
    return { thinkingLevel: 'minimal', includeThoughtSummaries: false };
  }

  // Pro (5-Signal), Ultra, and XHigh are always maximum high thinking with visible reasoning.
  if (mode === 'pro' || mode === 'ultra' || mode === 'xhigh') {
    return { thinkingLevel: 'high', includeThoughtSummaries: true };
  }

  // Noesis 3.6 always runs deep high-thinking with visible reasoning & automatic ACM hardening.
  if (mode === 'noesis36') {
    return { thinkingLevel: 'high', includeThoughtSummaries: true };
  }

  // Focused policy keeps everyday modes nimble while preserving High depth
  if (policy === 'focused') {
    if (mode === 'noisis08') {
      return isComplex
        ? { thinkingLevel: 'medium', includeThoughtSummaries: false }
        : { thinkingLevel: 'low', includeThoughtSummaries: false };
    }
    if (mode === 'mid') {
      return isCasual
        ? { thinkingLevel: 'minimal', includeThoughtSummaries: false }
        : { thinkingLevel: 'low', includeThoughtSummaries: false };
    }
    return isCasual
      ? { thinkingLevel: 'medium', includeThoughtSummaries: true }
      : { thinkingLevel: 'high', includeThoughtSummaries: true };
  }

  // Free policy lets 3 XP think deeply & visibly
  if (policy === 'free') {
    if (mode === 'noisis08') {
      if (isCasual) return { thinkingLevel: 'low', includeThoughtSummaries: false };
      return isComplex
        ? { thinkingLevel: 'high', includeThoughtSummaries: true }
        : { thinkingLevel: 'high', includeThoughtSummaries: true };
    }
    if (mode === 'mid') {
      if (isCasual) return { thinkingLevel: 'minimal', includeThoughtSummaries: false };
      return { thinkingLevel: 'low', includeThoughtSummaries: true };
    }
    return isCasual
      ? { thinkingLevel: 'medium', includeThoughtSummaries: true }
      : { thinkingLevel: 'high', includeThoughtSummaries: true };
  }

  // Balanced policy
  if (mode === 'noisis08') {
    if (isCasual) return { thinkingLevel: 'low', includeThoughtSummaries: false };
    return isComplex
      ? { thinkingLevel: 'high', includeThoughtSummaries: true }
      : { thinkingLevel: 'medium', includeThoughtSummaries: true };
  }
  if (mode === 'mid') {
    if (isCasual) return { thinkingLevel: 'minimal', includeThoughtSummaries: false };
    return isComplex
      ? { thinkingLevel: 'medium', includeThoughtSummaries: true }
      : { thinkingLevel: 'low', includeThoughtSummaries: false };
  }
  return isCasual
    ? { thinkingLevel: 'medium', includeThoughtSummaries: true }
    : { thinkingLevel: 'high', includeThoughtSummaries: true };
}

export function resolveFastThinkingLevel(
  mode: ChatModelMode,
  prompt: string,
  hasAttachments: boolean,
  policy: ThinkingPolicy = 'free'
): FastThinkingLevel {
  return resolveAutoThinking(mode, prompt, hasAttachments, policy).thinkingLevel;
}

export function buildChatAttemptPlan(opts: {
  model: string;
  displayLabel: string;
  requestedTools: ChatToolSpec[];
  thinkingLevel: FastThinkingLevel;
  includeThoughtSummaries: boolean;
  skipWebSearch?: boolean;
}): ChatAttemptSpec[] {
  const effectiveTools = opts.skipWebSearch
    ? opts.requestedTools.filter((t) => t.type !== 'google_search')
    : opts.requestedTools;
  const hasWebSearch = effectiveTools.some((t) => t.type === 'google_search');
  const skippedSearch = Boolean(
    opts.skipWebSearch && opts.requestedTools.some((t) => t.type === 'google_search')
  );

  const timeoutFor = (level: FastThinkingLevel, withWebSearch: boolean): number => {
    if (withWebSearch) return 6000;
    if (level === 'high') return 24000;
    if (level === 'medium') return 16000;
    return 9500;
  };

  const plan: ChatAttemptSpec[] = [
    {
      model: opts.model,
      tools: effectiveTools,
      displayLabel: opts.displayLabel,
      thinkingLevel: opts.thinkingLevel,
      includeThoughtSummaries: opts.includeThoughtSummaries && opts.thinkingLevel !== 'minimal',
      timeoutMs: timeoutFor(opts.thinkingLevel, hasWebSearch),
      ...(skippedSearch ? { note: 'Web search quota cooldown active — answering directly.' } : {}),
    },
  ];

  // If tools failed/timed out, retry without web search while preserving model & thinking depth!
  if (effectiveTools.length > 0) {
    const toolsWithoutSearch = effectiveTools.filter((t) => t.type !== 'google_search');
    plan.push({
      model: opts.model,
      tools: toolsWithoutSearch.length === effectiveTools.length ? [] : toolsWithoutSearch,
      displayLabel: opts.displayLabel,
      thinkingLevel: opts.thinkingLevel,
      includeThoughtSummaries: opts.includeThoughtSummaries && opts.thinkingLevel !== 'minimal',
      timeoutMs: timeoutFor(opts.thinkingLevel, false),
      note: 'Web search unavailable right now — answering directly with full reasoning.',
    });
  }

  if (opts.thinkingLevel === 'high') {
    plan.push({
      model: opts.model,
      tools: [],
      displayLabel: opts.displayLabel,
      thinkingLevel: 'medium',
      includeThoughtSummaries: opts.includeThoughtSummaries,
      timeoutMs: 16000,
    });
  }

  if (opts.thinkingLevel === 'high' || opts.thinkingLevel === 'medium') {
    plan.push({
      model: opts.model,
      tools: [],
      displayLabel: opts.displayLabel,
      thinkingLevel: 'low',
      includeThoughtSummaries: false,
      timeoutMs: 11000,
    });
  }

  const last = plan[plan.length - 1];
  if (last.model !== FAST_BACKEND_MODEL || last.thinkingLevel !== 'minimal' || last.tools.length > 0) {
    plan.push({
      model: FAST_BACKEND_MODEL,
      tools: [],
      displayLabel: opts.displayLabel,
      thinkingLevel: 'minimal',
      includeThoughtSummaries: false,
      timeoutMs: 10000,
    });
  }

  return plan;
}

export function shouldRetryChatError(err: unknown): boolean {
  const status =
    (err as { status?: number; statusCode?: number })?.status ??
    (err as { statusCode?: number })?.statusCode;
  if (status === 400 || status === 401 || status === 403 || status === 404) {
    return false;
  }
  const msg = (err instanceof Error ? err.message : String(err || '')).toLowerCase();
  if (
    msg.includes('api_key_invalid') ||
    msg.includes('permission_denied') ||
    msg.includes('gemini_api_key is not configured')
  ) {
    return false;
  }
  if (status === 429 || status === 500 || status === 502 || status === 503 || status === 504) {
    return true;
  }
  const name = err instanceof Error ? err.name : '';
  if (name === 'AbortError' || name === 'APIUserAbortError' || name === 'TimeoutError') return true;
  return (
    msg.includes('429') ||
    msg.includes('quota') ||
    msg.includes('resource_exhausted') ||
    msg.includes('rate limit') ||
    msg.includes('abort') ||
    msg.includes('timeout') ||
    msg.includes('etimedout') ||
    msg.includes('econnreset') ||
    msg.includes('fetch failed') ||
    msg.includes('unavailable') ||
    msg.includes('overloaded') ||
    msg.includes('internal') ||
    msg.includes('empty response') ||
    msg.includes('no response') ||
    msg.includes('502') ||
    msg.includes('503') ||
    msg.includes('504')
  );
}

export function normalizeCodeModelId(raw: unknown): CodeModelId {
  return raw === 'code_fast' ? 'code_fast' : 'code_max';
}

export function normalizeStudioModelId(raw: unknown): StudioModelId {
  if (raw === 'studio_fast') return 'studio_fast';
  if (raw === 'studio_max') return 'studio_max';
  return 'image_1_1_pro';
}

export function resolveCodeModelConfig(raw: unknown): DedicatedModelSpec<CodeModelId> {
  return CODE_MODELS[normalizeCodeModelId(raw)];
}

export function resolveStudioModelConfig(raw: unknown): DedicatedModelSpec<StudioModelId> {
  return STUDIO_MODELS[normalizeStudioModelId(raw)];
}

export function trimHistoryForSpeed<T extends { role?: 'user' | 'assistant'; content: string }>(
  history: T[],
  maxItems = 12,
  maxCharsPerMessage = 8000
): T[] {
  if (!Array.isArray(history) || history.length === 0) return [];
  const safeMaxItems = Math.max(0, Math.floor(maxItems));
  const safeMaxChars = Math.max(200, Math.floor(maxCharsPerMessage));
  const cleaned = history
    .filter((item) => item && typeof item.content === 'string' && item.content.trim().length > 0)
    .slice(-safeMaxItems)
    .map((item) => ({
      ...item,
      content: item.content.slice(0, safeMaxChars),
    }));

  const merged: T[] = [];
  for (const item of cleaned) {
    const prev = merged[merged.length - 1];
    if (prev && prev.role && item.role && prev.role === item.role) {
      merged[merged.length - 1] = {
        ...prev,
        content: `${prev.content}\n\n${item.content}`.slice(0, safeMaxChars),
      };
    } else {
      merged.push(item);
    }
  }
  return merged;
}
