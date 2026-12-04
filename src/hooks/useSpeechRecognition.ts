import { useCallback, useEffect, useRef, useState } from 'react';
import type { Language } from '../i18n/types';
import { transcribeVoiceClip } from '../services/voiceTranscriptionService';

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

function hasRecorderSupport() {
  return (
    typeof window !== 'undefined' &&
    typeof MediaRecorder !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia)
  );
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
    if (!hasRecorderSupport()) return 'unsupported';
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

  const releaseStream = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    recorderRef.current = null;
  }, []);

  useEffect(() => {
    const onOffline = () => {
      if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
      setStatus('offline');
    };
    const onOnline = () => setStatus(hasRecorderSupport() ? 'idle' : 'unsupported');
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
      if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
      releaseStream();
    },
    [releaseStream]
  );

  const start = useCallback(async () => {
    // Prevent duplicate recording sessions
    if (statusRef.current === 'listening' || statusRef.current === 'processing') {
      return;
    }
    if (!hasRecorderSupport()) {
      setStatus('unsupported');
      return;
    }
    if (!navigator.onLine) {
      setStatus('offline');
      return;
    }
    const sessionId = ++activeIdRef.current;
    chunksRef.current = [];
    setErrorCode(null);
    setInterimText('');
    setPreviewText('');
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
      recorder.start();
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
  }, [endpointPath, releaseStream, requireReview, speechLang]);

  const stop = useCallback(() => {
    if (recorderRef.current?.state === 'recording') {
      recorderRef.current.stop();
    } else {
      activeIdRef.current += 1;
      releaseStream();
      setStatus('idle');
    }
  }, [releaseStream]);

  const cancel = useCallback(() => {
    activeIdRef.current += 1;
    if (recorderRef.current?.state === 'recording') {
      recorderRef.current.stop();
    }
    releaseStream();
    setPreviewText('');
    setErrorCode(null);
    setStatus('idle');
  }, [releaseStream]);

  const markConfirmed = useCallback(() => {
    setPreviewText('');
    setStatus('success');
  }, []);

  return {
    supported: hasRecorderSupport(),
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
