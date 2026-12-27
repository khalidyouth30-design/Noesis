import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUp,
  Check,
  CheckCheck,
  Clock,
  Copy,
  Download,
  Eye,
  FileCode2,
  FolderOpen,
  FolderPlus,
  Loader2,
  Lock,
  PanelLeft,
  Pause,
  Play,
  Plus,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Square,
  Terminal,
  Trash2,
  Undo2,
  Wrench,
  X,
} from 'lucide-react';
import {
  ALL_BRAIN_MODES,
  BRAIN_MODE_META,
  type BrainMode,
  type CodeAgentMessage,
  type CodeFileEdit,
  type CodeModelId,
  type FocusSession,
  type FocusTaskStep,
  type MemoryItem,
  type NcodeProject,
  type ProjectFile,
} from '../types';
import { ALL_CODE_MODEL_IDS, CODE_MODELS, NCODE_BRAND_NAME } from '../utils/modelRegistry';
import {
  computeSimpleDiff,
  detectLanguageFromFilename,
  formatDuration,
  generateId,
  isCreatorOnlyMode,
  normalizeBrainMode,
} from '../utils/chatLogic';
import {
  buildCombinedPreviewHtml,
  buildStandaloneHtml,
  createProjectFromTemplate,
  FOCUS_DURATION_OPTIONS,
  formatFocusClock,
  getNextPendingStep,
  isFocusTimeExpired,
  NCODE_TEMPLATES,
  normalizeProjectFilePath,
} from '../utils/ncodeLogic';
import {
  analyzeProjectFiles,
  formatDiagnosticsForPrompt,
} from '../utils/codeDiagnostics';
import {
  formatEpisodicContext,
  LTEM_STORAGE_KEY,
  queryEpisodicGraph,
  sanitizeGraph,
} from '../utils/episodicGraph';
import {
  generateNcodeFocusPlan,
  runCrtsSandboxCheck,
  streamCodeAgent,
  type CrtsSandboxSummary,
  type TeamAgentStage,
} from '../services/chatApi';
import {
  createInitialTeamStages,
  createSwarm50Agents,
  updateTeamStage,
  type SwarmAgentNode,
} from '../utils/multiAgentTeam';
import { MarkdownRenderer } from './MarkdownRenderer';
import { SwarmMatrixPanel } from './SwarmMatrixPanel';
import { DepthBars, ThinkingTracePanel } from './ThinkingTracePanel';

const PROJECTS_STORAGE_KEY = 'noesis.ncode.projects.v1';
const ACTIVE_PROJECT_KEY = 'noesis.ncode.activeProject.v1';
const FOCUS_STORAGE_KEY = 'noesis.ncode.focus.v1';

interface ConsoleEntry {
  id: string;
  level: 'log' | 'info' | 'warn' | 'error';
  message: string;
  timestamp: number;
}

interface NcodeWorkbenchProps {
  defaultMode: BrainMode;
  showThinkingDefault: boolean;
  autoRunProjects: boolean;
  compactCodeFont: boolean;
  isCreator: boolean;
  memories: MemoryItem[];
  pendingLaunchProject?: NcodeProject | null;
  onConsumedPendingProject?: () => void;
  getIdToken: () => Promise<string | undefined>;
  onNotify: (message: string) => void;
}

type EditorTab = 'editor' | 'diff' | 'preview';
type RightPanelTab = 'agent' | 'focus';

function loadSavedProjects(): NcodeProject[] {
  try {
    const raw = window.localStorage.getItem(PROJECTS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as NcodeProject[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.filter((p) => p && p.id && Array.isArray(p.files) && p.files.length > 0);
      }
    }
  } catch {
    // ignore storage errors
  }
  return [createProjectFromTemplate('focus-timer', 'Focus Timer')];
}

