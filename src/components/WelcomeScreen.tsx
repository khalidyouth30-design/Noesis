import { useState } from 'react';
import { ArrowUpRight, BookOpen, Brain, Code2, Compass, Database, Info, Palette, Zap } from 'lucide-react';
import { APP_VERSION, type BrainMode } from '../types';
import {
  ASTRA_MODEL_NAME,
  NCODE_BRAND_NAME,
  NOESIS_36_MODEL_NAME,
  PRO_SHORT_LABEL,
  STUDIO_BRAND_NAME,
} from '../utils/modelRegistry';

interface StarterPrompt {
  id: string;
  category: string;
  title: string;
  prompt: string;
  mode: BrainMode;
  icon: typeof Brain;
}

const STARTER_PROMPTS: StarterPrompt[] = [
  {
    id: 'blueprint',
    category: 'Blueprint',
    title: 'Design a full project blueprint',
    prompt:
      'Create a complete project blueprint for a habit-tracking mobile web app with offline sync, streaks, analytics, and clean architecture.',
    mode: 'noesis36',
    icon: Compass,
  },
  {
    id: 'pro',
    category: 'Deep Logic',
    title: 'Deep multi-pass logic & proof',
    prompt:
      'Three boxes are labeled Apples, Oranges, and Mixed, and every label is wrong. You may pull one fruit from one box without looking. Prove step by step how to correctly relabel all three boxes.',
    mode: 'pro',
    icon: Brain,
  },
  {
    id: 'code',
    category: 'Build & Run',
    title: 'Build a runnable Pomodoro web app',
    prompt:
      'Create a single self-contained HTML file with CSS and JavaScript for a calming Pomodoro timer with 5/15/25 minute presets, start/pause/reset, and a session counter.',
    mode: 'mid',
    icon: Code2,
  },
  {
    id: 'write',
    category: 'Warm & Human',
    title: 'Turn a stressful week into a calm plan',
    prompt:
      'I have three big deadlines competing for my energy this week. Help me prioritize warmly, cut low-value noise, and map out a realistic 3-day focus plan.',
    mode: 'noisis08',
    icon: BookOpen,
  },
];

interface WelcomeScreenProps {
  displayName?: string;
  isCreator: boolean;
  onSelectStarter: (prompt: string, mode: BrainMode) => void;
  onOpenNcode: () => void;
  onOpenStudio: () => void;
  onOpenVault?: () => void;
  onOpenPublicInfo: () => void;
}

export function WelcomeScreen({
  displayName,
  isCreator,
  onSelectStarter,
  onOpenNcode,
  onOpenStudio,
  onOpenVault,
  onOpenPublicInfo,
}: WelcomeScreenProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const firstName =
    displayName && displayName.trim() && displayName.trim().toLowerCase() !== 'guest'
      ? displayName.trim().split(' ')[0]
      : '';

  return (
    <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6 sm:py-10 flex flex-col">
      <div className="w-full max-w-[820px] mx-auto my-auto space-y-6 sm:space-y-9">
        {/* Hero section */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-8">
          <div className="relative w-16 h-16 sm:w-28 sm:h-28 rounded-2xl overflow-hidden border border-[var(--border-hairline)] bg-[var(--bg-subtle)] shrink-0 shadow-xs">
            {!imgFailed ? (
              <img
                src="/src/assets/images/noesis_brain_emblem_1797610290775.jpg"
                alt="Noesis translucent geometric glass prism sculpture"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[var(--bg-subtle)] to-[var(--accent-tint)]">
                <Brain className="w-10 h-10 text-[var(--accent-text)]" />
              </div>
            )}
          </div>

          <div className="space-y-2.5 min-w-0">
            <h1
              className="font-display text-[clamp(1.9rem,3.4vw,2.75rem)] font-semibold leading-[1.08] tracking-[-0.03em] text-[var(--text-primary)]"
              style={{ textWrap: 'balance' }}
            >
              {isCreator
                ? 'Welcome back, Creator.'
                : firstName
                  ? `Good to see you, ${firstName}.`
                  : `Noesis v${APP_VERSION} Nova. Warm & sharp.`}
            </h1>
            <p className="text-[15px] leading-relaxed text-[var(--text-secondary)] max-w-[58ch]">
              {isCreator
                ? `ALL POWER unlocked — ${ASTRA_MODEL_NAME}, ${NOESIS_36_MODEL_NAME}, ${PRO_SHORT_LABEL} 5-Signal thinking, 512 MB Vault, ${NCODE_BRAND_NAME}, and ${STUDIO_BRAND_NAME}.`
                : `Meet ${ASTRA_MODEL_NAME}, ${NOESIS_36_MODEL_NAME}, and ${PRO_SHORT_LABEL} 5-Signal thinking — with a 512 MB Vault, ${NCODE_BRAND_NAME}, and ${STUDIO_BRAND_NAME}.`}
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={onOpenNcode}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)] transition-colors"
              >
                <Code2 className="w-3.5 h-3.5 text-[var(--accent-text)]" />
                <span>{NCODE_BRAND_NAME}</span>
              </button>
              <button
                type="button"
                onClick={onOpenStudio}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)] transition-colors"
              >
                <Palette className="w-3.5 h-3.5 text-[var(--accent-text)]" />
                <span>Studio 3.0</span>
              </button>
              {onOpenVault && (
                <button
                  type="button"
                  onClick={onOpenVault}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)] transition-colors"
                >
                  <Database className="w-3.5 h-3.5 text-[var(--accent-text)]" />
                  <span>512 MB Vault</span>
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  onSelectStarter(`Introduce ${ASTRA_MODEL_NAME}, ${NOESIS_36_MODEL_NAME}, and Pro 5-Signal warmly in two crisp sentences.`, 'noisis08')
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)] transition-colors"
              >
                <Zap className="w-3.5 h-3.5 text-[var(--accent-text)]" />
                <span>Try {ASTRA_MODEL_NAME}</span>
              </button>
              <button
                type="button"
                onClick={onOpenPublicInfo}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--accent)] transition-colors"
              >
                <Info className="w-3.5 h-3.5 text-[var(--accent-text)]" />
                <span>Public Info</span>
              </button>
            </div>
          </div>
        </div>

        {/* Starter capability cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {STARTER_PROMPTS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectStarter(item.prompt, item.mode)}
                className="group text-left p-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--accent)] transition-colors flex flex-col gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-xs font-medium text-[var(--text-muted)]">
                    <Icon className="w-3.5 h-3.5 text-[var(--accent-text)]" />
                    <span>{item.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize">
                      {item.mode === 'noisis08'
                        ? ASTRA_MODEL_NAME
                        : item.mode === 'noesis36'
                          ? NOESIS_36_MODEL_NAME
                          : item.mode === 'pro'
                            ? 'Pro (5-Signal)'
                            : item.mode}
                    </span>
                  </span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-[var(--text-muted)] group-hover:text-[var(--accent-text)] transition-colors shrink-0" />
                </div>
                <p className="font-display text-[15px] font-semibold text-[var(--text-primary)] leading-snug">
                  {item.title}
                </p>
                <p className="text-[13px] leading-relaxed text-[var(--text-secondary)] line-clamp-2">
                  {item.prompt}
                </p>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
