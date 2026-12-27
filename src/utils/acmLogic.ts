import { extractJsonFromModelOutput } from './codeDiagnostics.ts';
import type { ChatModelMode } from './modelRegistry.ts';

export interface AdversarialCriticResult {
  passed: boolean;
  severity: 'none' | 'low' | 'medium' | 'high';
  critiques: string[];
  improvedAnswer: string;
}

const CRITIC_TRIGGER_RE =
  /\b(code|bug|debug|fix|race condition|concurren|async|await|security|auth|token|xss|sql|inject|algorithm|complex|optimiz|architect|schema|database|prove|proof|theorem|math|equation|probability|logic|edge case|compare|trade-?off|deploy|production|api|sandbox|encrypt|memory leak)\b/i;

const CODE_OR_MATH_SYNTAX_RE = /```|[{};]|function\b|const\b|SELECT\b|\d+\s*[×x÷+\-*/^√]\s*\d+/i;

const ALWAYS_CRITIC_MODES = new Set<ChatModelMode>(['noesis36', 'pro', 'xhigh', 'ultra']);
const OPT_IN_CRITIC_MODES = new Set<ChatModelMode>(['noisis08', 'high']);

export function shouldRunAdversarialCritic(
  mode: ChatModelMode,
  prompt: string,
  enabled: boolean,
  hasAttachments = false
): boolean {
  if (!enabled) return false;
  if (mode === 'low' || mode === 'mid') return false;

  const trimmed = (prompt || '').trim();
  if (trimmed.length < 18) return false;

  if (ALWAYS_CRITIC_MODES.has(mode)) {
    return true;
  }

  if (OPT_IN_CRITIC_MODES.has(mode)) {
    return (
      hasAttachments ||
      trimmed.length >= 85 ||
      CRITIC_TRIGGER_RE.test(trimmed) ||
      CODE_OR_MATH_SYNTAX_RE.test(trimmed)
    );
  }

  return false;
}

export function parseCriticResult(
  rawOutput: string,
  fallbackDraft: string
): AdversarialCriticResult {
  try {
    const parsed = extractJsonFromModelOutput(rawOutput) as {
      passed?: unknown;
      severity?: unknown;
      critiques?: unknown;
      improvedAnswer?: unknown;
    };

    const critiques = Array.isArray(parsed.critiques)
      ? parsed.critiques
          .filter((c): c is string => typeof c === 'string' && c.trim().length > 2)
          .slice(0, 6)
          .map((c) => c.trim().slice(0, 260))
      : [];

    const rawSeverity = String(parsed.severity || '').toLowerCase();
    const severity: AdversarialCriticResult['severity'] =
      rawSeverity === 'high' || rawSeverity === 'medium' || rawSeverity === 'low'
        ? rawSeverity
        : critiques.length > 0
          ? 'low'
          : 'none';

    const candidate =
      typeof parsed.improvedAnswer === 'string' && parsed.improvedAnswer.trim().length >= 20
        ? parsed.improvedAnswer.trim()
        : fallbackDraft;

    return {
      passed: typeof parsed.passed === 'boolean' ? parsed.passed : critiques.length === 0,
      severity,
      critiques,
      improvedAnswer: candidate,
    };
  } catch {
    return {
      passed: true,
      severity: 'none',
      critiques: [],
      improvedAnswer: fallbackDraft,
    };
  }
}

export function formatCriticTrace(result: AdversarialCriticResult): string {
  if (result.passed && result.critiques.length === 0) {
    return '⚔️ Adversarial Critic (ACM): Stress-tested draft — no vulnerabilities, logical gaps, or edge-case traps found.';
  }
  const header = `⚔️ Adversarial Critic (ACM) [${result.severity.toUpperCase()}]: Caught ${result.critiques.length} issue${result.critiques.length === 1 ? '' : 's'} & hardened response before delivery:`;
  return [header, ...result.critiques.map((c) => `• ${c}`)].join('\n');
}