function loadSavedFocusSession(): FocusSession | null {
  try {
    const raw = window.localStorage.getItem(FOCUS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as FocusSession;
    if (!parsed || !parsed.id || !Array.isArray(parsed.steps)) return null;
    // If tab reloaded mid-run, restore safely as paused so user resumes intentionally
    if (parsed.status === 'running') {
      return { ...parsed, status: 'paused' };
    }
    return parsed;
  } catch {
    return null;
  }
}

export function NcodeWorkbench({
  defaultMode,
  showThinkingDefault,
  autoRunProjects,
  compactCodeFont,
  isCreator,
  memories,
  pendingLaunchProject,
  onConsumedPendingProject,
  getIdToken,
  onNotify,
}: NcodeWorkbenchProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const focusAbortRef = useRef<AbortController | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const consecutiveFocusErrorsRef = useRef(0);

  const [projects, setProjects] = useState<NcodeProject[]>(() => loadSavedProjects());
  const [activeProjectId, setActiveProjectId] = useState<string>(() => {
    const initial = loadSavedProjects();
    try {
      const savedId = window.localStorage.getItem(ACTIVE_PROJECT_KEY);
      if (savedId && initial.some((p) => p.id === savedId)) return savedId;
    } catch {
      // ignore
    }
    return initial[0].id;
  });

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) || projects[0],
    [projects, activeProjectId]
  );

  const files = activeProject.files;
  const [activePath, setActivePath] = useState<string>(files[0]?.path || 'index.html');
  const [activeTab, setActiveTab] = useState<EditorTab>('editor');
  const [rightTab, setRightTab] = useState<RightPanelTab>('agent');
  const [showFilesMobile, setShowFilesMobile] = useState(false);
  const [templateModalOpen, setTemplateModalOpen] = useState(false);

  const [newFileOpen, setNewFileOpen] = useState(false);
  const [newFileName, setNewFileName] = useState('');
  const [consoleOpen, setConsoleOpen] = useState(false);
  const [consoleLogs, setConsoleLogs] = useState<ConsoleEntry[]>([]);
  const [diagnosticsOpen, setDiagnosticsOpen] = useState(false);
  const [crtsRunning, setCrtsRunning] = useState(false);
  const [crtsResult, setCrtsResult] = useState<CrtsSandboxSummary | null>(null);

  const [mode, setMode] = useState<BrainMode>(() => normalizeBrainMode(defaultMode, isCreator));
  const [codeModel, setCodeModel] = useState<CodeModelId>('code_max');
  const [instruction, setInstruction] = useState('');
  const [messages, setMessages] = useState<CodeAgentMessage[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [liveSteps, setLiveSteps] = useState<string[]>([]);
  const [liveTeamStages, setLiveTeamStages] = useState<TeamAgentStage[]>(() =>
    createInitialTeamStages()
  );
  const [liveSwarmAgents, setLiveSwarmAgents] = useState<SwarmAgentNode[]>(() =>
    createSwarm50Agents()
  );
  const [liveTotalLines, setLiveTotalLines] = useState(0);
  const [liveThought, setLiveThought] = useState('');
  const [previewNonce, setPreviewNonce] = useState(0);
  const [copied, setCopied] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [deviceCapsOpen, setDeviceCapsOpen] = useState(false);
  const [deviceCapsLog, setDeviceCapsLog] = useState<string>('');
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const wakeLockRef = useRef<{ release: () => Promise<void> } | null>(null);

  // Deep Focus Task Engine state
  const [focusSession, setFocusSession] = useState<FocusSession | null>(() => loadSavedFocusSession());
  const [focusGoalInput, setFocusGoalInput] = useState(() => loadSavedFocusSession()?.goal || '');
  const [focusDurationMin, setFocusDurationMin] = useState<number>(() => loadSavedFocusSession()?.durationMinutes ?? 60);
  const [focusAutoApply, setFocusAutoApply] = useState<boolean>(() => loadSavedFocusSession()?.autoApplyEdits ?? true);
  const [isPlanningFocus, setIsPlanningFocus] = useState(false);
  const [manualStepText, setManualStepText] = useState('');
  const [focusStepRunning, setFocusStepRunning] = useState(false);
  const [clockNow, setClockNow] = useState(() => Date.now());

  // Refs for latest mutable values inside async focus loop
  const filesRef = useRef<ProjectFile[]>(files);
  const focusSessionRef = useRef<FocusSession | null>(focusSession);
  const codeModelRef = useRef<CodeModelId>(codeModel);
  const modeRef = useRef<BrainMode>(mode);
  const memoriesRef = useRef<MemoryItem[]>(memories);
  const consoleLogsRef = useRef<ConsoleEntry[]>(consoleLogs);
  useEffect(() => { filesRef.current = files; }, [files]);
  useEffect(() => { focusSessionRef.current = focusSession; }, [focusSession]);
  useEffect(() => { codeModelRef.current = codeModel; }, [codeModel]);
  useEffect(() => { modeRef.current = mode; }, [mode]);
  useEffect(() => { memoriesRef.current = memories; }, [memories]);
  useEffect(() => { consoleLogsRef.current = consoleLogs; }, [consoleLogs]);

  // Persist projects locally
  useEffect(() => {
    try {
      window.localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(projects));
      window.localStorage.setItem(ACTIVE_PROJECT_KEY, activeProject.id);
    } catch {
      // ignore storage quota errors
    }
  }, [projects, activeProject.id]);

  // Persist focus session checkpoint locally
  useEffect(() => {
    try {
      if (focusSession) {
        window.localStorage.setItem(FOCUS_STORAGE_KEY, JSON.stringify(focusSession));
      } else {
        window.localStorage.removeItem(FOCUS_STORAGE_KEY);
      }
    } catch {
      // ignore
    }
  }, [focusSession]);

  // Receive pending project launched from Chat
  useEffect(() => {
    if (!pendingLaunchProject) return;
    setProjects((prev) => [pendingLaunchProject, ...prev.slice(0, 14)]);
    setActiveProjectId(pendingLaunchProject.id);
    setActivePath(pendingLaunchProject.files[0]?.path || 'index.html');
    setConsoleLogs([]);
    setPreviewNonce((n) => n + 1);
    setActiveTab(autoRunProjects ? 'preview' : 'editor');
    onNotify(`Launched "${pendingLaunchProject.name}" in ${NCODE_BRAND_NAME}`);
    onConsumedPendingProject?.();
  }, [pendingLaunchProject, autoRunProjects, onConsumedPendingProject, onNotify]);

  // Capture live console logs from sandboxed iframe
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const data = event.data as { source?: string; level?: string; message?: string } | null;
      if (!data || data.source !== 'ncode-runner') return;
      const lvl =
        data.level === 'error' || data.level === 'warn' || data.level === 'info' ? data.level : 'log';
      setConsoleLogs((prev) => [
        ...prev.slice(-99),
        {
          id: generateId('log'),
          level: lvl,
          message: String(data.message ?? ''),
          timestamp: Date.now(),
        },
      ]);
      if (lvl === 'error') setConsoleOpen(true);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  // Live clock tick while focus session is running
  useEffect(() => {
    if (focusSession?.status !== 'running') return;
    const id = window.setInterval(() => setClockNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [focusSession?.status]);

  const setActiveProjectFiles = useCallback(
    (updater: (prev: ProjectFile[]) => ProjectFile[]) => {
      setProjects((prevProjects) =>
        prevProjects.map((p) =>
          p.id === activeProject.id
            ? { ...p, files: updater(p.files), updatedAt: Date.now() }
            : p
        )
      );
    },
    [activeProject.id]
  );

  const activeFile = useMemo(
    () => files.find((f) => f.path === activePath) || files[0] || null,
    [files, activePath]
  );

  const pendingFiles = useMemo(() => files.filter((f) => f.pendingContent !== undefined), [files]);
  const undoableCount = useMemo(() => files.filter((f) => f.previousContent !== undefined).length, [files]);
  const activeLineCount = useMemo(
    () => Math.max(1, (activeFile?.content || '').split('\n').length),
    [activeFile]
  );

  const diffResult = useMemo(() => {
    if (!activeFile || activeFile.pendingContent === undefined) return null;
    return computeSimpleDiff(activeFile.content, activeFile.pendingContent);
  }, [activeFile]);

  const previewHtml = useMemo(() => buildCombinedPreviewHtml(files), [files]);
  const canPreview = useMemo(
    () => files.some((f) => f.path.toLowerCase().endsWith('.html')),
    [files]
  );
  const consoleErrorCount = useMemo(
    () => consoleLogs.filter((l) => l.level === 'error').length,
    [consoleLogs]
  );
  const consoleErrorMessages = useMemo(() => {
    const errs = consoleLogs.filter((l) => l.level === 'error').map((l) => l.message.trim());
    return Array.from(new Set(errs)).slice(-10);
  }, [consoleLogs]);
  const projectDiagnostics = useMemo(() => analyzeProjectFiles(files), [files]);
  const totalDiagnosticIssues =
    projectDiagnostics.errors.length + projectDiagnostics.warnings.length;

  const safeMode = normalizeBrainMode(mode, isCreator);
  const codeTextClass = compactCodeFont ? 'text-[12px] leading-[1.48]' : 'text-[13px] leading-[1.6]';

  // Run a single step when Focus Session is active
  const runNextFocusStep = useCallback(async () => {
    const sess = focusSessionRef.current;
    if (!sess || sess.status !== 'running' || focusStepRunning) return;

    if (isFocusTimeExpired(sess)) {
      setFocusSession((prev) =>
        prev
          ? {
              ...prev,
              status: 'completed',
              elapsedMs: prev.elapsedMs + Math.max(0, Date.now() - prev.startedAt),
            }
          : null
      );
      onNotify('Focus time budget reached — progress saved.');
      return;
    }

    const nextStep = getNextPendingStep(sess);
    if (!nextStep) {
      setFocusSession((prev) =>
        prev
          ? {
              ...prev,
              status: 'completed',
              elapsedMs: prev.elapsedMs + Math.max(0, Date.now() - prev.startedAt),
            }
          : null
      );
      onNotify(`${NCODE_BRAND_NAME} completed all focus steps!`);
      return;
    }

    setFocusStepRunning(true);
    setFocusSession((prev) =>
      prev
        ? {
            ...prev,
            steps: prev.steps.map((s) =>
              s.id === nextStep.id ? { ...s, status: 'active' } : s
            ),
          }
        : null
    );

    const controller = new AbortController();
    focusAbortRef.current = controller;
    let stepErr = '';
    let resultPayload: {
      explanation: string;
      edits: CodeFileEdit[];
      thinkingDurationMs: number;
      modelName: string;
    } | null = null;

    try {
      const idToken = await getIdToken();
      const latestConsoleErrors = Array.from(
        new Set(
          consoleLogsRef.current
            .filter((l) => l.level === 'error')
            .map((l) => l.message.trim())
            .filter(Boolean)
        )
      ).slice(-10);
      const latestDiag = formatDiagnosticsForPrompt(
        analyzeProjectFiles(filesRef.current),
        latestConsoleErrors
      );
      await streamCodeAgent({
        files: filesRef.current,
        activePath: activeFile?.path || filesRef.current[0]?.path || '',
        instruction: `Focus Goal: ${sess.goal}\nCurrent Step: ${nextStep.title}\nApply concrete, clean, runnable improvements to the project files.`,
        mode: normalizeBrainMode(modeRef.current, isCreator),
        codeModel: codeModelRef.current,
        focusGoal: sess.goal,
        stepTitle: nextStep.title,
        consoleErrors: latestConsoleErrors,
        diagnostics: latestDiag,
        memories: memoriesRef.current,
        history: [],
        idToken,
        signal: controller.signal,
        onResult: (payload) => {
          resultPayload = payload;
        },
        onError: (msg) => {
          stepErr = msg;
        },
      });
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') {
        setFocusStepRunning(false);
        focusAbortRef.current = null;
        return;
      }
      stepErr = err instanceof Error ? err.message : 'Step execution failed.';
    } finally {
      focusAbortRef.current = null;
      setFocusStepRunning(false);
    }

    if (stepErr) {
      consecutiveFocusErrorsRef.current += 1;
      const shouldPause = consecutiveFocusErrorsRef.current >= 2;
      setFocusSession((prev) =>
        prev
          ? {
              ...prev,
              status: shouldPause ? 'paused' : prev.status,
              elapsedMs: shouldPause
                ? prev.elapsedMs + Math.max(0, Date.now() - prev.startedAt)
                : prev.elapsedMs,
              lastError: stepErr,
              steps: prev.steps.map((s) =>
                s.id === nextStep.id ? { ...s, status: 'failed', summary: stepErr } : s
              ),
            }
          : null
      );
      if (shouldPause) {
        onNotify('Focus loop paused after 2 consecutive errors. Resume when ready.');
      }
      return;
    }

    consecutiveFocusErrorsRef.current = 0;
    const finalPayload = resultPayload as {
      explanation: string;
      edits: CodeFileEdit[];
      thinkingDurationMs: number;
      modelName: string;
    } | null;

    const edits = finalPayload?.edits || [];
    if (edits.length > 0) {
      setActiveProjectFiles((prev) => {
        const next = [...prev];
        for (const edit of edits) {
          const cleanPath = normalizeProjectFilePath(edit.path);
          if (!cleanPath) continue;
          const idx = next.findIndex((f) => f.path === cleanPath);
          if (idx >= 0) {
            next[idx] = sess.autoApplyEdits
              ? {
                  ...next[idx],
                  previousContent: next[idx].content,
                  content: edit.content,
                  pendingContent: undefined,
                  pendingSummary: undefined,
                }
              : {
                  ...next[idx],
                  pendingContent: edit.content,
                  pendingSummary: edit.summary,
                };
          } else {
            next.push(
              sess.autoApplyEdits
                ? {
                    path: cleanPath,
                    content: edit.content,
                    language: detectLanguageFromFilename(cleanPath),
                  }
                : {
                    path: cleanPath,
                    content: '',
                    language: detectLanguageFromFilename(cleanPath),
                    pendingContent: edit.content,
                    pendingSummary: edit.summary,
                  }
            );
          }
        }
        return next;
      });
      if (sess.autoApplyEdits) {
        setPreviewNonce((n) => n + 1);
      }
    }

    setMessages((prev) => [
      ...prev,
      {
        id: generateId('cmsg'),
        role: 'assistant',
        text: `**Focus step completed:** ${nextStep.title}\n\n${finalPayload?.explanation || 'Updated project files.'}`,
        modelName: finalPayload?.modelName || CODE_MODELS[codeModelRef.current].name,
        thinkingDurationMs: finalPayload?.thinkingDurationMs,
        edits,
        createdAt: Date.now(),
      },
    ]);

    setFocusSession((prev) => {
      if (!prev) return null;
      const updatedSteps = prev.steps.map((s) =>
        s.id === nextStep.id
          ? {
              ...s,
              status: 'done' as const,
              summary: finalPayload?.explanation?.slice(0, 140) || 'Completed',
              completedAt: Date.now(),
            }
          : s
      );
      const allDone = updatedSteps.every((s) => s.status === 'done' || s.status === 'failed');
      return {
        ...prev,
        steps: updatedSteps,
        iterations: prev.iterations + 1,
        lastError: undefined,
        status: allDone ? 'completed' : prev.status,
        elapsedMs: allDone
          ? prev.elapsedMs + Math.max(0, Date.now() - prev.startedAt)
          : prev.elapsedMs,
      };
    });
  }, [activeFile?.path, focusStepRunning, getIdToken, isCreator, onNotify, setActiveProjectFiles]);

  // Autonomous pacing timer for multi-hour Focus Session
  useEffect(() => {
    if (focusSession?.status !== 'running' || focusStepRunning) return;
    const timer = window.setTimeout(() => {
      void runNextFocusStep();
    }, 2400);
    return () => window.clearTimeout(timer);
  }, [focusSession?.status, focusSession?.iterations, focusStepRunning, runNextFocusStep]);

  const handleStartFocus = async () => {
    const trimmed = focusGoalInput.trim();
    if (!trimmed || isPlanningFocus) return;
    setIsPlanningFocus(true);
    consecutiveFocusErrorsRef.current = 0;
    try {
      const plannedTitles = await generateNcodeFocusPlan({
        goal: trimmed,
        files,
        codeModel,
      });
      const steps: FocusTaskStep[] = (
        plannedTitles.length > 0
          ? plannedTitles
          : [
              'Audit existing HTML/CSS/JS structure',
              'Implement core features for the goal',
              'Improve polish, UX responsiveness, and accessibility',
              'Add error handling and edge-case checks',
            ]
      ).map((title) => ({
        id: generateId('step'),
        title,
        status: 'pending',
      }));

      setFocusSession({
        id: generateId('focus'),
        goal: trimmed,
        durationMinutes: focusDurationMin,
        status: 'running',
        startedAt: Date.now(),
        elapsedMs: 0,
        autoApplyEdits: focusAutoApply,
        steps,
        iterations: 0,
      });
      setClockNow(Date.now());
      onNotify(`${NCODE_BRAND_NAME} started focusing (${steps.length} steps planned).`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not plan focus steps.');
    } finally {
      setIsPlanningFocus(false);
    }
  };

  const handlePauseFocus = () => {
    focusAbortRef.current?.abort();
    setFocusSession((prev) =>
      prev && prev.status === 'running'
        ? {
            ...prev,
            status: 'paused',
            elapsedMs: prev.elapsedMs + Math.max(0, Date.now() - prev.startedAt),
          }
        : prev
    );
  };

  const handleResumeFocus = () => {
    consecutiveFocusErrorsRef.current = 0;
    setFocusSession((prev) =>
      prev && (prev.status === 'paused' || prev.status === 'stopped')
        ? { ...prev, status: 'running', startedAt: Date.now(), lastError: undefined }
        : prev
    );
    setClockNow(Date.now());
  };

  const handleStopFocus = () => {
    focusAbortRef.current?.abort();
    setFocusSession((prev) =>
      prev
        ? {
            ...prev,
            status: 'stopped',
            elapsedMs:
              prev.status === 'running'
                ? prev.elapsedMs + Math.max(0, Date.now() - prev.startedAt)
                : prev.elapsedMs,
          }
        : null
    );
  };

  const handleAddFocusStep = () => {
    const trimmed = manualStepText.trim();
    if (!trimmed || !focusSession) return;
    setFocusSession((prev) =>
      prev
        ? {
            ...prev,
            steps: [...prev.steps, { id: generateId('step'), title: trimmed, status: 'pending' }],
          }
        : null
    );
    setManualStepText('');
  };

  const handleCreateProject = (templateId: string) => {
    const proj = createProjectFromTemplate(templateId);
    setProjects((prev) => [proj, ...prev.slice(0, 14)]);
    setActiveProjectId(proj.id);
    setActivePath(proj.files[0]?.path || 'index.html');
    setConsoleLogs([]);
    setTemplateModalOpen(false);
    setPreviewNonce((n) => n + 1);
    setActiveTab(autoRunProjects ? 'preview' : 'editor');
    onNotify(`Created "${proj.name}"`);
  };

  const handleDeleteProject = (projId: string) => {
    if (projects.length <= 1) {
      onNotify(`Keep at least one project in ${NCODE_BRAND_NAME}.`);
      return;
    }
    const next = projects.filter((p) => p.id !== projId);
    setProjects(next);
    if (activeProjectId === projId) {
      setActiveProjectId(next[0].id);
      setActivePath(next[0].files[0]?.path || 'index.html');
      setConsoleLogs([]);
    }
  };

  const handleRunLive = () => {
    if (!canPreview) {
      onNotify('Add an index.html file to run this project live.');
      return;
    }
    setConsoleLogs([]);
    setPreviewNonce((n) => n + 1);
    setActiveTab('preview');
  };

  const ingestFileList = async (fileList: FileList | File[]) => {
    const incoming = Array.from(fileList).slice(0, 20);
    if (incoming.length === 0) return;

    const loaded: ProjectFile[] = [];
    for (const file of incoming) {
      if (file.size > 512 * 1024) {
        onNotify(`Skipped ${file.name} (exceeds 512 KB limit).`);
        continue;
      }
      const relative =
        (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
      const cleanPath = normalizeProjectFilePath(relative) || file.name;
      try {
        const text = await file.text();
        loaded.push({
          path: cleanPath,
          content: text,
          language: detectLanguageFromFilename(cleanPath),
        });
      } catch {
        // skip unreadable binary files
      }
    }

    if (loaded.length === 0) return;
    setActiveProjectFiles((prev) => {
      const next = [...prev];
      for (const item of loaded) {
        const idx = next.findIndex((f) => f.path === item.path);
        if (idx >= 0) next[idx] = { ...item, previousContent: next[idx].content };
        else next.push(item);
      }
      return next;
    });
    setActivePath(loaded[0].path);
    setActiveTab('editor');
    setShowFilesMobile(false);
    onNotify(`Loaded ${loaded.length} file${loaded.length === 1 ? '' : 's'} into ${activeProject.name}.`);
  };

  const handleCreateFile = () => {
    const clean = normalizeProjectFilePath(newFileName);
    if (!clean) return;
    if (files.some((f) => f.path === clean)) {
      setActivePath(clean);
      setNewFileName('');
      setNewFileOpen(false);
      return;
    }
    setActiveProjectFiles((prev) => [
      ...prev,
      { path: clean, content: '', language: detectLanguageFromFilename(clean) },
    ]);
    setActivePath(clean);
    setActiveTab('editor');
    setNewFileName('');
    setNewFileOpen(false);
  };

  const handleDeleteFile = (path: string) => {
    if (files.length <= 1) {
      onNotify('Keep at least one file in the project.');
      return;
    }
    setActiveProjectFiles((prev) => prev.filter((f) => f.path !== path));
    if (activePath === path) {
      const fallback = files.find((f) => f.path !== path);
      if (fallback) setActivePath(fallback.path);
    }
  };

  const handleUpdateActiveContent = (content: string) => {
    if (!activeFile) return;
    setActiveProjectFiles((prev) => prev.map((f) => (f.path === activeFile.path ? { ...f, content } : f)));
  };

  const applyPendingEdits = (targetPath?: string) => {
    let appliedCount = 0;
    setActiveProjectFiles((prev) =>
      prev.map((f) => {
        if (f.pendingContent === undefined) return f;
        if (targetPath && f.path !== targetPath) return f;
        appliedCount += 1;
        return {
          ...f,
          previousContent: f.content,
          content: f.pendingContent,
          pendingContent: undefined,
          pendingSummary: undefined,
        };
      })
    );
    if (appliedCount > 0) {
      setPreviewNonce((n) => n + 1);
      setActiveTab((prev) => (prev === 'diff' ? 'editor' : prev));
      onNotify(
        targetPath
          ? `Applied update to ${targetPath}`
          : `Applied ${appliedCount} file update${appliedCount === 1 ? '' : 's'}`
      );
    }
  };

  const rejectPendingEdits = (targetPath?: string) => {
    setActiveProjectFiles((prev) =>
      prev.map((f) => {
        if (f.pendingContent === undefined) return f;
        if (targetPath && f.path !== targetPath) return f;
        return { ...f, pendingContent: undefined, pendingSummary: undefined };
      })
    );
    setActiveTab((prev) => (prev === 'diff' ? 'editor' : prev));
  };

  const handleUndoAll = () => {
    setActiveProjectFiles((prev) =>
      prev.map((f) =>
        f.previousContent !== undefined
          ? {
              ...f,
              content: f.previousContent,
              previousContent: undefined,
              pendingContent: undefined,
              pendingSummary: undefined,
            }
          : f
      )
    );
    setPreviewNonce((n) => n + 1);
    onNotify('Reverted files to previous snapshot.');
  };

  const handleRunAgent = async (overrideText?: string) => {
    const trimmed = (overrideText ?? instruction).trim();
    if (!trimmed || isStreaming) return;

    if (isCreatorOnlyMode(mode) && !isCreator) {
      onNotify('XHigh and Ultra coding power are reserved for the Creator account.');
      return;
    }

    const userMsg: CodeAgentMessage = {
      id: generateId('cmsg'),
      role: 'user',
      text: trimmed,
      createdAt: Date.now(),
    };
    const nextHistory = [...messages, userMsg].slice(-8).map((m) => ({
      role: m.role,
      text: m.text,
    }));

    setMessages((prev) => [...prev, userMsg]);
    if (!overrideText) setInstruction('');
    setIsStreaming(true);
    setLiveSteps([]);
    setLiveThought('');
    setLiveSwarmAgents(createSwarm50Agents());
    setLiveTotalLines(0);
    setLiveTeamStages(createInitialTeamStages());

    const controller = new AbortController();
    abortRef.current = controller;

    const collectedSteps: string[] = [];
    let collectedThought = '';
    let streamError = '';
    let resultPayload: {
      explanation: string;
      edits: CodeFileEdit[];
      thinkingDurationMs: number;
      modelName: string;
    } | null = null;

    try {
      const idToken = await getIdToken();
      const diagBrief = formatDiagnosticsForPrompt(projectDiagnostics, consoleErrorMessages);
      let episodicContext: string | undefined;
      try {
        const rawGraph = window.localStorage.getItem(LTEM_STORAGE_KEY);
        if (rawGraph) {
          const recalled = queryEpisodicGraph(sanitizeGraph(JSON.parse(rawGraph)), trimmed, 5);
          const formatted = formatEpisodicContext(recalled);
          if (formatted) episodicContext = formatted;
        }
      } catch {
        // ignore storage read errors
      }
      await streamCodeAgent({
        files,
        activePath: activeFile?.path || '',
        instruction: trimmed,
        mode: safeMode,
        codeModel,
        consoleErrors: consoleErrorMessages,
        diagnostics: diagBrief || undefined,
        episodicContext,
        memories,
        history: nextHistory,
        idToken,
        signal: controller.signal,
        onStep: (label) => {
          collectedSteps.push(label);
          setLiveSteps([...collectedSteps]);
          if (label.startsWith('Architect:')) {
            setLiveTeamStages((prev) =>
              updateTeamStage(prev, 'architect', {
                status: 'active',
                summary: label.replace(/^Architect:\s*/, '').slice(0, 120),
              })
            );
          } else if (label.startsWith('Builder:')) {
            setLiveTeamStages((prev) =>
              updateTeamStage(
                updateTeamStage(prev, 'architect', { status: 'done' }),
                'builder',
                {
                  status: 'active',
                  summary: label.replace(/^Builder:\s*/, '').slice(0, 120),
                }
              )
            );
          } else if (label.startsWith('Reviewer') || label.startsWith('CRTS')) {
            setLiveTeamStages((prev) =>
              updateTeamStage(
                updateTeamStage(prev, 'builder', { status: 'done' }),
                'reviewer',
                {
                  status: 'active',
                  summary: label.replace(/^Reviewer[^:]*:\s*/, '').slice(0, 120),
                }
              )
            );
          }
        },
        onSwarm: (payload) => {
          setLiveSwarmAgents(payload.agents);
          setLiveTotalLines(payload.totalLines);
        },
        onThought: (delta) => {
          collectedThought += delta;
          setLiveThought(collectedThought);
        },
        onResult: (payload) => {
          resultPayload = payload;
          if (payload.teamStages) {
            setLiveTeamStages(payload.teamStages);
          }
          if (payload.swarmAgents) {
            setLiveSwarmAgents(payload.swarmAgents);
          }
          if (typeof payload.totalLinesWritten === 'number') {
            setLiveTotalLines(payload.totalLinesWritten);
          }
        },
        onError: (msg) => {
          streamError = msg;
        },
      });
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') {
        streamError = err instanceof Error ? err.message : `Unable to reach ${NCODE_BRAND_NAME}.`;
      }
    } finally {
      abortRef.current = null;
      setIsStreaming(false);
    }

    if (streamError) {
      setMessages((prev) => [
        ...prev,
        {
          id: generateId('cmsg'),
          role: 'assistant',
          text: '',
          steps: collectedSteps,
          error: streamError,
          createdAt: Date.now(),
        },
      ]);
      return;
    }

    const finalPayload = resultPayload as {
      explanation: string;
      edits: CodeFileEdit[];
      thinkingDurationMs: number;
      modelName: string;
      teamStages?: TeamAgentStage[];
      swarmAgents?: SwarmAgentNode[];
      totalLinesWritten?: number;
    } | null;

    if (finalPayload) {
      const edits = finalPayload.edits || [];
      if (edits.length > 0) {
        setActiveProjectFiles((prev) => {
          const next = [...prev];
          for (const edit of edits) {
            const cleanPath = normalizeProjectFilePath(edit.path);
            if (!cleanPath) continue;
            const existingIdx = next.findIndex((f) => f.path === cleanPath);
            if (existingIdx >= 0) {
              next[existingIdx] = {
                ...next[existingIdx],
                pendingContent: edit.content,
                pendingSummary: edit.summary,
              };
            } else {
              next.push({
                path: cleanPath,
                content: '',
                language: detectLanguageFromFilename(cleanPath),
                pendingContent: edit.content,
                pendingSummary: edit.summary,
              });
            }
          }
          return next;
        });
        setActivePath(normalizeProjectFilePath(edits[0].path) || edits[0].path);
        setActiveTab('diff');
      }

      setMessages((prev) => [
        ...prev,
        {
          id: generateId('cmsg'),
          role: 'assistant',
          text: finalPayload.explanation || 'Updates ready for review.',
          thinking: collectedThought || undefined,
          thinkingDurationMs: finalPayload.thinkingDurationMs,
          modelName: finalPayload.modelName,
          steps: collectedSteps,
          edits,
          teamStages: finalPayload.teamStages,
          swarmAgents: finalPayload.swarmAgents,
          totalLinesWritten: finalPayload.totalLinesWritten,
          createdAt: Date.now(),
        },
      ]);
      window.setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
    }
  };

  const handleCopyActive = async () => {
    if (!activeFile) return;
    const text =
      activeTab === 'diff' && activeFile.pendingContent !== undefined
        ? activeFile.pendingContent
        : activeFile.content;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      onNotify('Copy failed.');
    }
  };

  const handleDownloadActive = () => {
    if (!activeFile) return;
    const text = activeFile.pendingContent ?? activeFile.content;
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = activeFile.path.split('/').pop() || 'file.txt';
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleDownloadBundle = () => {
    const bundle = {
      project: activeProject.name,
      exportedAt: new Date().toISOString(),
      files: files.map((f) => ({ path: f.path, content: f.pendingContent ?? f.content })),
    };
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const slug = activeProject.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32) || 'project';
    a.download = `${slug}-ncode.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    onNotify(`Exported ${slug}-ncode.json`);
  };

  const handleDownloadStandaloneHtml = () => {
    const html = buildStandaloneHtml(files);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const slug = activeProject.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32) || 'app';
    a.download = `${slug}.html`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    onNotify(`Exported runnable ${slug}.html`);
  };

  const handleRunCrtsSelfTest = async () => {
    if (crtsRunning) return;
    setCrtsRunning(true);
    try {
      const result = await runCrtsSandboxCheck(files);
      setCrtsResult(result);
      onNotify(
        result.passed
          ? `CRTS passed in ${result.durationMs}ms (${result.checkedIdsCount} HTML IDs checked)`
          : `CRTS caught runtime error: ${result.error || 'test failed'}`
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'CRTS sandbox failed to run.');
    } finally {
      setCrtsRunning(false);
    }
  };

  const handleFixErrorsWithAstra = (source: 'diagnostics' | 'console' | 'crts') => {
    setRightTab('agent');
    const crtsSummary =
      crtsResult && !crtsResult.passed
        ? `\n\nCRTS SANDBOX RUNTIME ERROR:\n${crtsResult.error || ''}\nSTDERR:\n${crtsResult.stderr.join('\n')}`
        : '';
    const summary =
      formatDiagnosticsForPrompt(
        projectDiagnostics,
        source === 'console' || consoleErrorMessages.length > 0 ? consoleErrorMessages : []
      ) + crtsSummary;
    const prompt =
      source === 'crts'
        ? `Fix the CRTS sandbox runtime error below so the project executes cleanly with zero exceptions or timeouts.\n\n${summary}`
        : source === 'console'
          ? `Fix every runtime console error below without breaking existing features. Verify syntax and DOM IDs before replying.\n\n${summary}`
          : `Fix all static code diagnostics and any runtime errors below. Keep the full app working with zero placeholders.\n\n${summary}`;
    void handleRunAgent(prompt);
  };

  const elapsedMs = useMemo(() => {
    if (!focusSession) return 0;
    return focusSession.status === 'running'
      ? focusSession.elapsedMs + Math.max(0, clockNow - focusSession.startedAt)
      : focusSession.elapsedMs;
  }, [focusSession, clockNow]);

  const remainingMs = useMemo(() => {
    if (!focusSession || focusSession.durationMinutes <= 0) return null;
    return Math.max(0, focusSession.durationMinutes * 60 * 1000 - elapsedMs);
  }, [focusSession, elapsedMs]);

  const explorerContent = (
    <div className="flex flex-col h-full bg-[var(--bg-sidebar)]">
      {/* Projects header */}
      <div className="p-2 border-b border-[var(--border-hairline)] space-y-1.5 shrink-0">
        <div className="flex items-center justify-between gap-1 px-1">
          <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--accent-text)]">
            {NCODE_BRAND_NAME}
          </span>
          <button
            type="button"
            onClick={() => setTemplateModalOpen(true)}
            className="text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-0.5"
          >
            <Plus className="w-3 h-3" />
            <span>New app</span>
          </button>
        </div>
        <div className="flex items-center gap-1">
          <select
            value={activeProject.id}
            onChange={(e) => {
              const target = projects.find((p) => p.id === e.target.value);
              if (!target) return;
              setActiveProjectId(target.id);
              setActivePath(target.files[0]?.path || 'index.html');
              setConsoleLogs([]);
              setPreviewNonce((n) => n + 1);
            }}
            aria-label="Active NCODE project"
            className="min-w-0 flex-1 h-8 px-2 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          {projects.length > 1 && (
            <button
              type="button"
              onClick={() => handleDeleteProject(activeProject.id)}
              title="Delete current project"
              aria-label="Delete current project"
              className="w-7 h-8 inline-flex items-center justify-center rounded-md text-[var(--text-muted)] hover:text-red-600 hover:bg-[var(--bg-subtle)]"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Files header */}
      <div className="px-3 py-2 border-b border-[var(--border-hairline)] flex items-center justify-between gap-1 shrink-0">
        <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
          Files ({files.length})
        </span>
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            title="New file"
            aria-label="Create new file"
            onClick={() => setNewFileOpen((v) => !v)}
            className="w-6 h-6 inline-flex items-center justify-center rounded text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Open files"
            aria-label="Upload files"
            onClick={() => fileInputRef.current?.click()}
            className="w-6 h-6 inline-flex items-center justify-center rounded text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
          >
            <FolderOpen className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Open folder"
            aria-label="Upload folder"
            onClick={() => folderInputRef.current?.click()}
            className="w-6 h-6 inline-flex items-center justify-center rounded text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
          >
            <FolderPlus className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {newFileOpen && (
        <div className="p-2 border-b border-[var(--border-hairline)] flex items-center gap-1.5">
          <input
            type="text"
            autoFocus
            value={newFileName}
            onChange={(e) => setNewFileName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleCreateFile();
              if (e.key === 'Escape') setNewFileOpen(false);
            }}
            placeholder="utils.js"
            className="min-w-0 flex-1 h-7 px-2 rounded border border-[var(--accent)] bg-[var(--bg-surface)] font-mono text-xs text-[var(--text-primary)] focus:outline-none"
          />
          <button
            type="button"
            onClick={handleCreateFile}
            className="h-7 px-2 rounded bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-medium"
          >
            Add
          </button>
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-1.5 space-y-0.5">
        {files.map((file) => {
          const isActive = file.path === activeFile?.path;
          const hasPending = file.pendingContent !== undefined;
          return (
            <div
              key={file.path}
              className={`group flex items-center rounded-md transition-colors ${
                isActive
                  ? 'bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-primary)]'
                  : 'border border-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  setActivePath(file.path);
                  setShowFilesMobile(false);
                  if (hasPending) setActiveTab('diff');
                  else if (activeTab === 'diff') setActiveTab('editor');
                }}
                className="flex-1 min-w-0 flex items-center gap-2 px-2 py-1.5 text-left font-mono text-xs"
              >
                <FileCode2 className="w-3.5 h-3.5 shrink-0 text-[var(--accent-text)]" />
                <span className="truncate">{file.path}</span>
                {hasPending && (
                  <span className="ml-auto w-2 h-2 rounded-full bg-amber-500 shrink-0" title="Pending edit" />
                )}
              </button>
              <button
                type="button"
                aria-label={`Delete ${file.path}`}
                onClick={() => handleDeleteFile(file.path)}
                className="mr-1 p-1 rounded opacity-0 group-hover:opacity-100 focus:opacity-100 text-[var(--text-muted)] hover:text-red-600"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          );
        })}
      </div>

      <div className="p-2 border-t border-[var(--border-hairline)] space-y-1 shrink-0">
        <button
          type="button"
          onClick={async () => {
            const w = window as unknown as {
              showOpenFilePicker?: (opts?: unknown) => Promise<Array<{ getFile: () => Promise<File> }>>;
            };
            if (typeof w.showOpenFilePicker === 'function') {
              try {
                const handles = await w.showOpenFilePicker({ multiple: true });
                const pickedFiles: File[] = [];
                for (const h of handles) {
                  pickedFiles.push(await h.getFile());
                }
                if (pickedFiles.length > 0) await ingestFileList(pickedFiles);
                return;
              } catch (err) {
                if ((err as { name?: string })?.name === 'AbortError') return;
              }
            }
            fileInputRef.current?.click();
          }}
          className="w-full h-8 inline-flex items-center justify-center gap-1.5 rounded-md bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-medium hover:bg-[var(--accent-hover)]"
        >
          <Smartphone className="w-3.5 h-3.5" />
          <span>Pick from device</span>
        </button>
        <button
          type="button"
          onClick={() => setDeviceCapsOpen((v) => !v)}
          className="w-full h-8 inline-flex items-center justify-center gap-1.5 rounded-md border border-[var(--accent)]/40 bg-[var(--accent-tint)]/35 text-xs font-medium text-[var(--accent-text)] hover:bg-[var(--accent-tint)]/60"
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>Device capabilities</span>
        </button>
        {canPreview && (
          <button
            type="button"
            onClick={handleDownloadStandaloneHtml}
            className="w-full h-8 inline-flex items-center justify-center gap-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)] hover:bg-[var(--bg-subtle)]"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export HTML app</span>
          </button>
        )}
        <button
          type="button"
          onClick={handleDownloadBundle}
          className="w-full h-8 inline-flex items-center justify-center gap-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export bundle</span>
        </button>
      </div>
    </div>
  );

  return (
    <div
      className="flex-1 min-h-0 flex flex-col bg-[var(--bg-canvas)]"
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        if (e.dataTransfer.files?.length) void ingestFileList(e.dataTransfer.files);
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        multiple
        onChange={(e) => {
          if (e.target.files) void ingestFileList(e.target.files);
          e.target.value = '';
        }}
        className="hidden"
        aria-hidden="true"
      />
      <input
        ref={folderInputRef}
        type="file"
        multiple
        {...({ webkitdirectory: '', directory: '' } as React.InputHTMLAttributes<HTMLInputElement>)}
        onChange={(e) => {
          if (e.target.files) void ingestFileList(e.target.files);
          e.target.value = '';
        }}
        className="hidden"
        aria-hidden="true"
      />

      {/* Top workbench bar */}
      <div className="px-3 sm:px-4 py-2 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setShowFilesMobile((v) => !v)}
            className="lg:hidden h-8 px-2 inline-flex items-center gap-1.5 rounded-md border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-primary)]"
          >
            <PanelLeft className="w-3.5 h-3.5" />
            <span>Files</span>
          </button>
          <span className="font-mono text-xs font-semibold text-[var(--text-primary)] truncate">
            {activeProject.name}
          </span>
          <span className="text-[var(--text-muted)] text-xs">/</span>
          <span className="font-mono text-xs text-[var(--text-secondary)] truncate">
            {activeFile?.path || 'workspace'}
          </span>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={handleRunLive}
            disabled={!canPreview}
            className="h-7 inline-flex items-center gap-1 px-2.5 rounded-md bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] text-xs font-medium disabled:opacity-50"
          >
            <Play className="w-3 h-3" />
            <span>Run app</span>
          </button>

          {pendingFiles.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => applyPendingEdits()}
                className="h-7 inline-flex items-center gap-1 px-2.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium whitespace-nowrap"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>Apply all ({pendingFiles.length})</span>
              </button>
              <button
                type="button"
                onClick={() => rejectPendingEdits()}
                className="h-7 inline-flex items-center gap-1 px-2 rounded-md border border-[var(--border-hairline)] text-xs text-[var(--text-secondary)] hover:text-red-600 whitespace-nowrap"
              >
                <Trash2 className="w-3 h-3" />
                <span>Discard</span>
              </button>
            </>
          )}

          {undoableCount > 0 && (
            <button
              type="button"
              onClick={handleUndoAll}
              className="h-7 inline-flex items-center gap-1 px-2 rounded-md border border-[var(--border-hairline)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Undo</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void handleCopyActive()}
            aria-label="Copy active file"
            className="h-7 inline-flex items-center gap-1 px-2 rounded-md border border-[var(--border-hairline)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[var(--accent-text)]" /> : <Copy className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={handleDownloadActive}
            aria-label="Download active file"
            className="h-7 inline-flex items-center gap-1 px-2 rounded-md border border-[var(--border-hairline)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <Download className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Main 3-column IDE layout */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row relative">
        {deviceCapsOpen && (
          <div className="absolute top-2 left-2 right-2 lg:left-[248px] lg:right-[392px] xl:right-[432px] z-30 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="font-display text-sm font-semibold text-[var(--text-primary)]">
                  {NCODE_BRAND_NAME} · Device Capabilities
                </p>
                <p className="text-[11px] text-[var(--text-muted)]">
                  Unlock device features to code directly from phone or desktop.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDeviceCapsOpen(false)}
                aria-label="Close device capabilities"
                className="w-7 h-7 inline-flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
              <button
                type="button"
                onClick={async () => {
                  try {
                    const txt = await navigator.clipboard.readText();
                    setDeviceCapsLog(`Clipboard read (${txt.length} chars)`);
                  } catch {
                    setDeviceCapsLog('Clipboard permission declined or unavailable.');
                  }
                }}
                className="px-2.5 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--accent)] text-left"
              >
                <p className="font-medium text-[var(--text-primary)]">Clipboard</p>
                <p className="text-[10.5px] text-[var(--text-muted)]">Read &amp; paste code</p>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (typeof navigator.vibrate === 'function') {
                    navigator.vibrate([40, 30, 40]);
                    setDeviceCapsLog('Haptics pulse sent!');
                  } else {
                    setDeviceCapsLog('Vibration API not available on this device.');
                  }
                }}
                className="px-2.5 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--accent)] text-left"
              >
                <p className="font-medium text-[var(--text-primary)]">Haptics</p>
                <p className="text-[10.5px] text-[var(--text-muted)]">Test phone vibrate</p>
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (typeof Notification === 'undefined') {
                    setDeviceCapsLog('Notifications unavailable here.');
                    return;
                  }
                  const perm = await Notification.requestPermission();
                  setDeviceCapsLog(`Notification permission: ${perm}`);
                }}
                className="px-2.5 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--accent)] text-left"
              >
                <p className="font-medium text-[var(--text-primary)]">Notifications</p>
                <p className="text-[10.5px] text-[var(--text-muted)]">Build alerts</p>
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (typeof navigator.share === 'function' && activeFile) {
                    try {
                      await navigator.share({ title: activeFile.path, text: activeFile.content.slice(0, 1200) });
                      setDeviceCapsLog(`Shared ${activeFile.path}`);
                    } catch {
                      setDeviceCapsLog('Share cancelled.');
                    }
                  } else {
                    setDeviceCapsLog('Web Share API is supported mainly on mobile/Safari.');
                  }
                }}
                className="px-2.5 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--accent)] text-left"
              >
                <p className="font-medium text-[var(--text-primary)]">Web Share</p>
                <p className="text-[10.5px] text-[var(--text-muted)]">Send file outward</p>
              </button>
              <button
                type="button"
                onClick={async () => {
                  const nav = navigator as unknown as { wakeLock?: { request: (t: string) => Promise<{ release: () => Promise<void> }> } };
                  if (wakeLockActive && wakeLockRef.current) {
                    await wakeLockRef.current.release();
                    wakeLockRef.current = null;
                    setWakeLockActive(false);
                    setDeviceCapsLog('Wake lock released.');
                    return;
                  }
                  if (nav.wakeLock?.request) {
                    try {
                      wakeLockRef.current = await nav.wakeLock.request('screen');
                      setWakeLockActive(true);
                      setDeviceCapsLog('Screen kept awake for Focus builds!');
                    } catch {
                      setDeviceCapsLog('Wake lock denied by browser.');
                    }
                  } else {
                    setDeviceCapsLog('Wake Lock API unavailable.');
                  }
                }}
                className="px-2.5 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--accent)] text-left"
              >
                <p className="font-medium text-[var(--text-primary)]">Wake Lock</p>
                <p className="text-[10.5px] text-[var(--text-muted)]">{wakeLockActive ? 'Active (ON)' : 'Keep awake'}</p>
              </button>
              <button
                type="button"
                onClick={async () => {
                  const est = navigator.storage?.estimate ? await navigator.storage.estimate() : null;
                  const usedMb = est?.usage ? (est.usage / (1024 * 1024)).toFixed(1) : '?';
                  const quotaMb = est?.quota ? (est.quota / (1024 * 1024)).toFixed(0) : '?';
                  setDeviceCapsLog(`Online: ${navigator.onLine ? 'Yes' : 'No'} · Cores: ${navigator.hardwareConcurrency || '?'} · Storage: ${usedMb}/${quotaMb} MB`);
                }}
                className="px-2.5 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--accent)] text-left"
              >
                <p className="font-medium text-[var(--text-primary)]">Device Info</p>
                <p className="text-[10.5px] text-[var(--text-muted)]">Battery &amp; quota</p>
              </button>
            </div>
            {deviceCapsLog && (
              <p className="text-[11px] font-mono text-[var(--accent-text)] bg-[var(--bg-canvas)] px-2.5 py-1.5 rounded-md border border-[var(--border-hairline)]">
                {deviceCapsLog}
              </p>
            )}
          </div>
        )}

        {dragOver && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-[var(--accent-tint)]/90 border-2 border-dashed border-[var(--accent)] pointer-events-none">
            <p className="font-display text-base font-semibold text-[var(--accent-text)]">
              Drop files to add them to {NCODE_BRAND_NAME}
            </p>
          </div>
        )}

        {/* Left: Explorer */}
        <div className="hidden lg:block w-52 xl:w-56 border-r border-[var(--border-hairline)] shrink-0">
          {explorerContent}
        </div>

        {/* Mobile Explorer drawer */}
        {showFilesMobile && (
          <div className="lg:hidden fixed inset-0 z-40 flex">
            <div className="fixed inset-0 bg-black/40" onClick={() => setShowFilesMobile(false)} aria-hidden="true" />
            <div className="relative z-50 w-64 max-w-[80vw] h-full border-r border-[var(--border-hairline)]">
              {explorerContent}
            </div>
          </div>
        )}

        {/* Center: Editor / Diff / Live Runner + Console */}
        <div className="flex-1 min-w-0 min-h-[260px] flex flex-col border-b lg:border-b-0 lg:border-r border-[var(--border-hairline)]">
          <div className="px-3 py-1.5 border-b border-[var(--border-hairline)] bg-[var(--bg-sidebar)] flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-1" role="tablist" aria-label="Editor view">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'editor'}
                onClick={() => setActiveTab('editor')}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                  activeTab === 'editor'
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-hairline)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Editor
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'diff'}
                disabled={!activeFile || activeFile.pendingContent === undefined}
                onClick={() => setActiveTab('diff')}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors disabled:opacity-40 inline-flex items-center gap-1.5 ${
                  activeTab === 'diff'
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-hairline)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <span>Diff</span>
                {diffResult && (
                  <span className="font-mono text-[11px] tabular-nums">
                    <span className="text-emerald-600 dark:text-emerald-400">+{diffResult.added}</span>{' '}
                    <span className="text-red-600 dark:text-red-400">-{diffResult.removed}</span>
                  </span>
                )}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'preview'}
                disabled={!canPreview}
                onClick={() => {
                  setPreviewNonce((n) => n + 1);
                  setActiveTab('preview');
                }}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors disabled:opacity-40 inline-flex items-center gap-1 ${
                  activeTab === 'preview'
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-hairline)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Eye className="w-3 h-3" />
                <span>Live App</span>
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={crtsRunning}
                onClick={() => void handleRunCrtsSelfTest()}
                aria-label="Run CRTS sandbox self-test"
                title="Execute JS safely in CRTS sandbox against mocked HTML DOM IDs"
                className={`h-7 px-2 inline-flex items-center gap-1 rounded-md border text-xs transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 ${
                  crtsResult
                    ? crtsResult.passed
                      ? 'border-emerald-400/70 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                      : 'border-red-400/70 bg-red-500/10 text-red-700 dark:text-red-300'
                    : 'border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {crtsRunning ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Play className="w-3 h-3" />
                )}
                <span className="hidden sm:inline text-[11px]">
                  {crtsResult ? (crtsResult.passed ? 'CRTS Pass' : 'CRTS Fail') : 'Test'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setDiagnosticsOpen((v) => !v)}
                aria-expanded={diagnosticsOpen}
                aria-label="Toggle code diagnostics"
                title={projectDiagnostics.summary}
                className={`h-7 px-2 inline-flex items-center gap-1 rounded-md border text-xs transition-colors whitespace-nowrap shrink-0 ${
                  projectDiagnostics.errors.length > 0
                    ? 'border-red-400/70 bg-red-500/10 text-red-700 dark:text-red-300'
                    : projectDiagnostics.warnings.length > 0
                      ? 'border-amber-400/70 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                      : diagnosticsOpen
                        ? 'border-[var(--accent)] bg-[var(--accent-tint)]/60 text-[var(--text-primary)]'
                        : 'border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {projectDiagnostics.errors.length > 0 ? (
                  <>
                    <AlertTriangle className="w-3 h-3" />
                    <span className="font-mono text-[11px] tabular-nums">
                      {projectDiagnostics.errors.length} err
                    </span>
                  </>
                ) : projectDiagnostics.warnings.length > 0 ? (
                  <>
                    <AlertTriangle className="w-3 h-3" />
                    <span className="font-mono text-[11px] tabular-nums">
                      {projectDiagnostics.warnings.length} warn
                    </span>
                  </>
                ) : (
                  <>
                    <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                    <span className="hidden sm:inline text-[11px]">Clean</span>
                  </>
                )}
              </button>

              {activeTab === 'diff' && activeFile?.pendingContent !== undefined && (
                <>
                  <button
                    type="button"
                    onClick={() => rejectPendingEdits(activeFile.path)}
                    className="h-7 px-2 rounded-md border border-[var(--border-hairline)] text-xs text-[var(--text-secondary)] hover:text-red-600"
                  >
                    Reject
                  </button>
                  <button
                    type="button"
                    onClick={() => applyPendingEdits(activeFile.path)}
                    className="h-7 px-2.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium"
                  >
                    Apply
                  </button>
                </>
              )}

              {activeTab === 'preview' && canPreview && (
                <>
                  <button
                    type="button"
                    onClick={() => setConsoleOpen((v) => !v)}
                    className={`h-7 px-2 inline-flex items-center gap-1 rounded-md border text-xs transition-colors ${
                      consoleOpen
                        ? 'border-[var(--accent)] bg-[var(--accent-tint)]/60 text-[var(--text-primary)]'
                        : 'border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <Terminal className="w-3 h-3" />
                    <span className="hidden sm:inline">Console</span>
                    {consoleErrorCount > 0 && (
                      <span className="font-mono text-[10px] text-red-600 dark:text-red-400">
                        {consoleErrorCount}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handleRunLive}
                    aria-label="Reload live app"
                    className="h-7 px-2 inline-flex items-center gap-1 rounded-md border border-[var(--border-hairline)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span className="hidden sm:inline">Rerun</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {crtsResult && (
            <div
              className={`px-3 py-1.5 border-b border-[var(--border-hairline)] text-[11px] font-mono flex items-start justify-between gap-2.5 shrink-0 ${
                crtsResult.passed
                  ? 'bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
                  : 'bg-red-500/10 text-red-800 dark:text-red-200'
              }`}
            >
              <span
                className="flex-1 min-w-0 break-words leading-snug pt-0.5"
                title={crtsResult.error || crtsResult.stdout[crtsResult.stdout.length - 1] || ''}
              >
                CRTS {crtsResult.passed ? 'PASSED' : 'FAILED'} · {crtsResult.durationMs}ms ·{' '}
                {crtsResult.checkedIdsCount} IDs
                {crtsResult.error
                  ? ` — ${crtsResult.error}`
                  : crtsResult.stdout.length > 0
                    ? ` — ${crtsResult.stdout[crtsResult.stdout.length - 1]}`
                    : ''}
              </span>
              <div className="flex items-center gap-1.5 shrink-0 pt-0.5">
                {!crtsResult.passed && (
                  <button
                    type="button"
                    disabled={isStreaming}
                    onClick={() => handleFixErrorsWithAstra('crts')}
                    className="h-5 px-2 inline-flex items-center gap-1 rounded bg-red-600 hover:bg-red-700 text-white font-sans text-[10.5px] font-medium whitespace-nowrap disabled:opacity-50"
                  >
                    <Wrench className="w-2.5 h-2.5" />
                    <span>Fix with Nova</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setCrtsResult(null)}
                  aria-label="Dismiss CRTS result"
                  className="p-0.5 hover:opacity-75"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {diagnosticsOpen && (
            <div className="max-h-44 border-b border-[var(--border-hairline)] bg-[var(--bg-sidebar)] flex flex-col shrink-0">
              <div className="px-3 py-1.5 border-b border-[var(--border-hairline)] flex items-center justify-between gap-2 text-[11px]">
                <span className="font-medium text-[var(--text-primary)]">
                  Code Diagnostics · {projectDiagnostics.score}/100
                </span>
                <div className="flex items-center gap-2">
                  {(totalDiagnosticIssues > 0 || consoleErrorCount > 0) && (
                    <button
                      type="button"
                      disabled={isStreaming}
                      onClick={() => handleFixErrorsWithAstra('diagnostics')}
                      className="h-6 px-2 inline-flex items-center gap-1 rounded bg-[var(--accent)] text-[var(--accent-fg)] text-[11px] font-medium hover:bg-[var(--accent-hover)] disabled:opacity-50"
                    >
                      <Wrench className="w-3 h-3" />
                      <span>Fix with Nova</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setDiagnosticsOpen(false)}
                    aria-label="Close diagnostics"
                    className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div className="overflow-y-auto px-3 py-2 space-y-1.5 text-[11px] font-mono">
                {totalDiagnosticIssues === 0 ? (
                  <p className="text-emerald-700 dark:text-emerald-300">
                    All syntax, CSS braces, asset links, and DOM IDs look clean.
                  </p>
                ) : (
                  [...projectDiagnostics.errors, ...projectDiagnostics.warnings].map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => {
                        setActivePath(d.path);
                        setActiveTab('editor');
                      }}
                      className={`w-full text-left flex items-start gap-2 rounded px-2 py-1 hover:bg-[var(--bg-subtle)] ${
                        d.severity === 'error'
                          ? 'text-red-700 dark:text-red-300'
                          : 'text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      <span className="shrink-0 uppercase text-[10px] mt-0.5">
                        {d.severity === 'error' ? 'ERR' : 'WARN'}
                      </span>
                      <span className="min-w-0 break-words">
                        <strong>
                          {d.path}
                          {d.line ? `:${d.line}` : ''}
                        </strong>{' '}
                        — {d.message}
                      </span>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}

          {activeTab === 'editor' && (
            <div className={`flex-1 min-h-0 flex overflow-auto bg-[var(--bg-surface)] font-mono ${codeTextClass}`}>
              <div
                aria-hidden="true"
                className="select-none py-3 px-2.5 text-right text-[var(--text-muted)] bg-[var(--bg-sidebar)] border-r border-[var(--border-hairline)] tabular-nums shrink-0"
              >
                {Array.from({ length: activeLineCount }, (_, idx) => (
                  <div key={idx}>{idx + 1}</div>
                ))}
              </div>
              <textarea
                value={activeFile?.content || ''}
                onChange={(e) => handleUpdateActiveContent(e.target.value)}
                spellCheck={false}
                aria-label="Source code editor"
                className={`flex-1 min-w-[260px] p-3 bg-transparent text-[var(--text-primary)] focus:outline-none resize-none font-mono whitespace-pre overflow-x-auto ${codeTextClass}`}
              />
            </div>
          )}

          {activeTab === 'diff' && diffResult && (
            <div className={`flex-1 min-h-0 overflow-auto bg-[var(--bg-surface)] font-mono ${codeTextClass}`}>
              {activeFile?.pendingSummary && (
                <div className="px-3 py-2 border-b border-[var(--border-hairline)] bg-[var(--accent-tint)]/50 text-xs font-sans text-[var(--text-primary)]">
                  {activeFile.pendingSummary}
                </div>
              )}
              <div className="min-w-max py-2">
                {diffResult.lines.map((line, idx) => (
                  <div
                    key={idx}
                    className={`flex px-3 ${
                      line.type === 'added'
                        ? 'bg-emerald-500/12 text-emerald-900 dark:text-emerald-200'
                        : line.type === 'removed'
                          ? 'bg-red-500/12 text-red-900 dark:text-red-200'
                          : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    <span className="w-9 pr-2 text-right select-none text-[var(--text-muted)] tabular-nums shrink-0">
                      {line.oldLine ?? ''}
                    </span>
                    <span className="w-9 pr-2 text-right select-none text-[var(--text-muted)] tabular-nums shrink-0">
                      {line.newLine ?? ''}
                    </span>
                    <span className="w-4 select-none shrink-0 font-semibold">
                      {line.type === 'added' ? '+' : line.type === 'removed' ? '−' : ' '}
                    </span>
                    <span className="whitespace-pre pr-4">{line.text}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'preview' && canPreview && (
            <div className="flex-1 min-h-0 flex flex-col">
              <iframe
                key={previewNonce}
                title={`${NCODE_BRAND_NAME} live app runner`}
                sandbox="allow-scripts allow-modals"
                srcDoc={previewHtml}
                className="flex-1 w-full bg-white border-0"
              />
              {consoleOpen && (
                <div className="h-36 border-t border-[var(--border-hairline)] bg-[var(--bg-sidebar)] flex flex-col shrink-0">
                  <div className="px-3 py-1 border-b border-[var(--border-hairline)] flex items-center justify-between gap-2 text-[11px] font-mono text-[var(--text-muted)]">
                    <span>Console ({consoleLogs.length})</span>
                    <div className="flex items-center gap-2">
                      {consoleErrorCount > 0 && (
                        <button
                          type="button"
                          disabled={isStreaming}
                          onClick={() => handleFixErrorsWithAstra('console')}
                          className="h-5 px-2 inline-flex items-center gap-1 rounded bg-red-600 hover:bg-red-700 text-white font-sans text-[10.5px] font-medium disabled:opacity-50"
                        >
                          <Wrench className="w-2.5 h-2.5" />
                          <span>Fix errors with Nova</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setConsoleLogs([])}
                        className="hover:text-[var(--text-primary)]"
                      >
                        Clear
                      </button>
                      <button
                        type="button"
                        onClick={() => setConsoleOpen(false)}
                        aria-label="Hide console"
                        className="hover:text-[var(--text-primary)]"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="flex-1 overflow-y-auto px-3 py-1.5 font-mono text-[11px] space-y-1">
                    {consoleLogs.length === 0 ? (
                      <p className="text-[var(--text-muted)]">No console output yet.</p>
                    ) : (
                      consoleLogs.map((entry) => (
                        <div
                          key={entry.id}
                          className={
                            entry.level === 'error'
                              ? 'text-red-600 dark:text-red-400'
                              : entry.level === 'warn'
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-[var(--text-primary)]'
                          }
                        >
                          <span className="text-[var(--text-muted)] mr-2">{entry.level}</span>
                          <span className="break-words">{entry.message}</span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right: NCODE 2.0 Nova Multi-Agent Team + Deep Focus Engine */}
        <div className="w-full lg:w-[380px] xl:w-[420px] flex flex-col min-h-[260px] max-h-[48vh] lg:max-h-none bg-[var(--bg-canvas)] shrink-0">
          {/* Model + Agent/Focus Tabs */}
          <div className="px-3 py-2 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] flex items-center justify-between gap-2 shrink-0">
            <div className="inline-flex p-0.5 rounded-md bg-[var(--bg-subtle)] border border-[var(--border-hairline)]">
              <button
                type="button"
                onClick={() => setRightTab('agent')}
                className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors ${
                  rightTab === 'agent'
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Agent
              </button>
              <button
                type="button"
                onClick={() => setRightTab('focus')}
                className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors inline-flex items-center gap-1 ${
                  rightTab === 'focus'
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Clock className="w-3 h-3" />
                <span>Focus</span>
                {focusSession?.status === 'running' && (
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                )}
              </button>
            </div>

            <div
              role="radiogroup"
              aria-label={`${NCODE_BRAND_NAME} model`}
              className="inline-flex p-0.5 rounded-md bg-[var(--bg-subtle)] border border-[var(--border-hairline)] shrink-0"
            >
              {ALL_CODE_MODEL_IDS.map((id) => {
                const active = codeModel === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    title={CODE_MODELS[id].description}
                    onClick={() => setCodeModel(id)}
                    className={`px-2 py-1 rounded text-[11px] font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[var(--accent)] text-[var(--accent-fg)] shadow-xs'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {CODE_MODELS[id].shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          {rightTab === 'focus' ? (
            <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
              <div className="space-y-1">
                <h2 className="font-display text-sm font-semibold text-[var(--text-primary)]">
                  {NCODE_BRAND_NAME} Deep Focus
                </h2>
                <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                  Give {NCODE_BRAND_NAME} a big goal and a time budget up to 4 hours. It plans steps, edits files autonomously, checkpoints progress, and keeps building until done.
                </p>
              </div>

              {!focusSession || focusSession.status === 'idle' ? (
                <div className="space-y-3">
                  <div className="space-y-1">
                    <label htmlFor="ncode-focus-goal" className="text-xs font-medium text-[var(--text-primary)]">
                      Long-horizon goal
                    </label>
                    <textarea
                      id="ncode-focus-goal"
                      rows={3}
                      value={focusGoalInput}
                      onChange={(e) => setFocusGoalInput(e.target.value)}
                      placeholder="Example: Turn this into a polished productivity suite with sound alerts, keyboard shortcuts, localStorage stats, and dark mode."
                      className="w-full resize-none rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-xs font-medium text-[var(--text-primary)]">Focus duration</p>
                    <div className="grid grid-cols-3 gap-1.5">
                      {FOCUS_DURATION_OPTIONS.map((opt) => (
                        <button
                          key={opt.minutes}
                          type="button"
                          onClick={() => setFocusDurationMin(opt.minutes)}
                          className={`py-1.5 rounded-md border text-xs font-medium transition-colors ${
                            focusDurationMin === opt.minutes
                              ? 'border-[var(--accent)] bg-[var(--accent-tint)]/60 text-[var(--text-primary)]'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <label className="flex items-center justify-between gap-2 text-xs text-[var(--text-secondary)] py-1 cursor-pointer">
                    <span>Auto-apply edits during focus</span>
                    <input
                      type="checkbox"
                      checked={focusAutoApply}
                      onChange={(e) => setFocusAutoApply(e.target.checked)}
                      className="accent-[var(--accent)] w-4 h-4"
                    />
                  </label>

                  <button
                    type="button"
                    disabled={!focusGoalInput.trim() || isPlanningFocus}
                    onClick={() => void handleStartFocus()}
                    className="w-full h-9 inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] text-xs font-medium disabled:opacity-50"
                  >
                    {isPlanningFocus ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Planning focus steps…</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5" />
                        <span>Plan &amp; Start Focus</span>
                      </>
                    )}
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {/* Status + Clock card */}
                  <div className="p-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] uppercase tracking-wider text-[var(--accent-text)] font-semibold">
                        {focusSession.status}
                        {focusStepRunning ? ' · working' : ''}
                      </span>
                      <span className="font-mono text-xs font-semibold tabular-nums text-[var(--text-primary)]">
                        {formatFocusClock(elapsedMs)}
                        {remainingMs !== null ? ` / ${focusSession.durationMinutes}m` : ' · ∞'}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--text-primary)] leading-snug">{focusSession.goal}</p>

                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      {focusSession.status === 'running' ? (
                        <button
                          type="button"
                          onClick={handlePauseFocus}
                          className="h-7 px-2.5 inline-flex items-center gap-1 rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-xs font-medium text-[var(--text-primary)]"
                        >
                          <Pause className="w-3 h-3" />
                          <span>Pause</span>
                        </button>
                      ) : focusSession.status === 'paused' || focusSession.status === 'stopped' ? (
                        <button
                          type="button"
                          onClick={handleResumeFocus}
                          className="h-7 px-2.5 inline-flex items-center gap-1 rounded-md bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-medium"
                        >
                          <Play className="w-3 h-3" />
                          <span>Resume</span>
                        </button>
                      ) : null}

                      {(focusSession.status === 'running' || focusSession.status === 'paused') && (
                        <button
                          type="button"
                          onClick={handleStopFocus}
                          className="h-7 px-2.5 inline-flex items-center gap-1 rounded-md border border-red-300 dark:border-red-900/60 text-xs text-red-600 dark:text-red-400"
                        >
                          <Square className="w-3 h-3" />
                          <span>Stop</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          focusAbortRef.current?.abort();
                          setFocusSession(null);
                        }}
                        className="h-7 px-2.5 rounded-md border border-[var(--border-hairline)] text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] ml-auto"
                      >
                        New goal
                      </button>
                    </div>
                  </div>

                  {focusSession.lastError && (
                    <p className="p-2 rounded-lg border border-amber-300 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 text-[11px] text-amber-800 dark:text-amber-200">
                      {focusSession.lastError}
                    </p>
                  )}

                  {/* Step checklist */}
                  <ul className="space-y-1.5">
                    {focusSession.steps.map((step, i) => (
                      <li
                        key={step.id}
                        className={`p-2.5 rounded-lg border text-xs space-y-0.5 ${
                          step.status === 'active'
                            ? 'border-[var(--accent)] bg-[var(--accent-tint)]/40'
                            : step.status === 'done'
                              ? 'border-[var(--border-hairline)] bg-[var(--bg-surface)] opacity-85'
                              : step.status === 'failed'
                                ? 'border-red-300 dark:border-red-900/60 bg-red-50/60 dark:bg-red-950/20'
                                : 'border-[var(--border-hairline)] bg-[var(--bg-surface)]'
                        }`}
                      >
                        <div className="flex items-start gap-2">
                          <span className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums shrink-0 mt-0.5">
                            {step.status === 'done' ? '✓' : step.status === 'active' ? '▸' : step.status === 'failed' ? '!' : `${i + 1}.`}
                          </span>
                          <span className="text-[var(--text-primary)] leading-snug">{step.title}</span>
                        </div>
                        {step.summary && (
                          <p className="pl-5 text-[11px] text-[var(--text-muted)] line-clamp-2">{step.summary}</p>
                        )}
                      </li>
                    ))}
                  </ul>

                  {/* Add extra step mid-session */}
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={manualStepText}
                      onChange={(e) => setManualStepText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleAddFocusStep();
                      }}
                      placeholder="Queue another step…"
                      aria-label="Add focus step"
                      className="flex-1 min-w-0 h-8 px-2.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                    />
                    <button
                      type="button"
                      disabled={!manualStepText.trim()}
                      onClick={handleAddFocusStep}
                      className="h-8 px-2.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] disabled:opacity-40"
                    >
                      Add
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <>
              <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5">
                {messages.length === 0 && !isStreaming ? (
                  <div className="space-y-3">
                    <div className="space-y-1">
                      <h2 className="font-display text-sm font-semibold text-[var(--text-primary)]">
                        {NCODE_BRAND_NAME} Agent
                      </h2>
                      <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                        {CODE_MODELS[codeModel].description} Switch to <strong className="text-[var(--text-primary)]">Focus</strong> for multi-hour autonomous builds.
                      </p>
                    </div>
                    <div className="grid gap-1.5">
                      {[
                        'Build a full Kanban task board with drag-and-drop, tags, search, dark mode, and undo/redo',
                        'Build a rich habit & Pomodoro studio with analytics charts, streaks, sound cues, and storage',
                        'Review this project, fix bugs, edge cases, and any console errors',
                        'Upgrade UI craft, animations, keyboard shortcuts, and responsive mobile layout',
                      ].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => void handleRunAgent(preset)}
                          className="text-left px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--accent)] transition-colors"
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  messages.map((msg) => (
                    <div key={msg.id} className="space-y-2">
                      {msg.role === 'user' ? (
                        <div className="ml-6 rounded-xl bg-[var(--text-primary)] text-[var(--bg-surface)] px-3 py-2 text-xs leading-relaxed">
                          {msg.text}
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {msg.swarmAgents && msg.swarmAgents.length > 0 && (
                            <SwarmMatrixPanel
                              agents={msg.swarmAgents}
                              totalLines={msg.totalLinesWritten}
                            />
                          )}

                          {msg.teamStages && msg.teamStages.length > 0 && (
                            <div
                              aria-label="Multi-agent team handoff"
                              className="grid grid-cols-3 gap-1.5"
                            >
                              {msg.teamStages.map((stage) => (
                                <div
                                  key={stage.role}
                                  className={`rounded-lg border px-2 py-1.5 text-[10.5px] leading-snug ${
                                    stage.status === 'repaired'
                                      ? 'border-amber-400/50 bg-amber-50/70 dark:bg-amber-950/25'
                                      : stage.status === 'done'
                                        ? 'border-[var(--accent)]/35 bg-[var(--accent-tint)]/40'
                                        : 'border-[var(--border-hairline)] bg-[var(--bg-surface)]'
                                  }`}
                                >
                                  <p className="font-semibold text-[var(--text-primary)] truncate">
                                    {stage.title}
                                  </p>
                                  <p className="text-[var(--text-muted)] line-clamp-2 mt-0.5">
                                    {stage.summary}
                                  </p>
                                </div>
                              ))}
                            </div>
                          )}

                          {msg.steps && msg.steps.length > 0 && (
                            <ul className="space-y-1 pl-1">
                              {msg.steps.map((step, i) => (
                                <li
                                  key={i}
                                  className="font-mono text-[11px] text-[var(--text-muted)] flex items-center gap-1.5"
                                >
                                  <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)] shrink-0" />
                                  <span>{step}</span>
                                </li>
                              ))}
                            </ul>
                          )}

                          {msg.thinking && (
                            <ThinkingTracePanel
                              thinking={msg.thinking}
                              durationMs={msg.thinkingDurationMs}
                              mode={safeMode}
                              defaultExpanded={showThinkingDefault}
                            />
                          )}

                          {msg.error ? (
                            <p className="p-2.5 rounded-lg border border-red-300 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 text-xs text-red-700 dark:text-red-300">
                              {msg.error}
                            </p>
                          ) : (
                            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 text-xs">
                              <MarkdownRenderer content={msg.text} />
                              {(msg.modelName || msg.thinkingDurationMs) ? (
                                <p className="mt-2 font-mono text-[11px] text-[var(--text-muted)]">
                                  {[msg.modelName, msg.thinkingDurationMs ? formatDuration(msg.thinkingDurationMs) : '']
                                    .filter(Boolean)
                                    .join(' · ')}
                                </p>
                              ) : null}
                            </div>
                          )}

                          {msg.edits && msg.edits.length > 0 && (
                            <div className="space-y-1">
                              {msg.edits.map((edit) => (
                                <button
                                  key={edit.path}
                                  type="button"
                                  onClick={() => {
                                    setActivePath(edit.path);
                                    const fileNow = files.find((f) => f.path === edit.path);
                                    setActiveTab(fileNow?.pendingContent !== undefined ? 'diff' : 'editor');
                                  }}
                                  className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--accent)] text-left transition-colors"
                                >
                                  <div className="min-w-0">
                                    <p className="font-mono text-xs font-medium text-[var(--text-primary)] truncate">
                                      {edit.path}
                                    </p>
                                    <p className="text-[11px] text-[var(--text-muted)] truncate">
                                      {edit.summary}
                                    </p>
                                  </div>
                                  <span className="font-mono text-[11px] text-[var(--accent-text)] uppercase shrink-0">
                                    {edit.action}
                                  </span>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ))
                )}

                {isStreaming && (
                  <div className="space-y-2">
                    <SwarmMatrixPanel
                      agents={liveSwarmAgents}
                      totalLines={liveTotalLines}
                      isLive
                    />
                    <div className="grid grid-cols-3 gap-1.5" aria-label="Live multi-agent team progress">
                      {liveTeamStages.map((stage) => (
                        <div
                          key={stage.role}
                          className={`rounded-lg border px-2 py-1.5 text-[10.5px] leading-snug transition-colors ${
                            stage.status === 'active'
                              ? 'border-[var(--accent)] bg-[var(--accent-tint)]/60'
                              : stage.status === 'done' || stage.status === 'repaired'
                                ? 'border-[var(--accent)]/35 bg-[var(--bg-surface)]'
                                : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] opacity-70'
                          }`}
                        >
                          <p className="font-semibold text-[var(--text-primary)] truncate">
                            {stage.title}
                          </p>
                          <p className="text-[var(--text-muted)] line-clamp-2 mt-0.5">
                            {stage.summary}
                          </p>
                        </div>
                      ))}
                    </div>
                    {liveSteps.map((step, i) => (
                      <p key={i} className="font-mono text-[11px] text-[var(--accent-text)]">
                        ▸ {step}
                      </p>
                    ))}
                    {liveThought && (
                      <ThinkingTracePanel
                        thinking={liveThought}
                        isStreaming
                        mode={safeMode}
                        defaultExpanded={showThinkingDefault}
                      />
                    )}
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>

              {/* Agent prompt bar */}
              <div className="p-3 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] space-y-2 shrink-0">
                <textarea
                  rows={2}
                  value={instruction}
                  onChange={(e) => setInstruction(e.target.value)}
                  onKeyDown={(e) => {
                    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                      e.preventDefault();
                      void handleRunAgent();
                    }
                  }}
                  placeholder={`Ask ${NCODE_BRAND_NAME} to edit files, add features, or fix bugs…`}
                  aria-label={`${NCODE_BRAND_NAME} prompt`}
                  className="w-full resize-none rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
                />
                <div className="flex items-center justify-between gap-1.5">
                  <div
                    role="radiogroup"
                    aria-label="Reasoning power"
                    className="inline-flex flex-wrap items-center gap-0.5 p-0.5 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-hairline)] min-w-0"
                  >
                    {ALL_BRAIN_MODES.map((m) => {
                      const active = safeMode === m;
                      const locked = isCreatorOnlyMode(m) && !isCreator;
                      return (
                        <button
                          key={m}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          disabled={locked}
                          title={BRAIN_MODE_META[m].description}
                          onClick={() => setMode(m)}
                          className={`inline-flex items-center gap-0.5 px-1.5 py-1 rounded-md text-[10.5px] font-medium whitespace-nowrap transition-colors disabled:opacity-40 shrink-0 ${
                            active
                              ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          <DepthBars
                            level={BRAIN_MODE_META[m].depthBars}
                            big={Boolean(BRAIN_MODE_META[m].bigSignal) && active}
                          />
                          <span>{BRAIN_MODE_META[m].shortLabel}</span>
                          {locked && <Lock className="w-2.5 h-2.5 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>

                  {isStreaming ? (
                    <button
                      type="button"
                      onClick={() => abortRef.current?.abort()}
                      aria-label="Stop coding agent"
                      className="w-8 h-8 inline-flex items-center justify-center rounded-lg bg-[var(--text-primary)] text-[var(--bg-surface)] shrink-0"
                    >
                      <Square className="w-3.5 h-3.5 fill-current" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={!instruction.trim()}
                      onClick={() => void handleRunAgent()}
                      aria-label={`Send to ${NCODE_BRAND_NAME}`}
                      className="w-8 h-8 inline-flex items-center justify-center rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] disabled:opacity-40 shrink-0"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* New Project Template Picker Modal */}
      {templateModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45"
          onClick={() => setTemplateModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Create new ${NCODE_BRAND_NAME} project`}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-[var(--text-primary)]">
                Launch a new {NCODE_BRAND_NAME} project
              </h3>
              <button
                type="button"
                onClick={() => setTemplateModalOpen(false)}
                aria-label="Close modal"
                className="w-7 h-7 inline-flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid sm:grid-cols-2 gap-2.5">
              {NCODE_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => handleCreateProject(tpl.id)}
                  className="text-left p-3.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--accent)] transition-colors space-y-1"
                >
                  <p className="text-sm font-semibold text-[var(--text-primary)]">{tpl.name}</p>
                  <p className="text-xs text-[var(--text-muted)] leading-relaxed">{tpl.description}</p>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
