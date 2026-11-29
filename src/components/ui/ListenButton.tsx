import { useEffect, useState } from 'react';
import { Pause, Play, RotateCcw, Square, Volume2 } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import {
  getVoiceForLanguage,
  isTtsSupported,
  pauseTts,
  resumeTts,
  speakText,
  stopTts,
} from '../../services/ttsService';

export interface ListenButtonProps {
  text: string;
  label?: string;
  compact?: boolean;
  highlightOnPlay?: boolean;
  className?: string;
}

export function ListenButton({
  text,
  label,
  compact = false,
  highlightOnPlay = false,
  className = '',
}: ListenButtonProps) {
  const { language } = useLanguage();
  const [state, setState] = useState<'idle' | 'playing' | 'paused'>('idle');
  const [charIndex, setCharIndex] = useState(0);
  const [missingOdiaVoice, setMissingOdiaVoice] = useState(false);

  const supported = isTtsSupported();

  useEffect(() => {
    return () => {
      stopTts();
    };
  }, []);

  const handleListen = () => {
    if (!supported || !text.trim()) return;
    const { hasNativeVoice } = getVoiceForLanguage(language);
    setMissingOdiaVoice(language === 'or' && !hasNativeVoice);
    setCharIndex(0);
    setState('playing');
    const started = speakText(text, language, {
      onBoundary: (idx) => setCharIndex(idx),
      onEnd: () => {
        setState('idle');
        setCharIndex(0);
      },
      onError: () => {
        setState('idle');
        setCharIndex(0);
      },
    });
    if (!started) setState('idle');
  };

  const handlePauseResume = () => {
    if (state === 'playing') {
      pauseTts();
      setState('paused');
    } else if (state === 'paused') {
      resumeTts();
      setState('playing');
    }
  };

  const handleStop = () => {
    stopTts();
    setState('idle');
    setCharIndex(0);
  };

  if (!supported || !text.trim()) return null;

  const listenLabel = label || (language === 'or' ? 'ଶୁଣନ୍ତୁ' : 'Listen');
  const progressPct =
    state !== 'idle' && text.length > 0
      ? Math.min(100, Math.round((charIndex / text.length) * 100))
      : 0;

  return (
    <div className={`space-y-1.5 ${className}`}>
      <div className="inline-flex items-center gap-1.5 flex-wrap">
        {state === 'idle' ? (
          <button
            type="button"
            onClick={handleListen}
            aria-label={listenLabel}
            className={[
              'inline-flex items-center gap-1.5 rounded-xl border border-royal-300 bg-royal-50 text-royal-900 font-bold hover:bg-royal-100 transition-colors',
              compact ? 'min-h-9 px-2.5 py-1 text-xs' : 'min-h-10 px-3 py-1.5 text-xs',
            ].join(' ')}
          >
            <Volume2 className="h-4 w-4 text-royal-700 shrink-0" aria-hidden="true" />
            <span>{listenLabel}</span>
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={handlePauseResume}
              className="inline-flex items-center gap-1 min-h-9 px-3 py-1.5 rounded-xl bg-royal-700 text-white text-xs font-bold hover:bg-royal-800"
            >
              {state === 'playing' ? (
                <>
                  <Pause className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{language === 'or' ? 'ଅଟକାନ୍ତୁ' : 'Pause'}</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{language === 'or' ? 'ଚଲାନ୍ତୁ' : 'Resume'}</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleStop}
              className="inline-flex items-center gap-1 min-h-9 px-3 py-1.5 rounded-xl bg-navy-900 text-white text-xs font-bold hover:bg-navy-800"
            >
              <Square className="h-3 w-3 fill-current shrink-0" aria-hidden="true" />
              <span>{language === 'or' ? 'ବନ୍ଦ' : 'Stop'}</span>
            </button>
            <button
              type="button"
              onClick={handleListen}
              aria-label={language === 'or' ? 'ପୁଣି ଶୁଣନ୍ତୁ' : 'Replay'}
              className="inline-flex items-center gap-1 min-h-9 px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{language === 'or' ? 'ପୁଣି' : 'Replay'}</span>
            </button>
          </>
        )}
      </div>

      {state !== 'idle' && highlightOnPlay && (
        <div className="rounded-lg bg-royal-50/80 border border-royal-200 px-3 py-2 text-xs text-navy-900 space-y-1">
          <div className="h-1.5 w-full rounded-full bg-royal-100 overflow-hidden">
            <div
              className="h-full bg-royal-600 transition-all"
              style={{ width: `${Math.max(8, progressPct)}%` }}
            />
          </div>
          <p className="leading-relaxed">
            <span className="bg-amber-200/80 font-semibold">{text.slice(0, Math.max(charIndex, 0))}</span>
            <span>{text.slice(Math.max(charIndex, 0))}</span>
          </p>
        </div>
      )}

      {missingOdiaVoice && state !== 'idle' && (
        <p className="text-[11px] text-amber-800">
          {language === 'or'
            ? 'ଏହି ଡିଭାଇସ୍‌ରେ ଓଡ଼ିଆ ଭଏସ୍ ଇନଷ୍ଟଲ୍ ନାହିଁ; ଉପଲବ୍ଧ ସ୍ପିଚ୍ ବ୍ୟବହାର ହେଉଛି।'
            : 'Native Odia voice is not installed on this browser; using fallback speech output.'}
        </p>
      )}
    </div>
  );
}
