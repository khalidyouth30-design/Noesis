import type {
  AttachmentPayload,
  BrainMode,
  CodeFileEdit,
  CodeModelId,
  CreativityLevel,
  DirectnessLevel,
  ImageAspectRatio,
  ImagePaletteMood,
  ImageStyle,
  MemoryCategory,
  MemoryItem,
  ProjectFile,
  ResponseLength,
  ResponseTone,
  SourceCitation,
  StoryboardPlan,
  StudioModelId,
  ThinkingPolicy,
  TtsVoice,
  WarmthLevel,
} from '../types';
import type { SwarmAgentNode, TeamAgentStage } from '../utils/multiAgentTeam';
export type { TeamAgentStage };

function authHeaders(idToken?: string): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (idToken) headers.Authorization = `Bearer ${idToken}`;
  return headers;
}

export interface StreamChatParams {
  prompt: string;
  mode: BrainMode;
  webSearch: boolean;
  urlContext: boolean;
  tone: ResponseTone;
  directness: DirectnessLevel;
  responseLength: ResponseLength;
  warmth: WarmthLevel;
  thinkingPolicy: ThinkingPolicy;
  creativityLevel: CreativityLevel;
  memories?: Array<{ content: string; category?: MemoryCategory }>;
  episodicContext?: string;
  adversarialCritic?: boolean;
  vaultFiles?: Array<{ name: string; kind: string; textContent?: string; note?: string }>;
  selfAwarenessSummary?: string;
  aboutUser: string;
  responseInstructions: string;
  displayName: string;
  idToken?: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  attachments: AttachmentPayload[];
  signal?: AbortSignal;
  onMeta?: (meta: { modelName: string; mode: BrainMode }) => void;
  onThought?: (delta: string) => void;
  onText?: (delta: string) => void;
  onSources?: (sources: SourceCitation[]) => void;
  onDone?: (payload: {
    modelName: string;
    mode: BrainMode;
    thinkingDurationMs: number;
    sources: SourceCitation[];
    totalDurationMs: number;
  }) => void;
  onError?: (message: string) => void;
}

