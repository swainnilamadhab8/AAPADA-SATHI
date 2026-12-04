import {
  Keyboard,
  Loader2,
  Mic,
  RotateCcw,
  Send,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useSpeechRecognition } from '../hooks/useSpeechRecognition';
import type { Language } from '../i18n/types';

export interface VoiceConversationControllerProps {
  language: Language;
  sending: boolean;
  isSpeaking: boolean;
  hasLastReply: boolean;
  voiceMode: boolean;
  onToggleMode: (voice: boolean) => void;
  onSendMessage: (text: string) => void;
  onStopSpeaking: () => void;
  onReplayLast: () => void;
  disabled?: boolean;
}

export function VoiceConversationController({
  language,
  sending,
  isSpeaking,
  hasLastReply,
  voiceMode,
  onToggleMode,
  onSendMessage,
  onStopSpeaking,
  onReplayLast,
  disabled = false,
}: VoiceConversationControllerProps) {
  const isOr = language === 'or';

  const {
    supported,
    status,
    errorCode,
    interimText,
    previewText,
    setPreviewText,
    start,
    stop,
    cancel,
    markConfirmed,
  } = useSpeechRecognition({
    language,
    endpointPath: '/api/citizen/voice/transcribe',
    requireReview: true,
    onFinalTranscript: (transcript) => {
      onSendMessage(transcript);
    },
  });

  const isListening = status === 'listening';
  const isProcessing = status === 'processing' || sending;
  const isReview = status === 'review';

  const handleConfirmSend = () => {
    const clean = previewText.trim();
    if (!clean || sending) return;
    markConfirmed();
    onSendMessage(clean);
  };

  const errorText = (() => {
    if (status === 'permission_denied') {
      return isOr
        ? 'ମାଇକ୍ରୋଫୋନ୍ ଅନୁମତି ମିଳିଲା ନାହିଁ। ଦୟାକରି ବ୍ରାଉଜର୍ ସେଟିଂରେ ଅନୁମତି ଦିଅନ୍ତୁ କିମ୍ବା ଟାଇପ୍ କରନ୍ତୁ।'
        : 'Microphone permission denied. Please allow mic access or switch to typing.';
    }
    if (status === 'unsupported') {
      return isOr
        ? 'ଏହି ବ୍ରାଉଜର୍‌ରେ ଭଏସ୍ ରେକର୍ଡିଂ ଉପଲବ୍ଧ ନାହିଁ। ଦୟାକରି ଟାଇପ୍ କରନ୍ତୁ।'
        : 'Voice recording is not supported on this browser. Please use typing.';
    }
    if (status !== 'error') return null;
    if (errorCode === 'no-speech') {
      return isOr
        ? 'ସ୍ପଷ୍ଟ କଥା ଶୁଣାଗଲା ନାହିଁ। ଦୟାକରି ପୁଣି ଚେଷ୍ଟା କରନ୍ତୁ।'
        : 'No clear speech detected. Please try speaking again.';
    }
    return isOr
      ? 'ଭଏସ୍ ଚିହ୍ନଟ କରିବାରେ ତ୍ରୁଟି ହେଲା। ଦୟାକରି ପୁଣି ଚେଷ୍ଟା କରନ୍ତୁ।'
      : 'Voice recognition failed. Please retry or type your message.';
  })();

  if (!voiceMode) {
    return (
      <div className="flex items-center justify-between gap-2 pb-1">
        <button
          type="button"
          onClick={() => onToggleMode(true)}
          className="inline-flex items-center gap-1.5 min-h-9 px-3 py-1 rounded-full bg-teal-50 border border-teal-300 text-teal-900 text-xs font-bold hover:bg-teal-100"
        >
          <Mic className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{isOr ? 'ଭଏସ୍ କଥାବାର୍ତ୍ତା ମୋଡ୍' : 'Voice Conversation Mode'}</span>
        </button>

        {isSpeaking && (
          <button
            type="button"
            onClick={onStopSpeaking}
            className="inline-flex items-center gap-1 min-h-9 px-3 py-1 rounded-full bg-red-600 text-white text-xs font-bold"
          >
            <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isOr ? 'ଶୁଣିବା ବନ୍ଦ' : 'Stop Speaking'}</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Mode & Audio Controls */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          {isSpeaking && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-royal-100 text-royal-900 text-xs font-bold animate-pulse">
              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isOr ? 'କହୁଛି…' : 'Speaking…'}</span>
            </span>
          )}
          {isListening && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-100 text-red-900 text-xs font-bold">
              <span className="h-2 w-2 rounded-full bg-red-600 animate-ping" />
              <span>{isOr ? 'ଶୁଣୁଛି…' : 'Listening…'}</span>
            </span>
          )}
          {isProcessing && !isListening && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-bold">
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              <span>{isOr ? 'ପ୍ରକ୍ରିୟାକରଣ ହେଉଛି…' : 'Processing…'}</span>
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => onToggleMode(false)}
          className="inline-flex items-center gap-1.5 min-h-9 px-3 py-1 rounded-full border border-slate-300 bg-white text-slate-700 text-xs font-bold hover:bg-slate-50"
        >
          <Keyboard className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{isOr ? 'ଟାଇପ୍ ମୋଡ୍' : 'Switch to Typing'}</span>
        </button>
      </div>

      {/* Large Circular Microphone Button + Waveform */}
      {!isReview && (
        <div className="flex flex-col items-center justify-center py-2 gap-2.5">
          {isListening ? (
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={stop}
                aria-label={isOr ? 'ରେକର୍ଡିଂ ବନ୍ଦ କରନ୍ତୁ' : 'Stop recording'}
                className="h-16 w-16 rounded-full bg-red-600 hover:bg-red-700 text-white shadow-lg flex items-center justify-center ring-4 ring-red-200 transition-transform active:scale-95"
              >
                <Square className="h-6 w-6 fill-current" aria-hidden="true" />
              </button>
              <div className="flex items-end gap-1 h-8 px-2" aria-hidden="true">
                <span className="w-1.5 h-4 bg-red-500 rounded-full animate-pulse" />
                <span className="w-1.5 h-8 bg-red-600 rounded-full animate-pulse" />
                <span className="w-1.5 h-5 bg-red-500 rounded-full animate-pulse" />
                <span className="w-1.5 h-7 bg-red-600 rounded-full animate-pulse" />
                <span className="w-1.5 h-3 bg-red-500 rounded-full animate-pulse" />
              </div>
              <button
                type="button"
                onClick={cancel}
                className="min-h-10 px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-700"
              >
                {isOr ? 'ବାତିଲ୍' : 'Cancel'}
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={disabled || !supported || isProcessing}
              onClick={() => {
                if (isSpeaking) onStopSpeaking();
                void start();
              }}
              aria-label={isOr ? 'ମାଇକ୍ ଦବାଇ କୁହନ୍ତୁ' : 'Tap microphone and speak'}
              className="h-16 w-16 rounded-full bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white shadow-lg flex items-center justify-center ring-4 ring-teal-100 transition-transform active:scale-95"
            >
              {isProcessing ? (
                <Loader2 className="h-7 w-7 animate-spin" aria-hidden="true" />
              ) : (
                <Mic className="h-7 w-7" aria-hidden="true" />
              )}
            </button>
          )}

          {isListening && interimText && (
            <p
              aria-live="polite"
              className="w-full rounded-xl border border-royal-200 bg-royal-50/70 px-3 py-2 text-sm text-navy-900 text-center"
            >
              {interimText}
            </p>
          )}
          <p className="text-xs font-semibold text-slate-600 text-center">
            {isListening
              ? isOr
                ? 'ଓଡ଼ିଆ କିମ୍ବା ଇଂରାଜୀରେ କୁହନ୍ତୁ, ସରିଲେ ଲାଲ୍ ବଟନ୍ ଦବାନ୍ତୁ'
                : 'Speak in Odia or English, then tap the red button when done'
              : isOr
                ? 'କଥା ହେବା ପାଇଁ ବଡ଼ ମାଇକ୍ ବଟନ୍ ଦବାନ୍ତୁ'
                : 'Tap the microphone and speak naturally'}
          </p>

          <div className="flex items-center gap-2 flex-wrap justify-center">
            {isSpeaking && (
              <button
                type="button"
                onClick={onStopSpeaking}
                className="inline-flex items-center gap-1 min-h-9 px-3 py-1 rounded-xl bg-red-600 text-white text-xs font-bold"
              >
                <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isOr ? 'କଥା ବନ୍ଦ କରନ୍ତୁ' : 'Stop Speaking'}</span>
              </button>
            )}
            {hasLastReply && !isSpeaking && (
              <button
                type="button"
                onClick={onReplayLast}
                className="inline-flex items-center gap-1 min-h-9 px-3 py-1 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-bold hover:bg-slate-50"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isOr ? 'ଶେଷ ଉତ୍ତର ପୁଣି ଶୁଣନ୍ତୁ' : 'Replay Last Reply'}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Recognized Text Review & Confirm */}
      {isReview && (
        <div className="rounded-xl border-2 border-teal-300 bg-teal-50/70 p-3 space-y-2">
          <p className="text-xs font-bold text-teal-950">
            {isOr
              ? 'ଆପଣଙ୍କ କଥା ଯାଞ୍ଚ କରନ୍ତୁ ଏବଂ ପଠାନ୍ତୁ:'
              : 'Review your spoken message before sending:'}
          </p>
          <textarea
            rows={2}
            value={previewText}
            onChange={(e) => setPreviewText(e.target.value)}
            className="w-full px-3 py-2 text-sm rounded-lg border border-teal-300 bg-white text-slate-900"
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleConfirmSend}
              className="inline-flex items-center gap-1.5 min-h-10 px-3.5 py-1.5 rounded-xl bg-teal-700 text-white text-xs font-bold hover:bg-teal-800"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isOr ? 'ନିଶ୍ଚିତ କରି ପଠାନ୍ତୁ' : 'Confirm & Send'}</span>
            </button>
            <button
              type="button"
              onClick={() => void start()}
              className="inline-flex items-center gap-1 min-h-10 px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-slate-800 text-xs font-bold"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isOr ? 'ପୁଣି କୁହନ୍ତୁ' : 'Retry'}</span>
            </button>
            <button
              type="button"
              onClick={cancel}
              className="inline-flex items-center gap-1 min-h-10 px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-slate-600 text-xs font-semibold"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isOr ? 'ବାତିଲ୍' : 'Cancel'}</span>
            </button>
          </div>
        </div>
      )}

      {errorText && (
        <p role="alert" className="text-xs font-semibold text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
          {errorText}
        </p>
      )}
    </div>
  );
}
