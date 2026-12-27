export type VoiceStatus = 'idle' | 'listening' | 'thinking' | 'speaking' | 'error';

export function getVoiceStatusLabel(status: VoiceStatus): string {
  switch (status) {
    case 'listening':
      return 'Listening…';
    case 'thinking':
      return 'Thinking…';
    case 'speaking':
      return 'Speaking…';
    case 'error':
      return 'Microphone unavailable';
    default:
      return 'Ready';
  }
}

export function clampMicLevel(raw: number): number {
  if (!Number.isFinite(raw)) return 0;
  return Math.max(0, Math.min(1, Number(raw.toFixed(3))));
}

/**
 * Strips Markdown formatting and lengthy fenced code blocks so TTS playback
 * reads naturally without spelling out backticks or syntax symbols.
 */
export function cleanTextForSpeech(raw: string, maxChars = 750): string {
  const withoutCode = (raw || '')
    .replace(/```[\s\S]*?```/g, ' I included a code block on screen. ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/!\[[^\]]*\]\([^)]+\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/^[#>*\-\d.]+\s+/gm, '')
    .replace(/[*_~]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (withoutCode.length <= maxChars) return withoutCode;
  const cut = withoutCode.slice(0, maxChars);
  const lastSentence = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '), cut.lastIndexOf('? '));
  return lastSentence > maxChars * 0.4 ? cut.slice(0, lastSentence + 1) : `${cut.trimEnd()}…`;
}
