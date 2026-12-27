import { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  AudioLines,
  Camera,
  Code2,
  Columns2,
  Database,
  FileText,
  Film,
  Globe,
  Link2,
  Loader2,
  Lock,
  Mic,
  MicOff,
  Paperclip,
  Puzzle,
  Sparkles,
  Square,
  X,
} from 'lucide-react';
import {
  ALL_BRAIN_MODES,
  BRAIN_MODE_META,
  LIMITS,
  type AttachmentPayload,
  type BrainMode,
} from '../types';
import { formatFileSize, generateId, isCreatorOnlyMode } from '../utils/chatLogic';
import { transcribeAudio } from '../services/chatApi';
import { DepthBars } from './ThinkingTracePanel';

interface ChatComposerProps {
  prompt: string;
  mode: BrainMode;
  webSearch: boolean;
  urlContext: boolean;
  sendOnEnter: boolean;
  isGenerating: boolean;
  isCreator: boolean;
  attachments: AttachmentPayload[];
  onPromptChange: (value: string) => void;
  onModeChange: (mode: BrainMode) => void;
  onLockedModeClick: (mode: BrainMode) => void;
  onToggleWebSearch: () => void;
  onToggleUrlContext: () => void;
  onOpenCamera: () => void;
  onOpenCodeMode: () => void;
  onOpenStudio: () => void;
  onOpenVoice?: () => void;
  onToggleCompare?: () => void;
  compareOpen?: boolean;
  onOpenVault?: () => void;
  onSaveAttachmentToVault?: (att: AttachmentPayload) => void;
  vaultCount?: number;
  selfAwarenessEnabled?: boolean;
  onAddAttachments: (files: AttachmentPayload[]) => void;
  onRemoveAttachment: (id: string) => void;
  onSend: () => void;
  onStop: () => void;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function getSpeechRecognitionCtor(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

async function readFileAsAttachment(file: File): Promise<AttachmentPayload | null> {
  if (file.size > LIMITS.ATTACHMENT_MAX_BYTES) return null;
  const id = generateId('att');
  const mime = file.type || 'application/octet-stream';

  if (mime.startsWith('image/') || mime === 'application/pdf' || mime.startsWith('audio/')) {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Failed to read file'));
      reader.readAsDataURL(file);
    });
    const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : '';
    return {
      id,
      name: file.name,
      mimeType: mime,
      size: file.size,
      dataBase64: base64,
      previewUrl: mime.startsWith('image/') ? dataUrl : undefined,
    };
  }

  // Plain text / code / markdown / csv
  const textContent = await file.text();
  return {
    id,
    name: file.name,
    mimeType: mime || 'text/plain',
    size: file.size,
    textContent: textContent.slice(0, 50000),
  };
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const res = String(reader.result || '');
      resolve(res.includes(',') ? res.split(',')[1] : '');
    };
    reader.onerror = () => reject(new Error('Could not read audio clip'));
    reader.readAsDataURL(blob);
  });
}

