import { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import type { BrainMode } from '../types';
import { formatDuration, splitThinkingSteps } from '../utils/chatLogic';
import { parseInlineMarkdown } from '../utils/markdown';

interface ThinkingTracePanelProps {
  thinking: string;
  durationMs?: number;
  isStreaming?: boolean;
  mode: BrainMode;
  defaultExpanded?: boolean;
}

export function DepthBars({
  level,
  big = false,
  count,
}: {
  level: number;
  big?: boolean;
  count?: number;
}) {
  const safeLevel = Math.max(1, Math.min(5, Math.round(level)));
  const isFive = big || safeLevel >= 4 || count === 5;
  const totalBars = count ?? (isFive ? 5 : 3);
  const heightClasses =
    totalBars === 5
      ? big
        ? ['h-2', 'h-2.5', 'h-3.5', 'h-4', 'h-5']
        : ['h-1.5', 'h-2', 'h-2.5', 'h-3', 'h-3.5']
      : ['h-1.5', 'h-2.5', 'h-3'];

  return (
    <span
      className={`inline-flex items-end shrink-0 ${big ? 'gap-[3px] h-5' : 'gap-[2px] h-3.5'}`}
      aria-label={`Signal strength ${safeLevel} of ${totalBars}`}
      aria-hidden={false}
    >
      {Array.from({ length: totalBars }, (_, idx) => {
        const barNum = idx + 1;
        const active = safeLevel >= barNum;
        return (
          <span
            key={barNum}
            className={`${big ? 'w-[4.5px]' : 'w-[3px]'} ${heightClasses[idx] || 'h-3'} rounded-[1.5px] transition-all ${
              active
                ? big
                  ? 'bg-[var(--accent)] shadow-[0_0_8px_rgba(15,92,92,0.45)]'
                  : 'bg-[var(--accent)]'
                : 'bg-[var(--border-strong)]'
            }`}
          />
        );
      })}
    </span>
  );
}

function renderThoughtText(text: string) {
  return text.split('\n').map((line, li, arr) => (
    <span key={li}>
      {parseInlineMarkdown(line).map((tok, ti) => {
        if (tok.type === 'bold') {
          return (
            <strong key={ti} className="font-semibold text-[var(--text-primary)]">
              {tok.children.map((c, ci) => (c.type === 'text' ? c.value : null))}
            </strong>
          );
        }
        if (tok.type === 'italic') {
          return (
            <em key={ti} className="italic">
              {tok.children.map((c, ci) => (c.type === 'text' ? c.value : null))}
            </em>
          );
        }
        if (tok.type === 'code') {
          return (
            <code key={ti} className="font-mono text-[12px] px-1 py-0.5 rounded bg-[var(--bg-subtle)]">
              {tok.value}
            </code>
          );
        }
        if (tok.type === 'link') return tok.text;
        return tok.value;
      })}
      {li < arr.length - 1 && <br />}
    </span>
  ));
}

export function ThinkingTracePanel({
  thinking,
  durationMs,
  isStreaming = false,
  mode,
  defaultExpanded = false,
}: ThinkingTracePanelProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const steps = splitThinkingSteps(thinking);
  const isBigFive = mode === 'pro' || mode === 'ultra';
  const level =
    mode === 'pro' || mode === 'ultra'
      ? 5
      : mode === 'xhigh' || mode === 'noesis36'
        ? 4
        : mode === 'high' || mode === 'noisis08'
          ? 3
          : mode === 'mid'
            ? 2
            : 1;

  if (!thinking.trim() && !isStreaming) return null;

  const durationLabel = typeof durationMs === 'number' && durationMs > 0 ? formatDuration(durationMs) : '';

  const headingLabel = isStreaming
    ? 'Thinking through this…'
    : durationLabel
      ? `Thought for ${durationLabel}`
      : 'Reasoning trace';

  return (
    <div className="mb-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/55 overflow-hidden max-w-[74ch]">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-left hover:bg-[var(--bg-subtle)] transition-colors"
      >
        <span className="inline-flex items-center gap-2.5 min-w-0">
          <DepthBars level={level} big={isBigFive} />
          <span className="text-[13px] font-medium text-[var(--text-secondary)] truncate">
            {headingLabel}
          </span>
          {steps.length > 1 && (
            <span className="text-xs text-[var(--text-muted)] tabular-nums shrink-0">
              {steps.length} steps
            </span>
          )}
        </span>
        {expanded ? (
          <ChevronDown className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
        ) : (
          <ChevronRight className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
        )}
      </button>

      {expanded && (
        <div className="px-4 pb-3.5 pt-2 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)]/70">
          {steps.length > 0 ? (
            <ol className="space-y-3">
              {steps.map((step, idx) => (
                <li key={idx} className="grid grid-cols-[20px_1fr] gap-2.5 items-start">
                  <span className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums pt-[3px]">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <p className="text-[13px] leading-[1.6] text-[var(--text-secondary)] break-words">
                    {renderThoughtText(step)}
                  </p>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-[13px] text-[var(--text-muted)]">
              Analyzing the question and checking assumptions…
            </p>
          )}
        </div>
      )}
    </div>
  );
}
