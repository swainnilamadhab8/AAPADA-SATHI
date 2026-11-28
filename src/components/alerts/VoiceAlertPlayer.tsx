import { useEffect, useState } from 'react';
import { Pause, Play, Square, Volume2, VolumeX } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import {
  isTtsSupported,
  pauseTts,
  resumeTts,
  speakText,
  stopTts,
  type TtsPlaybackState,
} from '../../services/ttsService';
import { Button, Card, StatusBadge } from '../ui';

export function VoiceAlertPlayer({ textToRead }: { textToRead: string }) {
  const { language, t } = useLanguage();
  const supported = isTtsSupported();
  const [state, setState] = useState<TtsPlaybackState>(supported ? 'idle' : 'unsupported');

  useEffect(() => {
    return () => {
      stopTts();
    };
  }, [textToRead, language]);

  const handleListen = () => {
    if (!supported) {
      setState('unsupported');
      return;
    }
    if (state === 'paused') {
      resumeTts();
      setState('playing');
      return;
    }
    const started = speakText(textToRead, language, {
      onEnd: () => setState('idle'),
      onError: () => setState('idle'),
    });
    setState(started ? 'playing' : 'unsupported');
  };

  const handlePause = () => {
    pauseTts();
    setState('paused');
  };

  const handleStop = () => {
    stopTts();
    setState('idle');
  };

  const langDisplay = language === 'or' ? t.language.odia : t.language.english;

  return (
    <Card className="bg-royal-50/70 border-royal-200 space-y-3" padding="md">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <Volume2 className="h-5 w-5 text-royal-600 shrink-0" aria-hidden="true" />
          <h3 className="text-base font-bold text-navy-900">{t.alerts.voiceTitle}</h3>
        </div>
        <StatusBadge label={`${t.alerts.voiceLanguageLabel}: ${langDisplay}`} tone="info" />
      </div>

      {state === 'unsupported' ? (
        <div className="flex items-start gap-2.5 text-sm text-slate-700 bg-white rounded-xl p-3 border border-slate-200">
          <VolumeX className="h-5 w-5 text-slate-500 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{t.alerts.voiceUnsupported}</span>
        </div>
      ) : (
        <div className="space-y-2.5">
          {state === 'playing' && (
            <p className="text-xs font-semibold text-teal-700 animate-pulse" aria-live="polite">
              {t.alerts.voicePlaying}
            </p>
          )}
          <div className="flex items-center gap-2.5">
            {state === 'playing' ? (
              <Button
                variant="secondary"
                fullWidth
                leftIcon={<Pause className="h-5 w-5" aria-hidden="true" />}
                onClick={handlePause}
              >
                {t.alerts.voicePause}
              </Button>
            ) : (
              <Button
                variant="primary"
                fullWidth
                leftIcon={<Play className="h-5 w-5" aria-hidden="true" />}
                onClick={handleListen}
              >
                {state === 'paused' ? t.alerts.voiceResume : t.alerts.voiceListen}
              </Button>
            )}

            {(state === 'playing' || state === 'paused') && (
              <Button
                variant="outline"
                leftIcon={<Square className="h-4 w-4" aria-hidden="true" />}
                onClick={handleStop}
              >
                {t.alerts.voiceStop}
              </Button>
            )}
          </div>
        </div>
      )}
    </Card>
  );
}
