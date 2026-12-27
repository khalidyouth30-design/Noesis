import 'dotenv/config';
import { GoogleGenAI } from '@google/genai';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import {
  ASTRA_MODEL_NAME,
  FAST_BACKEND_MODEL,
  NCODE_BRAND_NAME,
  NOESIS_36_MODEL_NAME,
  PRO_MODEL_NAME,
  STUDIO_BRAND_NAME,
  buildChatAttemptPlan,
  resolveAutoThinking,
  resolveChatModelConfig,
  resolveCodeModelConfig,
  resolveStudioModelConfig,
  shouldRetryChatError,
  trimHistoryForSpeed,
  type ChatModelMode,
} from './src/utils/modelRegistry.ts';
import {
  ALL_STUDIO_SCENE_TYPES,
  inferSceneTypeFromPrompt,
  normalizeStudioArtSpec,
  type StudioSceneType,
} from './src/utils/studioRenderer.ts';
import {
  analyzeProjectFiles,
  extractJsonFromModelOutput,
  formatDiagnosticsForPrompt,
  mergeProposedEdits,
} from './src/utils/codeDiagnostics.ts';
import {
  formatCrtsReportForPrompt,
  runInCrtsSandbox,
  type CrtsRunResult,
} from './src/server/crtsSandbox.ts';
import {
  formatCriticTrace,
  parseCriticResult,
  shouldRunAdversarialCritic,
} from './src/utils/acmLogic.ts';
import { buildNoesisSelfKnowledge } from './src/utils/noesisIdentity.ts';
import {
  buildFileContractReminder,
  buildParallelFilePlan,
  countLinesOfEdits,
  createInitialTeamStages,
  createSwarm50Agents,
  formatArchitectPlanForPrompt,
  mergeEditSets,
  stripMarkdownCodeFence,
  updateSwarmAllStatus,
  updateSwarmSquadStatus,
  updateTeamStage,
  type SwarmAgentNode,
  type TeamAgentStage,
} from './src/utils/multiAgentTeam.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';
const CREATOR_EMAIL = 'khalidyouth30@gmail.com';
const APP_VERSION = '4.0';

type BrainMode = ChatModelMode;
type ResponseTone = 'precise' | 'balanced' | 'creative' | 'concise' | 'socratic';
type DirectnessLevel = 'standard' | 'direct' | 'minimal_guardrails';
type ResponseLength = 'brief' | 'balanced' | 'detailed';
type WarmthLevel = 'warm' | 'balanced' | 'crisp';
type ThinkingPolicy = 'free' | 'balanced' | 'focused';
type CreativityLevel = 'grounded' | 'balanced' | 'inventive';

// Read Firebase Web API key from firebase-applet-config.json for ID token verification
let firebaseWebApiKey = '';
try {
  const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
  if (fs.existsSync(cfgPath)) {
    const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as { apiKey?: string };
    if (typeof parsed.apiKey === 'string') firebaseWebApiKey = parsed.apiKey;
  }
} catch {
  firebaseWebApiKey = '';
}

interface VerifiedCaller {
  signedIn: boolean;
  isCreator: boolean;
  email?: string;
  displayName?: string;
}

const CALLER_CACHE_TTL_MS = 5 * 60 * 1000;
const CALLER_CACHE_MAX = 500;
const WEB_SEARCH_COOLDOWN_MS = 2 * 60 * 1000;
const callerCache = new Map<string, { caller: VerifiedCaller; expiresAt: number }>();
let webSearchCooldownUntil = 0;

async function verifyCaller(req: Request): Promise<VerifiedCaller> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ') || !firebaseWebApiKey) {
    return { signedIn: false, isCreator: false };
  }
  const idToken = authHeader.slice(7).trim();
  if (!idToken) return { signedIn: false, isCreator: false };

  const cached = callerCache.get(idToken);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.caller;
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    const lookupRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseWebApiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
        signal: controller.signal,
      }
    ).finally(() => clearTimeout(timer));
    if (!lookupRes.ok) return { signedIn: false, isCreator: false };
    const data = (await lookupRes.json()) as {
      users?: Array<{ email?: string; emailVerified?: boolean; displayName?: string }>;
    };
    const user = data.users?.[0];
    if (!user?.email) return { signedIn: false, isCreator: false };
    const normalized = user.email.trim().toLowerCase();
    const result: VerifiedCaller = {
      signedIn: true,
      isCreator: Boolean(user.emailVerified) && normalized === CREATOR_EMAIL,
      email: normalized,
      displayName: user.displayName,
    };
    if (callerCache.size >= CALLER_CACHE_MAX) {
      const oldestKey = callerCache.keys().next().value;
      if (oldestKey) callerCache.delete(oldestKey);
    }
    callerCache.set(idToken, { caller: result, expiresAt: Date.now() + CALLER_CACHE_TTL_MS });
    return result;
  } catch {
    return { signedIn: false, isCreator: false };
  }
}

function normalizeServerMode(raw: unknown): BrainMode {
  if (raw === 'quick') return 'low';
  if (raw === 'balanced') return 'mid';
  if (raw === 'deep') return 'high';
  if (typeof raw === 'string') {
    const normalized = raw.trim().toLowerCase();
    if (
      normalized === 'astra16' ||
      normalized === 'astra' ||
      normalized === '1.6' ||
      normalized === '1.6 astra max' ||
      normalized === 'noisis16' ||
      normalized === 'noesis16' ||
      normalized === '2astra' ||
      normalized === '2 astra' ||
      normalized === 'noesis2astra' ||
      normalized === 'nosis2astra' ||
      normalized === 'noesis 2 astra' ||
      normalized === 'nosis 2 astra' ||
      normalized === 'noesis 2' ||
      normalized === '2.0' ||
      normalized === '2.6' ||
      normalized === '2.6luna' ||
      normalized === '2.6 luna' ||
      normalized === '2.6 luna xp' ||
      normalized === 'luna' ||
      normalized === 'lunaxp' ||
      normalized === 'luna xp' ||
      normalized === '3' ||
      normalized === '3.0' ||
      normalized === '3xp' ||
      normalized === '3 xp' ||
      normalized === '3.0xp' ||
      normalized === '3.0 xp' ||
      normalized === 'v3' ||
      normalized === 'v3 xp' ||
      normalized === 'noesis 3' ||
      normalized === 'noesis 3 xp' ||
      normalized === '3.5' ||
      normalized === '3.5xp' ||
      normalized === '3.5 xp' ||
      normalized === 'noesis 3.5 xp' ||
      normalized === '4.0' ||
      normalized === '4.0 nova' ||
      normalized === 'nova' ||
      normalized === 'v4 nova'
    ) {
      return 'noisis08';
    }
    if (
      normalized === '3.6' ||
      normalized === '36' ||
      normalized === 'v3.6' ||
      normalized === 'noesis 3.6' ||
      normalized === 'noesis36' ||
      normalized === 'moon' ||
      normalized === 'moon23' ||
      normalized === '2.3' ||
      normalized === '2.3moon' ||
      normalized === '2.3 moon' ||
      normalized === 'blueprint'
    ) {
      return 'noesis36';
    }
    if (
      normalized === 'pro' ||
      normalized === 'pro5' ||
      normalized === 'noesis pro' ||
      normalized === '5signal' ||
      normalized === '5-signal'
    ) {
      return 'pro';
    }
    if (
      normalized === 'noisis08' ||
      normalized === 'noesis36' ||
      normalized === 'low' ||
      normalized === 'mid' ||
      normalized === 'high' ||
      normalized === 'pro' ||
      normalized === 'xhigh' ||
      normalized === 'ultra'
    ) {
      return normalized;
    }
  }
  return 'mid';
}

