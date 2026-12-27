import { useState } from 'react';
import { Check, Copy, RotateCcw, X } from 'lucide-react';
import { BRAIN_MODE_META, type BrainMode } from '../types';
import type { CompareSide, CompareSessionState } from '../utils/compareChat';
import { MarkdownRenderer } from './MarkdownRenderer';

interface CompareChatViewProps {
  leftMode: BrainMode;
  rightMode: BrainMode;
  availableModes: BrainMode[];
  session: CompareSessionState | null;
  onChangeLeftMode: (mode: BrainMode) => void;
  onChangeRightMode: (mode: BrainMode) => void;
  onKeepWinner: (side: CompareSide) => void;
  onRetrySide: (side: CompareSide) => void;
  onClose: () => void;
}

export function CompareChatView({
  leftMode,
  rightMode,
  availableModes,
  session,
  onChangeLeftMode,
  onChangeRightMode,
  onKeepWinner,
  onRetrySide,
  onClose,
}: CompareChatViewProps) {
  const [copiedSide, setCopiedSide] = useState<CompareSide | null>(null);

  const handleCopy = (side: CompareSide, text: string) => {
    void navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedSide(side);
    setTimeout(() => setCopiedSide(null), 1500);
  };

  const renderColumn = (side: CompareSide, mode: BrainMode, onChangeMode: (m: BrainMode) => void) => {
    const col = session ? session[side] : null;
    const isWinner = session?.promotedSide === side;

    return (
      <section className="flex flex-col rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden min-h-[260px]">
        <div className="px-3.5 py-2.5 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] flex items-center justify-between gap-2">
          <select
            value={mode}
            onChange={(e) => onChangeMode(e.target.value as BrainMode)}
            aria-label={side === 'left' ? 'Left compare model' : 'Right compare model'}
            className="h-7 px-2 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
          >
            {availableModes.map((m) => (
              <option key={m} value={m}>
                {BRAIN_MODE_META[m].label}
              </option>
            ))}
          </select>
          <div className="flex items-center gap-2 text-[11px] font-mono tabular-nums text-[var(--text-muted)] shrink-0">
            {col?.status === 'streaming' && <span>Streaming…</span>}
            {col?.status === 'done' && col.totalDurationMs > 0 && (
              <span>{(col.totalDurationMs / 1000).toFixed(1)}s</span>
            )}
            {col?.content && (
              <button
                type="button"
                onClick={() => handleCopy(side, col.content)}
                aria-label={`Copy ${side} response`}
                className="p-1 hover:text-[var(--text-primary)]"
              >
                {copiedSide === side ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            )}
          </div>
        </div>

        <div className="flex-1 p-4 text-sm overflow-y-auto max-h-[420px]">
          {!col ? (
            <p className="text-xs text-[var(--text-muted)] py-8 text-center">
              Send one prompt below to compare {BRAIN_MODE_META[leftMode].label} and {BRAIN_MODE_META[rightMode].label} side-by-side.
            </p>
          ) : col.error ? (
            <div className="space-y-2 py-4">
              <p className="text-xs text-red-600 dark:text-red-400">{col.error}</p>
              <button
                type="button"
                onClick={() => onRetrySide(side)}
                className="h-7 px-2.5 inline-flex items-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)]"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Retry</span>
              </button>
            </div>
          ) : !col.content && col.status === 'streaming' ? (
            <div className="space-y-2 animate-pulse py-2">
              <div className="h-3.5 bg-[var(--bg-subtle)] rounded w-4/5" />
              <div className="h-3.5 bg-[var(--bg-subtle)] rounded w-3/5" />
              <div className="h-3.5 bg-[var(--bg-subtle)] rounded w-2/3" />
            </div>
          ) : (
            <MarkdownRenderer content={col.content} />
          )}
        </div>

        {col && col.content && (
          <div className="px-3.5 py-2 border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)] flex items-center justify-between gap-2">
            <span className="text-[11px] text-[var(--text-muted)] truncate">
              {col.modelName || BRAIN_MODE_META[col.mode].label}
            </span>
            <button
              type="button"
              onClick={() => onKeepWinner(side)}
              disabled={Boolean(session?.promotedSide)}
              className={`h-7 px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                isWinner
                  ? 'bg-emerald-600 text-white'
                  : 'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] disabled:opacity-45'
              }`}
            >
              {isWinner ? 'Kept in chat' : 'Keep this answer'}
            </button>
          </div>
        )}
      </section>
    );
  };

  return (
    <div className="w-full max-w-5xl mx-auto px-4 sm:px-6 pt-5 pb-3 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
            Side-by-Side Compare
          </h2>
          <p className="text-xs text-[var(--text-muted)] truncate">
            {session?.prompt ? `Prompt: “${session.prompt}”` : 'Pick two engines and send a single prompt below.'}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="h-8 px-2.5 inline-flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] shrink-0"
        >
          <X className="w-3.5 h-3.5" />
          <span>Exit Compare</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 items-stretch">
        {renderColumn('left', leftMode, onChangeLeftMode)}
        {renderColumn('right', rightMode, onChangeRightMode)}
      </div>
    </div>
  );
}
