import { Mic, Volume2, VolumeX, X } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAccessibility } from '../../context/AccessibilityContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { ROUTES } from '../../routes/routes';
import { speakText, stopTts } from '../../services/ttsService';
import { useState } from 'react';

function getPageGuidance(pathname: string, isOr: boolean): string {
  if (pathname.startsWith('/emergency-report')) {
    return isOr
      ? 'ଜରୁରୀକାଳୀନ ରିପୋର୍ଟ ପୃଷ୍ଠା: ବିପଦର ପ୍ରକାର ବାଛନ୍ତୁ, ସ୍ଥାନ ଦିଅନ୍ତୁ, ଏବଂ "କଣ ଘଟିଲା କୁହନ୍ତୁ" ପାଇଁ ମାଇକ୍ ବଟନ୍ ଦବାନ୍ତୁ।'
      : 'Emergency Report page: Choose the emergency type, set location, and tap Speak to tell us what happened.';
  }
  if (pathname.startsWith('/report')) {
    return isOr
      ? 'କ୍ଷତି ରିପୋର୍ଟ ପୃଷ୍ଠା: ଫଟୋ ଅପଲୋଡ୍ କରନ୍ତୁ ଏବଂ ମାଇକ୍ ଦବାଇ "କଣ ଘଟିଲା କୁହନ୍ତୁ"। ଆପଣ ପଠାଇବା ପୂର୍ବରୁ ଲେଖା ଯାଞ୍ଚ କରିପାରିବେ।'
      : 'Damage Report page: Upload a photo and tap Speak to tell us what happened. You can review your text before submitting.';
  }
  if (pathname.startsWith('/missing-person')) {
    return isOr
      ? 'ନିଖୋଜ ବ୍ୟକ୍ତି ରିପୋର୍ଟ: ନାମ, ବୟସ ଓ ଶେଷ ଜଣାଶୁଣା ସ୍ଥାନ କୁହନ୍ତୁ କିମ୍ବା ଟାଇପ୍ କରନ୍ତୁ। ପାସୱାର୍ଡ କିମ୍ବା ଗୋପନୀୟ ନମ୍ବର ପାଇଁ ଭଏସ୍ ବ୍ୟବହାର କରନ୍ତୁ ନାହିଁ।'
      : 'Missing Person Report: Speak or type the person’s name, age, and last seen place.';
  }
  if (pathname.startsWith('/alerts')) {
    return isOr
      ? 'ସତର୍କତା ପୃଷ୍ଠା: ବାତ୍ୟା ଓ ବନ୍ୟା ସତର୍କତା ଶୁଣିବା ପାଇଁ ଯେକୌଣସି କାର୍ଡରେ "ଶୁଣନ୍ତୁ" ବଟନ୍ ଦବାନ୍ତୁ।'
      : 'Alerts page: Tap Listen on any cyclone or flood alert card to hear it aloud.';
  }
  if (pathname.startsWith('/shelters')) {
    return isOr
      ? 'ଆଶ୍ରୟସ୍ଥଳୀ ପୃଷ୍ଠା: ନିକଟସ୍ଥ ଆଶ୍ରୟସ୍ଥଳୀର ନାମ, ସ୍ଥାନ ଏବଂ ସୁବିଧା ଶୁଣିବା ପାଇଁ "ଶୁଣନ୍ତୁ" ଦବାନ୍ତୁ।'
      : 'Shelters page: Tap Listen on any shelter to hear its name, address, and facilities.';
  }
  if (pathname.startsWith('/ai-sahayata')) {
    return isOr
      ? 'AI ସହାୟତା: ମାଇକ୍ ଦବାଇ ଓଡ଼ିଆ କିମ୍ବା ଇଂରାଜୀରେ ପ୍ରଶ୍ନ ପଚାରନ୍ତୁ ଏବଂ ଉତ୍ତର ଶୁଣନ୍ତୁ।'
      : 'AI Sahayata: Tap the microphone to ask your question in Odia or English, and tap Listen on any reply.';
  }
  return isOr
    ? 'ଓଡ଼ିଶା ଡିଜାଷ୍ଟର୍ କନେକ୍ଟ ଭଏସ୍ ସହାୟତା ଚାଲୁ ଅଛି। ଆପଣ ଯେକୌଣସି ପୃଷ୍ଠାରେ "ଶୁଣନ୍ତୁ" କିମ୍ବା "କୁହନ୍ତୁ" ବଟନ୍ ବ୍ୟବହର କରିପାରିବେ।'
    : 'Voice Assistant Mode is active. Tap Listen to hear instructions aloud, or Speak on text fields to fill by voice.';
}