async function consumeSseStream(
  response: Response,
  fallbackMode: BrainMode,
  handlers: {
    onMeta?: (meta: { modelName: string; mode: BrainMode }) => void;
    onThought?: (delta: string) => void;
    onText?: (delta: string) => void;
    onSources?: (sources: SourceCitation[]) => void;
    onStep?: (label: string) => void;
    onSwarm?: (payload: {
      agents: SwarmAgentNode[];
      totalLines: number;
      activeSquad?: string;
    }) => void;
    onResult?: (payload: {
      explanation: string;
      edits: CodeFileEdit[];
      thinkingDurationMs: number;
      modelName: string;
      diagnostics?: CodeDiagnosticsSummary;
      sandbox?: CrtsSandboxSummary;
      teamStages?: TeamAgentStage[];
      swarmAgents?: SwarmAgentNode[];
      totalLinesWritten?: number;
    }) => void;
    onDone?: (payload: {
      modelName: string;
      mode: BrainMode;
      thinkingDurationMs: number;
      sources: SourceCitation[];
      totalDurationMs: number;
    }) => void;
    onError?: (message: string) => void;
  }
): Promise<void> {
  if (!response.ok || !response.body) {
    let errorMessage = `Request failed (${response.status}).`;
    try {
      const json = (await response.json()) as { error?: string };
      if (json?.error) errorMessage = json.error;
    } catch {
      // ignore json parse failure
    }
    handlers.onError?.(errorMessage);
    return;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  const dispatchBlock = (block: string) => {
    const lines = block.split('\n');
    let eventName = 'message';
    const dataLines: string[] = [];

    for (const line of lines) {
      if (line.startsWith('event:')) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trim());
      }
    }

    if (dataLines.length === 0) return;
    const raw = dataLines.join('\n');
    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(raw) as Record<string, unknown>;
    } catch {
      return;
    }

    switch (eventName) {
      case 'meta':
        handlers.onMeta?.({
          modelName: String(parsed.modelName || '3.5 XP'),
          mode: (parsed.mode as BrainMode) || fallbackMode,
        });
        break;
      case 'step':
        if (typeof parsed.label === 'string') handlers.onStep?.(parsed.label);
        break;
      case 'swarm':
        if (Array.isArray(parsed.agents)) {
          handlers.onSwarm?.({
            agents: parsed.agents as SwarmAgentNode[],
            totalLines: Number(parsed.totalLines || 0),
            activeSquad: typeof parsed.activeSquad === 'string' ? parsed.activeSquad : undefined,
          });
        }
        break;
      case 'thought':
        if (typeof parsed.delta === 'string') handlers.onThought?.(parsed.delta);
        break;
      case 'text':
        if (typeof parsed.delta === 'string') handlers.onText?.(parsed.delta);
        break;
      case 'sources':
        if (Array.isArray(parsed.sources)) {
          handlers.onSources?.(parsed.sources as SourceCitation[]);
        }
        break;
      case 'result':
        handlers.onResult?.({
          explanation: String(parsed.explanation || ''),
          edits: Array.isArray(parsed.edits) ? (parsed.edits as CodeFileEdit[]) : [],
          thinkingDurationMs: Number(parsed.thinkingDurationMs || 0),
          modelName: String(parsed.modelName || 'NCODE 2.0 Nova'),
          diagnostics:
            parsed.diagnostics && typeof parsed.diagnostics === 'object'
              ? (parsed.diagnostics as CodeDiagnosticsSummary)
              : undefined,
          sandbox:
            parsed.sandbox && typeof parsed.sandbox === 'object'
              ? (parsed.sandbox as CrtsSandboxSummary)
              : undefined,
          teamStages: Array.isArray(parsed.teamStages)
            ? (parsed.teamStages as Array<{
                role: 'architect' | 'builder' | 'reviewer';
                title: string;
                status: 'pending' | 'active' | 'done' | 'repaired';
                summary: string;
              }>)
            : undefined,
          swarmAgents: Array.isArray(parsed.swarmAgents)
            ? (parsed.swarmAgents as SwarmAgentNode[])
            : undefined,
          totalLinesWritten:
            typeof parsed.totalLinesWritten === 'number'
              ? parsed.totalLinesWritten
              : undefined,
        });
        break;
      case 'done':
        handlers.onDone?.({
          modelName: String(parsed.modelName || '3.5 XP'),
          mode: (parsed.mode as BrainMode) || fallbackMode,
          thinkingDurationMs: Number(parsed.thinkingDurationMs || 0),
          sources: Array.isArray(parsed.sources) ? (parsed.sources as SourceCitation[]) : [],
          totalDurationMs: Number(parsed.totalDurationMs || 0),
        });
        break;
      case 'error':
        handlers.onError?.(String(parsed.message || 'Unable to generate a response.'));
        break;
      default:
        break;
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    let sepIndex = buffer.indexOf('\n\n');
    while (sepIndex !== -1) {
      const block = buffer.slice(0, sepIndex).trim();
      buffer = buffer.slice(sepIndex + 2);
      if (block) dispatchBlock(block);
      sepIndex = buffer.indexOf('\n\n');
    }
  }

  if (buffer.trim()) {
    dispatchBlock(buffer.trim());
  }
}

export async function streamChatCompletion(params: StreamChatParams): Promise<void> {
  const response = await fetch('/api/chat', {
    method: 'POST',
    headers: authHeaders(params.idToken),
    signal: params.signal,
    body: JSON.stringify({
      prompt: params.prompt,
      mode: params.mode,
      webSearch: params.webSearch,
      urlContext: params.urlContext,
      tone: params.tone,
      directness: params.directness,
      responseLength: params.responseLength,
      warmth: params.warmth,
      thinkingPolicy: params.thinkingPolicy,
      creativityLevel: params.creativityLevel,
      memories: params.memories,
      episodicContext: params.episodicContext,
      adversarialCritic: params.adversarialCritic,
      vaultFiles: params.vaultFiles,
      selfAwarenessSummary: params.selfAwarenessSummary,
      aboutUser: params.aboutUser,
      responseInstructions: params.responseInstructions,
      displayName: params.displayName,
      history: params.history,
      attachments: params.attachments.map((att) => ({
        name: att.name,
        mimeType: att.mimeType,
        dataBase64: att.dataBase64,
        textContent: att.textContent,
      })),
    }),
  });

  await consumeSseStream(response, params.mode, params);
}

