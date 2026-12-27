import type { BrainMode, ChatMessage, SourceCitation } from '../types.ts';

export type CompareSide = 'left' | 'right';
export type CompareStatus = 'idle' | 'streaming' | 'done' | 'error';

export interface CompareColumnState {
  mode: BrainMode;
  modelName: string;
  content: string;
  thinking: string;
  thinkingDurationMs: number;
  totalDurationMs: number;
  sources: SourceCitation[];
  status: CompareStatus;
  error?: string;
}

export interface CompareSessionState {
  prompt: string;
  left: CompareColumnState;
  right: CompareColumnState;
  promotedSide: CompareSide | null;
}

export function createEmptyCompareColumn(mode: BrainMode): CompareColumnState {
  return {
    mode,
    modelName: '',
    content: '',
    thinking: '',
    thinkingDurationMs: 0,
    totalDurationMs: 0,
    sources: [],
    status: 'idle',
  };
}

export function createCompareSession(prompt: string, leftMode: BrainMode, rightMode: BrainMode): CompareSessionState {
  return {
    prompt: prompt.trim(),
    left: { ...createEmptyCompareColumn(leftMode), status: 'streaming' },
    right: { ...createEmptyCompareColumn(rightMode), status: 'streaming' },
    promotedSide: null,
  };
}

export function updateCompareColumn(
  session: CompareSessionState,
  side: CompareSide,
  updater: (col: CompareColumnState) => CompareColumnState
): CompareSessionState {
  return {
    ...session,
    [side]: updater(session[side]),
  };
}

export function buildWinnerMessage(
  session: CompareSessionState,
  side: CompareSide,
  chatId: string,
  ownerId: string,
  fallbackModelName: string,
  now = Date.now()
): ChatMessage | null {
  const col = session[side];
  if (!col.content.trim()) return null;
  return {
    id: `cmp_${now.toString(36)}_${side}`,
    chatId,
    ownerId,
    role: 'assistant',
    content: col.content,
    thinking: col.thinking || undefined,
    thinkingDurationMs: col.thinkingDurationMs || undefined,
    mode: col.mode,
    modelName: col.modelName || fallbackModelName,
    sources: col.sources.length > 0 ? col.sources : undefined,
    isBlueprint: col.mode === 'noesis36',
    createdAt: now,
    isStreaming: false,
  };
}