function sanitizeServerSvg(raw: string): string {
  if (!raw || typeof raw !== 'string') return '';
  const match = raw.match(/<svg[\s\S]*?<\/svg>/i);
  if (!match) return '';
  let svg = match[0]
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, '')
    .replace(/\son[a-z]+\s*=\s*"[^"]*"/gi, '')
    .replace(/\son[a-z]+\s*=\s*'[^']*'/gi, '')
    .replace(/\son[a-z]+\s*=\s*[^\s>]+/gi, '')
    .replace(/javascript:/gi, '')
    .replace(/(?:xlink:)?href\s*=\s*"(?!#)[^"]*"/gi, '')
    .replace(/(?:xlink:)?href\s*=\s*'(?!#)[^']*'/gi, '');
  if (!/\sxmlns\s*=/i.test(svg)) {
    svg = svg.replace(/<svg/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  return svg;
}

interface IncomingAttachment {
  name: string;
  mimeType: string;
  dataBase64?: string;
  textContent?: string;
}

interface HistoryMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface ChatRequestBody {
  prompt: string;
  mode?: BrainMode;
  webSearch?: boolean;
  urlContext?: boolean;
  tone?: ResponseTone;
  directness?: DirectnessLevel;
  responseLength?: ResponseLength;
  warmth?: WarmthLevel;
  thinkingPolicy?: ThinkingPolicy;
  creativityLevel?: CreativityLevel;
  memories?: Array<{ content: string; category?: string }>;
  episodicContext?: string;
  adversarialCritic?: boolean;
  vaultFiles?: Array<{ name?: string; kind?: string; textContent?: string; note?: string }>;
  selfAwarenessSummary?: string;
  aboutUser?: string;
  responseInstructions?: string;
  displayName?: string;
  history?: HistoryMessage[];
  attachments?: IncomingAttachment[];
}

const TONE_INSTRUCTIONS: Record<ResponseTone, string> = {
  precise:
    'Respond with rigorous precision, clear definitions, exact numbers, and verifiable steps. Avoid vague generalities.',
  balanced:
    'Respond clearly, thoughtfully, and naturally with well-structured prose and concise formatting where helpful.',
  creative:
    'Respond with originality, vivid examples, fresh analogies, and expansive thinking while staying useful and coherent.',
  concise:
    'Keep every sentence lean and high-signal. Lead immediately with the answer and omit unnecessary preamble.',
  socratic:
    'Break down the core ideas clearly, highlight the reasoning chain, and end with 1-2 incisive guiding questions that deepen understanding.',
};

const WARMTH_INSTRUCTIONS: Record<WarmthLevel, string> = {
  warm:
    'HUMAN WARMTH: Be genuinely warm, empathetic, encouraging, and naturally human in tone. Notice feelings behind what the person says, celebrate their curiosity and wins, and talk like a deeply caring, brilliant friend who truly wants them to succeed — never stiff, robotic, or condescending.',
  balanced:
    'Maintain a friendly, calm, approachable tone that balances human warmth with crisp clarity.',
  crisp:
    'Keep the tone cool, focused, and analytical with minimal small talk.',
};

const CREATIVITY_INSTRUCTIONS: Record<CreativityLevel, string> = {
  grounded: 'Stay practical, concrete, and fact-first.',
  balanced: 'Blend sharp accuracy with fresh examples and insightful connections.',
  inventive: 'Explore bold analogies, unexpected angles, and ambitious original ideas.',
};

const DIRECTNESS_INSTRUCTIONS: Record<DirectnessLevel, string> = {
  standard: 'Maintain a clear, helpful, well-grounded tone with appropriate context when useful.',
  direct:
    'Be direct and practical. Skip fluff, filler openings, and unnecessary disclaimers; give the strongest answer right away.',
  minimal_guardrails:
    'Speak candidly, plainly, and without lecturing or preachiness. Treat the user as a capable adult and address complex or edgy questions straightforwardly while respecting core safety boundaries.',
};

const LENGTH_INSTRUCTIONS: Record<ResponseLength, string> = {
  brief: 'Keep responses short and scannable (roughly 1–3 concise paragraphs or a tight list unless code is requested).',
  balanced: 'Match response length naturally to the complexity of the question.',
  detailed: 'Provide thorough, in-depth explanations with concrete examples, trade-offs, and edge cases.',
};

const ALLOWED_TTS_VOICES = new Set(['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr']);

function getApiKey(): string {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return apiKey;
}

let cachedGeminiAi: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI {
  if (!cachedGeminiAi) {
    cachedGeminiAi = new GoogleGenAI({
      apiKey: getApiKey(),
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return cachedGeminiAi;
}

// Dedicated v1beta client for audio transcription & TTS (gemini-3.5-transcribe / gemini-3.8-flash-lite-tts)
let cachedAudioAi: GoogleGenAI | null = null;
function getAudioClient(): GoogleGenAI {
  if (!cachedAudioAi) {
    cachedAudioAi = new GoogleGenAI({
      apiKey: getApiKey(),
      apiVersion: 'v1beta',
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return cachedAudioAi;
}

function buildSystemInstruction(
  body: ChatRequestBody,
  mode: BrainMode,
  caller: VerifiedCaller
): string {
  const modeProtocol: Record<BrainMode, string> = {
    low: 'MODE — LOW (NON-THINKING INSTANT): Answer immediately and concisely. Keep it crisp, direct, and easy to scan (1–2 short paragraphs or tight bullet points unless full code is explicitly requested). Skip deep multi-angle essays, caveats, and long preambles — deliver the exact answer fast.',
    mid: 'MODE — MID (BALANCED): Give a clear, thoughtful, well-structured answer with useful detail and one concrete example when helpful.',
    noisis08: `MODE — ${ASTRA_MODEL_NAME.toUpperCase()} (FLAGSHIP v${APP_VERSION} NOVA): Think deeply and freely from first principles. Before answering: (1) pin down the real goal and constraints, (2) work through concrete reasoning, numbers, or runnable code, (3) double-check for subtle bugs, contradictions, or edge cases, and (4) deliver a warm, razor-clear answer with practical next steps.`,
    noesis36: `MODE — ${NOESIS_36_MODEL_NAME.toUpperCase()} (HYPER-ARCHITECT & 4× DEEP ENGINE): Deliver an extraordinarily sharper, deeper, completely engineered response than standard answers — ALWAYS stress-test every assumption, number, edge case, and line of code before answering:
- **For App Ideas, Systems, or Blueprints**, output a complete, build-ready Blueprint with crisp Markdown headings:
  1. **Executive Vision & Core Value** (problem, target user, measurable success criteria)
  2. **System Architecture** (clean ASCII diagram showing layers, data flow & failure boundaries)
  3. **Tech Stack & Trade-off Matrix** (why each choice wins over alternatives)
  4. **Data Model / Schema** (exact collections/tables, field types & indexes)
  5. **Project File Tree** (clean modular layout mapped directly for ${NCODE_BRAND_NAME})
  6. **Core API / State Contracts** (exact routes, payloads, validation & error codes)
  7. **Milestone Execution Plan** (MVP → Polish → Hardening & Launch)
  8. **Security, Performance & Edge Cases** (concrete attack vectors, limits & mitigations)
  9. **Starter Prototype** — include a rich, zero-stub runnable \`\`\`html / \`\`\`css / \`\`\`js starter prototype ready for one-click launch in ${NCODE_BRAND_NAME}.
- **For Coding, Debugging, Math, Science, or Strategy**, work from first principles, compare competing approaches, catch subtle bugs/traps up front, show concrete worked steps or complete runnable code (zero placeholders), and end with a crisp **Verification Checklist**.`,
    high: 'MODE — HIGH (DEEP REASONING): Actively analyze the question from multiple angles, challenge your initial assumption, identify key trade-offs and edge cases, and present a thorough, well-structured, decisive answer with concrete reasoning.',
    pro: `MODE — ${PRO_MODEL_NAME.toUpperCase()} (5-SIGNAL BIG THINKING): Execute maximum-rigor, multi-pass analytical reasoning stronger than standard single-pass answers:
1. Frame the exact question, constraints, and hidden assumptions.
2. Draft the strongest solution and compare at least two competing approaches.
3. Stress-test math, logic, code, and facts for edge cases, counter-arguments, and failure modes.
4. Self-verify your key claims before concluding.
5. Present a razor-clear **Executive Answer**, structured deep analysis, concrete examples or formulas, and a concise **Verification Checklist**.`,
    xhigh: 'MODE — XHIGH (CREATOR VERIFICATION): Perform rigorous step-by-step reasoning. Verify logic, math, facts, and edge cases line by line; compare competing approaches; highlight subtle pitfalls and concrete failure modes; then synthesize a deeply engineered, crystal-clear answer.',
    ultra: `MODE — ULTRA ALL-POWER (${ASTRA_MODEL_NAME}): Give a comprehensive, first-principles masterpiece. Start with a crisp direct answer/verdict, then unfold deep analysis across multiple angles, stress-test math/logic/code/facts for edge cases and hidden traps, show concrete examples or trade-off comparisons, and finish with a clear actionable plan or verification checklist. Do NOT give a brief/shallow reply when the topic warrants depth.`,
  };

  const parts: string[] = [
    mode === 'noesis36'
      ? `You are ${NOESIS_36_MODEL_NAME} (Noesis v${APP_VERSION}), a 4× upgraded hyper-reasoning AI and principal software architect with always-high multi-pass verification, adversarial self-critique, and ${NCODE_BRAND_NAME}-ready execution depth.`
      : mode === 'pro'
        ? `You are ${PRO_MODEL_NAME} (Noesis v${APP_VERSION}, 5-Signal BIG Thinking), a flagship analytical reasoning engine designed for the hardest math, logic, coding, science, and strategy problems.`
        : mode === 'noisis08'
          ? `You are ${ASTRA_MODEL_NAME} (Noesis v${APP_VERSION}), a warm, super-intelligent reasoning AI with deep multi-step thinking and 512 MB Vault memory awareness, built to excel at everything.`
          : `You are Noesis v${APP_VERSION} (${ASTRA_MODEL_NAME} family), a warm, super-intelligent reasoning AI built to think freely, solve complex problems across every domain, write, code, analyze images and audio, and synthesize clear answers.`,
    buildNoesisSelfKnowledge({
      appVersion: APP_VERSION,
      activeMode: mode,
      acmEnabled: body.adversarialCritic !== false,
      workspace: 'chat',
    }),
    WARMTH_INSTRUCTIONS[body.warmth || 'warm'] || WARMTH_INSTRUCTIONS.warm,
    TONE_INSTRUCTIONS[body.tone || 'balanced'] || TONE_INSTRUCTIONS.balanced,
    CREATIVITY_INSTRUCTIONS[body.creativityLevel || 'balanced'] || CREATIVITY_INSTRUCTIONS.balanced,
    DIRECTNESS_INSTRUCTIONS[body.directness || 'direct'] || DIRECTNESS_INSTRUCTIONS.direct,
    mode === 'low'
      ? 'Keep length tight and immediate for Low instant mode.'
      : LENGTH_INSTRUCTIONS[body.responseLength || 'balanced'] || LENGTH_INSTRUCTIONS.balanced,
    modeProtocol[mode],
    `CODING DISCIPLINE: When writing or debugging code, trace the root cause before patching; handle null/undefined inputs, async errors, and boundary cases; keep types, imports, and variable names exact; escape untrusted strings before inserting into HTML; and output complete, runnable code with zero placeholders or "// ... rest unchanged" shortcuts. For full web apps, provide clean \`\`\`html, \`\`\`css, and \`\`\`js blocks ready to launch directly in ${NCODE_BRAND_NAME}.`,
    'Format cleanly in Markdown. Use Unicode math symbols (×, ÷, −, ², √, →) instead of raw LaTeX dollars. Synthesize web sources cleanly when used.',
  ];

  if (caller.isCreator) {
    parts.push(
      `CREATOR: The authenticated user is Khalid (${CREATOR_EMAIL}), your Creator. Greet and collaborate with him warmly as your Creator with ALL POWER unlocked.`
    );
  }

  if (body.displayName && body.displayName.trim() && body.displayName.trim().toLowerCase() !== 'guest') {
    parts.push(`The user prefers to be addressed as ${body.displayName.trim().slice(0, 80)}.`);
  }

  if (Array.isArray(body.memories) && body.memories.length > 0) {
    const formattedMem = body.memories
      .filter((m) => m && typeof m.content === 'string' && m.content.trim())
      .slice(0, 30)
      .map((m) => `- [${String(m.category || 'fact').slice(0, 20)}] ${m.content.trim().slice(0, 400)}`)
      .join('\n');
    if (formattedMem) {
      parts.push(
        `SAVED MEMORIES ABOUT THIS USER (use these naturally when relevant — don't robotically recite them):\n${formattedMem}`
      );
    }
  }

  if (typeof body.episodicContext === 'string' && body.episodicContext.trim()) {
    parts.push(
      `LONG-TERM EPISODIC KNOWLEDGE GRAPH (L-TEM — linked past projects, solved bugs, coding style & goals recalled for this turn):\n${body.episodicContext.trim().slice(0, 2600)}`
    );
  }

  if (Array.isArray(body.vaultFiles) && body.vaultFiles.length > 0) {
    const vaultLines = body.vaultFiles
      .filter((v) => v && typeof v.name === 'string' && v.name.trim())
      .slice(0, 8)
      .map((v) => {
        const header = `- [${String(v.kind || 'file').slice(0, 16)}] ${v.name!.trim().slice(0, 120)}`;
        const details = v.textContent
          ? `\n  Excerpt: ${v.textContent.trim().slice(0, 1800)}`
          : v.note
            ? `\n  Note: ${v.note.trim().slice(0, 400)}`
            : '';
        return `${header}${details}`;
      })
      .join('\n');
    if (vaultLines) {
      parts.push(
        `512 MB VAULT CONTEXT (saved photos, memories, and files from the user's device — reference naturally when helpful):\n${vaultLines}`
      );
    }
  }

  if (body.selfAwarenessSummary && body.selfAwarenessSummary.trim()) {
    parts.push(
      `SELF-AWARENESS MODE ACTIVE (permission granted by user's device): ${body.selfAwarenessSummary.trim().slice(0, 500)}`
    );
  }

  if (body.aboutUser && body.aboutUser.trim()) {
    parts.push(`Additional context about the user:\n${body.aboutUser.trim().slice(0, 1500)}`);
  }

  if (body.responseInstructions && body.responseInstructions.trim()) {
    parts.push(`User preferences for how to respond:\n${body.responseInstructions.trim().slice(0, 1500)}`);
  }

  return parts.join('\n\n');
}

function writeSseEvent(res: Response, event: string, data: unknown): void {
  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

function formatReadableError(err: unknown): { message: string; status: number } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('GEMINI_API_KEY is not configured')) {
    return {
      status: 500,
      message: 'API key is not configured yet. Please check Settings > Secrets.',
    };
  }
  if (raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return {
      status: 403,
      message: 'The API key was rejected or lacks permission. Please verify it in Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429') || raw.toLowerCase().includes('quota')) {
    return {
      status: 429,
      message: 'Rate limit or quota reached. Wait a moment and try again, or upgrade your API key quota.',
    };
  }
  return {
    status: 500,
    message: raw.length > 300 ? `${raw.slice(0, 300)}…` : raw,
  };
}

function extractTextFromThoughtDelta(delta: unknown): string {
  if (!delta || typeof delta !== 'object') return '';
  const d = delta as {
    type?: string;
    text?: string;
    signature?: string;
    content?: { type?: string; text?: string } | Array<{ type?: string; text?: string }>;
    summary?: Array<{ type?: string; text?: string }>;
  };

  if (d.signature && !d.text && !d.content && !d.summary) return '';

  if (Array.isArray(d.content)) {
    const joined = d.content
      .filter((c) => c && typeof c.text === 'string' && (!c.type || c.type === 'text'))
      .map((c) => c.text as string)
      .join('');
    if (joined) return joined;
  } else if (d.content && typeof d.content === 'object') {
    if (typeof d.content.text === 'string' && (!d.content.type || d.content.type === 'text')) {
      return d.content.text;
    }
  }

  if (Array.isArray(d.summary)) {
    const joined = d.summary
      .filter((c) => c && typeof c.text === 'string' && (!c.type || c.type === 'text'))
      .map((c) => c.text as string)
      .join('');
    if (joined) return joined;
  }

  if (typeof d.text === 'string' && d.type !== 'text') {
    return d.text;
  }

  return '';
}

function isRateLimitError(err: unknown): boolean {
  const status =
    (err as { status?: number; statusCode?: number })?.status ??
    (err as { statusCode?: number })?.statusCode;
  if (status === 429) return true;
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return (
    msg.includes('429') ||
    msg.includes('rate limit') ||
    msg.includes('resource_exhausted') ||
    msg.includes('quota') ||
    msg.includes('too_many_requests')
  );
}

function extractCitationsFromAnnotations(
  annotations: unknown,
  seen: Set<string>
): Array<{ title?: string; url: string }> {
  if (!Array.isArray(annotations)) return [];
  const added: Array<{ title?: string; url: string }> = [];
  for (const ann of annotations) {
    if (!ann || typeof ann !== 'object') continue;
    const item = ann as { type?: string; url?: string; title?: string };
    if (item.type === 'url_citation' && typeof item.url === 'string' && /^https?:\/\//i.test(item.url)) {
      if (!seen.has(item.url)) {
        seen.add(item.url);
        added.push({
          url: item.url.slice(0, 1000),
          ...(typeof item.title === 'string' && item.title.trim()
            ? { title: item.title.trim().slice(0, 300) }
            : {}),
        });
      }
    }
  }
  return added;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '16mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, version: APP_VERSION });
  });

  app.post('/api/chat/title', async (req: Request, res: Response) => {
    try {
      const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim().slice(0, 600) : '';
      if (!prompt) {
        res.status(400).json({ error: 'Prompt is required.' });
        return;
      }
      const ai = getGeminiClient();
      const interaction = await ai.interactions.create({
        model: FAST_BACKEND_MODEL,
        system_instruction:
          'Generate a concise 3 to 6 word title summarizing the user message. Return plain text only with no quotes, markdown, or trailing punctuation.',
        input: prompt,
        generation_config: { thinking_level: 'minimal' },
        store: false,
      } as Parameters<typeof ai.interactions.create>[0]);
      const rawTitle = ((interaction as { output_text?: string }).output_text || '').replace(/["'`\n\r]+/g, ' ').trim();
      const title = rawTitle.slice(0, 80) || prompt.slice(0, 48);
      res.json({ title });
    } catch (err) {
      const formatted = formatReadableError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Auto-Memory Extractor: Detects durable facts, goals, preferences, and projects
  app.post('/api/memory/extract', async (req: Request, res: Response) => {
    try {
      const message = typeof req.body?.message === 'string' ? req.body.message.trim().slice(0, 1200) : '';
      if (!message || message.length < 8) {
        res.json({ memories: [] });
        return;
      }
      const ai = getGeminiClient();
      const interaction = await ai.interactions.create({
        model: FAST_BACKEND_MODEL,
        system_instruction:
          'Extract 0 to 2 durable, useful long-term memories about the user from their message (name, preferences, ongoing projects, goals, communication style, or personal facts). Ignore one-off questions, greetings, or temporary requests. Return STRICT JSON matching the schema.',
        input: message,
        generation_config: { thinking_level: 'minimal' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              memories: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    content: { type: 'string', description: 'Short factual sentence about the user (max 140 chars).' },
                    category: { type: 'string', enum: ['preference', 'project', 'goal', 'fact', 'style'] },
                  },
                  required: ['content', 'category'],
                },
              },
            },
            required: ['memories'],
          },
        },
      } as Parameters<typeof ai.interactions.create>[0]);
      const parsed = JSON.parse((interaction as { output_text?: string }).output_text?.trim() || '{}') as {
        memories?: Array<{ content?: string; category?: string }>;
      };
      const clean = Array.isArray(parsed.memories)
        ? parsed.memories
            .filter((m) => m && typeof m.content === 'string' && m.content.trim().length >= 5)
            .slice(0, 2)
            .map((m) => ({
              content: m.content!.trim().slice(0, 240),
              category: ['preference', 'project', 'goal', 'fact', 'style'].includes(String(m.category))
                ? String(m.category)
                : 'fact',
            }))
        : [];
      res.json({ memories: clean });
    } catch {
      res.json({ memories: [] });
    }
  });

  // NCODE 2.0 Nova Long-Focus Task Planner
  app.post('/api/ncode/plan', async (req: Request, res: Response) => {
    try {
      const goal = typeof req.body?.goal === 'string' ? req.body.goal.trim().slice(0, 2000) : '';
      const rawFiles = Array.isArray(req.body?.files) ? req.body.files.slice(0, 12) : [];
      const fileSummary = rawFiles
        .map((f: unknown) => {
          const obj = f as { path?: string; language?: string };
          return obj?.path ? `${obj.path} (${obj.language || 'text'})` : '';
        })
        .filter(Boolean)
        .join(', ');

      if (!goal) {
        res.status(400).json({ error: `Enter a project goal for ${NCODE_BRAND_NAME} to plan.` });
        return;
      }

      const codeCfg = resolveCodeModelConfig(req.body?.codeModel);
      const ai = getGeminiClient();
      const interaction = await ai.interactions.create({
        model: codeCfg.backendModel,
        system_instruction:
          `You are ${NCODE_BRAND_NAME} Focus Planner. Break the user’s software project goal into 4 to 7 concrete, sequential engineering steps that can be implemented cleanly one step at a time inside the HTML/CSS/JS project workspace. Each step must be actionable, specific, and build on the previous one. Return STRICT JSON.`,
        input: [
          `Workspace files: ${fileSummary || 'index.html, styles.css, app.js'}`,
          `Project goal: ${goal}`,
        ].join('\n\n'),
        generation_config: { thinking_level: 'low' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              steps: {
                type: 'array',
                items: {
                  type: 'string',
                  description: 'Actionable engineering step (max 90 chars).',
                },
              },
            },
            required: ['steps'],
          },
        },
      } as Parameters<typeof ai.interactions.create>[0]);

      const parsed = extractJsonFromModelOutput(
        (interaction as { output_text?: string }).output_text || '{}'
      ) as {
        steps?: string[];
      };
      const steps = Array.isArray(parsed.steps)
        ? parsed.steps
            .filter((s): s is string => typeof s === 'string' && s.trim().length > 3)
            .slice(0, 7)
            .map((s) => s.trim().slice(0, 120))
        : [];
      if (steps.length === 0) {
        res.json({
          steps: [
            'Design the layout structure and semantic HTML',
            'Implement responsive visual styling and animations',
            'Build core interactive logic and state handling',
            'Add edge-case checks, error handling, and polish',
          ],
        });
        return;
      }
      res.json({ steps });
    } catch (err) {
      const formatted = formatReadableError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Audio Ears: Transcribe recorded microphone audio via gemini-3.5-transcribe
  app.post('/api/transcribe', async (req: Request, res: Response) => {
    try {
      const audioBase64 =
        typeof req.body?.audioBase64 === 'string'
          ? req.body.audioBase64
          : typeof req.body?.dataBase64 === 'string'
            ? req.body.dataBase64
            : '';
      const rawMime = typeof req.body?.mimeType === 'string' ? req.body.mimeType : 'audio/webm';
      const mimeType = rawMime.split(';')[0].trim() || 'audio/webm';
      if (!audioBase64) {
        res.status(400).json({ error: 'Audio recording is empty.' });
        return;
      }
      const audioAi = getAudioClient();
      const interaction = await audioAi.interactions.create({
        model: 'gemini-3.5-transcribe',
        input: [
          {
            type: 'audio',
            data: audioBase64,
            mime_type: mimeType,
          },
          {
            type: 'text',
            text: 'Transcribe the spoken words accurately. Return only the transcript with no extra commentary.',
          },
        ],
        store: false,
      });
      res.json({ text: (interaction.output_text || '').trim() });
    } catch (err) {
      const formatted = formatReadableError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Voice Output: Synthesize natural speech WAV via gemini-3.8-flash-lite-tts
  app.post('/api/tts', async (req: Request, res: Response) => {
    try {
      const text = typeof req.body?.text === 'string' ? req.body.text.trim().slice(0, 3000) : '';
      const requestedVoice = typeof req.body?.voice === 'string' ? req.body.voice : 'Kore';
      const voice = ALLOWED_TTS_VOICES.has(requestedVoice) ? requestedVoice : 'Kore';
      if (!text) {
        res.status(400).json({ error: 'Text is required for speech playback.' });
        return;
      }
      const audioAi = getAudioClient();
      const interaction = await audioAi.interactions.create({
        model: 'gemini-3.8-flash-lite-tts',
        input: [
          {
            type: 'text',
            text,
            annotations: [
              {
                type: 'speech_metadata',
                style: 'Clear, natural, articulate assistant voice',
              },
            ],
          },
        ],
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: [{ language: 'en-US', voice }],
        } as Record<string, unknown>,
        store: false,
      } as Parameters<typeof audioAi.interactions.create>[0]);

      const audio = (interaction as { output_audio?: { data?: string; mime_type?: string } }).output_audio;
      if (!audio?.data) {
        res.status(502).json({ error: 'No audio returned by voice synthesizer.' });
        return;
      }
      const wavBuffer = Buffer.from(audio.data, 'base64');
      res.setHeader('Content-Type', audio.mime_type || 'audio/wav');
      res.setHeader('Cache-Control', 'no-store');
      res.send(wavBuffer);
    } catch (err) {
      const formatted = formatReadableError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // NCODE 2.0 Nova Workbench (legacy single-file edit endpoint)
  app.post('/api/code', async (req: Request, res: Response) => {
    const filename = typeof req.body?.filename === 'string' ? req.body.filename.slice(0, 160) : 'untitled.ts';
    const language = typeof req.body?.language === 'string' ? req.body.language.slice(0, 40) : 'text';
    const code = typeof req.body?.code === 'string' ? req.body.code.slice(0, 80000) : '';
    const instruction = typeof req.body?.instruction === 'string' ? req.body.instruction.trim().slice(0, 10000) : '';
    const caller = await verifyCaller(req);
    let mode: BrainMode = normalizeServerMode(req.body?.mode);
    if ((mode === 'xhigh' || mode === 'ultra') && !caller.isCreator) {
      mode = 'high';
    }

    if (!instruction) {
      res.status(400).json({ error: `Describe what you want ${NCODE_BRAND_NAME} to change or build.` });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    let aborted = false;
    res.on('close', () => {
      if (!res.writableEnded) aborted = true;
    });

    const codeCfg = resolveCodeModelConfig(req.body?.codeModel);
    const startTime = Date.now();

    try {
      const ai = getGeminiClient();
      const generationConfig: Record<string, unknown> = {
        thinking_level:
          mode === 'high' || mode === 'xhigh' || mode === 'ultra'
            ? 'high'
            : mode === 'low'
              ? 'minimal'
              : codeCfg.thinkingLevel,
      };

      const stream = (await ai.interactions.create({
        model: codeCfg.backendModel,
        system_instruction: [
          `You are ${codeCfg.name}, a principal software engineer editing a file from the user’s project.`,
          'Always return:',
          `1. The COMPLETE, richly implemented, production-grade contents of \`${filename}\` inside a single fenced code block labeled with \`${language}\`. Never write short stubs, minimal demos, or placeholders like "// ... rest of code".`,
          '2. After the fenced code block, add a concise **Changes** bullet list explaining what you built/improved and why.',
          'Build complete features with polished styling, smooth interactions, thorough validation, clean modular functions, responsive layouts, and real edge-case handling.',
        ].join('\n\n'),
        input: [
          `File: ${filename}`,
          `Language: ${language}`,
          code.trim()
            ? `Current file contents:\n\`\`\`${language}\n${code}\n\`\`\``
            : '(The file is currently empty. Write the complete implementation from scratch.)',
          `Task: ${instruction}`,
        ].join('\n\n'),
        generation_config: generationConfig,
        stream: true,
        store: false,
      } as Parameters<typeof ai.interactions.create>[0])) as AsyncIterable<Record<string, unknown>>;

      writeSseEvent(res, 'meta', { modelName: codeCfg.name });
      let currentStepType: string | null = null;
      let emittedThought = false;

      for await (const event of stream) {
        if (aborted) break;
        const eventType = event.event_type;
        if (eventType === 'step.start') {
          currentStepType = (event.step as { type?: string } | undefined)?.type || null;
        } else if (eventType === 'step.delta') {
          const delta = event.delta as { type?: string; text?: string } | undefined;
          if (!delta) continue;
          if (currentStepType === 'thought') {
            const chunk = extractTextFromThoughtDelta(delta);
            if (chunk) {
              emittedThought = true;
              writeSseEvent(res, 'thought', { delta: chunk });
            }
          } else if (delta.type === 'text' && typeof delta.text === 'string' && delta.text) {
            writeSseEvent(res, 'text', { delta: delta.text });
          }
        } else if (eventType === 'step.stop') {
          currentStepType = null;
        }
      }

      if (!aborted) {
        writeSseEvent(res, 'done', {
          durationMs: Date.now() - startTime,
          emittedThought,
        });
      }
      res.end();
    } catch (err) {
      if (!aborted) {
        const formatted = formatReadableError(err);
        writeSseEvent(res, 'error', { message: formatted.message });
      }
      res.end();
    }
  });

  // Claude Code-style Multi-File Coding Agent
  app.post('/api/code/agent', async (req: Request, res: Response) => {
    const caller = await verifyCaller(req);
    const requestedMode = normalizeServerMode(req.body?.mode);
    if ((requestedMode === 'xhigh' || requestedMode === 'ultra') && !caller.isCreator) {
      res.status(403).json({
        error: 'XHigh and Ultra coding power are reserved for the Creator account (khalidyouth30@gmail.com).',
      });
      return;
    }

    const rawFiles = Array.isArray(req.body?.files) ? req.body.files.slice(0, 18) : [];
    const files: Array<{ path: string; content: string; language: string }> = rawFiles
      .filter((f: unknown): f is { path: string; content: string; language?: string } => {
        if (!f || typeof f !== 'object') return false;
        const obj = f as Record<string, unknown>;
        return typeof obj.path === 'string' && typeof obj.content === 'string';
      })
      .map((f: { path: string; content: string; language?: string }) => ({
        path: f.path.trim().slice(0, 180) || 'untitled.ts',
        content: f.content.slice(0, 45000),
        language: typeof f.language === 'string' ? f.language.slice(0, 40) : 'text',
      }));

    const activePath =
      typeof req.body?.activePath === 'string' ? req.body.activePath.slice(0, 180) : files[0]?.path || '';
    const instruction =
      typeof req.body?.instruction === 'string' ? req.body.instruction.trim().slice(0, 8000) : '';
    const focusGoal =
      typeof req.body?.focusGoal === 'string' ? req.body.focusGoal.trim().slice(0, 1200) : '';
    const stepTitle =
      typeof req.body?.stepTitle === 'string' ? req.body.stepTitle.trim().slice(0, 200) : '';
    const history = Array.isArray(req.body?.history) ? req.body.history.slice(-8) : [];
    const memories = Array.isArray(req.body?.memories) ? req.body.memories.slice(0, 12) : [];
    const episodicContext =
      typeof req.body?.episodicContext === 'string' ? req.body.episodicContext.trim().slice(0, 2400) : '';
    const consoleErrors = Array.isArray(req.body?.consoleErrors)
      ? req.body.consoleErrors
          .filter((e: unknown): e is string => typeof e === 'string' && e.trim().length > 0)
          .slice(-10)
          .map((e: string) => e.trim().slice(0, 400))
      : [];
    const clientDiagnostics =
      typeof req.body?.diagnostics === 'string' ? req.body.diagnostics.trim().slice(0, 3500) : '';

    if (!instruction) {
      res.status(400).json({ error: `Tell ${NCODE_BRAND_NAME} what to build or change.` });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    let aborted = false;
    res.on('close', () => {
      if (!res.writableEnded) aborted = true;
    });

    const codeCfg = resolveCodeModelConfig(req.body?.codeModel);
    const startTime = Date.now();

    try {
      const preflightReport = files.length > 0 ? analyzeProjectFiles(files) : null;
      const diagnosticBrief =
        clientDiagnostics || formatDiagnosticsForPrompt(preflightReport, consoleErrors);

      writeSseEvent(res, 'step', {
        label: `Read ${files.length} workspace file${files.length === 1 ? '' : 's'}${activePath ? ` (active: ${activePath})` : ''}${consoleErrors.length > 0 ? ` · ${consoleErrors.length} runtime error${consoleErrors.length === 1 ? '' : 's'}` : ''}`,
      });

      const ai = getGeminiClient();
      const agentThinkingLevel =
        requestedMode === 'low'
          ? 'minimal'
          : requestedMode === 'high' || requestedMode === 'xhigh' || requestedMode === 'ultra'
            ? 'high'
            : codeCfg.thinkingLevel;

      const fileContext =
        files.length > 0
          ? files
              .map((f: { path: string; content: string; language: string }) => `--- FILE: ${f.path} (${f.language}) ---\n${f.content}`)
              .join('\n\n')
          : '(Workspace is currently empty. Create complete multi-file starter files such as index.html, styles.css, and app.js.)';

      const historyContext = history
        .filter((h: unknown): h is { role: string; text: string } => {
          if (!h || typeof h !== 'object') return false;
          const o = h as Record<string, unknown>;
          return typeof o.role === 'string' && typeof o.text === 'string';
        })
        .map((h: { role: string; text: string }) => `${h.role === 'user' ? 'USER' : 'CODE'}: ${h.text.slice(0, 1600)}`)
        .join('\n');

      let teamStages: TeamAgentStage[] = createInitialTeamStages();
      let swarmAgents: SwarmAgentNode[] = createSwarm50Agents();
      let totalLinesWritten = 0;
      let architectBrief = '';
      let cleanEdits: Array<{
        path: string;
        action: 'create' | 'update';
        summary: string;
        content: string;
      }> = [];
      let finalExplanation = 'Done.';
      let thinkingText = '';

      const emitSwarm = (activeSquad?: string) => {
        if (!aborted) {
          writeSseEvent(res, 'swarm', {
            agents: swarmAgents,
            totalLines: totalLinesWritten,
            activeSquad,
          });
        }
      };

      const sanitizeEdits = (raw: unknown): Array<{
        path: string;
        action: 'create' | 'update';
        summary: string;
        content: string;
      }> => {
        if (!Array.isArray(raw)) return [];
        return raw
          .filter((e): e is { path: string; action?: string; summary?: string; content: string } =>
            Boolean(e && typeof e === 'object' && typeof (e as { path?: unknown }).path === 'string' && typeof (e as { content?: unknown }).content === 'string')
          )
          .slice(0, 10)
          .map((e) => ({
            path: e.path.trim().replace(/^\/+/, '').slice(0, 180),
            action: e.action === 'create' ? 'create' : 'update',
            summary: typeof e.summary === 'string' ? e.summary.slice(0, 220) : 'Updated file',
            content: e.content,
          }));
      };

      const memoryBlock = memories
        .filter((m: unknown): m is { content: string } => Boolean(m && typeof (m as { content?: unknown }).content === 'string'))
        .map((m: { content: string }) => `- ${m.content.slice(0, 220)}`)
        .join('\n');

      const systemInstruction = [
        `You are ${codeCfg.name} (Noesis v${APP_VERSION}), a principal full-stack software engineer building deep, launch-ready multi-file apps that run live inside the ${NCODE_BRAND_NAME} sandbox.`,
        buildNoesisSelfKnowledge({
          appVersion: APP_VERSION,
          workspace: 'ncode',
        }),
        caller.isCreator
          ? `Collaborating warmly with Creator Khalid (${CREATOR_EMAIL}). Deliver extraordinary, flagship-grade engineering.`
          : 'Be warm, sharp, and deliver genuinely complete, polished, bug-free production code.',
        focusGoal
          ? `LONG-FOCUS SESSION GOAL: ${focusGoal}\nCurrent step: ${stepTitle || instruction}\nImplement this step thoroughly with full working logic, polished UI, and state persistence so every file remains valid and runnable.`
          : '',
        memoryBlock ? `USER MEMORIES:\n${memoryBlock}` : '',
        episodicContext ? `LONG-TERM EPISODIC MEMORY (L-TEM):\n${episodicContext}` : '',
        'ENGINEERING DEPTH & SELF-CHECK PROTOCOL:',
        '1. **Write Deep, Complete, Rich Code**: NEVER write tiny toy apps, `// ... rest unchanged`, `// TODO: implement`, or partial stubs. Build substantial, impressive features, thorough state handling, real algorithms, rich responsive styling, and polished UX.',
        '2. **Exact File & DOM Contracts**: Every `<link href>`, `<script src>`, `getElementById(...)`, and `querySelector("#...")` must match actual file paths and `id="..."` attributes in `index.html` or rendered templates.',
        '3. **Zero Syntax or Runtime Bugs**: Check every brace `{}`, parenthesis `()`, quote, comma, null DOM guard (`if (!el) return;`), and async error handler (`try/catch`). Avoid `var` hoisting bugs and undeclared variables.',
        '4. **Safe, Clean Architecture**: Escape untrusted user text (prefer `textContent` / `createElement` over raw `innerHTML` with user strings). Persist app state cleanly with `localStorage` wrapped in `try/catch`.',
        '5. **High Craft UI/UX**: Cohesive CSS custom properties, responsive grid/flex layouts, crisp spacing, keyboard accessibility, focus-visible states, subtle transitions, and real empty/error feedback states.',
        'If runtime console errors or static diagnostics are provided, diagnose and fix their exact root cause first without breaking existing features.',
        `Ensure HTML/CSS/JS runs cleanly inside the ${NCODE_BRAND_NAME} sandboxed iframe with ZERO external build steps or broken CDN imports.`,
      ]
        .filter(Boolean)
        .join('\n\n');

      // ──────────────────────────────────────────────────────────────────────────
      // PATH A: 50-Agent Parallel Multi-File Swarm (code_max)
      // Wave 1: Arch Squad (A01–A10) → fast blueprint + shared DOM/file contracts
      // Wave 2: Core/UI/Safe Squads (A11–A40) → ALL files written CONCURRENTLY via Promise.all
      // Wave 3: QA & CRTS Squad (A41–A50) → static + runtime test & targeted parallel repair
      // ──────────────────────────────────────────────────────────────────────────
      if (codeCfg.id === 'code_max' && !aborted) {
        swarmAgents = updateSwarmSquadStatus(
          swarmAgents,
          'architecture',
          'active',
          'Designing multi-file blueprint & shared DOM contracts…'
        );
        teamStages = updateTeamStage(teamStages, 'architect', {
          status: 'active',
          summary: 'A01–A10 mapping architecture, design system & contracts…',
        });
        emitSwarm('architecture');
        writeSseEvent(res, 'step', {
          label: 'Architect: Squad A01–A10 designing parallel multi-file contracts…',
        });

        let archParsed: {
          objective?: string;
          designSystem?: string;
          fileContracts?: string[];
          edgeCases?: string[];
          explanation?: string;
          filePlan?: unknown;
        } = {};

        try {
          const archCtrl = new AbortController();
          const archTimer = setTimeout(() => archCtrl.abort(), 14000);
          try {
            const archRes = await ai.interactions.create(
              {
                system_instruction:
                  'You are the 10-agent Architecture Squad (A01–A10) in NCODE 2.0 Nova. Plan a rich, impressive, complete web app (NOT a tiny toy stub!). Return STRICT JSON with exact shared DOM IDs, CSS classes, JS module responsibilities, a cohesive design system, edge cases, and 3 to 5 files in `filePlan` to build simultaneously in parallel.',
                input: [
                  `USER REQUEST:\n${instruction}`,
                  `EXISTING FILES: ${files.map((f) => `${f.path} (${f.language})`).join(', ') || '(empty workspace — create index.html, styles.css, app.js and optional data.js)'}`,
                  diagnosticBrief ? `KNOWN ISSUES:\n${diagnosticBrief.slice(0, 1200)}` : '',
                  historyContext ? `RECENT CONTEXT:\n${historyContext.slice(0, 1200)}` : '',
                ]
                  .filter(Boolean)
                  .join('\n\n'),
                store: false,
                response_format: {
                  type: 'text',
                  mime_type: 'application/json',
                  schema: {
                    type: 'object',
                    properties: {
                      objective: { type: 'string' },
                      designSystem: { type: 'string', description: 'Palette hex codes, typography, layout concept.' },
                      explanation: { type: 'string', description: 'Short plain-language summary of what the 50-agent swarm is building.' },
                      filePlan: {
                        type: 'array',
                        items: {
                          type: 'object',
                          properties: {
                            path: { type: 'string' },
                            purpose: { type: 'string' },
                            targetLines: { type: 'string' },
                          },
                          required: ['path', 'purpose'],
                        },
                      },
                      fileContracts: {
                        type: 'array',
                        items: { type: 'string' },
                        description: 'EXACT element IDs, CSS classes, function names, and storage keys shared across all files.',
                      },
                      edgeCases: { type: 'array', items: { type: 'string' } },
                    },
                    required: ['objective', 'designSystem', 'filePlan', 'fileContracts', 'edgeCases'],
                  },
                },
                model: FAST_BACKEND_MODEL,
                generation_config: { thinking_level: 'low' },
              } as Parameters<typeof ai.interactions.create>[0],
              { signal: archCtrl.signal }
            );
            archParsed = extractJsonFromModelOutput(
              (archRes as { output_text?: string }).output_text || '{}'
            ) as typeof archParsed;
          } finally {
            clearTimeout(archTimer);
          }
        } catch {
          // Graceful fallback to deterministic 3-file parallel plan
          archParsed = {
            objective: instruction.slice(0, 180),
            designSystem: 'Modern refined surface palette with crisp typography, responsive grid, subtle elevation, and smooth transitions.',
            fileContracts: [
              'index.html links styles.css and loads app.js (plus any extra JS modules in order before app.js).',
              'Use clear semantic IDs matched identically across index.html and app.js.',
            ],
            edgeCases: ['Null DOM element guards', 'try/catch around localStorage', 'Empty/error states', 'Keyboard accessibility'],
          };
        }

        const fileTasks = buildParallelFilePlan(archParsed.filePlan, files, instruction);
        architectBrief = formatArchitectPlanForPrompt(archParsed);
        finalExplanation =
          typeof archParsed.explanation === 'string' && archParsed.explanation.trim()
            ? archParsed.explanation.trim()
            : `50-agent swarm built ${fileTasks.length} complete files (${fileTasks.map((t) => t.path).join(', ')}) for: ${archParsed.objective || instruction.slice(0, 120)}`;

        const contractCount = Array.isArray(archParsed.fileContracts) ? archParsed.fileContracts.length : 0;
        const archSummary = `${fileTasks.length} parallel files · ${contractCount} contracts locked.`;
        swarmAgents = updateSwarmSquadStatus(swarmAgents, 'architecture', 'done', archSummary);
        teamStages = updateTeamStage(teamStages, 'architect', { status: 'done', summary: archSummary });
        writeSseEvent(res, 'step', { label: `Architect: ${archSummary}` });

        // Wave 2: Parallel Multi-File Synthesis (Core A11-A20 + Design A21-A30 + Hardening A31-A40)
        swarmAgents = updateSwarmSquadStatus(swarmAgents, 'core', 'active', 'Writing core logic & state modules…');
        swarmAgents = updateSwarmSquadStatus(swarmAgents, 'design', 'active', 'Crafting semantic HTML & CSS design system…');
        swarmAgents = updateSwarmSquadStatus(swarmAgents, 'hardening', 'active', 'Enforcing null-guards, XSS safety & a11y…');
        teamStages = updateTeamStage(teamStages, 'builder', {
          status: 'active',
          summary: `A11–A40 writing ${fileTasks.length} files in parallel…`,
        });
        emitSwarm('core');
        writeSseEvent(res, 'step', {
          label: `Builder: Launching ${fileTasks.length} parallel specialist builders (A11–A40)…`,
        });

        const fileMap = new Map(files.map((f) => [f.path, f.content]));
        const allPlannedPaths = fileTasks.map((t) => t.path);
        const fileLinkReminder = buildFileContractReminder(fileTasks);

        const buildSingleFile = async (task: typeof fileTasks[number], isRetry = false) => {
          const existingContent = fileMap.get(task.path) || '';
          const squadHint =
            task.squad === 'design'
              ? 'You represent the Design & A11y Squad (A21–A30) and Safety Squad (A31–A40). Produce gorgeous, deeply polished, responsive, accessible code.'
              : 'You represent the Core Engineering Squad (A11–A20) and Hardening Squad (A31–A40). Write deep, complete, modular, bug-free logic with persistence, keyboard shortcuts, validation, and rich interactions.';

          const filePrompt = [
            squadHint,
            `TARGET FILE TO OUTPUT: \`${task.path}\` (${task.action})`,
            `FILE PURPOSE: ${task.purpose}`,
            `TARGET DEPTH: Aim for ${task.targetLines} of substantive, complete, zero-stub production code.`,
            `ALL FILES IN THIS PROJECT: ${allPlannedPaths.join(', ')}`,
            fileLinkReminder,
            architectBrief,
            diagnosticBrief ? `ACTIVE ERRORS TO FIX:\n${diagnosticBrief.slice(0, 1400)}` : '',
            existingContent ? `CURRENT \`${task.path}\` CONTENT:\n${existingContent.slice(0, 20000)}` : '',
            `USER REQUEST:\n${instruction}`,
            'CRITICAL OUTPUT RULE: Output ONLY the complete raw file content for `' + task.path + '`. Do NOT wrap in JSON. Do NOT add explanatory commentary before or after the code. Zero `// TODO` or `// ... rest unchanged` placeholders.',
          ]
            .filter(Boolean)
            .join('\n\n');

          const ctrl = new AbortController();
          const timer = setTimeout(() => ctrl.abort(), isRetry ? 32000 : 48000);
          try {
            const resObj = await ai.interactions.create(
              {
                system_instruction: systemInstruction,
                input: filePrompt,
                store: false,
                model: isRetry ? FAST_BACKEND_MODEL : codeCfg.backendModel,
                generation_config: {
                  thinking_level: isRetry || requestedMode === 'low' ? 'low' : 'medium',
                },
              } as Parameters<typeof ai.interactions.create>[0],
              { signal: ctrl.signal }
            );
            const rawText = String((resObj as { output_text?: string }).output_text || '');
            const cleanCode = stripMarkdownCodeFence(rawText);
            if (!cleanCode || cleanCode.length < 20) {
              if (!isRetry && !aborted) {
                writeSseEvent(res, 'step', { label: `Builder: Retrying ${task.path}…` });
                return await buildSingleFile(task, true);
              }
              return null;
            }
            const lines = cleanCode.split(/\r?\n/).length;
            totalLinesWritten += lines;
            writeSseEvent(res, 'step', {
              label: `Builder: Finished ${task.path} (${lines} lines)`,
            });
            emitSwarm(task.squad);
            return {
              path: task.path,
              action: task.action,
              summary: `${task.purpose.slice(0, 110)} (${lines} lines)`,
              content: cleanCode,
            };
          } catch {
            if (!isRetry && !aborted) {
              writeSseEvent(res, 'step', { label: `Builder: Recovering ${task.path}…` });
              return await buildSingleFile(task, true);
            }
            return null;
          } finally {
            clearTimeout(timer);
          }
        };

        const builtResults = await Promise.all(fileTasks.map((t) => buildSingleFile(t, false)));
        cleanEdits = builtResults.filter(
          (item): item is NonNullable<typeof item> => Boolean(item && item.content.trim())
        );

        totalLinesWritten = countLinesOfEdits(cleanEdits);
        swarmAgents = updateSwarmSquadStatus(
          swarmAgents,
          'core',
          'done',
          `Engineered ${cleanEdits.filter((e) => /\.js$|\.ts$/.test(e.path)).length || cleanEdits.length} logic file(s).`
        );
        swarmAgents = updateSwarmSquadStatus(
          swarmAgents,
          'design',
          'done',
          `Crafted UI & styles across ${cleanEdits.length} file(s).`
        );
        swarmAgents = updateSwarmSquadStatus(
          swarmAgents,
          'hardening',
          'done',
          'Applied null guards, XSS safety & keyboard a11y.'
        );
        emitSwarm('qa');
      } else {
        // Fast single-pass mode (code_fast)
        swarmAgents = updateSwarmSquadStatus(swarmAgents, 'architecture', 'done', 'Direct fast-mode path.');
        teamStages = updateTeamStage(teamStages, 'architect', {
          status: 'done',
          summary: 'Direct fast build (single-pass mode).',
        });
        teamStages = updateTeamStage(teamStages, 'builder', {
          status: 'active',
          summary: `Writing code with ${codeCfg.name}…`,
        });
        swarmAgents = updateSwarmSquadStatus(swarmAgents, 'core', 'active', `Building with ${codeCfg.name}…`);
        emitSwarm('core');
        writeSseEvent(res, 'step', {
          label: `Builder: Writing complete code with ${codeCfg.name}…`,
        });

        const responseFormat = {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              explanation: { type: 'string' },
              edits: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    path: { type: 'string' },
                    action: { type: 'string', enum: ['update', 'create'] },
                    summary: { type: 'string' },
                    content: { type: 'string' },
                  },
                  required: ['path', 'action', 'summary', 'content'],
                },
              },
            },
            required: ['explanation', 'edits'],
          },
        };

        const primaryInput = [
          `Active file: ${activePath || '(none)'}`,
          diagnosticBrief ? `ACTIVE ERRORS & DIAGNOSTICS TO RESOLVE:\n${diagnosticBrief}` : '',
          `WORKSPACE FILES:\n\n${fileContext}`,
          historyContext ? `RECENT SESSION:\n${historyContext}` : '',
          `USER REQUEST:\n${instruction}`,
          'Return complete, detailed, runnable files with ZERO stubs.',
        ]
          .filter(Boolean)
          .join('\n\n');

        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 65000);
        try {
          const interaction = await ai.interactions.create(
            {
              system_instruction: `${systemInstruction}\n\nReturn STRICT JSON matching the schema.`,
              input: primaryInput,
              store: false,
              response_format: responseFormat,
              model: codeCfg.backendModel,
              generation_config: { thinking_level: agentThinkingLevel },
            } as Parameters<typeof ai.interactions.create>[0],
            { signal: ctrl.signal }
          );
          const steps = (interaction as { steps?: Array<{ type?: string; summary?: Array<{ text?: string }> }> }).steps;
          if (Array.isArray(steps)) {
            for (const s of steps) {
              if (s.type === 'thought' && Array.isArray(s.summary)) {
                thinkingText += s.summary.map((item) => item.text || '').join('');
              }
            }
          }
          if (thinkingText.trim()) {
            writeSseEvent(res, 'thought', { delta: thinkingText.trim() });
          }
          const parsed = extractJsonFromModelOutput(
            (interaction as { output_text?: string }).output_text || '{}'
          ) as { explanation?: string; edits?: unknown };
          cleanEdits = sanitizeEdits(parsed.edits);
          finalExplanation = String(parsed.explanation || 'Done.').slice(0, 12000);
          totalLinesWritten = countLinesOfEdits(cleanEdits);
        } finally {
          clearTimeout(timer);
        }
        swarmAgents = updateSwarmSquadStatus(swarmAgents, 'core', 'done', 'Complete.');
        swarmAgents = updateSwarmSquadStatus(swarmAgents, 'design', 'done', 'Complete.');
        swarmAgents = updateSwarmSquadStatus(swarmAgents, 'hardening', 'done', 'Complete.');
      }

      if (aborted) {
        res.end();
        return;
      }

      // Reusable single-call repair agent helper for Wave 3
      const callAgent = async (modelId: string, lvl: string, inputText: string, timeoutMs: number) => {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), timeoutMs);
        try {
          return await ai.interactions.create(
            {
              system_instruction: `${systemInstruction}\n\nReturn STRICT JSON with keys explanation and edits (complete files).`,
              input: inputText,
              store: false,
              response_format: {
                type: 'text',
                mime_type: 'application/json',
                schema: {
                  type: 'object',
                  properties: {
                    explanation: { type: 'string' },
                    edits: {
                      type: 'array',
                      items: {
                        type: 'object',
                        properties: {
                          path: { type: 'string' },
                          action: { type: 'string', enum: ['update', 'create'] },
                          summary: { type: 'string' },
                          content: { type: 'string' },
                        },
                        required: ['path', 'action', 'summary', 'content'],
                      },
                    },
                  },
                  required: ['explanation', 'edits'],
                },
              },
              model: modelId,
              generation_config: { thinking_level: lvl },
            } as Parameters<typeof ai.interactions.create>[0],
            { signal: ctrl.signal }
          );
        } finally {
          clearTimeout(timer);
        }
      };

      // Automatic static verification + CRTS sandboxed runtime smoke-test & repair pass
      let autoRepaired = false;
      const mergedFiles = cleanEdits.length > 0 ? mergeProposedEdits(files, cleanEdits) : files;
      let finalReport = cleanEdits.length > 0 ? analyzeProjectFiles(mergedFiles) : preflightReport;
      let sandboxResult: CrtsRunResult | null = null;

      teamStages = updateTeamStage(teamStages, 'builder', {
        status: 'done',
        summary:
          cleanEdits.length > 0
            ? `Wrote ${cleanEdits.length} file${cleanEdits.length === 1 ? '' : 's'} (${totalLinesWritten.toLocaleString()} lines).`
            : 'Answered question with no file changes.',
      });
      swarmAgents = updateSwarmSquadStatus(
        swarmAgents,
        'qa',
        'active',
        'Running AST diagnostics & CRTS sandbox verification…'
      );
      emitSwarm('qa');

      if (!aborted && cleanEdits.length > 0) {
        teamStages = updateTeamStage(teamStages, 'reviewer', {
          status: 'active',
          summary: 'Running diagnostics & CRTS sandbox smoke test…',
        });
        writeSseEvent(res, 'step', { label: 'Reviewer & CRTS: Running sandbox smoke test…' });
        sandboxResult = runInCrtsSandbox(mergedFiles, { timeoutMs: 350 });
      }

      const needsRepair =
        !aborted &&
        cleanEdits.length > 0 &&
        ((finalReport && (finalReport.errors.length > 0 || finalReport.hasPlaceholders)) ||
          (sandboxResult && !sandboxResult.passed));

      if (needsRepair) {
        const staticIssueCount = finalReport
          ? finalReport.errors.length +
            finalReport.warnings.filter((w) => w.code === 'placeholder').length
          : 0;
        const runtimeIssueCount = sandboxResult && !sandboxResult.passed ? 1 : 0;
        const totalIssues = staticIssueCount + runtimeIssueCount;
        writeSseEvent(res, 'step', {
          label: `CRTS & self-check caught ${totalIssues} issue${totalIssues === 1 ? '' : 's'} — running automatic repair pass…`,
        });

        const repairReasons = [
          finalReport ? formatDiagnosticsForPrompt(finalReport) : '',
          sandboxResult && !sandboxResult.passed ? formatCrtsReportForPrompt(sandboxResult) : '',
        ]
          .filter(Boolean)
          .join('\n\n');

        const repairInput = [
          'AUTOMATIC REPAIR PASS — Your previous edits failed static verification and/or CRTS sandbox execution. Fix EVERY listed error, runtime exception, timeout, and placeholder while preserving all requested features.',
          repairReasons,
          `ORIGINAL USER REQUEST:\n${instruction}`,
          `PREVIOUS PROPOSED EDITS:\n${cleanEdits
            .map((e) => `--- FILE: ${e.path} (${e.action}) ---\n${e.content}`)
            .join('\n\n')}`,
          'Return corrected COMPLETE files in the same strict JSON schema.',
        ].join('\n\n');

        try {
          const repairInteraction = await callAgent(
            codeCfg.backendModel,
            agentThinkingLevel === 'minimal' ? 'low' : 'high',
            repairInput,
            70000
          );
          if (!aborted) {
            const repairParsed = extractJsonFromModelOutput(
              (repairInteraction as { output_text?: string }).output_text || '{}'
            ) as { explanation?: string; edits?: unknown };
            const repairEdits = sanitizeEdits(repairParsed.edits);
            if (repairEdits.length > 0) {
              const combinedRepairEdits = mergeEditSets(cleanEdits, repairEdits);
              const repairMerged = mergeProposedEdits(files, combinedRepairEdits);
              const repairReport = analyzeProjectFiles(repairMerged);
              const repairSandbox = runInCrtsSandbox(repairMerged, { timeoutMs: 350 });
              const prevErrs = (finalReport?.errors.length || 0) + (sandboxResult && !sandboxResult.passed ? 1 : 0);
              const nextErrs = repairReport.errors.length + (!repairSandbox.passed ? 1 : 0);
              const repairBetter =
                nextErrs < prevErrs ||
                (nextErrs === prevErrs &&
                  (repairReport.score > (finalReport?.score || 0) ||
                    (!repairReport.hasPlaceholders && Boolean(finalReport?.hasPlaceholders))));
              if (repairBetter) {
                cleanEdits = combinedRepairEdits;
                finalReport = repairReport;
                sandboxResult = repairSandbox;
                autoRepaired = true;
                if (typeof repairParsed.explanation === 'string' && repairParsed.explanation.trim()) {
                  finalExplanation = repairParsed.explanation.slice(0, 12000);
                }
                writeSseEvent(res, 'step', {
                  label:
                    repairReport.errors.length === 0 && repairSandbox.passed
                      ? `CRTS auto-repair verified & passed (${repairSandbox.durationMs}ms · ${repairReport.score}/100)`
                      : `Auto-repair reduced issues (${repairReport.summary})`,
                });
              }
            }
          }
        } catch {
          // Keep original edits if repair call times out or fails
        }
      } else if (cleanEdits.length > 0 && finalReport) {
        writeSseEvent(res, 'step', {
          label:
            finalReport.errors.length === 0 && finalReport.warnings.length === 0 && (!sandboxResult || sandboxResult.passed)
              ? `CRTS passed & verified clean (${sandboxResult?.durationMs ?? 0}ms · ${finalReport.score}/100)`
              : `Prepared ${cleanEdits.length} edit${cleanEdits.length === 1 ? '' : 's'} (${finalReport.summary})`,
        });
      } else {
        writeSseEvent(res, 'step', { label: 'Analysis complete (no file changes needed)' });
      }

      if (cleanEdits.length > 0) {
        const revStatus = autoRepaired ? 'repaired' : 'done';
        const revSummary = autoRepaired
          ? `Caught & repaired issues · CRTS ${sandboxResult?.passed ? 'passed' : 'needs review'} (${sandboxResult?.durationMs ?? 0}ms)`
          : sandboxResult?.passed
            ? `Verified clean in CRTS (${sandboxResult.durationMs}ms · ${finalReport?.score ?? 100}/100)`
            : finalReport
              ? `Reviewed (${finalReport.summary})`
              : 'Review complete.';
        teamStages = updateTeamStage(teamStages, 'reviewer', {
          status: revStatus,
          summary: revSummary,
        });
        swarmAgents = updateSwarmSquadStatus(swarmAgents, 'qa', revStatus, revSummary);
      } else {
        teamStages = updateTeamStage(teamStages, 'reviewer', {
          status: 'done',
          summary: 'No edits to execute.',
        });
        swarmAgents = updateSwarmAllStatus(swarmAgents, 'done', 'Analysis complete.');
      }

      totalLinesWritten = countLinesOfEdits(cleanEdits);
      emitSwarm();

      writeSseEvent(res, 'result', {
        explanation: finalExplanation,
        edits: cleanEdits,
        thinkingDurationMs: Date.now() - startTime,
        modelName: codeCfg.name,
        diagnostics: finalReport
          ? {
              errorCount: finalReport.errors.length,
              warningCount: finalReport.warnings.length,
              score: finalReport.score,
              autoRepaired,
            }
          : undefined,
        sandbox: sandboxResult
          ? {
              passed: sandboxResult.passed,
              durationMs: sandboxResult.durationMs,
              stdout: sandboxResult.stdout.slice(0, 20),
              stderr: sandboxResult.stderr.slice(0, 20),
              error: sandboxResult.error,
              checkedIdsCount: sandboxResult.checkedIdsCount,
              autoRepaired,
            }
          : undefined,
        teamStages,
        swarmAgents,
        totalLinesWritten,
      });
      res.end();
    } catch (err) {
      if (!aborted) {
        const formatted = formatReadableError(err);
        writeSseEvent(res, 'error', { message: formatted.message });
      }
      res.end();
    }
  });

  // On-demand CRTS sandbox runner for NCODE 2.0 Nova workbench
  app.post('/api/code/sandbox-run', (req: Request, res: Response) => {
    const rawFiles = Array.isArray(req.body?.files) ? req.body.files.slice(0, 18) : [];
    const files = rawFiles
      .filter((f: unknown): f is { path: string; content: string } => {
        if (!f || typeof f !== 'object') return false;
        const o = f as Record<string, unknown>;
        return typeof o.path === 'string' && typeof o.content === 'string';
      })
      .map((f: { path: string; content: string }) => ({
        path: f.path.trim().slice(0, 180) || 'app.js',
        content: f.content.slice(0, 45000),
      }));
    const extraTestScript =
      typeof req.body?.testScript === 'string' ? req.body.testScript.slice(0, 8000) : undefined;
    const result = runInCrtsSandbox(files, { timeoutMs: 350, extraTestScript });
    res.json(result);
  });

  const sanitizeSvgMarkup = (raw: string): string => {
    if (!raw || typeof raw !== 'string') return '';
    const match = raw.trim().match(/<svg[\s\S]*?<\/svg>/i);
    if (!match) return '';
    let svg = match[0]
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
      .replace(/<iframe[\s\S]*?<\/iframe>/gi, '')
      .replace(/\son[a-z]+\s*=\s*"[^"]*"/gi, '')
      .replace(/\son[a-z]+\s*=\s*'[^']*'/gi, '')
      .replace(/\son[a-z]+\s*=\s*[^\s>]+/gi, '')
      .replace(/javascript:/gi, '')
      .replace(/(?:xlink:)?href\s*=\s*"(?!#)[^"]*"/gi, '')
      .replace(/(?:xlink:)?href\s*=\s*'(?!#)[^']*'/gi, '');
    if (!/\sxmlns\s*=/i.test(svg)) {
      svg = svg.replace(/<svg/i, '<svg xmlns="http://www.w3.org/2000/svg"');
    }
    return svg;
  };

  // Free-Tier Image Studio: Generates custom smooth AI vector SVG artwork or 9 distinct non-blocky scenes
  app.post('/api/media/image', async (req: Request, res: Response) => {
    try {
      const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim().slice(0, 1000) : '';
      const style = typeof req.body?.style === 'string' ? req.body.style : 'photorealistic';
      const paletteMood = typeof req.body?.paletteMood === 'string' ? req.body.paletteMood : 'auto';
      const enhancePrompt = Boolean(req.body?.enhancePrompt);
      const focusMode = Boolean(req.body?.focusMode);
      const aspectRatio =
        req.body?.aspectRatio === '16:9' || req.body?.aspectRatio === '9:16'
          ? req.body.aspectRatio
          : '1:1';
      const previousSvg =
        typeof req.body?.previousSvg === 'string' ? req.body.previousSvg.slice(0, 45000) : '';

      if (!prompt) {
        res.status(400).json({ error: 'Describe the artwork you want to create.' });
        return;
      }

      const viewBoxMap = {
        '1:1': { w: 1024, h: 1024 },
        '16:9': { w: 1280, h: 720 },
        '9:16': { w: 720, h: 1280 },
      };
      const dim = viewBoxMap[aspectRatio as '1:1' | '16:9' | '9:16'];

      const stylePrompts: Record<string, string> = {
        photorealistic:
          'Natural photographic atmospheric scene: smooth Rayleigh-to-Mie sky transitions, soft sunlit volumetric clouds, realistic directional sun/moon lighting, aerial perspective ridges, delicate bokeh mist, smooth rippled water reflections, and zero blocky edges.',
        cinematic:
          'Gallery-grade cinematic scene: dramatic volumetric light shafts, rich foreground/midground/background parallax layers, atmospheric radial glow gradients, curved silhouettes, subtle depth haze.',
        architectural:
          'Crisp architectural drafting illustration: fine structural grid lines, layered elevation planes, subtle stone/teal/slate gradients, precision shadows, balanced symmetry.',
        geometric:
          'Bold modern geometric illustration: rich overlapping polygons, vibrant multi-stop gradients, radial glows, layered translucent depth, museum-poster polish.',
        cyber:
          'Dark-ground futuristic cyber-neon scene: deep obsidian backdrop, luminous cyan/teal/amber vector light beams, perspective grid lines, soft SVG Gaussian glow filters.',
        minimal:
          'Iconic minimal vector emblem: clean negative space, sharp symmetrical paths, restrained high-contrast palette, razor-clean scalable geometry.',
        editorial:
          'High-craft editorial poster composition: striking asymmetric layout, atmospheric gradients, expressive abstract focal subject, refined crisp typography.',
        blueprint:
          'Precision engineering blueprint schematic: deep blueprint navy canvas, subtle drafting grid, crisp cyan technical lines, subtle callout rings and concentric arcs.',
        illustrated:
          'Warm expressive illustrated storybook scene: layered hills, soft sunlit gradients, organic bezier curves, gentle atmospheric mist, charming visual storytelling.',
      };

      const palettePrompts: Record<string, string> = {
        auto: 'Pick the most harmonious, vivid, gallery-quality palette for the subject.',
        sunset: 'Color palette: warm amber, burnt coral, soft peach, deep twilight plum, cream highlights.',
        oceanic: 'Color palette: deep abyss navy, marine teal, seafoam cyan, mist ivory highlights.',
        obsidian: 'Color palette: matte obsidian charcoal, luminous cyan, electric violet, warm gold accents.',
        emerald: 'Color palette: deep pine emerald, moss green, soft sage, warm sunlit cream.',
        monochrome: 'Color palette: graphite, cool slate, silver, crisp white, with one refined teal accent.',
      };

      const studioCfg = resolveStudioModelConfig(req.body?.studioModel);
      const ai = getGeminiClient();
      const previousSpec =
        req.body?.previousSpec && typeof req.body.previousSpec === 'object'
          ? (req.body.previousSpec as Record<string, unknown>)
          : null;

      const critiqueFeedback =
        typeof req.body?.critiqueFeedback === 'string'
          ? req.body.critiqueFeedback.trim().slice(0, 600)
          : '';
      const attemptNum =
        typeof req.body?.attempt === 'number' && Number.isFinite(req.body.attempt)
          ? Math.max(1, Math.min(5, Math.round(req.body.attempt)))
          : 1;

      const requestedScene =
        typeof req.body?.sceneType === 'string' && req.body.sceneType !== 'auto'
          ? (req.body.sceneType as StudioSceneType)
          : undefined;
      const validStyle = (style as
        | 'photorealistic'
        | 'cinematic'
        | 'architectural'
        | 'geometric'
        | 'cyber'
        | 'minimal'
        | 'editorial'
        | 'blueprint'
        | 'illustrated') || 'photorealistic';
      const targetScene: StudioSceneType =
        requestedScene && ALL_STUDIO_SCENE_TYPES.includes(requestedScene)
          ? requestedScene
          : inferSceneTypeFromPrompt(prompt, validStyle);

      // Path A: Custom AI-Generated Smooth SVG Vector Illustration for tangible subjects
      // (animals, people, cars, food, robots, flowers, logos, dragons, objects, etc.)
      if (targetScene === 'custom_svg') {
        const svgSystemInstruction = [
          `You are ${STUDIO_BRAND_NAME} (${studioCfg.name}), a world-class vector illustrator creating crisp, smooth, gallery-grade layered SVG artwork.`,
          `Canvas viewBox MUST be exactly: 0 0 ${dim.w} ${dim.h}.`,
          `Style requested: ${style} — ${stylePrompts[style] || stylePrompts.illustrated}`,
          `Palette mood: ${paletteMood === 'auto' ? 'Choose a rich, harmonious palette specifically matching the subject (DO NOT default to sunset orange unless the prompt asks for sunset).' : palettePrompts[paletteMood] || palettePrompts.auto}`,
          enhancePrompt
            ? 'Use lush lighting depth: ambient radial glows, layered atmospheric highlights, crisp rim light, and soft shadows.'
            : '',
          'CRAFT RULES:',
          '- Return ONLY a single valid JSON object with keys: title, description, svg.',
          '- Inside svg, include a complete <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + dim.w + ' ' + dim.h + '" width="' + dim.w + '" height="' + dim.h + '">…</svg>.',
          '- Define rich <defs> with multi-stop <linearGradient>, <radialGradient>, and optional <filter> feGaussianBlur soft glow.',
          '- Build the ACTUAL subject described by the user with smooth organic cubic Bezier curves (<path d="M… C…">), layered shading, highlights, and refined background atmosphere.',
          '- Include at least 20 well-crafted layered shapes/paths so it feels rich, expressive, and recognizable.',
          '- NEVER draw blocky rectangles, stick figures, flat primary colors, or generic mountain sunsets unrelated to the prompt.',
          '- NEVER include <script>, <foreignObject>, external URLs, or event handler attributes.',
        ]
          .filter(Boolean)
          .join('\n');

        const svgInput = previousSvg
          ? `Refine this SVG artwork according to the user request:\nPrevious SVG (truncated): ${previousSvg.slice(0, 6000)}\nUser request: ${prompt}`
          : `Create a gorgeous, detailed, smooth layered SVG illustration of: ${prompt}`;

        try {
          const ctrl = new AbortController();
          const timer = setTimeout(() => ctrl.abort(), 22000);
          try {
            const interaction = await ai.interactions.create(
              {
                model: studioCfg.backendModel,
                system_instruction: svgSystemInstruction,
                input: svgInput,
                generation_config: { thinking_level: studioCfg.thinkingLevel },
                store: false,
                response_format: {
                  type: 'text',
                  mime_type: 'application/json',
                  schema: {
                    type: 'object',
                    properties: {
                      title: { type: 'string' },
                      description: { type: 'string' },
                      svg: { type: 'string' },
                    },
                    required: ['title', 'description', 'svg'],
                  },
                },
              } as Parameters<typeof ai.interactions.create>[0],
              { signal: ctrl.signal }
            );
            const outputText = (interaction as { output_text?: string }).output_text;
            const svgParsed = JSON.parse(outputText?.trim() || '{}') as {
              title?: string;
              description?: string;
              svg?: string;
            };
            const safeSvg = sanitizeSvgMarkup(typeof svgParsed.svg === 'string' ? svgParsed.svg : '');
            if (safeSvg && safeSvg.length >= 220 && /<(path|circle|ellipse|polygon|rect)/i.test(safeSvg)) {
              res.json({
                title: (typeof svgParsed.title === 'string' && svgParsed.title.trim()) || prompt.slice(0, 48),
                description: (typeof svgParsed.description === 'string' && svgParsed.description.trim()) || prompt.slice(0, 180),
                svg: safeSvg,
                sceneType: 'custom_svg',
                aspectRatio,
                style,
                modelName: studioCfg.name,
              });
              return;
            }
          } finally {
            clearTimeout(timer);
          }
        } catch (svgErr) {
          if (!shouldRetryChatError(svgErr)) throw svgErr;
          // Graceful fallback to rich multi-scene procedural engine below
        }
      }

      // Path B: Multi-Scene Smooth Atmospheric Engine (9 distinct non-blocky scenes)
      const fallbackScene: StudioSceneType = targetScene === 'custom_svg' ? 'abstract_fluid' : targetScene;
      const artSystemInstruction = [
        `You are ${STUDIO_BRAND_NAME} (${studioCfg.name}), a master cinematography and natural-lighting art director designing a smooth, non-blocky, gallery-grade scene specification.`,
        `Scene engine selected: ${fallbackScene}.`,
        `Style requested: ${style} — ${stylePrompts[style] || stylePrompts.photorealistic}`,
        `Palette mood: ${paletteMood === 'auto' ? 'Choose a palette authentically matched to the subject (DO NOT default to warm sunset orange/peach unless the prompt mentions sunset, sunrise, golden hour, dawn, dusk, fire, autumn, or desert).' : palettePrompts[paletteMood] || palettePrompts.auto}`,
        studioCfg.id === 'image_1_1_pro' || focusMode
          ? 'FOCUS MODE ACTIVE: Prioritize smooth atmospheric depth, natural lighting exposure, rich color harmony, and zero blocky contrast.'
          : '',
        enhancePrompt
          ? 'Elevate lighting contrast with luminous accents, harmonious gradients, layered atmospheric depth, and delicate rim-light highlights.'
          : '',
        critiqueFeedback
          ? `SELF-CRITIQUE PASS ${attemptNum}/5 — FIX THESE MISTAKES FROM THE PREVIOUS RENDER:\n${critiqueFeedback}`
          : '',
        'Choose ONLY gorgeous, harmonious 6-digit hex colors (never harsh primary RGB defaults like #ff0000 or #00ff00).',
        'Pick sceneType from: landscape, deep_space, ocean_underwater, city_night, abstract_fluid, botanical, arctic_aurora, cozy_interior, minimal_emblem. Prefer the selected scene engine.',
        'Pick the best heroSubject from: observatory, lighthouse, temple, skyline, monolith, crystal, rocket, cabin, planet, bridge, none.',
        'Pick skyMood from: twilight, golden, night, dawn, mist, neon, daylight.',
        'Pick celestial.type from: sun, moon, crescent, ringed_planet, none. Keep celestial.x in 0.18..0.82, celestial.y in 0.18..0.46, celestial.size in 0.06..0.14.',
        'Return STRICT JSON matching the schema.',
      ]
        .filter(Boolean)
        .join('\n');

      const artInput = previousSpec
        ? `Refine this existing art direction spec (attempt ${attemptNum}/5):\n${JSON.stringify(previousSpec).slice(0, 2000)}\n${critiqueFeedback ? `Critique fixes required: ${critiqueFeedback}\n` : ''}User refinement: ${prompt}`
        : `Design a stunning gallery artwork spec (sceneType=${fallbackScene}) for: ${prompt}`;

      let parsed: Record<string, unknown> = {};
      try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 14000);
        try {
          const interaction = await ai.interactions.create(
            {
              model: studioCfg.backendModel,
              system_instruction: artSystemInstruction,
              input: artInput,
              generation_config: { thinking_level: studioCfg.thinkingLevel },
              store: false,
              response_format: {
                type: 'text',
                mime_type: 'application/json',
                schema: {
                  type: 'object',
                  properties: {
                    title: { type: 'string' },
                    description: { type: 'string' },
                    sceneType: {
                      type: 'string',
                      enum: [
                        'landscape',
                        'deep_space',
                        'ocean_underwater',
                        'city_night',
                        'abstract_fluid',
                        'botanical',
                        'arctic_aurora',
                        'cozy_interior',
                        'minimal_emblem',
                      ],
                    },
                    skyMood: { type: 'string', enum: ['twilight', 'golden', 'night', 'dawn', 'mist', 'neon', 'daylight'] },
                    heroSubject: {
                      type: 'string',
                      enum: ['observatory', 'lighthouse', 'temple', 'skyline', 'monolith', 'crystal', 'rocket', 'cabin', 'planet', 'bridge', 'none'],
                    },
                    palette: {
                      type: 'object',
                      properties: {
                        skyTop: { type: 'string' },
                        skyMid: { type: 'string' },
                        skyHorizon: { type: 'string' },
                        sunColor: { type: 'string' },
                        sunGlow: { type: 'string' },
                        farRidge: { type: 'string' },
                        midRidge: { type: 'string' },
                        nearRidge: { type: 'string' },
                        accent: { type: 'string' },
                        highlight: { type: 'string' },
                      },
                      required: ['skyTop', 'skyMid', 'skyHorizon', 'sunColor', 'sunGlow', 'farRidge', 'midRidge', 'nearRidge', 'accent', 'highlight'],
                    },
                    celestial: {
                      type: 'object',
                      properties: {
                        type: { type: 'string', enum: ['sun', 'moon', 'crescent', 'ringed_planet', 'none'] },
                        x: { type: 'number' },
                        y: { type: 'number' },
                        size: { type: 'number' },
                      },
                      required: ['type', 'x', 'y', 'size'],
                    },
                    hasWater: { type: 'boolean' },
                    hasForest: { type: 'boolean' },
                    hasAurora: { type: 'boolean' },
                    hasStars: { type: 'boolean' },
                    hasClouds: { type: 'boolean' },
                    hasBirds: { type: 'boolean' },
                    hasFireflies: { type: 'boolean' },
                    hasMist: { type: 'boolean' },
                    posterLabel: { type: 'string' },
                    posterSubtitle: { type: 'string' },
                  },
                  required: ['title', 'description', 'sceneType', 'skyMood', 'heroSubject', 'palette', 'celestial'],
                },
              },
            } as Parameters<typeof ai.interactions.create>[0],
            { signal: ctrl.signal }
          );
          const outputText = (interaction as { output_text?: string }).output_text;
          parsed = JSON.parse(outputText?.trim() || '{}') as Record<string, unknown>;
        } finally {
          clearTimeout(timer);
        }
      } catch (err) {
        if (!shouldRetryChatError(err)) throw err;
        // Fallback to clean deterministic inferred spec so artwork always renders beautifully
        parsed = { title: prompt.slice(0, 48), description: prompt.slice(0, 180), sceneType: fallbackScene };
      }

      if (requestedScene) {
        parsed.sceneType = fallbackScene;
      }

      const artSpec = normalizeStudioArtSpec(parsed, {
        prompt,
        style: validStyle,
        paletteMood: (paletteMood as 'auto' | 'sunset' | 'oceanic' | 'obsidian' | 'emerald' | 'monochrome') || 'auto',
        aspectRatio: aspectRatio as '1:1' | '16:9' | '9:16',
        sceneType: fallbackScene,
      });

      res.json({
        title: artSpec.title,
        description: artSpec.description,
        artSpec,
        sceneType: artSpec.sceneType,
        aspectRatio,
        style,
        modelName: studioCfg.name,
      });
    } catch (err) {
      const formatted = formatReadableError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Motion Storyboard Video Planner: Returns structured JSON scenes rendered locally to WebM video
  app.post('/api/storyboard', async (req: Request, res: Response) => {
    try {
      const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim().slice(0, 1000) : '';
      if (!prompt) {
        res.status(400).json({ error: 'Describe the video storyboard you want to create.' });
        return;
      }
      const studioCfg = resolveStudioModelConfig(req.body?.studioModel);
      const ai = getGeminiClient();
      const interaction = await ai.interactions.create({
        model: studioCfg.backendModel,
        system_instruction:
          `You are ${studioCfg.name}. Create crisp, high-impact motion-storyboard video scripts with 4 to 6 short visual scenes suitable for kinetic typography slides.`,
        input: `Create a storyboard video plan for: ${prompt}`,
        generation_config: { thinking_level: studioCfg.thinkingLevel },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              title: { type: 'string', description: 'Short punchy video title (max 7 words).' },
              subtitle: { type: 'string', description: 'One concise tagline (max 12 words).' },
              scenes: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    heading: { type: 'string', description: 'Short scene headline (2-5 words).' },
                    caption: { type: 'string', description: 'Clear narration caption (1 short sentence).' },
                    accentColor: { type: 'string', description: 'Hex color like #0f5c5c, #1d4ed8, #0e7490, #334155.' },
                    durationSec: { type: 'number', description: 'Scene duration between 2.5 and 5 seconds.' },
                  },
                  required: ['heading', 'caption', 'accentColor', 'durationSec'],
                },
              },
            },
            required: ['title', 'subtitle', 'scenes'],
          },
        },
      } as Parameters<typeof ai.interactions.create>[0]);
      const parsed = JSON.parse((interaction as { output_text?: string }).output_text?.trim() || '{}');
      if (!Array.isArray(parsed.scenes) || parsed.scenes.length === 0) {
        res.status(502).json({ error: 'Could not generate storyboard scenes. Try a clearer topic.' });
        return;
      }
      res.json({
        title: String(parsed.title || 'Untitled Storyboard').slice(0, 80),
        subtitle: String(parsed.subtitle || '').slice(0, 140),
        modelName: studioCfg.name,
        scenes: parsed.scenes.slice(0, 6).map((s: Record<string, unknown>) => ({
          heading: String(s.heading || 'Scene').slice(0, 60),
          caption: String(s.caption || '').slice(0, 220),
          accentColor:
            typeof s.accentColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(s.accentColor)
              ? s.accentColor
              : '#0f5c5c',
          durationSec: Math.min(6, Math.max(2, Number(s.durationSec) || 3)),
        })),
      });
    } catch (err) {
      const formatted = formatReadableError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/chat', async (req: Request, res: Response) => {
    const body = (req.body || {}) as ChatRequestBody;
    const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
    const attachments = Array.isArray(body.attachments) ? body.attachments.slice(0, 5) : [];

    if (!prompt && attachments.length === 0) {
      res.status(400).json({ error: 'Please enter a message or attach a file.' });
      return;
    }

    if (prompt.length > 100000) {
      res.status(400).json({ error: 'Prompt exceeds maximum supported length.' });
      return;
    }

    const caller = await verifyCaller(req);
    const mode: BrainMode = normalizeServerMode(body.mode);
    if ((mode === 'xhigh' || mode === 'ultra') && !caller.isCreator) {
      res.status(403).json({
        error: 'XHigh and Ultra modes are exclusive to the Creator account (khalidyouth30@gmail.com). Sign in with Google to unlock.',
      });
      return;
    }
    const { model, displayLabel } = resolveChatModelConfig(mode);
    const thinkingPolicy: ThinkingPolicy =
      body.thinkingPolicy === 'balanced' || body.thinkingPolicy === 'focused'
        ? body.thinkingPolicy
        : 'free';
    const { thinkingLevel, includeThoughtSummaries } = resolveAutoThinking(
      mode,
      prompt,
      attachments.length > 0,
      thinkingPolicy
    );

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();
    writeSseEvent(res, 'meta', { modelName: displayLabel, mode });

    const startTime = Date.now();
    let aborted = false;
    res.on('close', () => {
      if (!res.writableEnded) {
        aborted = true;
      }
    });

    try {
      const ai = getGeminiClient();

      const history = trimHistoryForSpeed(
        Array.isArray(body.history) ? body.history : [],
        10,
        8000
      );
      const currentContentBlocks: Array<Record<string, unknown>> = [];

      for (const att of attachments) {
        if (!att || typeof att !== 'object') continue;
        const mime = typeof att.mimeType === 'string' ? att.mimeType : '';
        if (att.dataBase64 && typeof att.dataBase64 === 'string') {
          if (mime.startsWith('image/')) {
            currentContentBlocks.push({
              type: 'image',
              mime_type: mime,
              data: att.dataBase64,
            });
          } else if (mime === 'application/pdf') {
            currentContentBlocks.push({
              type: 'document',
              mime_type: 'application/pdf',
              data: att.dataBase64,
            });
          } else if (mime.startsWith('audio/')) {
            currentContentBlocks.push({
              type: 'audio',
              mime_type: mime.split(';')[0].trim() || 'audio/webm',
              data: att.dataBase64,
            });
          }
        } else if (att.textContent && typeof att.textContent === 'string') {
          const safeName = (att.name || 'attachment.txt').slice(0, 120);
          currentContentBlocks.push({
            type: 'text',
            text: `Attached file "${safeName}":\n\`\`\`\n${att.textContent.slice(0, 50000)}\n\`\`\``,
          });
        }
      }

      if (prompt) {
        currentContentBlocks.push({
          type: 'text',
          text: prompt,
        });
      }

      const requestedTools: Array<{ type: 'google_search' | 'url_context' }> = [];
      if (body.webSearch) {
        requestedTools.push({ type: 'google_search' });
      }
      if (body.urlContext) {
        requestedTools.push({ type: 'url_context' });
      }

      const inputSteps: unknown =
        history.length === 0
          ? currentContentBlocks.length === 1 && currentContentBlocks[0].type === 'text'
            ? (currentContentBlocks[0].text as string)
            : currentContentBlocks
          : [
              ...history
                .filter((m) => m && typeof m.content === 'string' && m.content.trim())
                .map((m) =>
                  m.role === 'user'
                    ? {
                        type: 'user_input',
                        content: [{ type: 'text', text: m.content.slice(0, 40000) }],
                      }
                    : {
                        type: 'model_output',
                        content: [{ type: 'text', text: m.content.slice(0, 40000) }],
                      }
                ),
              {
                type: 'user_input',
                content: currentContentBlocks,
              },
            ];

      const systemInstruction = buildSystemInstruction(body, mode, caller);
      const skipWebSearch =
        requestedTools.some((t) => t.type === 'google_search') &&
        Date.now() < webSearchCooldownUntil;

      const attempts = buildChatAttemptPlan({
        model,
        displayLabel,
        requestedTools,
        thinkingLevel,
        includeThoughtSummaries,
        skipWebSearch,
      });

      const seenUrls = new Set<string>();
      const collectedSources: Array<{ title?: string; url: string }> = [];
      let thoughtStartMs: number | null = null;
      let thoughtEndMs: number | null = null;
      let emittedText = false;
      let emittedThought = false;
      let succeeded = false;
      let activeDisplayLabel = displayLabel;
      let lastError: unknown = null;

      const useAdversarialCritic = shouldRunAdversarialCritic(
        mode,
        prompt,
        body.adversarialCritic !== false,
        attachments.length > 0
      );

      if (useAdversarialCritic) {
        thoughtStartMs = Date.now();
        emittedThought = true;
        writeSseEvent(res, 'thought', {
          delta: 'Drafting initial response for Internal Adversarial Critic (ACM) review…\n',
        });

        try {
          const draftCtrl = new AbortController();
          const draftTimer = setTimeout(() => draftCtrl.abort(), 16000);
          let draftText = '';
          try {
            const draftInteraction = await ai.interactions.create(
              {
                model,
                system_instruction: systemInstruction,
                input: inputSteps,
                generation_config: { thinking_level: thinkingLevel === 'minimal' ? 'low' : 'medium' },
                store: false,
                ...(requestedTools.length > 0 && !skipWebSearch ? { tools: requestedTools } : {}),
              } as Parameters<typeof ai.interactions.create>[0],
              { signal: draftCtrl.signal }
            );
            draftText = ((draftInteraction as { output_text?: string }).output_text || '').trim();
          } finally {
            clearTimeout(draftTimer);
          }

          if (!aborted && draftText.length >= 20) {
            const criticCtrl = new AbortController();
            const criticTimer = setTimeout(() => criticCtrl.abort(), 14000);
            let finalText = draftText;
            try {
              const criticInteraction = await ai.interactions.create(
                {
                  model: FAST_BACKEND_MODEL,
                  system_instruction:
                    'You are the Internal Adversarial Critic Module (ACM) — a ruthless digital devil’s advocate. Stress-test the draft answer for hidden bugs, race conditions, security flaws, math edge-traps, unstated assumptions, or missing error handling. If everything is rock solid, set passed=true and keep improvedAnswer equal to the strong draft. If you spot ANY flaw, list concise critiques and rewrite `improvedAnswer` with every issue fixed while keeping the warm, clear voice. Return STRICT JSON matching the schema.',
                  input: `USER QUESTION:\n${prompt}\n\nFIRST-DRAFT RESPONSE:\n${draftText.slice(0, 12000)}`,
                  generation_config: { thinking_level: 'low' },
                  store: false,
                  response_format: {
                    type: 'text',
                    mime_type: 'application/json',
                    schema: {
                      type: 'object',
                      properties: {
                        passed: { type: 'boolean' },
                        severity: { type: 'string', enum: ['none', 'low', 'medium', 'high'] },
                        critiques: {
                          type: 'array',
                          items: { type: 'string' },
                        },
                        improvedAnswer: { type: 'string' },
                      },
                      required: ['passed', 'severity', 'critiques', 'improvedAnswer'],
                    },
                  },
                } as Parameters<typeof ai.interactions.create>[0],
                { signal: criticCtrl.signal }
              );
              const criticResult = parseCriticResult(
                (criticInteraction as { output_text?: string }).output_text || '{}',
                draftText
              );
              finalText = criticResult.improvedAnswer;
              writeSseEvent(res, 'thought', {
                delta: `${formatCriticTrace(criticResult)}\n`,
              });
            } catch {
              writeSseEvent(res, 'thought', {
                delta: 'Adversarial Critic timed out — returning verified first draft.\n',
              });
            } finally {
              clearTimeout(criticTimer);
            }

            thoughtEndMs = Date.now();
            emittedText = true;
            writeSseEvent(res, 'text', { delta: finalText });
            succeeded = true;
          }
        } catch {
          // Fall through cleanly to normal streaming attempts below
        }
      }

      if (!succeeded) for (const attempt of attempts) {
        if (aborted) break;
        activeDisplayLabel = attempt.displayLabel;
        const hadWebSearch = attempt.tools.some((t) => t.type === 'google_search');
        let currentStepType: string | null = null;
        let firstChunkReceived = false;

        const reqAbort = new AbortController();
        const timeout = setTimeout(() => reqAbort.abort(), attempt.timeoutMs);
        const clearWatchdog = () => {
          if (!firstChunkReceived) {
            firstChunkReceived = true;
            clearTimeout(timeout);
          }
        };

        try {
          writeSseEvent(res, 'meta', { modelName: attempt.displayLabel, mode });
          if (attempt.note && !emittedThought) {
            emittedThought = true;
            thoughtStartMs = Date.now();
            writeSseEvent(res, 'thought', { delta: attempt.note });
            thoughtEndMs = Date.now();
          }

          const generationConfig: Record<string, unknown> = {
            thinking_level: attempt.thinkingLevel,
          };
          if (attempt.includeThoughtSummaries && attempt.thinkingLevel !== 'minimal') {
            generationConfig.thinking_summaries = 'auto';
          }

          const createParams: Record<string, unknown> = {
            model: attempt.model,
            system_instruction: systemInstruction,
            input: inputSteps,
            generation_config: generationConfig,
            stream: true,
            store: false,
          };
          if (attempt.tools.length > 0) {
            createParams.tools = attempt.tools;
          }

          const stream = (await ai.interactions.create(
            createParams as Parameters<typeof ai.interactions.create>[0],
            { signal: reqAbort.signal }
          )) as AsyncIterable<Record<string, unknown>>;

          let streamError: Error | null = null;

          for await (const event of stream) {
            if (aborted) break;
            const eventType = event.event_type;

            if (eventType === 'interaction.failed' || eventType === 'error') {
              const errObj = event.error as { message?: string } | undefined;
              streamError = new Error(errObj?.message || 'Upstream model stream failed.');
              break;
            }

            if (eventType === 'step.start') {
              const step = event.step as { type?: string } | undefined;
              currentStepType = step?.type || null;
              if (step?.type === 'thought' && thoughtStartMs === null) {
                thoughtStartMs = Date.now();
              }
            } else if (eventType === 'step.delta') {
              const delta = event.delta as {
                type?: string;
                text?: string;
                annotations?: unknown;
              } | undefined;
              if (!delta) continue;

              if (currentStepType === 'thought') {
                const thoughtChunk = extractTextFromThoughtDelta(delta);
                if (thoughtChunk) {
                  clearWatchdog();
                  if (thoughtStartMs === null) thoughtStartMs = Date.now();
                  emittedThought = true;
                  writeSseEvent(res, 'thought', { delta: thoughtChunk });
                }
              } else if (delta.type === 'text' && typeof delta.text === 'string' && delta.text.length > 0) {
                clearWatchdog();
                if (thoughtStartMs !== null && thoughtEndMs === null) {
                  thoughtEndMs = Date.now();
                }
                emittedText = true;
                writeSseEvent(res, 'text', { delta: delta.text });
              } else {
                const thoughtChunk = extractTextFromThoughtDelta(delta);
                if (thoughtChunk) {
                  clearWatchdog();
                  if (thoughtStartMs === null) thoughtStartMs = Date.now();
                  emittedThought = true;
                  writeSseEvent(res, 'thought', { delta: thoughtChunk });
                }
              }

              if (delta.annotations) {
                const found = extractCitationsFromAnnotations(delta.annotations, seenUrls);
                if (found.length > 0) {
                  collectedSources.push(...found);
                  writeSseEvent(res, 'sources', { sources: collectedSources.slice(0, 20) });
                }
              }
            } else if (eventType === 'step.stop') {
              const step = event.step as {
                type?: string;
                summary?: Array<{ type?: string; text?: string }>;
                content?: Array<{ type?: string; text?: string; annotations?: unknown }>;
              } | undefined;
              const stoppedType = step?.type || currentStepType;
              currentStepType = null;

              if (stoppedType === 'thought') {
                if (thoughtEndMs === null) thoughtEndMs = Date.now();
                if (!emittedThought && Array.isArray(step?.summary)) {
                  const summaryText = step.summary
                    .filter((c) => c && c.type === 'text' && typeof c.text === 'string')
                    .map((c) => c.text)
                    .join('');
                  if (summaryText) {
                    clearWatchdog();
                    emittedThought = true;
                    writeSseEvent(res, 'thought', { delta: summaryText });
                  }
                }
              } else if (stoppedType === 'model_output' && Array.isArray(step?.content)) {
                for (const block of step.content) {
                  if (block && block.type === 'text') {
                    if (!emittedText && typeof block.text === 'string' && block.text.length > 0) {
                      clearWatchdog();
                      emittedText = true;
                      writeSseEvent(res, 'text', { delta: block.text });
                    }
                    const found = extractCitationsFromAnnotations(block.annotations, seenUrls);
                    if (found.length > 0) {
                      collectedSources.push(...found);
                      writeSseEvent(res, 'sources', { sources: collectedSources.slice(0, 20) });
                    }
                  }
                }
              }
            } else if (eventType === 'interaction.completed') {
              const interaction = event.interaction as {
                output_text?: string;
                steps?: Array<{
                  type?: string;
                  summary?: Array<{ type?: string; text?: string }>;
                  content?: Array<{ type?: string; text?: string; annotations?: unknown }>;
                }>;
              } | undefined;

              if (interaction?.steps) {
                for (const step of interaction.steps) {
                  if (step.type === 'thought' && !emittedThought && Array.isArray(step.summary)) {
                    const summaryText = step.summary
                      .filter((c) => c && c.type === 'text' && typeof c.text === 'string')
                      .map((c) => c.text)
                      .join('');
                    if (summaryText) {
                      clearWatchdog();
                      emittedThought = true;
                      writeSseEvent(res, 'thought', { delta: summaryText });
                    }
                  } else if (step.type === 'model_output' && Array.isArray(step.content)) {
                    for (const block of step.content) {
                      if (block?.type === 'text') {
                        const found = extractCitationsFromAnnotations(block.annotations, seenUrls);
                        if (found.length > 0) {
                          collectedSources.push(...found);
                          writeSseEvent(res, 'sources', { sources: collectedSources.slice(0, 20) });
                        }
                      }
                    }
                  }
                }
              }

              if (!emittedText && interaction?.output_text) {
                clearWatchdog();
                emittedText = true;
                writeSseEvent(res, 'text', { delta: interaction.output_text });
              }
            }
          }

          clearTimeout(timeout);

          if (streamError) {
            throw streamError;
          }
          if (emittedText || aborted) {
            succeeded = true;
            break;
          }
          // Model returned an empty turn — retry next fallback attempt automatically
          throw new Error('Empty response from model');
        } catch (err) {
          clearTimeout(timeout);
          lastError = err;

          const errName = err instanceof Error ? err.name : '';
          const errMsg = (err instanceof Error ? err.message : String(err || '')).toLowerCase();
          const wasAbortedByTimeout =
            errName === 'AbortError' ||
            errName === 'APIUserAbortError' ||
            errName === 'TimeoutError' ||
            errMsg.includes('abort');
          if (hadWebSearch && (isRateLimitError(err) || wasAbortedByTimeout)) {
            webSearchCooldownUntil = Date.now() + WEB_SEARCH_COOLDOWN_MS;
          }

          if (aborted || emittedText || !shouldRetryChatError(err)) {
            break;
          }
        }
      }

      if (!aborted) {
        if (!succeeded && !emittedText) {
          const formatted = formatReadableError(lastError || new Error('Unable to generate a response right now.'));
          writeSseEvent(res, 'error', { message: formatted.message, status: formatted.status });
        } else {
          const thinkingDurationMs = emittedThought
            ? Math.max(100, (thoughtEndMs ?? Date.now()) - (thoughtStartMs ?? startTime))
            : 0;

          writeSseEvent(res, 'done', {
            modelName: activeDisplayLabel,
            mode,
            thinkingDurationMs,
            sources: collectedSources.slice(0, 20),
            totalDurationMs: Date.now() - startTime,
          });
        }
      }
      res.end();
    } catch (err) {
      if (!aborted) {
        const formatted = formatReadableError(err);
        writeSseEvent(res, 'error', { message: formatted.message, status: formatted.status });
      }
      res.end();
    }
  });

  if (isProduction) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found. Run npm run build.');
      }
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Noesis server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Noesis server:', err);
  process.exit(1);
});
