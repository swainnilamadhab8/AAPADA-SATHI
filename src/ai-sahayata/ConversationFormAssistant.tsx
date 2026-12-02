import { useState } from 'react';
import { FileWarning, LogIn, Send, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { Button, Card, ListenButton, SelectField, TextArea, TextInput } from '../components/ui';
import type { Language } from '../i18n/types';
import { ROUTES } from '../routes/routes';
import { submitDamageReport, type DamageCategory } from '../services/damageReportService';
import { speakText } from '../services/ttsService';

export interface ConversationFormAssistantProps {
  language: Language;
  autoSpeak?: boolean;
  onClose: () => void;
  onSubmittedReport: (summaryMsg: string) => void;
}

const DRAFT_STORAGE_KEY = 'odc_conversational_damage_draft';

export function ConversationFormAssistant({
  language,
  autoSpeak = false,
  onClose,
  onSubmittedReport,
}: ConversationFormAssistantProps) {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const isOr = language === 'or';

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [locality, setLocality] = useState('');
  const [category, setCategory] = useState<DamageCategory>('building');
  const [whatHappened, setWhatHappened] = useState('');
  const [additionalDetails, setAdditionalDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [authNeeded, setAuthNeeded] = useState(false);

  const categoryLabels: Record<DamageCategory, { en: string; or: string }> = {
    building: { en: 'House / Building Damage', or: 'ଘର / କୋଠା କ୍ଷତି' },
    house_shelter: { en: 'House & Shelter Damage', or: 'ଘର ଓ ଆଶ୍ରୟସ୍ଥଳ କ୍ଷତି' },
    crop_agriculture: { en: 'Crop & Agriculture Damage', or: 'ଫସଲ ଓ କୃଷି କ୍ଷତି' },
    livestock_poultry: { en: 'Livestock & Poultry Loss', or: 'ଗୃହପାଳିତ ପଶୁ ଓ କୁକୁଡ଼ା କ୍ଷତି' },
    tree: { en: 'Fallen Tree', or: 'ପଡ଼ିଥିବା ଗଛ' },
    electric_pole: { en: 'Electric Pole / Wire', or: 'ବିଦ୍ୟୁତ୍ ଖୁଣ୍ଟ / ତାର' },
    road: { en: 'Damaged / Blocked Road', or: 'ରାସ୍ତା କ୍ଷତି / ଅବରୋଧ' },
    flooding: { en: 'Water / Flood Damage', or: 'ଜଳ / ବନ୍ୟା କ୍ଷତି' },
    infrastructure: { en: 'Public Infrastructure', or: 'ସର୍ବସାଧାରଣ ଭିତ୍ତିଭୂମି' },
    shelter: { en: 'Shelter Issue', or: 'ଆଶ୍ରୟସ୍ଥଳୀ ସମସ୍ୟା' },
    trapped_rescue: { en: 'Trapped Person / Rescue', or: 'ଫସିଥିବା ବ୍ୟକ୍ତି / ଉଦ୍ଧାର' },
    road_blocked: { en: 'Fallen Tree / Blocked Road', or: 'ପଡ଼ିଥିବା ଗଛ / ଅବରୋଧ ରାସ୍ତା' },
    electric_hazard: { en: 'Fallen Electric Pole', or: 'ପଡ଼ିଥିବା ବିଦ୍ୟୁତ୍ ଖୁଣ୍ଟ' },
    fire_hazard: { en: 'Fire / Gas Hazard', or: 'ଅଗ୍ନି / ଗ୍ୟାସ୍ ବିପଦ' },
    medical_emergency: { en: 'Medical Emergency', or: 'ଚିକିତ୍ସା ଜରୁରୀକାଳୀନ' },
    flood_water: { en: 'Flood', or: 'ବନ୍ୟା' },
    lightning_storm: { en: 'Lightning / Storm', or: 'ବଜ୍ରପାତ / ଝଡ଼' },
    other_urgent: { en: 'Other Emergency', or: 'ଅନ୍ୟାନ୍ୟ ଜରୁରୀକାଳୀନ' },
    other: { en: 'Other Damage', or: 'ଅନ୍ୟାନ୍ୟ କ୍ଷତି' },
  };

  const stepPrompt = (() => {
    if (step === 1) {
      return isOr
        ? 'ମୁଁ ଆପଣଙ୍କ କ୍ଷତି ରିପୋର୍ଟ କରିବାରେ ସାହାଯ୍ୟ କରିବି। ପ୍ରଥମେ ଆପଣଙ୍କ ଗ୍ରାମ ବା ଅଞ୍ଚଳର ନାମ କଣ କୁହନ୍ତୁ?'
        : 'I will help you prepare a damage report. First, what is your village or locality name?';
    }
    if (step === 2) {
      return isOr
        ? 'କେଉଁ ପ୍ରକାରର କ୍ଷତି ହୋଇଛି ବାଛନ୍ତୁ (ଘର, ଗଛ, ବିଦ୍ୟୁତ୍ ଖୁଣ୍ଟ, ରାସ୍ତା କିମ୍ବା ବନ୍ୟା)?'
        : 'What type of damage happened (house, tree, electric pole, road, or water)?';
    }
    if (step === 3) {
      return isOr
        ? 'କ୍ଷତି ବିଷୟରେ ସଂକ୍ଷେପରେ କୁହନ୍ତୁ ବା ଲେଖନ୍ତୁ (କଣ ଘଟିଲା)?'
        : 'Tell us briefly what happened.';
    }
    return isOr
      ? `ଯାଞ୍ଚ କରନ୍ତୁ: ସ୍ଥାନ "${locality}", ପ୍ରକାର "${categoryLabels[category].or}", ବିବରଣୀ "${whatHappened}"। ପଠାଇବା ପାଇଁ ନିଶ୍ଚିତ କରନ୍ତୁ।`
      : `Please review your report: Location "${locality}", Category "${categoryLabels[category].en}", Details "${whatHappened}". Confirm to submit.`;
  })();

  const goToStep = (next: 1 | 2 | 3 | 4) => {
    setError(null);
    setStep(next);
    if (autoSpeak) {
      const msg =
        next === 2
          ? isOr
            ? 'କେଉଁ ପ୍ରକାରର କ୍ଷତି ହୋଇଛି ବାଛନ୍ତୁ?'
            : 'Please select the type of damage.'
          : next === 3
            ? isOr
              ? 'କଣ ଘଟିଲା ମାଇକ୍ ଦବାଇ କୁହନ୍ତୁ।'
              : 'Tap Speak and tell us what happened.'
            : isOr
              ? `ଆପଣଙ୍କ ରିପୋର୍ଟ ସାରାଂଶ: ${locality}, ${whatHappened}। ଦୟାକରି ଯାଞ୍ଚ କରି ନିଶ୍ଚିତ କରନ୍ତୁ।`
              : `Summary: ${locality}, ${whatHappened}. Please review and confirm submission.`;
      speakText(msg, language);
    }
  };

  const handleConfirmSubmit = async () => {
    if (submitting) return;
    setError(null);
    setAuthNeeded(false);

    if (!isAuthenticated) {
      try {
        localStorage.setItem(
          DRAFT_STORAGE_KEY,
          JSON.stringify({ locality, category, whatHappened, additionalDetails })
        );
      } catch {
        // Ignore storage failure
      }
      setAuthNeeded(true);
      return;
    }

    setSubmitting(true);
    const res = await submitDamageReport({
      category,
      photos: [],
      location: { mode: 'manual', locality: locality.trim() },
      whatHappened: whatHappened.trim(),
      whereHappened: locality.trim(),
      additionalDetails: additionalDetails.trim() || undefined,
      clientRequestId: `ai-dmg-${Date.now()}`,
    });
    setSubmitting(false);

    if (!res.ok) {
      if (res.reason === 'auth_required') {
        setAuthNeeded(true);
        return;
      }
      setError(
        res.message ||
          (isOr
            ? 'ରିପୋର୍ଟ ପଠାଇବାରେ ତ୍ରୁଟି ହେଲା। ଦୟାକରି ପୁଣି ଚେଷ୍ଟା କରନ୍ତୁ।'
            : 'Could not submit the report. Please retry or use the Damage Report page.')
      );
      return;
    }

    const doneText = isOr
      ? `ଆପଣଙ୍କ କ୍ଷତି ରିପୋର୍ଟ ସଫଳତାର ସହ ଦାଖଲ ହୋଇଛି। ରେଫରେନ୍ସ ନମ୍ବର: ${res.referenceId || 'Recorded'}। ବିଭାଗ: ${res.assignedDepartment || 'Assigned'}।`
      : `Your damage report has been submitted. Reference ID: ${res.referenceId || 'Recorded'}. Assigned department: ${res.assignedDepartment || 'Assigned'}.`;
    if (autoSpeak) speakText(doneText, language);
    onSubmittedReport(doneText);
  };

  return (
    <Card className="border-2 border-teal-300 bg-teal-50/40 space-y-3" padding="md">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <FileWarning className="h-5 w-5 text-teal-700 shrink-0" aria-hidden="true" />
          <div>
            <p className="text-sm font-bold text-navy-900">
              {isOr ? 'ପଦକ୍ଷେପ-କ୍ରମେ କ୍ଷତି ରିପୋର୍ଟ ସହାୟକ' : 'Step-by-Step Damage Report Helper'}
            </p>
            <p className="text-xs text-slate-600">
              {isOr ? `ପଦକ୍ଷେପ ${step} / 4` : `Step ${step} of 4`}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={isOr ? 'ବନ୍ଦ କରନ୍ତୁ' : 'Close helper'}
          className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-200"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="rounded-xl bg-white border border-teal-200 p-3 space-y-2">
        <p className="text-sm font-semibold text-navy-900">{stepPrompt}</p>
        <ListenButton compact text={stepPrompt} />
      </div>

      {step === 1 && (
        <div className="space-y-3">
          <TextInput
            label={isOr ? 'ଗ୍ରାମ / ଅଞ୍ଚଳର ନାମ' : 'Village / Locality Name'}
            value={locality}
            onChange={(e) => setLocality(e.target.value)}
            onVoiceChange={setLocality}
            enableVoice
            placeholder={isOr ? 'ଯଥା: କୋଣାର୍କ ୱାର୍ଡ ୨, ପୁରୀ' : 'e.g. Konark Ward 2, Puri'}
          />
          <Button
            variant="primary"
            fullWidth
            onClick={() => {
              if (!locality.trim()) {
                setError(isOr ? 'ଦୟାକରି ଗ୍ରାମ ବା ସ୍ଥାନର ନାମ ଦିଅନ୍ତୁ।' : 'Please enter your village or locality.');
                return;
              }
              goToStep(2);
            }}
          >
            {isOr ? 'ପରବର୍ତ୍ତୀ (Next)' : 'Next'}
          </Button>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-3">
          <SelectField
            label={isOr ? 'କ୍ଷତିର ପ୍ରକାର' : 'Damage Category'}
            value={category}
            onChange={(e) => setCategory(e.target.value as DamageCategory)}
            options={(Object.keys(categoryLabels) as DamageCategory[]).map((k) => ({
              value: k,
              label: isOr ? categoryLabels[k].or : categoryLabels[k].en,
            }))}
          />
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => goToStep(1)}>
              {isOr ? 'ପଛକୁ' : 'Back'}
            </Button>
            <Button variant="primary" fullWidth onClick={() => goToStep(3)}>
              {isOr ? 'ପରବର୍ତ୍ତୀ (Next)' : 'Next'}
            </Button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-3">
          <TextArea
            label={isOr ? 'କଣ ଘଟିଲା?' : 'What happened?'}
            value={whatHappened}
            onChange={(e) => setWhatHappened(e.target.value)}
            onVoiceChange={setWhatHappened}
            enableVoice
            placeholder={isOr ? 'ମାଇକ୍ ଦବାଇ କୁହନ୍ତୁ କିମ୍ବା ଲେଖନ୍ତୁ...' : 'Tap Speak or type what happened...'}
          />
          <TextInput
            label={isOr ? 'ଅତିରିକ୍ତ ସୂଚନା (ଇଚ୍ଛାଧୀନ)' : 'Additional details (optional)'}
            value={additionalDetails}
            onChange={(e) => setAdditionalDetails(e.target.value)}
            onVoiceChange={setAdditionalDetails}
            enableVoice
          />
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => goToStep(2)}>
              {isOr ? 'ପଛକୁ' : 'Back'}
            </Button>
            <Button
              variant="primary"
              fullWidth
              onClick={() => {
                if (!whatHappened.trim()) {
                  setError(isOr ? 'ଦୟାକରି କଣ ଘଟିଲା କୁହନ୍ତୁ ବା ଲେଖନ୍ତୁ।' : 'Please describe what happened.');
                  return;
                }
                goToStep(4);
              }}
            >
              {isOr ? 'ସାରାଂଶ ଦେଖନ୍ତୁ' : 'Review Summary'}
            </Button>
          </div>
        </div>
      )}

      {step === 4 && (
        <div className="space-y-3">
          <div className="rounded-xl bg-white border border-slate-200 p-3 text-xs space-y-1.5 text-slate-800">
            <p>
              <strong>{isOr ? 'ସ୍ଥାନ:' : 'Location:'}</strong> {locality}
            </p>
            <p>
              <strong>{isOr ? 'ପ୍ରକାର:' : 'Category:'}</strong>{' '}
              {isOr ? categoryLabels[category].or : categoryLabels[category].en}
            </p>
            <p>
              <strong>{isOr ? 'ବିବରଣୀ:' : 'Details:'}</strong> {whatHappened}
            </p>
            {additionalDetails && (
              <p>
                <strong>{isOr ? 'ଅତିରିକ୍ତ:' : 'Additional:'}</strong> {additionalDetails}
              </p>
            )}
          </div>

          {authNeeded && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 space-y-2 text-xs text-amber-950">
              <p className="font-bold">
                {isOr
                  ? 'ରିପୋର୍ଟ ପଠାଇବା ପାଇଁ ନାଗରିକ ଲଗ୍ ଇନ୍ ଆବଶ୍ୟକ। ଆପଣଙ୍କ ଡ୍ରାଫ୍ଟ ସେଭ୍ ହୋଇଛି।'
                  : 'Citizen sign-in is required to submit a personal damage report. Your draft has been saved.'}
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="primary"
                  leftIcon={<LogIn className="h-3.5 w-3.5" aria-hidden="true" />}
                  onClick={() => navigate(`${ROUTES.login}?returnTo=${encodeURIComponent(ROUTES.report)}`)}
                >
                  {isOr ? 'ଲଗ୍ ଇନ୍ କରନ୍ତୁ' : 'Sign In to Submit'}
                </Button>
                <Button variant="outline" onClick={() => navigate(ROUTES.emergencyReport)}>
                  {isOr ? 'ଅତିଥି ଜରୁରୀ ରିପୋର୍ଟ' : 'Guest Emergency Report'}
                </Button>
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => goToStep(1)}>
              {isOr ? 'ସଂଶୋଧନ କରନ୍ତୁ' : 'Edit'}
            </Button>
            <Button
              variant="primary"
              fullWidth
              loading={submitting}
              leftIcon={<Send className="h-4 w-4" aria-hidden="true" />}
              onClick={() => void handleConfirmSubmit()}
            >
              {isOr ? 'ନିଶ୍ଚିତ କରି ଦାଖଲ କରନ୍ତୁ' : 'Confirm & Submit Report'}
            </Button>
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="text-xs font-semibold text-red-700">
          {error}
        </p>
      )}
    </Card>
  );
}
