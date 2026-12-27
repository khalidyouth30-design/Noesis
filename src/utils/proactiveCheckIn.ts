export const PROACTIVE_CHECKIN_STORAGE_KEY = 'noesis.proactive.checkin.v1';
export const PROACTIVE_IDLE_DELAY_MS = 45_000;

export interface ProactiveCheckInGate {
  enabled: boolean;
  workspaceView: string;
  isGenerating: boolean;
  hasActiveChat: boolean;
  lastMessageId?: string;
  lastMessageRole?: 'user' | 'assistant';
  lastMessageAt?: number;
  lastIsAutomatedCheckIn?: boolean;
  sentForMessageId?: string | null;
  now?: number;
  idleDelayMs?: number;
}

export interface ProactiveCheckInInput {
  lastUserMessage?: string;
  topEpisodeTitle?: string;
  topEpisodeKind?: string;
  displayName?: string;
  seed?: number;
}

export function shouldTriggerCheckIn(gate: ProactiveCheckInGate): boolean {
  if (!gate.enabled) return false;
  if (gate.workspaceView !== 'chat') return false;
  if (gate.isGenerating) return false;
  if (!gate.hasActiveChat) return false;
  if (!gate.lastMessageId || !gate.lastMessageAt) return false;
  if (gate.lastIsAutomatedCheckIn) return false;
  if (gate.lastMessageRole !== 'assistant') return false;
  if (gate.sentForMessageId === gate.lastMessageId) return false;

  const now = gate.now ?? Date.now();
  const delay = gate.idleDelayMs ?? PROACTIVE_IDLE_DELAY_MS;
  return now - gate.lastMessageAt >= delay;
}

function cleanSnippet(raw: string, maxLen = 48): string {
  const cleaned = raw.replace(/\s+/g, ' ').replace(/["`]+/g, '').trim();
  if (!cleaned) return '';
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, maxLen - 1).trimEnd()}…`;
}

/**
 * Generates a short, warm, context-aware automated check-in message.
 * Grounded & honest: never claims consciousness, feelings, or being human.
 */
export function buildProactiveCheckIn(input: ProactiveCheckInInput): string {
  const name = (input.displayName || '').trim();
  const validName = name && name.toLowerCase() !== 'guest' ? name.slice(0, 32) : '';
  const greeting = validName ? `Hey ${validName} — ` : '';
  const idx = Math.abs(Math.floor(input.seed ?? Date.now())) % 3;

  const topic = cleanSnippet(input.lastUserMessage || '', 46);
  const episode = cleanSnippet(input.topEpisodeTitle || '', 42);

  if (topic) {
    const templates = [
      `${greeting}just checking in on "${topic}" — want to break down the next step, test it in NCODE, or switch gears?`,
      `${greeting}whenever you're ready to continue with "${topic}", I can draft an example, double-check edge cases, or turn it into a quick plan.`,
      `${greeting}quick automated nudge on "${topic}" — if anything felt unclear or you want to try a different angle, just say the word.`,
    ];
    return templates[idx];
  }

  if (episode) {
    const kindLabel = input.topEpisodeKind ? input.topEpisodeKind.toLowerCase() : 'topic';
    const templates = [
      `${greeting}I noticed "${episode}" (${kindLabel}) in your L-TEM graph — want to pick up where we left off or start something new?`,
      `${greeting}ready whenever you want to keep working on "${episode}" or explore a fresh idea in Chat, NCODE, or Studio.`,
      `${greeting}quick automated check-in: we can jump back into "${episode}" anytime, or map out a brand-new blueprint in Noesis 3.6.`,
    ];
    return templates[idx];
  }

  const fallbacks = [
    `${greeting}ready whenever you are — we can brainstorm an idea, build an app in NCODE, or test a tough question with Pro thinking.`,
    `${greeting}quiet on your end for a bit, so here's a quick automated check-in. What would you like to work on next?`,
    `${greeting}if you want to try something fun, drop an app idea for a Noesis 3.6 blueprint or ask for an Image 1.1 Pro concept in Studio.`,
  ];
  return fallbacks[idx];
}

/**
 * Splits text into natural typing chunks (word + trailing space) for smooth
 * live streaming feel without locking the UI.
 */
export function splitIntoTypingChunks(text: string): string[] {
  if (!text) return [];
  return text.match(/\S+\s*/g) || [text];
}
