import { useCallback, useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Square, Volume2, X } from 'lucide-react';
import { clampMicLevel, cleanTextForSpeech, getVoiceStatusLabel, type VoiceStatus } from '../utils/voiceLogic';
import { synthesizeSpeech } from '../services/chatApi';
import type { BrainMode, TtsVoice } from '../types';

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

interface LiveVoiceOverlayProps {
  open: boolean;
  modeLabel: string;
  mode: BrainMode;
  voice: TtsVoice;
  useNeuralVoice: boolean;
  onClose: () => void;
  onSubmitVoiceTurn: (transcript: string) => Promise<string>;
}

export function LiveVoiceOverlay({
  open,
  modeLabel,
  voice,
  useNeuralVoice,
  onClose,
  onSubmitVoiceTurn,
}: LiveVoiceOverlayProps) {
  const [status, setStatus] = useState<VoiceStatus>('idle');
  const [muted, setMuted] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [assistantText, setAssistantText] = useState('');
  const [errorText, setErrorText] = useState('');
  const [micLevel, setMicLevel] = useState(0);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const openRef = useRef(open);
  const mutedRef = useRef(muted);
  const busyRef = useRef(false);

  openRef.current = open;
  mutedRef.current = muted;

  const stopPlayback = useCallback(() => {
    try {
      audioRef.current?.pause();
      audioRef.current = null;
    } catch {
      // ignore
    }
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
    try {
      window.speechSynthesis?.cancel();
    } catch {
      // ignore
    }
  }, []);

  const stopAudioMeter = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
    mediaStreamRef.current = null;
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setMicLevel(0);
  }, []);

  const stopRecognition = useCallback(() => {
    try {
      recognitionRef.current?.abort();
    } catch {
      // ignore
    }
    recognitionRef.current = null;
  }, []);

  const startListening = useCallback(() => {
    if (!openRef.current || mutedRef.current || busyRef.current) return;
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SR = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SR) {
      setStatus('error');
      setErrorText('Speech recognition is not supported in this browser. Try Chrome, Edge, or Safari.');
      return;
    }

    stopRecognition();
    const rec = new SR();
    rec.continuous = false;
    rec.interimResults = true;
    rec.lang = 'en-US';

    let finalText = '';

    rec.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const res = event.results[i];
        const piece = res[0]?.transcript || '';
        if (res.isFinal) {
          finalText += piece;
        } else {
          interim += piece;
        }
      }
      setTranscript((finalText + ' ' + interim).trim());
    };

    rec.onerror = (event) => {
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        setStatus('error');
        setErrorText('Microphone permission denied. Allow mic access in your browser settings and try again.');
        return;
      }
      if (event.error !== 'no-speech' && event.error !== 'aborted') {
        setErrorText(`Voice input hiccup: ${event.error}`);
      }
    };

    rec.onend = () => {
      const cleaned = finalText.trim();
      if (!openRef.current || mutedRef.current || busyRef.current) return;
      if (cleaned.length >= 2) {
        void handleVoiceSubmit(cleaned);
      } else {
        setTimeout(() => startListening(), 250);
      }
    };

    recognitionRef.current = rec;
    setErrorText('');
    setStatus('listening');
    try {
      rec.start();
    } catch {
      // ignore double-start
    }
  }, [stopRecognition]);

  const speakResponse = useCallback(
    async (text: string) => {
      const spoken = cleanTextForSpeech(text);
      if (!spoken || !openRef.current) return;
      setStatus('speaking');

      if (useNeuralVoice) {
        try {
          const blob = await synthesizeSpeech(spoken, voice);
          if (!openRef.current) return;
          const url = URL.createObjectURL(blob);
          audioUrlRef.current = url;
          const audio = new Audio(url);
          audioRef.current = audio;
          await new Promise<void>((resolve) => {
            audio.onended = () => resolve();
            audio.onerror = () => resolve();
            void audio.play().catch(() => resolve());
          });
          stopPlayback();
          return;
        } catch {
          // fallback to browser speech synthesis
        }
      }

      if (typeof window !== 'undefined' && 'speechSynthesis' in window && openRef.current) {
        await new Promise<void>((resolve) => {
          const utter = new SpeechSynthesisUtterance(spoken);
          utter.rate = 1.02;
          utter.onend = () => resolve();
          utter.onerror = () => resolve();
          window.speechSynthesis.speak(utter);
        });
      }
    },
    [stopPlayback, useNeuralVoice, voice]
  );

  const handleVoiceSubmit = useCallback(
    async (text: string) => {
      if (busyRef.current) return;
      busyRef.current = true;
      stopRecognition();
      setTranscript(text);
      setAssistantText('');
      setStatus('thinking');
      try {
        const reply = await onSubmitVoiceTurn(text);
        if (!openRef.current) return;
        setAssistantText(reply);
        await speakResponse(reply);
      } catch (err) {
        setErrorText(err instanceof Error ? err.message : 'Could not complete voice turn.');
      } finally {
        busyRef.current = false;
        if (openRef.current && !mutedRef.current) {
          startListening();
        } else if (openRef.current) {
          setStatus('idle');
        }
      }
    },
    [onSubmitVoiceTurn, speakResponse, startListening, stopRecognition]
  );

  useEffect(() => {
    if (!open) {
      busyRef.current = false;
      stopRecognition();
      stopPlayback();
      stopAudioMeter();
      setStatus('idle');
      setTranscript('');
      setAssistantText('');
      setErrorText('');
      return;
    }

    // Start real microphone amplitude meter
    if (navigator.mediaDevices?.getUserMedia) {
      void navigator.mediaDevices
        .getUserMedia({ audio: true })
        .then((stream) => {
          if (!openRef.current) {
            stream.getTracks().forEach((t) => t.stop());
            return;
          }
          mediaStreamRef.current = stream;
          const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
          if (!Ctx) return;
          const ctx = new Ctx();
          audioCtxRef.current = ctx;
          const source = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 256;
          source.connect(analyser);
          const buf = new Uint8Array(analyser.frequencyBinCount);
          const tick = () => {
            if (!openRef.current) return;
            analyser.getByteTimeDomainData(buf);
            let sum = 0;
            for (let i = 0; i < buf.length; i += 1) {
              const v = (buf[i] - 128) / 128;
              sum += v * v;
            }
            const rms = Math.sqrt(sum / buf.length);
            setMicLevel(clampMicLevel(rms * 3.8));
            rafRef.current = requestAnimationFrame(tick);
          };
          rafRef.current = requestAnimationFrame(tick);
        })
        .catch(() => {
          // Recognition will show permission error if denied
        });
    }

    startListening();
    return () => {
      stopRecognition();
      stopPlayback();
      stopAudioMeter();
    };
  }, [open, startListening, stopAudioMeter, stopPlayback, stopRecognition]);

  if (!open) return null;

  const ringScale = status === 'listening' ? 1 + micLevel * 0.42 : status === 'speaking' ? 1.18 : 1;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Live Voice Conversation"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4"
    >
      <div className="w-full max-w-md rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-2xl p-6 flex flex-col items-center gap-5 text-center">
        <div className="w-full flex items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
          <span className="font-mono">{modeLabel} · Voice Mode</span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close voice conversation"
            className="p-1.5 rounded-lg hover:bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Audio-reactive ring */}
        <div className="relative flex items-center justify-center w-36 h-36 my-1">
          <div
            className="absolute inset-0 rounded-full bg-[var(--accent)]/15 transition-transform duration-150"
            style={{ transform: `scale(${ringScale})` }}
          />
          <div
            className="w-24 h-24 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] flex items-center justify-center shadow-lg transition-transform duration-150"
            style={{ transform: `scale(${status === 'thinking' ? 0.96 : 1})` }}
          >
            {status === 'speaking' ? (
              <Volume2 className="w-9 h-9" />
            ) : muted ? (
              <MicOff className="w-9 h-9" />
            ) : (
              <Mic className="w-9 h-9" />
            )}
          </div>
        </div>

        <div className="space-y-1.5 min-h-[72px] w-full">
          <p className="font-display text-lg font-semibold text-[var(--text-primary)]">
            {muted ? 'Microphone muted' : getVoiceStatusLabel(status)}
          </p>
          {transcript && (
            <p className="text-xs text-[var(--text-secondary)] line-clamp-2">
              “{transcript}”
            </p>
          )}
          {assistantText && (
            <p className="text-xs text-[var(--text-muted)] line-clamp-3 pt-1">
              {assistantText}
            </p>
          )}
          {errorText && (
            <p className="text-xs text-red-600 dark:text-red-400 pt-1">{errorText}</p>
          )}
        </div>

        <div className="flex items-center gap-2.5 w-full justify-center">
          <button
            type="button"
            onClick={() => {
              const next = !muted;
              setMuted(next);
              if (next) {
                stopRecognition();
                setStatus('idle');
              } else {
                startListening();
              }
            }}
            className="h-10 px-4 inline-flex items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-subtle)] text-xs font-medium text-[var(--text-primary)] transition-colors"
          >
            {muted ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
            <span>{muted ? 'Resume mic' : 'Mute'}</span>
          </button>
          {status === 'speaking' && (
            <button
              type="button"
              onClick={() => {
                stopPlayback();
                if (!muted) startListening();
              }}
              className="h-10 px-4 inline-flex items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-subtle)] text-xs font-medium text-[var(--text-primary)] transition-colors"
            >
              <Square className="w-3.5 h-3.5" />
              <span>Interrupt</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="h-10 px-4 rounded-xl bg-[var(--text-primary)] text-[var(--bg-surface)] text-xs font-medium hover:opacity-90 transition-opacity"
          >
            End voice
          </button>
        </div>

        <p className="text-[11px] text-[var(--text-muted)]">
          Hands-free free-tier voice loop · Speak naturally and pause to send
        </p>
      </div>
    </div>
  );
}
