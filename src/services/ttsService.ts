import type { Language } from '../i18n/types';

export type TtsPlaybackState = 'idle' | 'playing' | 'paused' | 'unsupported';

export function isTtsSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined'
  );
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

export function speakText(
  text: string,
  language: Language,
  callbacks?: {
    onEnd?: () => void;
    onError?: () => void;
  }
): boolean {
  if (!isTtsSupported() || !text.trim()) {
    return false;
  }

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = language === 'or' ? 'or-IN' : 'en-IN';
  utterance.rate = 0.92; // Slightly slower for elderly & stressful situations

  utterance.onend = () => callbacks?.onEnd?.();
  utterance.onerror = () => callbacks?.onError?.();

  window.speechSynthesis.speak(utterance);
  return true;
}
