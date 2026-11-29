import type { Language } from '../i18n/types';

export type TtsPlaybackState = 'idle' | 'playing' | 'paused' | 'unsupported';

export function isTtsSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined'
  );
}

export function getVoiceForLanguage(language: Language): {
  voice: SpeechSynthesisVoice | null;
  hasNativeVoice: boolean;
} {
  if (!isTtsSupported()) return { voice: null, hasNativeVoice: false };
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return { voice: null, hasNativeVoice: language !== 'or' };

  if (language === 'or') {
    const odiaVoice = voices.find((v) => /^or(-|_|$)/i.test(v.lang) || /odia|oriya/i.test(v.name));
    if (odiaVoice) return { voice: odiaVoice, hasNativeVoice: true };
    const indianFallback = voices.find((v) => /-(IN)$/i.test(v.lang)) || null;
    return { voice: indianFallback, hasNativeVoice: false };
  }

  const enIn = voices.find((v) => /^en-IN/i.test(v.lang));
  const enAny = voices.find((v) => /^en/i.test(v.lang));
  return { voice: enIn || enAny || null, hasNativeVoice: Boolean(enIn || enAny) };
}

export function stopTts(): void {
  if (!isTtsSupported()) return;
  window.speechSynthesis.cancel();
}

export function pauseTts(): void {
  if (!isTtsSupported()) return;
  window.speechSynthesis.pause();
}

export function resumeTts(): void {
  if (!isTtsSupported()) return;
  window.speechSynthesis.resume();
}

export function sanitizeTextForSpeech(text: string): string {
  return text
    .replace(/https?:\/\/\S+/gi, '')
    .replace(/```[\s\S]*?```/g, '')
    .replace(/[`*_~#>|]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function speakText(
  text: string,
  language: Language,
  callbacks?: {
    onEnd?: () => void;
    onError?: () => void;
    onBoundary?: (charIndex: number) => void;
  }
): boolean {
  const cleanText = sanitizeTextForSpeech(text);
  if (!isTtsSupported() || !cleanText) {
    return false;
  }

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(cleanText);
  const { voice } = getVoiceForLanguage(language);
  if (voice) utterance.voice = voice;
  utterance.lang = language === 'or' ? 'or-IN' : 'en-IN';
  utterance.rate = 0.92;

  utterance.onend = () => callbacks?.onEnd?.();
  utterance.onerror = () => callbacks?.onError?.();
  utterance.onboundary = (event) => {
    if (typeof event.charIndex === 'number') {
      callbacks?.onBoundary?.(event.charIndex);
    }
  };

  window.speechSynthesis.speak(utterance);
  return true;
}
