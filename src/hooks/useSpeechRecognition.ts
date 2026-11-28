import { useCallback, useEffect, useRef, useState } from 'react';
import type { Language } from '../i18n/types';

export type VoiceRecognitionStatus =
  | 'idle'
  | 'listening'
  | 'processing'
  | 'success'
  | 'permission_denied'
  | 'unsupported'
  | 'offline'
  | 'error';

export type VoiceErrorCode =
  | 'no-speech'
  | 'audio-capture'
  | 'network'
  | 'language-not-supported'
  | 'not-allowed'
  | 'unknown'
  | null;

interface SpeechRecognitionAlt {
  transcript: string;
}

interface SpeechRecognitionResultItem {
  isFinal?: boolean;
  0: SpeechRecognitionAlt;
}

interface SpeechRecognitionEventLike {
  resultIndex?: number;
  results: ArrayLike<SpeechRecognitionResultItem>;
}

interface SpeechRecognitionErrorEventLike {
  error?: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart?: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onnomatch?: (() => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  onaudioend?: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort?: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

const LISTENING_TIMEOUT_MS = 15000;
const PROCESSING_TIMEOUT_MS = 3500;

export function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export function isSpeechRecognitionSupported(): boolean {
  return getSpeechRecognitionCtor() !== null;
}

/**
 * Intelligently appends spoken text to existing field text without overwriting.
 */
export function appendSpeechText(existing: string, spoken: string): string {
  const cleanSpoken = spoken.trim();
  if (!cleanSpoken) return existing;
  if (!existing || existing.trim().length === 0) {
    return cleanSpoken;
  }
  const needsSpace = !/\s$/.test(existing);
  return `${existing}${needsSpace ? ' ' : ''}${cleanSpoken}`;
}

export interface UseSpeechRecognitionOptions {
  language: Language;
  onFinalTranscript: (transcript: string) => void;
}

export function useSpeechRecognition({
  language,
  onFinalTranscript,
}: UseSpeechRecognitionOptions) {
  const [status, setStatus] = useState<VoiceRecognitionStatus>(() => {
    if (!isSpeechRecognitionSupported()) return 'unsupported';
    if (typeof navigator !== 'undefined' && !navigator.onLine) return 'offline';
    return 'idle';
  });
  const [errorCode, setErrorCode] = useState<VoiceErrorCode>(null);
  const [speechLang, setSpeechLang] = useState<Language>(language);
  const [interimText, setInterimText] = useState('');

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const statusRef = useRef<VoiceRecognitionStatus>(status);
  statusRef.current = status;
  const sessionIdRef = useRef(0);
  const manualStopRef = useRef(false);
  const committedIndicesRef = useRef<Set<number>>(new Set());
  const committedAnyRef = useRef(false);
  const interimRef = useRef('');
  const listeningTimerRef = useRef<number | null>(null);
  const processingTimerRef = useRef<number | null>(null);
  const onFinalRef = useRef(onFinalTranscript);
  onFinalRef.current = onFinalTranscript;

  const clearTimers = useCallback(() => {
    if (listeningTimerRef.current !== null) {
      window.clearTimeout(listeningTimerRef.current);
      listeningTimerRef.current = null;
    }
    if (processingTimerRef.current !== null) {
      window.clearTimeout(processingTimerRef.current);
      processingTimerRef.current = null;
    }
  }, []);

  const detachRecognition = useCallback((instance: SpeechRecognitionInstance | null) => {
    if (!instance) return;
    instance.onstart = null;
    instance.onresult = null;
    instance.onnomatch = null;
    instance.onerror = null;
    instance.onend = null;
    instance.onaudioend = null;
    try {
      instance.abort ? instance.abort() : instance.stop();
    } catch {
      // Ignore cleanup errors
    }
  }, []);

  useEffect(() => {
    if (status !== 'listening' && status !== 'processing') {
      setSpeechLang(language);
    }
  }, [language, status]);

  useEffect(() => {
    const handleOffline = () => {
      sessionIdRef.current += 1;
      clearTimers();
      detachRecognition(recognitionRef.current);
      recognitionRef.current = null;
      setInterimText('');
      interimRef.current = '';
      setStatus('offline');
    };
    const handleOnline = () => {
      setStatus((prev) =>
        prev === 'offline' ? (isSpeechRecognitionSupported() ? 'idle' : 'unsupported') : prev
      );
    };
    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, [clearTimers, detachRecognition]);

  const commitPendingInterim = useCallback(() => {
    const leftover = interimRef.current.trim();
    if (leftover && !committedAnyRef.current) {
      committedAnyRef.current = true;
      interimRef.current = '';
      setInterimText('');
      onFinalRef.current(leftover);
      return true;
    }
    return false;
  }, []);

  const finalizeProcessingTimeout = useCallback(
    (sessionId: number) => {
      if (sessionId !== sessionIdRef.current) return;
      clearTimers();
      detachRecognition(recognitionRef.current);
      recognitionRef.current = null;

      const committed = commitPendingInterim();
      setInterimText('');
      interimRef.current = '';
      if (committed || committedAnyRef.current) {
        setStatus('success');
      } else {
        setErrorCode('no-speech');
        setStatus('error');
      }
    },
    [clearTimers, commitPendingInterim, detachRecognition]
  );

  const stop = useCallback(() => {
    manualStopRef.current = true;
    const current = recognitionRef.current;
    const activeSession = sessionIdRef.current;

    if (!current || statusRef.current === 'processing') {
      finalizeProcessingTimeout(activeSession);
      return;
    }

    const hadInterim = Boolean(interimRef.current.trim());
    if (hadInterim) {
      setStatus('processing');
    }

    try {
      current.stop();
    } catch {
      finalizeProcessingTimeout(activeSession);
      return;
    }

    // Safety timeout in case browser never fires onend after stop()
    if (processingTimerRef.current !== null) {
      window.clearTimeout(processingTimerRef.current);
    }
    processingTimerRef.current = window.setTimeout(() => {
      finalizeProcessingTimeout(activeSession);
    }, 1500);
  }, [clearTimers, commitPendingInterim, finalizeProcessingTimeout]);

  useEffect(() => {
    return () => {
      sessionIdRef.current += 1;
      clearTimers();
      detachRecognition(recognitionRef.current);
      recognitionRef.current = null;
    };
  }, [clearTimers, detachRecognition]);

  const start = useCallback(() => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setStatus('unsupported');
      return;
    }
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setStatus('offline');
      return;
    }

    clearTimers();
    detachRecognition(recognitionRef.current);
    recognitionRef.current = null;

    const sessionId = ++sessionIdRef.current;
    manualStopRef.current = false;
    committedIndicesRef.current.clear();
    committedAnyRef.current = false;
    interimRef.current = '';
    setInterimText('');
    setErrorCode(null);

    const recognition = new Ctor();
    recognition.lang = speechLang === 'or' ? 'or-IN' : 'en-IN';
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      if (sessionId !== sessionIdRef.current) return;
      setStatus('listening');
    };

    recognition.onresult = (event) => {
      if (sessionId !== sessionIdRef.current) return;

      // Reset listening timeout on active speech results
      if (listeningTimerRef.current !== null) {
        window.clearTimeout(listeningTimerRef.current);
        listeningTimerRef.current = window.setTimeout(() => {
          finalizeProcessingTimeout(sessionId);
        }, LISTENING_TIMEOUT_MS);
      }

      const startIdx = typeof event.resultIndex === 'number' ? event.resultIndex : 0;
      let interim = '';
      let finalChunk = '';

      for (let i = startIdx; i < event.results.length; i += 1) {
        const res = event.results[i];
        const txt = (res?.[0]?.transcript ?? '').trim();
        if (!txt) continue;

        if (res.isFinal) {
          if (!committedIndicesRef.current.has(i)) {
            committedIndicesRef.current.add(i);
            finalChunk += `${txt} `;
          }
        } else {
          interim += `${txt} `;
        }
      }

      interimRef.current = interim.trim();
      setInterimText(interimRef.current);

      const cleanFinal = finalChunk.trim();
      if (cleanFinal) {
        clearTimers();
        committedAnyRef.current = true;
        interimRef.current = '';
        setInterimText('');
        onFinalRef.current(cleanFinal);
        setStatus('success');
      }
    };

    recognition.onaudioend = () => {
      if (sessionId !== sessionIdRef.current) return;
      if (!committedAnyRef.current) {
        setStatus((prev) => (prev === 'listening' ? 'processing' : prev));
        if (processingTimerRef.current !== null) {
          window.clearTimeout(processingTimerRef.current);
        }
        processingTimerRef.current = window.setTimeout(() => {
          finalizeProcessingTimeout(sessionId);
        }, PROCESSING_TIMEOUT_MS);
      }
    };

    recognition.onnomatch = () => {
      if (sessionId !== sessionIdRef.current) return;
      clearTimers();
      recognitionRef.current = null;
      interimRef.current = '';
      setInterimText('');
      setErrorCode('no-speech');
      setStatus('error');
    };

    recognition.onerror = (event) => {
      if (sessionId !== sessionIdRef.current) return;
      clearTimers();
      interimRef.current = '';
      setInterimText('');
      recognitionRef.current = null;
      const err = event?.error;

      if (manualStopRef.current && err === 'aborted') {
        setStatus(committedAnyRef.current ? 'success' : 'idle');
        return;
      }
      if (err === 'not-allowed' || err === 'service-not-allowed') {
        setErrorCode('not-allowed');
        setStatus('permission_denied');
        return;
      }
      if (err === 'network') {
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          setStatus('offline');
          return;
        }
        setErrorCode('network');
        setStatus('error');
        return;
      }
      if (err === 'language-not-supported') {
        setErrorCode('language-not-supported');
        setStatus('error');
        return;
      }
      if (err === 'no-speech') {
        setErrorCode('no-speech');
        setStatus('error');
        return;
      }
      if (err === 'audio-capture') {
        setErrorCode('audio-capture');
        setStatus('error');
        return;
      }
      setErrorCode('unknown');
      setStatus('error');
    };

