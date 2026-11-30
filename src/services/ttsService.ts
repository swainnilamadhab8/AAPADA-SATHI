import type { Language } from '../i18n/types';
import { getApiBaseUrl } from './alertsService';

export type TtsPlaybackState = 'idle' | 'playing' | 'paused' | 'unsupported';

let currentSpeechId: string | null = null;
let currentAudio: HTMLAudioElement | null = null;
let currentAudioUrl: string | null = null;
let currentAbort: AbortController | null = null;
const ttsCache = new Map<string, { blob: Blob }>();
const listeners = new Set<(activeId: string | null) => void>();

function notifySpeechListeners(activeId: string | null) {
  currentSpeechId = activeId;
  listeners.forEach((cb) => cb(activeId));
}

export function subscribeActiveSpeech(cb: (activeId: string | null) => void): () => void {
  listeners.add(cb);
  cb(currentSpeechId);
  return () => {
    listeners.delete(cb);
  };
}

export function getActiveSpeechId(): string | null {
  return currentSpeechId;
}

export function isBrowserTtsSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined'
  );
}

export function isTtsSupported(): boolean {
  return isBrowserTtsSupported() || Boolean(getApiBaseUrl());
}

export function getVoiceForLanguage(language: Language): {
  voice: SpeechSynthesisVoice | null;
  hasNativeVoice: boolean;
} {
  if (!isBrowserTtsSupported()) return { voice: null, hasNativeVoice: false };
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return { voice: null, hasNativeVoice: language !== 'or' };

  if (language === 'or') {
    const odiaVoice = voices.find(
      (v) => /^or(-|_|$)/i.test(v.lang) || /odia|oriya/i.test(v.name)
    );
    if (odiaVoice) return { voice: odiaVoice, hasNativeVoice: true };
    return { voice: null, hasNativeVoice: false };
  }

  const enIn = voices.find((v) => /^en-IN/i.test(v.lang));
  const enAny = voices.find((v) => /^en/i.test(v.lang));
  return { voice: enIn || enAny || null, hasNativeVoice: Boolean(enIn || enAny) };
}

function cleanupAudioElement() {
  if (currentAbort) {
    currentAbort.abort();
    currentAbort = null;
  }
  if (currentAudio) {
    currentAudio.pause();
    currentAudio.onended = null;
    currentAudio.onerror = null;
    currentAudio = null;
  }
  if (currentAudioUrl) {
    URL.revokeObjectURL(currentAudioUrl);
    currentAudioUrl = null;
  }
}

export function stopTts(): void {
  cleanupAudioElement();
  if (isBrowserTtsSupported()) {
    window.speechSynthesis.cancel();
  }
  notifySpeechListeners(null);
}

export function pauseTts(): void {
  if (currentAudio && !currentAudio.paused) {
    currentAudio.pause();
    return;
  }
  if (isBrowserTtsSupported()) {
    window.speechSynthesis.pause();
  }
}

export function resumeTts(): void {
  if (currentAudio && currentAudio.paused) {
    void currentAudio.play();
    return;
  }
  if (isBrowserTtsSupported()) {
    window.speechSynthesis.resume();
  }
}

export function sanitizeTextForSpeech(text: string): string {
  return text
    .replace(/https?:\/\/\S+/gi, '')
    .replace(/```[\s\S]*?```/g, '')
    .replace(/[`*_~#>|]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

async function playBackendTts(
  cleanText: string,
  language: Language,
  id: string,
  callbacks?: { onEnd?: () => void; onError?: () => void }
): Promise<boolean> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
    return false;
  }

  const cacheKey = `${language}:${cleanText}`;
  let blob = ttsCache.get(cacheKey)?.blob || null;

  if (!blob) {
    const controller = new AbortController();
    currentAbort = controller;
    const timer = window.setTimeout(() => controller.abort(), 32000);
    try {
      const res = await fetch(`${baseUrl}/api/citizen/voice/speak`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({ text: cleanText, language }),
      });
      if (!res.ok) return false;
      const data = (await res.json().catch(() => ({}))) as {
        audioBase64?: string;
        mimeType?: string;
      };
      if (!data.audioBase64) return false;
      const bin = atob(data.audioBase64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
      blob = new Blob([bytes], { type: data.mimeType || 'audio/wav' });
      if (ttsCache.size > 40) {
        const firstKey = ttsCache.keys().next().value;
        if (firstKey) ttsCache.delete(firstKey);
      }
      ttsCache.set(cacheKey, { blob });
    } catch {
      return false;
    } finally {
      window.clearTimeout(timer);
      if (currentAbort === controller) currentAbort = null;
    }
  }

  if (currentSpeechId !== id) return false;

  const url = URL.createObjectURL(blob);
  const audio = new Audio(url);
  currentAudio = audio;
  currentAudioUrl = url;

  audio.onended = () => {
    cleanupAudioElement();
    if (currentSpeechId === id) notifySpeechListeners(null);
    callbacks?.onEnd?.();
  };
  audio.onerror = () => {
    cleanupAudioElement();
    if (currentSpeechId === id) notifySpeechListeners(null);
    callbacks?.onError?.();
  };

  try {
    await audio.play();
    return true;
  } catch {
    cleanupAudioElement();
    return false;
  }
}

export function speakText(
  text: string,
  language: Language,
  callbacks?: {
    speechId?: string;
    onEnd?: () => void;
    onError?: () => void;
    onBoundary?: (charIndex: number) => void;
  }
): boolean {
  const cleanText = sanitizeTextForSpeech(text);
  if (!cleanText) {
    notifySpeechListeners(null);
    return false;
  }

  const id = callbacks?.speechId || `tts-${Date.now()}`;
  cleanupAudioElement();
  if (isBrowserTtsSupported()) {
    window.speechSynthesis.cancel();
  }
  notifySpeechListeners(id);

  const { voice, hasNativeVoice } = getVoiceForLanguage(language);

  // Use real Gemini TTS audio on backend when Odia native voice is missing (or speechSynthesis unavailable)
  if (!isBrowserTtsSupported() || (language === 'or' && !hasNativeVoice)) {
    void playBackendTts(cleanText, language, id, callbacks).then((ok) => {
      if (!ok && currentSpeechId === id) {
        notifySpeechListeners(null);
        callbacks?.onError?.();
      }
    });
    return true;
  }

  const utterance = new SpeechSynthesisUtterance(cleanText);
  if (voice) utterance.voice = voice;
  utterance.lang = language === 'or' ? 'or-IN' : 'en-IN';
  utterance.rate = 0.92;

  utterance.onend = () => {
    if (currentSpeechId === id) notifySpeechListeners(null);
    callbacks?.onEnd?.();
  };
  utterance.onerror = () => {
    if (currentSpeechId === id) notifySpeechListeners(null);
    callbacks?.onError?.();
  };
  utterance.onboundary = (event) => {
    if (typeof event.charIndex === 'number') {
      callbacks?.onBoundary?.(event.charIndex);
    }
  };

  window.speechSynthesis.speak(utterance);
  return true;
}