export interface CodeDiagnosticsSummary {
  errorCount: number;
  warningCount: number;
  score: number;
  autoRepaired?: boolean;
}

export interface CrtsSandboxSummary {
  passed: boolean;
  durationMs: number;
  executedFiles?: string[];
  stdout: string[];
  stderr: string[];
  error?: string;
  timedOut?: boolean;
  checkedIdsCount: number;
  autoRepaired?: boolean;
}

export interface StreamCodeAgentParams {
  files: ProjectFile[];
  activePath: string;
  instruction: string;
  mode: BrainMode;
  codeModel?: CodeModelId;
  focusGoal?: string;
  stepTitle?: string;
  consoleErrors?: string[];
  diagnostics?: string;
  episodicContext?: string;
  memories?: MemoryItem[];
  history: Array<{ role: 'user' | 'assistant'; text: string }>;
  idToken?: string;
  signal?: AbortSignal;
  onStep?: (label: string) => void;
  onSwarm?: (payload: {
    agents: SwarmAgentNode[];
    totalLines: number;
    activeSquad?: string;
  }) => void;
  onThought?: (delta: string) => void;
  onResult?: (payload: {
    explanation: string;
    edits: CodeFileEdit[];
    thinkingDurationMs: number;
    modelName: string;
    diagnostics?: CodeDiagnosticsSummary;
    sandbox?: CrtsSandboxSummary;
    teamStages?: TeamAgentStage[];
    swarmAgents?: SwarmAgentNode[];
    totalLinesWritten?: number;
  }) => void;
  onError?: (message: string) => void;
}

export async function streamCodeAgent(params: StreamCodeAgentParams): Promise<void> {
  const response = await fetch('/api/code/agent', {
    method: 'POST',
    headers: authHeaders(params.idToken),
    signal: params.signal,
    body: JSON.stringify({
      files: params.files.map((f) => ({
        path: f.path,
        content: f.content,
        language: f.language,
      })),
      activePath: params.activePath,
      instruction: params.instruction,
      mode: params.mode,
      codeModel: params.codeModel,
      focusGoal: params.focusGoal,
      stepTitle: params.stepTitle,
      consoleErrors: params.consoleErrors?.slice(-10),
      diagnostics: params.diagnostics?.slice(0, 3500),
      episodicContext: params.episodicContext?.slice(0, 2400),
      memories: params.memories?.slice(0, 12).map((m) => ({ content: m.content })),
      history: params.history,
    }),
  });

  await consumeSseStream(response, params.mode, params);
}

export async function runCrtsSandboxCheck(
  files: ProjectFile[],
  testScript?: string
): Promise<CrtsSandboxSummary> {
  const res = await fetch('/api/code/sandbox-run', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      files: files.map((f) => ({ path: f.path, content: f.pendingContent ?? f.content })),
      testScript,
    }),
  });
  const data = (await res.json().catch(() => ({}))) as Partial<CrtsSandboxSummary> & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `CRTS sandbox failed (${res.status}).`);
  }
  return {
    passed: Boolean(data.passed),
    durationMs: Number(data.durationMs || 0),
    executedFiles: Array.isArray(data.executedFiles) ? data.executedFiles : [],
    stdout: Array.isArray(data.stdout) ? data.stdout : [],
    stderr: Array.isArray(data.stderr) ? data.stderr : [],
    error: typeof data.error === 'string' ? data.error : undefined,
    timedOut: Boolean(data.timedOut),
    checkedIdsCount: Number(data.checkedIdsCount || 0),
  };
}

