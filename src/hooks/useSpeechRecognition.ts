import { useCallback, useEffect, useRef, useState } from 'react';
import type { Language } from '../i18n/types';
import { transcribeVoiceClip, transliterateOdiaText } from '../services/voiceTranscriptionService';

export type VoiceRecognitionStatus =
  | 'idle'
  | 'listening'
  | 'processing'
  | 'review'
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

function getWebSpeechCtor(): (new () => WebSpeechRecognitionLike) | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: new () => WebSpeechRecognitionLike;
    webkitSpeechRecognition?: new () => WebSpeechRecognitionLike;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

interface WebSpeechAlternativeLike {
  transcript: string;
}

interface WebSpeechResultLike {
  isFinal: boolean;
  0: WebSpeechAlternativeLike;
}

interface WebSpeechEventLike {
  resultIndex?: number;
  results: ArrayLike<WebSpeechResultLike>;
}

interface WebSpeechErrorEventLike {
  error?: string;
}

interface WebSpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: WebSpeechEventLike) => void) | null;
  onerror: ((event: WebSpeechErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

const unsupportedWebSpeechLangs = new Set<string>();

function hasRecorderSupport() {
  return (
    typeof window !== 'undefined' &&
    typeof MediaRecorder !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia)
  );
}

function hasAnySpeechSupport() {
  return Boolean(getWebSpeechCtor()) || hasRecorderSupport();
}

export function appendSpeechText(existing: string, spoken: string): string {
  const cleanSpoken = spoken.trim();
  if (!cleanSpoken) return existing;
  if (!existing || existing.trim().length === 0) return cleanSpoken;
  return `${existing}${/\s$/.test(existing) ? '' : ' '}${cleanSpoken}`;
}

export interface UseSpeechRecognitionOptions {
  language: Language;
  endpointPath?: string;
  requireReview?: boolean;
  onFinalTranscript: (transcript: string) => void;
}

export function useSpeechRecognition({
  language,
  endpointPath,
  requireReview = false,
  onFinalTranscript,
}: UseSpeechRecognitionOptions) {
  const [status, setStatus] = useState<VoiceRecognitionStatus>(() => {
    if (!hasAnySpeechSupport()) return 'unsupported';
    if (typeof navigator !== 'undefined' && !navigator.onLine) return 'offline';
    return 'idle';
  });
  const [errorCode, setErrorCode] = useState<VoiceErrorCode>(null);
  const [speechLang, setSpeechLang] = useState<Language>(language);
  const [interimText, setInterimText] = useState('');
  const [previewText, setPreviewText] = useState('');
  const [detectedLanguage, setDetectedLanguage] = useState<string | undefined>();

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recognitionRef = useRef<WebSpeechRecognitionLike | null>(null);
  const finalTranscriptRef = useRef('');
  const interimTextRef = useRef('');
  const watchdogRef = useRef<number | null>(null);
  const activeIdRef = useRef(0);
  const statusRef = useRef(status);
  const onFinalRef = useRef(onFinalTranscript);
  statusRef.current = status;
  onFinalRef.current = onFinalTranscript;

  useEffect(() => {
    if (statusRef.current !== 'listening' && statusRef.current !== 'processing') {
      setSpeechLang(language);
    }
  }, [language]);

  const clearWatchdog = useCallback(() => {
    if (watchdogRef.current !== null && typeof window !== 'undefined') {
      window.clearTimeout(watchdogRef.current);
      watchdogRef.current = null;
    }
  }, []);

  const releaseStream = useCallback(() => {
    clearWatchdog();
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    recorderRef.current = null;
  }, [clearWatchdog]);

  useEffect(() => {
    const onOffline = () => {
      if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
      try {
        recognitionRef.current?.abort();
      } catch {
        // ignore
      }
      setStatus('offline');
    };
    const onOnline = () => setStatus(hasAnySpeechSupport() ? 'idle' : 'unsupported');
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, []);

  useEffect(
    () => () => {
      activeIdRef.current += 1;
      clearWatchdog();
      if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
      try {
        recognitionRef.current?.abort();
      } catch {
        // ignore
      }
      releaseStream();
    },
    [clearWatchdog, releaseStream]
  );

  const startCloudRecorder = useCallback(
    async (sessionId: number) => {
      if (!hasRecorderSupport()) {
        setStatus('unsupported');
        return;
      }
      setStatus('processing');
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        });
        if (sessionId !== activeIdRef.current) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        const preferredMime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find((mime) =>
          MediaRecorder.isTypeSupported(mime)
        );
        const recorder = preferredMime
          ? new MediaRecorder(stream, { mimeType: preferredMime })
          : new MediaRecorder(stream);
        recorderRef.current = recorder;
        recorder.ondataavailable = (event) => {
          if (event.data.size) chunksRef.current.push(event.data);
        };
        recorder.onerror = () => {
          if (sessionId !== activeIdRef.current) return;
          setErrorCode('audio-capture');
          setStatus('error');
          releaseStream();
        };
        recorder.onstop = async () => {
          const clip = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
          chunksRef.current = [];
          releaseStream();
          if (sessionId !== activeIdRef.current) return;
          if (!clip.size) {
            setErrorCode('no-speech');
            setStatus('error');
            return;
          }
          setStatus('processing');
          try {
            const result = await transcribeVoiceClip(clip, speechLang, endpointPath);
            if (sessionId !== activeIdRef.current) return;
            setDetectedLanguage(result.detectedLanguage);
            if (requireReview) {
              setPreviewText(result.transcript);
              setStatus('review');
            } else {
              onFinalRef.current(result.transcript);
              setStatus('success');
            }
          } catch (error) {
            if (sessionId !== activeIdRef.current) return;
            const message = error instanceof Error ? error.message : '';
            if (message === 'no_speech') {
              setErrorCode('no-speech');
            } else if (
              message === 'transcription_timeout' ||
              message === 'voice_unavailable' ||
              message === 'rate_limited'
            ) {
              setErrorCode('network');
            } else {
              setErrorCode('unknown');
            }
            setStatus('error');
          }
        };
        recorder.start(250);
        setStatus('listening');
      } catch (error) {
        if (sessionId !== activeIdRef.current) return;
        releaseStream();
        const name = error instanceof DOMException ? error.name : '';
        if (name === 'NotAllowedError' || name === 'SecurityError') {
          setErrorCode('not-allowed');
          setStatus('permission_denied');
        } else {
          setErrorCode('audio-capture');
          setStatus('error');
        }
      }
    },
    [endpointPath, releaseStream, requireReview, speechLang]
  );

  const start = useCallback(async () => {
    // Prevent duplicate recording sessions (update statusRef synchronously before React re-render)
    if (statusRef.current === 'listening' || statusRef.current === 'processing') {
      return;
    }
    if (!hasAnySpeechSupport()) {
      setStatus('unsupported');
      return;
    }
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setStatus('offline');
      return;
    }
    statusRef.current = 'processing';
    const sessionId = ++activeIdRef.current;
    chunksRef.current = [];
    finalTranscriptRef.current = '';
    interimTextRef.current = '';
    setErrorCode(null);
    setInterimText('');
    setPreviewText('');

    const bcpLang = speechLang === 'or' ? 'or-IN' : 'en-IN';
    const SpeechCtor = getWebSpeechCtor();

    // Prefer streaming browser-native Web Speech API for near real-time partial results
    if (SpeechCtor && !unsupportedWebSpeechLangs.has(bcpLang)) {
      try {
        const recognition = recognitionRef.current || new SpeechCtor();
        recognitionRef.current = recognition;
        recognition.lang = bcpLang;
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.maxAlternatives = 1;

        let finalizedByEvent = false;
        const resetWatchdog = () => {
          clearWatchdog();
          if (typeof window !== 'undefined') {
            watchdogRef.current = window.setTimeout(() => {
              if (sessionId === activeIdRef.current && statusRef.current === 'listening') {
                try {
                  recognition.stop();
                } catch {
                  // ignore
                }
              }
            }, 25000);
          }
        };

        recognition.onresult = (event) => {
          if (sessionId !== activeIdRef.current) return;
          resetWatchdog();
          let finalAccum = finalTranscriptRef.current;
          let interimAccum = '';
          const startIdx = event.resultIndex ?? 0;
          for (let i = startIdx; i < event.results.length; i += 1) {
            const res = event.results[i];
            const piece = String(res?.[0]?.transcript || '').trim();
            if (!piece) continue;
            if (res.isFinal) {
              finalAccum = appendSpeechText(finalAccum, piece);
            } else {
              interimAccum = appendSpeechText(interimAccum, piece);
            }
          }
          finalTranscriptRef.current = finalAccum;
          interimTextRef.current = interimAccum;
          setInterimText(appendSpeechText(finalAccum, interimAccum));
        };

        recognition.onerror = (event) => {
          if (sessionId !== activeIdRef.current) return;
          clearWatchdog();
          const err = event?.error || 'unknown';
          if (err === 'not-allowed' || err === 'service-not-allowed') {
            setErrorCode('not-allowed');
            setStatus('permission_denied');
            finalizedByEvent = true;
            return;
          }
          if (err === 'language-not-supported') {
            // Browser does not support this language (common for or-IN); fall back seamlessly to cloud STT
            unsupportedWebSpeechLangs.add(bcpLang);
            finalizedByEvent = true;
            void startCloudRecorder(sessionId);
            return;
          }
          if (err === 'aborted') {
            finalizedByEvent = true;
            return;
          }
          if (err === 'network') {
            // Network error on Web Speech API: fall back to cloud STT if available
            finalizedByEvent = true;
            void startCloudRecorder(sessionId);
            return;
          }
          setErrorCode(err === 'no-speech' ? 'no-speech' : 'audio-capture');
          setStatus('error');
          finalizedByEvent = true;
        };

        recognition.onend = async () => {
          clearWatchdog();
          if (sessionId !== activeIdRef.current || finalizedByEvent) return;
          let combined = appendSpeechText(finalTranscriptRef.current, interimTextRef.current).trim();
          setInterimText('');
          if (!combined) {
            setErrorCode('no-speech');
            setStatus('error');
            return;
          }
          // If Odia mode received Romanized/ASCII text from browser Web Speech API,
          // convert it to native Odia Unicode script via language-aware transliteration.
          if (speechLang === 'or' && !/[\u0B00-\u0B7F]/.test(combined)) {
            setStatus('processing');
            try {
              const converted = await transliterateOdiaText(combined, endpointPath);
              if (sessionId !== activeIdRef.current) return;
              combined = converted.transcript;
            } catch {
              if (sessionId !== activeIdRef.current) return;
              setErrorCode('language-not-supported');
              setStatus('error');
              return;
            }
          }
          setDetectedLanguage(speechLang);
          if (requireReview) {
            setPreviewText(combined);
            setStatus('review');
          } else {
            onFinalRef.current(combined);
            setStatus('success');
          }
        };

        recognition.start();
        resetWatchdog();
        statusRef.current = 'listening';
        setStatus('listening');
        return;
      } catch {
        // Fall through to MediaRecorder + cloud STT fallback
      }
    }

    await startCloudRecorder(sessionId);
  }, [clearWatchdog, requireReview, speechLang, startCloudRecorder]);

  const stop = useCallback(() => {
    clearWatchdog();
    if (recognitionRef.current && statusRef.current === 'listening') {
      setStatus('processing');
      try {
        recognitionRef.current.stop();
      } catch {
        setStatus('idle');
      }
      return;
    }
    if (recorderRef.current?.state === 'recording') {
      recorderRef.current.stop();
    } else {
      activeIdRef.current += 1;
      releaseStream();
      setStatus('idle');
    }
  }, [clearWatchdog, releaseStream]);

  const cancel = useCallback(() => {
    activeIdRef.current += 1;
    clearWatchdog();
    try {
      recognitionRef.current?.abort();
    } catch {
      // ignore
    }
    if (recorderRef.current?.state === 'recording') {
      recorderRef.current.stop();
    }
    releaseStream();
    finalTranscriptRef.current = '';
    interimTextRef.current = '';
    setInterimText('');
    setPreviewText('');
    setErrorCode(null);
    setStatus('idle');
  }, [clearWatchdog, releaseStream]);

  const markConfirmed = useCallback(() => {
    setPreviewText('');
    setStatus('success');
  }, []);

  return {
    supported: hasAnySpeechSupport(),
    status,
    errorCode,
    speechLang,
    setSpeechLang,
    interimText,
    previewText,
    setPreviewText,
    detectedLanguage,
    start,
    stop,
    cancel,
    markConfirmed,
  };
}
