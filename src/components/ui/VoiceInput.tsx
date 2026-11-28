import { useRef } from 'react';
import { CheckCircle2, Loader2, Mic, Square, WifiOff } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import {
  appendSpeechText,
  useSpeechRecognition,
} from '../../hooks/useSpeechRecognition';

export interface VoiceInputProps {
  currentValue: string;
  onChangeValue: (nextValue: string) => void;
  disabled?: boolean;
}

export function VoiceInput({
  currentValue,
  onChangeValue,
  disabled = false,
}: VoiceInputProps) {
  const { language, t } = useLanguage();
  const latestValueRef = useRef(currentValue);
  latestValueRef.current = currentValue;

  const {
    supported,
    status,
    errorCode,
    speechLang,
    setSpeechLang,
    interimText,
    start,
    stop,
  } = useSpeechRecognition({
    language,
    onFinalTranscript: (spoken) => {
      const next = appendSpeechText(latestValueRef.current, spoken);
      latestValueRef.current = next;
      onChangeValue(next);
    },
  });

  const isListening = status === 'listening';
  const isProcessing = status === 'processing';
  const isOffline = status === 'offline';

  const errorMessage = (() => {
    if (status !== 'error') return null;
    if (errorCode === 'language-not-supported' && speechLang === 'or') {
      return t.voice.odiaUnsupportedError;
    }
    if (errorCode === 'no-speech') return t.voice.noSpeechError;
    if (errorCode === 'audio-capture') return t.voice.audioCaptureError;
    if (errorCode === 'network') return t.voice.networkError;
    return t.voice.recognitionFailed;
  })();

  return (
    <div className="space-y-1.5 pt-1">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          {!isListening && !isProcessing ? (
            <button
              type="button"
              disabled={disabled || !supported || isOffline}
              onClick={start}
              aria-label={t.voice.speakBtn}
              className="inline-flex items-center gap-1.5 min-h-9 px-3 py-1.5 rounded-xl border border-royal-300 bg-royal-50/70 text-royal-800 text-xs font-bold hover:bg-royal-100 disabled:opacity-50 transition-colors"
            >
              <Mic className="h-3.5 w-3.5 text-royal-600 shrink-0" aria-hidden="true" />
              <span>{t.voice.speakBtn}</span>
            </button>
          ) : isListening ? (
            <div className="inline-flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 min-h-9 px-3 py-1.5 rounded-xl bg-red-50 border border-red-300 text-red-800 text-xs font-bold">
                <span
                  className="h-2.5 w-2.5 rounded-full bg-red-600 animate-pulse shrink-0"
                  aria-hidden="true"
                />
                <span>{t.voice.listeningLabel}</span>
              </span>
              <button
                type="button"
                onClick={stop}
                className="inline-flex items-center gap-1 min-h-9 px-3 py-1.5 rounded-xl bg-navy-900 text-white text-xs font-bold hover:bg-navy-800"
              >
                <Square className="h-3 w-3 fill-current shrink-0" aria-hidden="true" />
                <span>{t.voice.stopBtn}</span>
              </button>
            </div>
          ) : (
            <div className="inline-flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 min-h-9 px-3 py-1.5 rounded-xl bg-royal-50 border border-royal-200 text-royal-900 text-xs font-semibold">
                <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" aria-hidden="true" />
                <span>{t.voice.processingLabel}</span>
              </span>
              <button
                type="button"
                onClick={stop}
                className="inline-flex items-center gap-1 min-h-9 px-3 py-1.5 rounded-xl bg-navy-900 text-white text-xs font-bold hover:bg-navy-800"
              >
                <Square className="h-3 w-3 fill-current shrink-0" aria-hidden="true" />
                <span>{t.voice.stopBtn}</span>
              </button>
            </div>
          )}

          {status === 'idle' && (
            <span className="text-[11px] text-slate-500">{t.voice.readyLabel}</span>
          )}

          {status === 'success' && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{t.voice.convertedLabel}</span>
            </span>
          )}
        </div>

        {/* Speech language selector (EN / Odia) */}
        {supported && (
          <div
            className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-bold"
            role="group"
            aria-label="Voice input language"
          >
            <button
              type="button"
              disabled={isListening || isProcessing}
              onClick={() => setSpeechLang('en')}
              className={`px-2 py-1 rounded-md transition-colors ${
                speechLang === 'en'
                  ? 'bg-white text-navy-900 shadow-xs'
                  : 'text-slate-500 hover:text-navy-900'
              }`}
            >
              {t.voice.langEnglish}
            </button>
            <button
              type="button"
              disabled={isListening || isProcessing}
              onClick={() => setSpeechLang('or')}
              className={`px-2 py-1 rounded-md transition-colors ${
                speechLang === 'or'
                  ? 'bg-white text-navy-900 shadow-xs'
                  : 'text-slate-500 hover:text-navy-900'
              }`}
            >
              {t.voice.langOdia}
            </button>
          </div>
        )}
      </div>

      {isListening && interimText && (
        <p className="text-xs italic text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5">
          {interimText}
        </p>
      )}

      {isOffline && (
        <p role="status" className="text-xs font-medium text-amber-800 flex items-center gap-1.5">
          <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{t.voice.offlineMsg}</span>
        </p>
      )}
      {status === 'permission_denied' && (
        <p role="alert" className="text-xs font-medium text-amber-800">
          {t.voice.permissionDenied}
        </p>
      )}
      {status === 'unsupported' && (
        <p className="text-xs text-slate-500">{t.voice.unsupported}</p>
      )}
      {errorMessage && (
        <p role="alert" className="text-xs font-medium text-amber-800">
          {errorMessage}
        </p>
      )}
    </div>
  );
}
