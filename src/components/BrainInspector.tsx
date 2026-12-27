import { ExternalLink, X } from 'lucide-react';
import {
  BRAIN_MODE_META,
  CREATIVITY_META,
  DIRECTNESS_META,
  LENGTH_META,
  THINKING_POLICY_META,
  TONE_META,
  WARMTH_META,
  type BrainMode,
  type ChatMessage,
  type CreativityLevel,
  type DirectnessLevel,
  type ResponseLength,
  type ResponseTone,
  type ThinkingPolicy,
  type WarmthLevel,
} from '../types';
import { ASTRA_MODEL_NAME } from '../utils/modelRegistry';
import { extractDomain, formatDuration, isSafeUrl, splitThinkingSteps } from '../utils/chatLogic';
import { DepthBars } from './ThinkingTracePanel';

interface BrainInspectorProps {
  open: boolean;
  onClose: () => void;
  mode: BrainMode;
  tone: ResponseTone;
  warmth: WarmthLevel;
  thinkingPolicy: ThinkingPolicy;
  creativityLevel: CreativityLevel;
  directness: DirectnessLevel;
  responseLength: ResponseLength;
  memoriesCount: number;
  webSearch: boolean;
  urlContext: boolean;
  messages: ChatMessage[];
  selectedMessageId: string | null;
  onSelectMessage: (id: string) => void;
  hasCustomInstructions: boolean;
  isCreator: boolean;
}

