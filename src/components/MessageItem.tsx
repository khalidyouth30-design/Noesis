import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Bookmark,
  Brain,
  Check,
  Compass,
  Copy,
  ExternalLink,
  Paperclip,
  Play,
  RefreshCw,
  Sparkles,
  Square,
  Volume2,
} from 'lucide-react';
import type { ChatMessage } from '../types';
import {
  extractDomain,
  extractRunnableHtmlFromMarkdown,
  formatDuration,
  isSafeUrl,
} from '../utils/chatLogic';
import { MarkdownRenderer } from './MarkdownRenderer';
import { NoesisLogo } from './NoesisLogo';
import { ThinkingTracePanel } from './ThinkingTracePanel';

interface MessageItemProps {
  message: ChatMessage;
  showThinkingByDefault: boolean;
  isLastAssistant: boolean;
  isSpeaking: boolean;
  onToggleSpeak: (message: ChatMessage) => void;
  onInspectBrain: (message: ChatMessage) => void;
  onLaunchInNcode?: (bundle: { html: string; css?: string; js?: string }, title: string) => void;
  onLaunchBlueprintInNcode?: (blueprintMarkdown: string, title: string) => void;
  onSaveMemory?: (text: string) => void;
  onRegenerate?: () => void;
  onRetry?: () => void;
}

