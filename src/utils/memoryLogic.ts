import { LIMITS, type MemoryCategory, type MemoryItem } from '../types';

const VALID_CATEGORIES: MemoryCategory[] = ['preference', 'project', 'goal', 'fact', 'style'];

export function normalizeMemoryCategory(raw: unknown): MemoryCategory {
  if (typeof raw === 'string' && (VALID_CATEGORIES as string[]).includes(raw)) {
    return raw as MemoryCategory;
  }
  return 'fact';
}

export function sanitizeMemoryContent(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/\s+/g, ' ').trim().slice(0, LIMITS.MEMORY_CONTENT_MAX);
}

export function normalizeMemoryTextKey(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

export function isDuplicateMemory(existing: MemoryItem[], candidate: string): boolean {
  const key = normalizeMemoryTextKey(candidate);
  if (!key) return true;
  return existing.some((m) => normalizeMemoryTextKey(m.content) === key);
}

export function selectRelevantMemories(
  memories: MemoryItem[],
  prompt: string,
  maxItems = 15
): MemoryItem[] {
  if (!Array.isArray(memories) || memories.length === 0) return [];
  const cap = Math.max(1, Math.min(30, Math.floor(maxItems)));
  const tokens = new Set(
    prompt
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length >= 3)
  );

  const scored = memories.map((m) => {
    const contentTokens = m.content
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length >= 3);
    let overlap = 0;
    for (const tok of contentTokens) {
      if (tokens.has(tok)) overlap += 1;
    }
    const pinnedBoost = m.pinned ? 10 : 0;
    const recencyBoost = m.updatedAt > 0 ? Math.min(2, (Date.now() - m.updatedAt < 7 * 86400_000 ? 1.5 : 0.3)) : 0;
    return { item: m, score: pinnedBoost + overlap * 3 + recencyBoost };
  });

  scored.sort((a, b) => b.score - a.score || b.item.updatedAt - a.item.updatedAt);
  return scored.slice(0, cap).map((s) => s.item);
}

export function formatMemoriesForPrompt(memories: MemoryItem[]): string {
  if (!Array.isArray(memories) || memories.length === 0) return '';
  return memories
    .map((m) => `- [${m.category}] ${m.content.slice(0, LIMITS.MEMORY_CONTENT_MAX)}`)
    .join('\n');
}

const MEMORY_TRIGGER_PATTERNS: Array<{ re: RegExp; category: MemoryCategory }> = [
  { re: /\bremember(?:\s+that)?\s+(.{6,200})/i, category: 'fact' },
  { re: /\bdon'?t forget(?:\s+that)?\s+(.{6,200})/i, category: 'fact' },
  { re: /\bmy name is\s+([a-zA-Z][a-zA-Z\s'-]{1,40})/i, category: 'fact' },
  { re: /\bcall me\s+([a-zA-Z][a-zA-Z\s'-]{1,40})/i, category: 'preference' },
  { re: /\bi (?:really )?prefer\s+(.{6,160})/i, category: 'preference' },
  { re: /\bi always want(?:\s+you to)?\s+(.{6,160})/i, category: 'style' },
  { re: /\bi(?:'m| am) (?:currently )?(?:building|making|working on|creating)\s+(.{6,160})/i, category: 'project' },
  { re: /\bmy goal is\s+(.{6,160})/i, category: 'goal' },
  { re: /\bi live in\s+([a-zA-Z][a-zA-Z\s,.'-]{2,80})/i, category: 'fact' },
  { re: /\bi(?:'m| am) a\s+([a-zA-Z][a-zA-Z\s-]{2,60})/i, category: 'fact' },
];

export function detectMemoryCandidatesFromPrompt(
  prompt: string
): Array<{ content: string; category: MemoryCategory }> {
  const cleaned = (prompt || '').trim();
  if (!cleaned || cleaned.length > 1000) return [];
  // Skip pure questions like "remember what I said?"
  if (/\bremember (what|when|if|the|that time|how)\b/i.test(cleaned) && cleaned.endsWith('?')) {
    return [];
  }

  const found: Array<{ content: string; category: MemoryCategory }> = [];
  for (const { re, category } of MEMORY_TRIGGER_PATTERNS) {
    const match = cleaned.match(re);
    if (!match || !match[1]) continue;
    const rawFragment = match[1].split(/[.!?\n]/)[0].trim();
    if (rawFragment.length < 4) continue;

    let candidate = rawFragment;
    if (/^my name is/i.test(match[0])) {
      candidate = `User's name is ${rawFragment}`;
    } else if (/^call me/i.test(match[0])) {
      candidate = `Prefers to be called ${rawFragment}`;
    } else if (/^i (?:really )?prefer/i.test(match[0])) {
      candidate = `Prefers ${rawFragment}`;
    } else if (/^i always want/i.test(match[0])) {
      candidate = `Wants Noesis to ${rawFragment}`;
    } else if (/^i(?:'m| am) (?:currently )?(?:building|making|working on|creating)/i.test(match[0])) {
      candidate = `Currently building ${rawFragment}`;
    } else if (/^my goal is/i.test(match[0])) {
      candidate = `Goal: ${rawFragment}`;
    } else if (/^i live in/i.test(match[0])) {
      candidate = `Lives in ${rawFragment}`;
    } else if (/^i(?:'m| am) a\s+/i.test(match[0])) {
      candidate = `Is a ${rawFragment}`;
    }

    const sanitized = sanitizeMemoryContent(candidate);
    if (sanitized.length >= 6 && !found.some((f) => normalizeMemoryTextKey(f.content) === normalizeMemoryTextKey(sanitized))) {
      found.push({ content: sanitized, category });
    }
    if (found.length >= 2) break;
  }

  return found;
}