export function BrainInspector({
  open,
  onClose,
  mode,
  tone,
  warmth,
  thinkingPolicy,
  creativityLevel,
  directness,
  responseLength,
  memoriesCount,
  webSearch,
  urlContext,
  messages,
  selectedMessageId,
  onSelectMessage,
  hasCustomInstructions,
  isCreator,
}: BrainInspectorProps) {
  if (!open) return null;

  const assistantTurns = messages.filter((m) => m.role === 'assistant');
  const activeTurn =
    assistantTurns.find((m) => m.id === selectedMessageId) ||
    assistantTurns[assistantTurns.length - 1] ||
    null;

  const thoughtSteps = activeTurn?.thinking ? splitThinkingSteps(activeTurn.thinking) : [];
  const allSources = activeTurn?.sources?.filter((s) => isSafeUrl(s.url)) || [];

  const level = BRAIN_MODE_META[mode].depthBars;
  const isBig = Boolean(BRAIN_MODE_META[mode].bigSignal);

  const panel = (
    <aside
      aria-label="Thinking brain inspector"
      className="flex flex-col h-full w-full sm:w-[340px] bg-[var(--bg-surface)] border-l border-[var(--border-hairline)]"
    >
      <div className="h-14 px-4 flex items-center justify-between border-b border-[var(--border-hairline)] shrink-0">
        <h2 className="font-display text-[15px] font-semibold text-[var(--text-primary)]">
          Thinking Brain
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close brain inspector"
          className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-6">
        {/* Active configuration summary */}
        <section className="space-y-3">
          <h3 className="text-xs font-medium text-[var(--text-muted)]">Active configuration</h3>
          <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 divide-y divide-[var(--border-hairline)] text-[13px]">
            <div className="flex items-center justify-between px-3 py-2.5">
              <span className="text-[var(--text-secondary)]">Active model</span>
              <span className="font-medium text-[var(--text-primary)] truncate max-w-[175px]">
                {activeTurn?.modelName || BRAIN_MODE_META[mode].label}
              </span>
            </div>
            <div className="flex items-center justify-between px-3 py-2.5">
              <span className="text-[var(--text-secondary)]">Reasoning depth</span>
              <span className="inline-flex items-center gap-2 font-medium text-[var(--text-primary)]">
                <DepthBars level={level} big={isBig} />
                {BRAIN_MODE_META[mode].label}
              </span>
            </div>
            <div className="flex items-center justify-between px-3 py-2.5">
              <span className="text-[var(--text-secondary)]">Warmth</span>
              <span className="font-medium text-[var(--text-primary)]">
                {WARMTH_META[warmth].label}
              </span>
            </div>
            <div className="flex items-center justify-between px-3 py-2.5">
              <span className="text-[var(--text-secondary)]">Thinking policy</span>
              <span className="font-medium text-[var(--text-primary)]">
                {THINKING_POLICY_META[thinkingPolicy].label}
              </span>
            </div>
            <div className="flex items-center justify-between px-3 py-2.5">
              <span className="text-[var(--text-secondary)]">Creativity</span>
              <span className="font-medium text-[var(--text-primary)]">
                {CREATIVITY_META[creativityLevel].label}
              </span>
            </div>
            <div className="flex items-center justify-between px-3 py-2.5">
              <span className="text-[var(--text-secondary)]">Tone</span>
              <span className="font-medium text-[var(--text-primary)]">
                {TONE_META[tone].label}
              </span>
            </div>
            <div className="flex items-center justify-between px-3 py-2.5">
              <span className="text-[var(--text-secondary)]">Directness</span>
              <span className="font-medium text-[var(--text-primary)]">
                {DIRECTNESS_META[directness].label}
              </span>
            </div>
            <div className="flex items-center justify-between px-3 py-2.5">
              <span className="text-[var(--text-secondary)]">Length</span>
              <span className="font-medium text-[var(--text-primary)]">
                {LENGTH_META[responseLength].label}
              </span>
            </div>
            <div className="flex items-center justify-between px-3 py-2.5">
              <span className="text-[var(--text-secondary)]">Saved memories</span>
              <span className="font-medium text-[var(--text-primary)] tabular-nums">
                {memoriesCount}
              </span>
            </div>
            <div className="flex items-center justify-between px-3 py-2.5">
              <span className="text-[var(--text-secondary)]">Web search</span>
              <span className="font-medium text-[var(--text-primary)]">
                {webSearch ? 'On' : 'Off'}
              </span>
            </div>
            <div className="flex items-center justify-between px-3 py-2.5">
              <span className="text-[var(--text-secondary)]">Link reader</span>
              <span className="font-medium text-[var(--text-primary)]">
                {urlContext ? 'On' : 'Off'}
              </span>
            </div>
            <div className="flex items-center justify-between px-3 py-2.5">
              <span className="text-[var(--text-secondary)]">Instructions</span>
              <span className="font-medium text-[var(--text-primary)]">
                {hasCustomInstructions ? 'Active' : 'Default'}
              </span>
            </div>
            {isCreator && (
              <div className="flex items-center justify-between px-3 py-2.5">
                <span className="text-[var(--text-secondary)]">Power access</span>
                <span className="font-medium text-[var(--accent-text)]">Creator · ALL POWER</span>
              </div>
            )}
          </div>
        </section>

        {/* Turn switcher */}
        {assistantTurns.length > 1 && (
          <section className="space-y-2">
            <h3 className="text-xs font-medium text-[var(--text-muted)]">Response turn</h3>
            <div className="flex flex-wrap gap-1.5">
              {assistantTurns.map((turn, idx) => {
                const isSelected = activeTurn?.id === turn.id;
                return (
                  <button
                    key={turn.id}
                    type="button"
                    onClick={() => onSelectMessage(turn.id)}
                    className={`px-2.5 py-1.5 rounded-md text-xs font-medium tabular-nums border transition-colors ${
                      isSelected
                        ? 'bg-[var(--accent-tint)] border-[var(--accent)]/40 text-[var(--accent-text)]'
                        : 'border-[var(--border-hairline)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
                    }`}
                  >
                    Turn {idx + 1}
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Reasoning trace steps */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-medium text-[var(--text-muted)]">Reasoning trace</h3>
            {activeTurn?.thinkingDurationMs ? (
              <span className="text-xs font-mono text-[var(--text-muted)] tabular-nums">
                {formatDuration(activeTurn.thinkingDurationMs)}
              </span>
            ) : null}
          </div>

          {!activeTurn ? (
            <p className="text-[13px] leading-relaxed text-[var(--text-muted)]">
              Send a message to inspect how {ASTRA_MODEL_NAME} breaks down assumptions, remembers context, and thinks freely.
            </p>
          ) : thoughtSteps.length === 0 ? (
            <p className="text-[13px] leading-relaxed text-[var(--text-muted)]">
              {activeTurn.mode === 'noisis08'
                ? `${ASTRA_MODEL_NAME} answered directly on this short prompt. Ask a deeper question or switch Thinking freedom to Free Thinking for step-by-step traces.`
                : activeTurn.mode === 'low'
                  ? `Low mode answered rapidly with minimal thinking trace. Switch to ${ASTRA_MODEL_NAME}, Noesis 3.6, Mid, High, Pro, XHigh, or Ultra for step-by-step reasoning.`
                  : 'No separate thought summary was emitted for this turn.'}
            </p>
          ) : (
            <ol className="space-y-3.5">
              {thoughtSteps.map((step, idx) => (
                <li
                  key={idx}
                  className="p-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] space-y-1.5"
                >
                  <p className="font-mono text-[11px] text-[var(--accent-text)] tabular-nums">
                    Step {idx + 1}
                  </p>
                  <p className="text-[13px] leading-relaxed text-[var(--text-secondary)] whitespace-pre-wrap break-words">
                    {step}
                  </p>
                </li>
              ))}
            </ol>
          )}
        </section>

        {/* Grounded sources */}
        {allSources.length > 0 && (
          <section className="space-y-2.5">
            <h3 className="text-xs font-medium text-[var(--text-muted)]">
              Cited sources ({allSources.length})
            </h3>
            <ul className="space-y-2">
              {allSources.map((src, idx) => (
                <li key={`${src.url}-${idx}`}>
                  <a
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-start justify-between gap-2 p-2.5 rounded-lg border border-[var(--border-hairline)] hover:border-[var(--accent)] transition-colors text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-[var(--text-primary)] truncate">
                        {src.title || extractDomain(src.url)}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)] truncate mt-0.5">
                        {extractDomain(src.url)}
                      </p>
                    </div>
                    <ExternalLink className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0 mt-0.5" />
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </aside>
  );

  return (
    <>
      <div className="hidden xl:block h-full shrink-0">{panel}</div>
      <div className="xl:hidden fixed inset-0 z-40 flex justify-end">
        <div className="fixed inset-0 bg-black/40" onClick={onClose} aria-hidden="true" />
        <div className="relative z-50 h-full w-full max-w-[340px]">{panel}</div>
      </div>
    </>
  );
}