export function MessageItem({
  message,
  showThinkingByDefault,
  isLastAssistant,
  isSpeaking,
  onToggleSpeak,
  onInspectBrain,
  onLaunchInNcode,
  onLaunchBlueprintInNcode,
  onSaveMemory,
  onRegenerate,
  onRetry,
}: MessageItemProps) {
  const [copied, setCopied] = useState(false);

  const runnableHtml = useMemo(
    () => (message.role === 'assistant' && !message.isStreaming ? extractRunnableHtmlFromMarkdown(message.content) : null),
    [message.role, message.isStreaming, message.content]
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard denied
    }
  };

  if (message.role === 'user') {
    return (
      <article className="group flex flex-col items-end py-2 gap-1">
        <div className="max-w-[82%] md:max-w-[70%] rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] px-4 py-3 text-[15px] leading-[1.6] text-[var(--text-primary)] space-y-2">
          {message.attachmentNames && message.attachmentNames.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--text-muted)]">
              {message.attachmentNames.map((name, idx) => (
                <span key={`${name}-${idx}`} className="inline-flex items-center gap-1">
                  <Paperclip className="w-3 h-3 shrink-0" />
                  <span className="truncate max-w-[200px]">{name}</span>
                </span>
              ))}
            </div>
          )}
          <p className="whitespace-pre-wrap break-words">{message.content}</p>
        </div>
        {onSaveMemory && message.content.trim().length >= 6 && (
          <button
            type="button"
            onClick={() => onSaveMemory(message.content.trim())}
            aria-label="Save this as a memory"
            className="opacity-0 group-hover:opacity-100 focus:opacity-100 inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] text-[var(--text-muted)] hover:text-[var(--accent-text)] transition-opacity"
          >
            <Bookmark className="w-3 h-3" />
            <span>Remember</span>
          </button>
        )}
      </article>
    );
  }

  const safeSources = (message.sources || []).filter((s) => isSafeUrl(s.url));
  const durationLabel = formatDuration(message.thinkingDurationMs);

  return (
    <article className="py-4 group">
      <div className="flex items-start gap-3.5">
        <div className="pt-0.5 shrink-0">
          <NoesisLogo size={24} showWordmark={false} />
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)] mb-2">
            <span className="font-medium text-[var(--text-primary)]">
              {(() => {
                const raw = (message.modelName || '').trim();
                if (!raw || raw === '3 XP' || raw === '3.0 XP' || raw === '3XP') return '3.5 XP';
                if (raw === 'Noesis 3 XP' || raw === 'Noesis 3.0 XP') return 'Noesis 3.5 XP';
                if (raw === '2.3 Moon' || raw === 'Moon 2.3' || raw === '2.3') return 'Noesis 3.6';
                return raw;
              })()}
            </span>
            {(message.isBlueprint || message.mode === 'noesis36') && (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-[var(--accent)]/40 bg-[var(--accent-tint)]/50 text-[10px] font-mono font-semibold text-[var(--accent-text)] uppercase">
                <Compass className="w-2.5 h-2.5" />
                Blueprint
              </span>
            )}
            {message.isAutomatedCheckIn && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[11px] text-[var(--text-muted)]">Automated check-in</span>
              </>
            )}
            {durationLabel && (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{durationLabel} thought</span>
              </>
            )}
          </div>

          {(message.thinking || message.isStreaming) && (
            <ThinkingTracePanel
              thinking={message.thinking || ''}
              durationMs={message.thinkingDurationMs}
              isStreaming={message.isStreaming && !message.content}
              mode={message.mode}
              defaultExpanded={showThinkingByDefault && Boolean(message.isStreaming && !message.content)}
            />
          )}

          {message.error ? (
            <div className="rounded-lg border border-red-300 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 p-3.5 max-w-[74ch] space-y-2.5">
              <div className="flex items-start gap-2 text-sm text-red-700 dark:text-red-300">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{message.error}</span>
              </div>
              {onRetry && (
                <button
                  type="button"
                  onClick={onRetry}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Try again
                </button>
              )}
            </div>
          ) : message.content ? (
            <MarkdownRenderer content={message.content} />
          ) : message.isStreaming ? (
            <p className="text-sm text-[var(--text-muted)]">Drafting response…</p>
          ) : null}

          {message.actionCard && (
            <div className="mt-3 p-3.5 rounded-xl border border-[var(--accent)]/40 bg-[var(--accent-tint)]/35 max-w-[74ch] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <Sparkles className="w-4 h-4 text-[var(--accent-text)] shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[var(--text-primary)]">
                    {message.actionCard.label}
                  </p>
                  {message.actionCard.description && (
                    <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                      {message.actionCard.description}
                    </p>
                  )}
                </div>
              </div>
              {message.actionCard.url && isSafeUrl(message.actionCard.url) && (
                <a
                  href={message.actionCard.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] text-xs font-medium shrink-0 transition-colors"
                >
                  <span>Open link</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          )}

          {safeSources.length > 0 && (
            <div className="mt-4 pt-3 border-t border-[var(--border-hairline)] max-w-[74ch]">
              <p className="text-xs font-medium text-[var(--text-muted)] mb-2">Sources</p>
              <div className="grid sm:grid-cols-2 gap-2">
                {safeSources.slice(0, 8).map((source, idx) => (
                  <a
                    key={`${source.url}-${idx}`}
                    href={source.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--accent)] transition-colors text-xs"
                  >
                    <span className="truncate text-[var(--text-primary)] font-medium">
                      {source.title || extractDomain(source.url)}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[var(--text-muted)] shrink-0">
                      <span className="truncate max-w-[90px]">{extractDomain(source.url)}</span>
                      <ExternalLink className="w-3 h-3" />
                    </span>
                  </a>
                ))}
              </div>
            </div>
          )}

          {!message.isStreaming && message.content && !message.error && (
            <div className="mt-3 flex flex-wrap items-center gap-1">
              {runnableHtml && onLaunchInNcode && (
                <button
                  type="button"
                  onClick={() => onLaunchInNcode(runnableHtml, 'Chat App')}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-medium hover:bg-[var(--accent-hover)] transition-colors mr-1"
                >
                  <Play className="w-3 h-3" />
                  <span>Launch in NCODE 2.0 Nova</span>
                </button>
              )}

              {(message.isBlueprint || message.mode === 'noesis36') && onLaunchBlueprintInNcode && (
                <button
                  type="button"
                  onClick={() => onLaunchBlueprintInNcode(message.content, 'Noesis 3.6 Blueprint')}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[var(--accent)]/50 bg-[var(--accent-tint)]/50 text-[var(--accent-text)] text-xs font-medium hover:bg-[var(--accent-tint)] transition-colors mr-1"
                >
                  <Compass className="w-3 h-3" />
                  <span>Build blueprint in NCODE</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleCopy}
                aria-label={copied ? 'Response copied' : 'Copy response'}
                className="inline-flex items-center gap-1.5 px-2 py-1.5 rounded-md text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-[var(--accent-text)]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>

              <button
                type="button"
                onClick={() => onToggleSpeak(message)}
                aria-label={isSpeaking ? 'Stop reading aloud' : 'Read aloud'}
                className="inline-flex items-center gap-1.5 px-2 py-1.5 rounded-md text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors"
              >
                {isSpeaking ? <Square className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                <span>{isSpeaking ? 'Stop' : 'Read'}</span>
              </button>

              {message.thinking && (
                <button
                  type="button"
                  onClick={() => onInspectBrain(message)}
                  className="inline-flex items-center gap-1.5 px-2 py-1.5 rounded-md text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors"
                >
                  <Brain className="w-3.5 h-3.5" />
                  <span>Inspect thought</span>
                </button>
              )}

              {isLastAssistant && onRegenerate && (
                <button
                  type="button"
                  onClick={onRegenerate}
                  className="inline-flex items-center gap-1.5 px-2 py-1.5 rounded-md text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Regenerate</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