export function ChatComposer({
  prompt,
  mode,
  webSearch,
  urlContext,
  sendOnEnter,
  isGenerating,
  isCreator,
  attachments,
  onPromptChange,
  onModeChange,
  onLockedModeClick,
  onToggleWebSearch,
  onToggleUrlContext,
  onOpenCamera,
  onOpenCodeMode,
  onOpenStudio,
  onOpenVoice,
  onToggleCompare,
  compareOpen = false,
  onOpenVault,
  onSaveAttachmentToVault,
  vaultCount = 0,
  selfAwarenessEnabled = false,
  onAddAttachments,
  onRemoveAttachment,
  onSend,
  onStop,
}: ChatComposerProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pluginsRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  const [isListening, setIsListening] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [pluginsOpen, setPluginsOpen] = useState(false);
  const [attachError, setAttachError] = useState('');

  const canSend = !isGenerating && !isTranscribing && (prompt.trim().length > 0 || attachments.length > 0);
  const mediaRecorderSupported =
    typeof window !== 'undefined' &&
    typeof MediaRecorder !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia);
  const voiceSupported = mediaRecorderSupported || Boolean(getSpeechRecognitionCtor());

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(200, Math.max(48, el.scrollHeight))}px`;
  }, [prompt]);

  useEffect(() => {
    if (!pluginsOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (pluginsRef.current && !pluginsRef.current.contains(e.target as Node)) {
        setPluginsOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPluginsOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [pluginsOpen]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    setAttachError('');
    const list = Array.from(event.target.files || []);
    event.target.value = '';
    if (list.length === 0) return;

    const remaining = LIMITS.ATTACHMENTS_MAX - attachments.length;
    if (remaining <= 0) {
      setAttachError(`Up to ${LIMITS.ATTACHMENTS_MAX} files can be attached per message.`);
      return;
    }

    const toProcess = list.slice(0, remaining);
    const parsed: AttachmentPayload[] = [];
    for (const file of toProcess) {
      if (file.size > LIMITS.ATTACHMENT_MAX_BYTES) {
        setAttachError(`"${file.name}" exceeds the 6 MB limit.`);
        continue;
      }
      try {
        const att = await readFileAsAttachment(file);
        if (att) parsed.push(att);
      } catch {
        setAttachError(`Could not read "${file.name}".`);
      }
    }
    if (parsed.length > 0) onAddAttachments(parsed);
  };

  const startWebSpeechFallback = () => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setAttachError('Microphone transcription is not supported in this browser.');
      return;
    }
    try {
      const rec = new Ctor();
      rec.lang = 'en-US';
      rec.continuous = false;
      rec.interimResults = false;
      rec.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript || '';
        if (transcript.trim()) {
          onPromptChange(prompt ? `${prompt.trimEnd()} ${transcript.trim()}` : transcript.trim());
        }
      };
      rec.onend = () => setIsListening(false);
      rec.onerror = () => setIsListening(false);
      recognitionRef.current = rec;
      setIsListening(true);
      rec.start();
    } catch {
      setIsListening(false);
    }
  };

  const handleToggleVoice = async () => {
    setAttachError('');

    if (isListening) {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
        return;
      }
      if (recognitionRef.current) {
        recognitionRef.current.stop();
        setIsListening(false);
        return;
      }
    }

    if (mediaRecorderSupported) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaStreamRef.current = stream;
        const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
          ? 'audio/webm;codecs=opus'
          : MediaRecorder.isTypeSupported('audio/webm')
            ? 'audio/webm'
            : '';
        const recorder = mimeType
          ? new MediaRecorder(stream, { mimeType })
          : new MediaRecorder(stream);
        audioChunksRef.current = [];
        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) audioChunksRef.current.push(ev.data);
        };
        recorder.onstop = async () => {
          setIsListening(false);
          stream.getTracks().forEach((t) => t.stop());
          mediaStreamRef.current = null;
          const recordedMime = recorder.mimeType || 'audio/webm';
          const blob = new Blob(audioChunksRef.current, { type: recordedMime });
          if (blob.size < 256) return;

          setIsTranscribing(true);
          try {
            const base64 = await blobToBase64(blob);
            const cleanMime = recordedMime.split(';')[0] || 'audio/webm';
            const text = await transcribeAudio(base64, cleanMime);
            if (text) {
              onPromptChange(prompt ? `${prompt.trimEnd()} ${text}` : text);
            } else {
              setAttachError('No speech detected in that recording.');
            }
          } catch (err) {
            setAttachError(
              err instanceof Error ? err.message : 'Could not transcribe audio recording.'
            );
          } finally {
            setIsTranscribing(false);
          }
        };
        mediaRecorderRef.current = recorder;
        recorder.start();
        setIsListening(true);
        return;
      } catch {
        // Fallback to browser SpeechRecognition if mic denied or MediaRecorder fails
        startWebSpeechFallback();
        return;
      }
    }

    startWebSpeechFallback();
  };

  const activePluginCount = (webSearch ? 1 : 0) + (urlContext ? 1 : 0);

  return (
    <div className="w-full max-w-[900px] mx-auto px-3 sm:px-4 pb-4 pt-2">
      {attachError && (
        <p className="text-xs text-red-600 dark:text-red-400 mb-2 px-1" role="alert">
          {attachError}
        </p>
      )}

      <div className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-[var(--shadow-surface)] focus-within:border-[var(--accent)] transition-colors">
        {/* Attached files preview */}
        {attachments.length > 0 && (
          <div className="flex flex-wrap gap-2 px-3.5 pt-3">
            {attachments.map((att) => (
              <div
                key={att.id}
                className="flex items-center gap-2 pl-2 pr-1.5 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-xs"
              >
                {att.previewUrl ? (
                  <img
                    src={att.previewUrl}
                    alt={att.name}
                    className="w-7 h-7 rounded object-cover shrink-0"
                  />
                ) : (
                  <FileText className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                )}
                <div className="min-w-0">
                  <p className="truncate max-w-[140px] font-medium text-[var(--text-primary)]">
                    {att.name}
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                    {formatFileSize(att.size)}
                  </p>
                </div>
                {onSaveAttachmentToVault && (
                  <button
                    type="button"
                    onClick={() => onSaveAttachmentToVault(att)}
                    title="Save to 512 MB Vault"
                    aria-label={`Save ${att.name} to Vault`}
                    className="p-1 rounded text-[var(--accent-text)] hover:bg-[var(--accent-tint)]"
                  >
                    <Database className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onRemoveAttachment(att.id)}
                  aria-label={`Remove ${att.name}`}
                  className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Text input */}
        <textarea
          ref={textareaRef}
          rows={1}
          value={prompt}
          onChange={(e) => onPromptChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && sendOnEnter) {
              e.preventDefault();
              if (canSend) onSend();
            }
          }}
          placeholder={
            isListening
              ? 'Recording audio… tap the mic button to transcribe'
              : isTranscribing
                ? 'Transcribing audio with Noesis Ears…'
                : 'Ask anything, paste code, or attach a file…'
          }
          aria-label="Message Noesis"
          className="w-full resize-none bg-transparent px-4 pt-3.5 pb-2 text-[15px] leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none max-h-[200px]"
        />

        {/* Composer toolbar */}
        <div className="flex flex-wrap md:flex-nowrap items-center justify-between gap-1.5 px-2.5 sm:px-3 pb-2.5 pt-1">
          <div className="flex items-center gap-1 min-w-0 flex-wrap md:flex-nowrap">
            {/* Model & reasoning selector */}
            <div
              role="radiogroup"
              aria-label="Reasoning depth"
              className="inline-flex items-center p-0.5 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-hairline)] flex-wrap md:flex-nowrap"
            >
              {ALL_BRAIN_MODES.map((m) => {
                const active = mode === m;
                const locked = isCreatorOnlyMode(m) && !isCreator;
                return (
                  <button
                    key={m}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    title={
                      locked
                        ? `${BRAIN_MODE_META[m].label} is reserved for the Creator account.`
                        : BRAIN_MODE_META[m].description
                    }
                    onClick={() => {
                      if (locked) {
                        onLockedModeClick(m);
                        return;
                      }
                      onModeChange(m);
                    }}
                    className={`inline-flex items-center gap-1 px-1.5 sm:px-2 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? BRAIN_MODE_META[m].bigSignal
                          ? 'bg-[var(--accent-tint)] text-[var(--accent-text)] font-semibold border border-[var(--accent)]/40 shadow-xs'
                          : 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                        : locked
                          ? 'text-[var(--text-muted)]/60 hover:text-[var(--text-muted)]'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {(active || BRAIN_MODE_META[m].bigSignal) && (
                      <DepthBars
                        level={BRAIN_MODE_META[m].depthBars}
                        big={Boolean(BRAIN_MODE_META[m].bigSignal)}
                      />
                    )}
                    {locked && <Lock className="w-2.5 h-2.5 shrink-0" />}
                    <span>{BRAIN_MODE_META[m].shortLabel}</span>
                  </button>
                );
              })}
            </div>

            {/* Plugins popover trigger */}
            <div className="relative" ref={pluginsRef}>
              <button
                type="button"
                onClick={() => setPluginsOpen((prev) => !prev)}
                aria-expanded={pluginsOpen}
                aria-haspopup="menu"
                aria-label="Open plugins menu"
                title={activePluginCount > 0 ? `Plugins (${activePluginCount} active)` : 'Plugins'}
                className={`h-8 inline-flex items-center gap-1 px-2 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                  pluginsOpen || activePluginCount > 0
                    ? 'bg-[var(--accent-tint)] border-[var(--accent)]/40 text-[var(--accent-text)]'
                    : 'border-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Puzzle className="w-3.5 h-3.5" />
                {activePluginCount > 0 && (
                  <span className="font-mono text-[11px]">{activePluginCount}</span>
                )}
              </button>

              {pluginsOpen && (
                <div
                  role="menu"
                  aria-label="Noesis plugins"
                  className="absolute bottom-full left-0 mb-2 w-72 sm:w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-xl p-1.5 z-40 space-y-0.5"
                >
                  <button
                    type="button"
                    role="menuitemcheckbox"
                    aria-checked={webSearch}
                    onClick={onToggleWebSearch}
                    className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-left hover:bg-[var(--bg-subtle)] transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Globe className="w-4 h-4 text-[var(--accent-text)] shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[var(--text-primary)]">Web Search</p>
                        <p className="text-[11px] text-[var(--text-muted)]">
                          Live web grounding &amp; citations
                        </p>
                      </div>
                    </div>
                    <span className="text-[11px] font-mono text-[var(--text-muted)] shrink-0">
                      {webSearch ? 'ON' : 'OFF'}
                    </span>
                  </button>

                  <button
                    type="button"
                    role="menuitemcheckbox"
                    aria-checked={urlContext}
                    onClick={onToggleUrlContext}
                    className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-left hover:bg-[var(--bg-subtle)] transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Link2 className="w-4 h-4 text-[var(--accent-text)] shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[var(--text-primary)]">Link Reader</p>
                        <p className="text-[11px] text-[var(--text-muted)]">
                          Inspect pasted URLs automatically
                        </p>
                      </div>
                    </div>
                    <span className="text-[11px] font-mono text-[var(--text-muted)] shrink-0">
                      {urlContext ? 'ON' : 'OFF'}
                    </span>
                  </button>

                  <div className="my-1 border-t border-[var(--border-hairline)]" />

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setPluginsOpen(false);
                      onOpenCodeMode();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left hover:bg-[var(--bg-subtle)] transition-colors"
                  >
                    <Code2 className="w-4 h-4 text-[var(--accent-text)] shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[var(--text-primary)]">NCODE 2.0 Nova</p>
                      <p className="text-[11px] text-[var(--text-muted)] truncate">
                        Multi-agent team, CRTS sandbox &amp; focus
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setPluginsOpen(false);
                      onOpenCamera();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left hover:bg-[var(--bg-subtle)] transition-colors"
                  >
                    <Camera className="w-4 h-4 text-[var(--accent-text)] shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[var(--text-primary)]">Camera Vision (Eyes)</p>
                      <p className="text-[11px] text-[var(--text-muted)] truncate">
                        Capture a photo for visual analysis
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setPluginsOpen(false);
                      void handleToggleVoice();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left hover:bg-[var(--bg-subtle)] transition-colors"
                  >
                    <Mic className="w-4 h-4 text-[var(--accent-text)] shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[var(--text-primary)]">Audio Ears</p>
                      <p className="text-[11px] text-[var(--text-muted)] truncate">
                        Record voice clip & transcribe to text
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setPluginsOpen(false);
                      onOpenStudio();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left hover:bg-[var(--bg-subtle)] transition-colors"
                  >
                    <Film className="w-4 h-4 text-[var(--accent-text)] shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[var(--text-primary)]">Studio 3.0</p>
                      <p className="text-[11px] text-[var(--text-muted)] truncate">
                        Layers, 5-try self-critique art &amp; WebM video
                      </p>
                    </div>
                  </button>

                  {onOpenVault && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setPluginsOpen(false);
                        onOpenVault();
                      }}
                      className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-left hover:bg-[var(--bg-subtle)] transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Database className="w-4 h-4 text-[var(--accent-text)] shrink-0" />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[var(--text-primary)]">512 MB Vault</p>
                          <p className="text-[11px] text-[var(--text-muted)] truncate">
                            Shared photos, files &amp; memories used in chat
                          </p>
                        </div>
                      </div>
                      <span className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums shrink-0">
                        {vaultCount}
                      </span>
                    </button>
                  )}

                  {selfAwarenessEnabled && (
                    <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[var(--accent-tint)]/35 text-[11px] text-[var(--accent-text)]">
                      <Sparkles className="w-3.5 h-3.5 shrink-0" />
                      <span>Self-Awareness active · try &ldquo;open YouTube&rdquo;</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-0.5 sm:gap-1 ml-auto shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/*,audio/*,.pdf,.txt,.md,.csv,.json,.js,.ts,.tsx,.jsx,.py,.html,.css,.sql,.xml,.yaml,.yml"
              onChange={handleFileChange}
              className="hidden"
              aria-hidden="true"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              aria-label="Attach files, audio, or images"
              title="Attach files, audio, or images"
              className="w-8 h-8 sm:w-9 sm:h-9 inline-flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors"
            >
              <Paperclip className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onOpenCamera}
              aria-label="Open camera vision"
              title="Snap a photo (Eyes)"
              className="w-8 h-8 sm:w-9 sm:h-9 inline-flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors"
            >
              <Camera className="w-4 h-4" />
            </button>

            {onToggleCompare && (
              <button
                type="button"
                onClick={onToggleCompare}
                aria-pressed={compareOpen}
                aria-label={compareOpen ? 'Exit side-by-side compare' : 'Compare two models side-by-side'}
                title="Side-by-Side Compare"
                className={`w-8 h-8 sm:w-9 sm:h-9 inline-flex items-center justify-center rounded-lg transition-colors ${
                  compareOpen
                    ? 'bg-[var(--accent-tint)] text-[var(--accent-text)] border border-[var(--accent)]/40'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
                }`}
              >
                <Columns2 className="w-4 h-4" />
              </button>
            )}

            {onOpenVoice && (
              <button
                type="button"
                onClick={onOpenVoice}
                aria-label="Open live voice conversation"
                title="Live Voice Mode"
                className="w-8 h-8 sm:w-9 sm:h-9 inline-flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:text-[var(--accent-text)] hover:bg-[var(--accent-tint)]/60 transition-colors"
              >
                <AudioLines className="w-4 h-4" />
              </button>
            )}

            {voiceSupported && (
              <button
                type="button"
                disabled={isTranscribing}
                onClick={() => void handleToggleVoice()}
                aria-label={isListening ? 'Stop recording audio' : 'Record voice input'}
                aria-pressed={isListening}
                title={isListening ? 'Stop recording & transcribe' : 'Dictate voice (Ears)'}
                className={`w-8 h-8 sm:w-9 sm:h-9 inline-flex items-center justify-center rounded-lg transition-colors disabled:opacity-60 ${
                  isListening
                    ? 'bg-red-100 text-red-700 dark:bg-red-950/50 dark:text-red-300'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
                }`}
              >
                {isTranscribing ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : isListening ? (
                  <MicOff className="w-4 h-4" />
                ) : (
                  <Mic className="w-4 h-4" />
                )}
              </button>
            )}

            {isGenerating ? (
              <button
                type="button"
                onClick={onStop}
                aria-label="Stop generating"
                className="w-8 h-8 sm:w-9 sm:h-9 inline-flex items-center justify-center rounded-lg bg-[var(--text-primary)] text-[var(--bg-surface)] hover:opacity-90 transition-opacity"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onSend}
                disabled={!canSend}
                aria-label="Send message"
                className={`w-8 h-8 sm:w-9 sm:h-9 inline-flex items-center justify-center rounded-lg transition-colors ${
                  canSend
                    ? 'bg-[var(--accent)] text-[var(--accent-fg)] hover:bg-[var(--accent-hover)]'
                    : 'bg-[var(--bg-subtle)] text-[var(--text-muted)] cursor-not-allowed'
                }`}
              >
                <ArrowUp className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      <p className="text-[11px] text-[var(--text-muted)] text-center mt-2">
        Noesis can make mistakes. Verify important facts, calculations, and code.
      </p>
    </div>
  );
}
