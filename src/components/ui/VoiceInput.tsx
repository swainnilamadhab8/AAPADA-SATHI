import { useRef } from 'react';
import {
  Check,
  CheckCircle2,
  Loader2,
  Mic,
  RotateCcw,
  Square,
  WifiOff,
  X,
} from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import {
  appendSpeechText,
  useSpeechRecognition,
} from '../../hooks/useSpeechRecognition';
import { ListenButton } from './ListenButton';

export interface VoiceInputProps {
  currentValue: string;
  onChangeValue: (nextValue: string) => void;
  disabled?: boolean;
  endpointPath?: string;
}

export function VoiceInput({
  currentValue,
  onChangeValue,
  disabled = false,
  endpointPath,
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
    previewText,
    setPreviewText,
    start,
    stop,
    cancel,
    markConfirmed,
  } = useSpeechRecognition({
    language,
    endpointPath,
    requireReview: true,
    onFinalTranscript: (spoken) => {
      const next = appendSpeechText(latestValueRef.current, spoken);
      latestValueRef.current = next;
      onChangeValue(next);
    },
  });

  const isListening = status === 'listening';
  const isProcessing = status === 'processing';
  const isReview = status === 'review';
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

  const handleConfirm = (mode: 'append' | 'replace') => {
    const clean = previewText.trim();
    if (!clean) return;
    const next =
      mode === 'replace' || !latestValueRef.current.trim()
        ? clean
        : appendSpeechText(latestValueRef.current, clean);
    latestValueRef.current = next;
    onChangeValue(next);
    markConfirmed();
  };

  return (
    <div className="space-y-2 pt-1">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          {!isListening && !isProcessing ? (
            <button
              type="button"
              disabled={disabled || !supported || isOffline}
              onClick={start}
              aria-label={t.voice.speakBtn}
              className="inline-flex items-center gap-2 min-h-11 px-3.5 py-2 rounded-xl border-2 border-royal-300 bg-royal-50/80 text-royal-900 text-xs font-bold hover:bg-royal-100 disabled:opacity-50 transition-colors"
            >
              <Mic className="h-4 w-4 text-royal-600 shrink-0" aria-hidden="true" />
              <span>{t.voice.speakBtn}</span>
            </button>
          ) : isListening ? (
            <div className="inline-flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-2 min-h-11 px-3.5 py-2 rounded-xl bg-red-50 border-2 border-red-300 text-red-900 text-xs font-bold">
                <span className="flex items-end gap-0.5 h-3.5" aria-hidden="true">
                  <span className="w-1 h-2 bg-red-600 rounded-full animate-pulse" />
                  <span className="w-1 h-3.5 bg-red-600 rounded-full animate-pulse" />
                  <span className="w-1 h-2.5 bg-red-600 rounded-full animate-pulse" />
                </span>
                <span>{t.voice.listeningLabel}</span>
              </span>
              <button
                type="button"
                onClick={stop}
                className="inline-flex items-center gap-1.5 min-h-11 px-3.5 py-2 rounded-xl bg-navy-900 text-white text-xs font-bold hover:bg-navy-800"
              >
                <Square className="h-3.5 w-3.5 fill-current shrink-0" aria-hidden="true" />
                <span>{t.voice.stopBtn}</span>
              </button>
            </div>
          ) : (
            <div className="inline-flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 min-h-11 px-3.5 py-2 rounded-xl bg-royal-50 border border-royal-200 text-royal-900 text-xs font-semibold">
                <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
                <span>{t.voice.processingLabel}</span>
              </span>
              <button
                type="button"
                onClick={cancel}
                className="inline-flex items-center gap-1 min-h-11 px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-bold hover:bg-slate-50"
              >
                <X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{language === 'or' ? 'ବାତିଲ୍' : 'Cancel'}</span>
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

        {/* Speech target language selector (EN / Odia) */}
        {supported && (
          <div
            className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-bold"
            role="group"
            aria-label="Voice output language"
          >
            <button
              type="button"
              disabled={isListening || isProcessing}
              onClick={() => setSpeechLang('en')}
              className={`px-2.5 py-1 rounded-md transition-colors ${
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
              className={`px-2.5 py-1 rounded-md transition-colors ${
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

      {/* Live Partial Transcription Preview */}
      {isListening && interimText && (
        <div
          aria-live="polite"
          className="rounded-xl border border-royal-200 bg-royal-50/60 px-3 py-2 text-sm text-navy-900"
        >
          <span className="text-[11px] font-bold uppercase tracking-wide text-royal-700 block mb-0.5">
            {language === 'or' ? 'ଶୁଣୁଛି (ଆଂଶିକ ଲେଖା)...' : 'Listening (live)...'}
          </span>
          <span>{interimText}</span>
        </div>
      )}

      {/* Recognized Text Review & Edit Panel (prevents overwriting without consent) */}
      {isReview && (
        <div
          role="region"
          aria-label={language === 'or' ? 'ଭଏସ୍ ଲେଖା ଯାଞ୍ଚ' : 'Review recognized speech'}
          className="rounded-xl border-2 border-teal-300 bg-teal-50/70 p-3 space-y-2"
        >
          <p className="text-xs font-bold text-teal-950">
            {language === 'or'
              ? 'ଚିହ୍ନିତ ଲେଖା ଯାଞ୍ଚ ଓ ସଂଶୋଧନ କରନ୍ତୁ:'
              : 'Review & edit recognized text before filling:'}
          </p>
          <textarea
            rows={2}
            value={previewText}
            onChange={(e) => setPreviewText(e.target.value)}
            className="w-full px-3 py-2 text-sm rounded-lg border border-teal-300 bg-white text-slate-900"
          />
          <ListenButton
            compact
            text={previewText}
            label={language === 'or' ? 'ଚିହ୍ନିତ ଲେଖା ଶୁଣନ୍ତୁ' : 'Listen to recognized text'}
          />
          <div className="flex flex-wrap gap-2">
            {currentValue.trim() ? (
              <>
                <button
                  type="button"
                  onClick={() => handleConfirm('append')}
                  className="inline-flex items-center gap-1 min-h-9 px-3 py-1.5 rounded-lg bg-teal-700 text-white text-xs font-bold hover:bg-teal-800"
                >
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{language === 'or' ? 'ଯୋଡ଼ନ୍ତୁ' : 'Append'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleConfirm('replace')}
                  className="inline-flex items-center gap-1 min-h-9 px-3 py-1.5 rounded-lg bg-royal-700 text-white text-xs font-bold hover:bg-royal-800"
                >
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{language === 'or' ? 'ବଦଳାନ୍ତୁ' : 'Replace'}</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => handleConfirm('replace')}
                className="inline-flex items-center gap-1 min-h-9 px-3 py-1.5 rounded-lg bg-teal-700 text-white text-xs font-bold hover:bg-teal-800"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{language === 'or' ? 'ନିଶ୍ଚିତ କରନ୍ତୁ' : 'Confirm & Fill'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={start}
              className="inline-flex items-center gap-1 min-h-9 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-800 text-xs font-bold hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{language === 'or' ? 'ପୁଣି କୁହନ୍ତୁ' : 'Retry'}</span>
            </button>
            <button
              type="button"
              onClick={cancel}
              className="inline-flex items-center gap-1 min-h-9 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-600 text-xs font-semibold hover:bg-slate-50"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{language === 'or' ? 'ବାତିଲ୍' : 'Cancel'}</span>
            </button>
          </div>
        </div>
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
        <div role="alert" className="flex items-center gap-2 flex-wrap text-xs font-medium text-amber-800">
          <span>{errorMessage}</span>
          <button
            type="button"
            onClick={start}
            className="underline font-bold text-royal-700 hover:text-royal-900"
          >
            {language === 'or' ? 'ପୁଣି ଚେଷ୍ଟା କରନ୍ତୁ' : 'Retry'}
          </button>
        </div>
      )}
    </div>
  );
}