export async function generateNcodeFocusPlan(params: {
  goal: string;
  files: ProjectFile[];
  codeModel?: CodeModelId;
}): Promise<string[]> {
  const res = await fetch('/api/ncode/plan', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      goal: params.goal,
      codeModel: params.codeModel,
      files: params.files.map((f) => ({ path: f.path, language: f.language })),
    }),
  });
  const data = (await res.json().catch(() => ({}))) as { steps?: string[]; error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Could not create focus plan (${res.status}).`);
  }
  return Array.isArray(data.steps) ? data.steps : [];
}

export async function extractMemoriesFromMessage(
  message: string
): Promise<Array<{ content: string; category: MemoryCategory }>> {
  try {
    const res = await fetch('/api/memory/extract', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message }),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      memories?: Array<{ content: string; category: MemoryCategory }>;
    };
    return Array.isArray(data.memories) ? data.memories : [];
  } catch {
    return [];
  }
}

export interface GeneratedArtwork {
  title: string;
  description: string;
  svg?: string;
  artSpec?: import('../utils/studioRenderer').StudioArtSpec;
  sceneType?: import('../utils/studioRenderer').StudioSceneType;
  imageDataUrl?: string;
  aspectRatio: ImageAspectRatio;
  style: ImageStyle;
  modelName?: string;
}

export async function generateSvgArtwork(params: {
  prompt: string;
  style: ImageStyle;
  aspectRatio: ImageAspectRatio;
  paletteMood?: ImagePaletteMood;
  sceneType?: import('../utils/studioRenderer').StudioSceneType | 'auto';
  enhancePrompt?: boolean;
  focusMode?: boolean;
  studioModel?: StudioModelId;
  previousSvg?: string;
  previousSpec?: import('../utils/studioRenderer').StudioArtSpec;
  attempt?: number;
  critiqueFeedback?: string;
}): Promise<GeneratedArtwork> {
  const res = await fetch('/api/media/image', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = (await res.json().catch(() => ({}))) as Partial<GeneratedArtwork> & {
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data.error || `Artwork generation failed (${res.status}).`);
  }
  if (!data.artSpec && !data.svg) {
    throw new Error('No artwork data was returned.');
  }
  return {
    title: data.title || 'Untitled Artwork',
    description: data.description || '',
    svg: data.svg,
    artSpec: data.artSpec,
    sceneType: data.sceneType,
    aspectRatio: data.aspectRatio || params.aspectRatio,
    style: data.style || params.style,
    modelName: data.modelName,
  };
}

export async function generateChatTitle(prompt: string): Promise<string | null> {
  try {
    const res = await fetch('/api/chat/title', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { title?: string };
    return typeof data.title === 'string' && data.title.trim() ? data.title.trim() : null;
  } catch {
    return null;
  }
}

export async function transcribeAudio(
  audioBase64: string,
  mimeType: string
): Promise<string> {
  const res = await fetch('/api/transcribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ audioBase64, mimeType }),
  });
  const data = (await res.json().catch(() => ({}))) as { text?: string; error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Audio transcription failed (${res.status}).`);
  }
  return typeof data.text === 'string' ? data.text.trim() : '';
}

export async function synthesizeSpeech(
  text: string,
  voice: TtsVoice
): Promise<Blob> {
  const res = await fetch('/api/tts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, voice }),
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(data.error || `Speech synthesis failed (${res.status}).`);
  }
  return res.blob();
}

export async function generateStoryboard(
  prompt: string,
  studioModel?: StudioModelId
): Promise<StoryboardPlan> {
  const res = await fetch('/api/storyboard', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt, studioModel }),
  });
  const data = (await res.json().catch(() => ({}))) as StoryboardPlan & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Storyboard generation failed (${res.status}).`);
  }
  return {
    title: data.title || 'Untitled Storyboard',
    subtitle: data.subtitle || '',
    scenes: Array.isArray(data.scenes) ? data.scenes : [],
    modelName: data.modelName,
  };
}
