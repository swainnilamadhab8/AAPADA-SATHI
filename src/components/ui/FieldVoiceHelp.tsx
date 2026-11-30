import React, { useEffect, useId, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { resolveFieldGuidance } from '../../services/fieldGuidanceCatalog';
import {
  isTtsSupported,
  speakText,
  stopTts,
  subscribeActiveSpeech,
} from '../../services/ttsService';

export interface FieldVoiceHelpProps {
  label: string;
  enGuidance?: string;
  orGuidance?: string;
  exampleEn?: string;
  exampleOr?: string;
}

export function FieldVoiceHelp({
  label,
  enGuidance,
  orGuidance,
  exampleEn,
  exampleOr,
}: FieldVoiceHelpProps) {
  const { language } = useLanguage();
  const speechId = useId();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [playbackError, setPlaybackError] = useState(false);

  const supported = isTtsSupported();
  const isSpeaking = activeId === speechId;

  useEffect(() => {
    return subscribeActiveSpeech((id) => {
      setActiveId(id);
      if (id !== speechId) {
        setPlaybackError(false);
      }
    });
  }, [speechId]);

  if (!supported) return null;

  const handleToggle = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();

    if (isSpeaking) {
      stopTts();
      setPlaybackError(false);
      return;
    }

    setPlaybackError(false);
    const { text } = resolveFieldGuidance(label, language, {
      en: enGuidance,
      or: orGuidance,
      exampleEn,
      exampleOr,
    });

    const started = speakText(text, language, {
      speechId,
      onEnd: () => setPlaybackError(false),
      onError: () => setPlaybackError(true),
    });
    if (!started) setPlaybackError(true);
  };

  const tooltip = isSpeaking
    ? language === 'or'
      ? 'ଶୁଣିବା ବନ୍ଦ କରନ୍ତୁ'
      : 'Stop instructions'
    : language === 'or'
      ? 'ନିର୍ଦ୍ଦେଶ ଶୁଣନ୍ତୁ'
      : 'Listen to instructions';

  return (
    <span className="inline-flex items-center gap-1.5 align-middle">
      <button
        type="button"
        onClick={handleToggle}
        title={tooltip}
        aria-label={`${tooltip}: ${label}`}
        aria-pressed={isSpeaking}
        className={[
          'inline-flex items-center justify-center h-8 w-8 rounded-lg border transition-colors shrink-0',
          isSpeaking
            ? 'bg-teal-700 border-teal-700 text-white ring-2 ring-teal-200 animate-pulse'
            : 'bg-royal-50 border-royal-200 text-royal-700 hover:bg-royal-100',
        ].join(' ')}
      >
        {isSpeaking ? (
          <VolumeX className="h-4 w-4" aria-hidden="true" />
        ) : (
          <Volume2 className="h-4 w-4" aria-hidden="true" />
        )}
      </button>
      {isSpeaking && (
        <span className="text-[11px] font-bold text-teal-800">
          {language === 'or' ? 'କହୁଛି…' : 'Speaking…'}
        </span>
      )}
      {playbackError && (
        <span className="text-[10px] font-medium text-amber-800">
          {language === 'or' ? '(ଭଏସ୍ ଉପଲବ୍ଧ ନାହିଁ)' : '(Audio unavailable)'}
        </span>
      )}
    </span>
  );
}