export function VoiceAssistantBar() {
  const { settings, setVoiceAssistant } = useAccessibility();
  const { language } = useLanguage();
  const location = useLocation();
  const navigate = useNavigate();
  const [speaking, setSpeaking] = useState(false);

  if (!settings.voiceAssistant) return null;

  const isOr = language === 'or';
  const guidance = getPageGuidance(location.pathname, isOr);

  const handleToggleGuide = () => {
    if (speaking) {
      stopTts();
      setSpeaking(false);
      return;
    }
    setSpeaking(true);
    const ok = speakText(guidance, language, {
      onEnd: () => setSpeaking(false),
      onError: () => setSpeaking(false),
    });
    if (!ok) setSpeaking(false);
  };

  return (
    <aside
      aria-label={isOr ? 'ଭଏସ୍ ସହାୟକ ମୋଡ୍' : 'Voice Assistant Mode'}
      className="bg-teal-900 text-white px-4 py-2.5 space-y-2 border-b border-teal-700"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Mic className="h-4 w-4 text-teal-300 shrink-0" aria-hidden="true" />
          <span className="text-xs font-bold truncate">
            {isOr ? 'ଭଏସ୍ ସହାୟକ ମୋଡ୍ (ସରଳ ସହାୟତା)' : 'Voice Assistant Mode'}
          </span>
        </div>
        <button
          type="button"
          onClick={() => {
            stopTts();
            setSpeaking(false);
            setVoiceAssistant(false);
          }}
          aria-label={isOr ? 'ଭଏସ୍ ସହାୟକ ବନ୍ଦ କରନ୍ତୁ' : 'Turn off Voice Assistant'}
          className="h-7 w-7 rounded-lg flex items-center justify-center hover:bg-teal-800 text-teal-200"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <p className="text-xs text-teal-100 leading-snug">{guidance}</p>

      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={handleToggleGuide}
          className="inline-flex items-center gap-1.5 min-h-9 px-3 py-1 rounded-lg bg-white text-teal-950 text-xs font-bold hover:bg-teal-50"
        >
          {speaking ? (
            <>
              <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isOr ? 'ବନ୍ଦ କରନ୍ତୁ' : 'Stop Guide'}</span>
            </>
          ) : (
            <>
              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isOr ? 'ପୃଷ୍ଠା ନିର୍ଦ୍ଦେଶ ଶୁଣନ୍ତୁ' : 'Listen to Guide'}</span>
            </>
          )}
        </button>
        <button
          type="button"
          onClick={() => navigate(ROUTES.emergencyReport)}
          className="min-h-9 px-2.5 py-1 rounded-lg bg-teal-800 hover:bg-teal-700 text-xs font-semibold text-white"
        >
          {isOr ? 'ଜରୁରୀ ରିପୋର୍ଟ' : 'Emergency'}
        </button>
        <button
          type="button"
          onClick={() => navigate(ROUTES.alerts)}
          className="min-h-9 px-2.5 py-1 rounded-lg bg-teal-800 hover:bg-teal-700 text-xs font-semibold text-white"
        >
          {isOr ? 'ସତର୍କତା' : 'Alerts'}
        </button>
        <button
          type="button"
          onClick={() => navigate(ROUTES.aiSahayata)}
          className="min-h-9 px-2.5 py-1 rounded-lg bg-teal-800 hover:bg-teal-700 text-xs font-semibold text-white"
        >
          {isOr ? 'AI ସହାୟତା' : 'AI Help'}
        </button>
      </div>
    </aside>
  );
}