    recognition.onend = () => {
      if (sessionId !== sessionIdRef.current) return;
      clearTimers();
      recognitionRef.current = null;
      const committedFromInterim = commitPendingInterim();
      setInterimText('');
      interimRef.current = '';

      setStatus((prev) => {
        if (
          prev === 'permission_denied' ||
          prev === 'error' ||
          prev === 'unsupported' ||
          prev === 'offline'
        ) {
          return prev;
        }
        if (committedFromInterim || committedAnyRef.current) {
          return 'success';
        }
        if (prev === 'processing' && !manualStopRef.current) {
          setErrorCode('no-speech');
          return 'error';
        }
        return 'idle';
      });
    };

    recognitionRef.current = recognition;
    setStatus('listening');

    listeningTimerRef.current = window.setTimeout(() => {
      finalizeProcessingTimeout(sessionId);
    }, LISTENING_TIMEOUT_MS);

    try {
      recognition.start();
    } catch {
      clearTimers();
      recognitionRef.current = null;
      setErrorCode('unknown');
      setStatus('error');
    }
  }, [speechLang, clearTimers, detachRecognition, commitPendingInterim, finalizeProcessingTimeout]);

  return {
    supported: isSpeechRecognitionSupported(),
    status,
    errorCode,
    speechLang,
    setSpeechLang,
    interimText,
    start,
    stop,
  };
}
