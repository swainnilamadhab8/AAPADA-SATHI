import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Edit3,
  Info,
  Lock,
  LogIn,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { AppShell } from '../components/layout';
import { DamageLocationPicker, StepProgressBar } from '../components/reporting';
import {
  Button,
  Card,
  ErrorState,
  FieldVoiceHelp,
  SelectField,
  StatusBadge,
  TextArea,
  TextInput,
  ToggleSwitch,
} from '../components/ui';
import { useLanguage } from '../i18n/LanguageContext';
import { ROUTES } from '../routes/routes';
import {
  validatePhotoFile,
  type DamageLocation,
} from '../services/damageReportService';
import {
  submitMissingPersonReport,
  type MissingPersonStatus,
  type SubmitMissingPersonResult,
} from '../services/missingPersonService';

const DRAFT_KEY = 'odc_missing_person_draft';

interface MissingPersonDraft {
  step: number;
  fullName: string;
  approximateAge: string;
  ageUnknown: boolean;
  gender: string;
  identifyingDescription: string;
  lastKnownUnknown: boolean;
  lastKnownLocation: DamageLocation;
  lastKnownDateTime: string;
  circumstances: string;
  shelterLocation: string;
  reporterName: string;
  reporterContact: string;
  relationship: string;
}

function loadDraft(): MissingPersonDraft {
  try {
    const raw = sessionStorage.getItem(DRAFT_KEY);
    if (raw) return JSON.parse(raw) as MissingPersonDraft;
  } catch {
    // Ignore storage errors
  }
  return {
    step: 1,
    fullName: '',
    approximateAge: '',
    ageUnknown: false,
    gender: '',
    identifyingDescription: '',
    lastKnownUnknown: false,
    lastKnownLocation: { mode: 'manual', locality: '' },
    lastKnownDateTime: '',
    circumstances: '',
    shelterLocation: '',
    reporterName: '',
    reporterContact: '',
    relationship: '',
  };
}

export function MissingPersonPage() {
  const { t } = useLanguage();
  const { isAuthenticated, user } = useAuth();
  const navigate = useNavigate();

  const initial = loadDraft();
  const [step, setStep] = useState(initial.step);
  const [fullName, setFullName] = useState(initial.fullName);
  const [approximateAge, setApproximateAge] = useState(initial.approximateAge);
  const [ageUnknown, setAgeUnknown] = useState(initial.ageUnknown);
  const [gender, setGender] = useState(initial.gender);
  const [identifyingDescription, setIdentifyingDescription] = useState(
    initial.identifyingDescription
  );
  const [photoFile, setPhotoFile] = useState<File | undefined>();
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);

  const [lastKnownUnknown, setLastKnownUnknown] = useState(initial.lastKnownUnknown);
  const [lastKnownLocation, setLastKnownLocation] = useState<DamageLocation>(
    initial.lastKnownLocation
  );
  const [lastKnownDateTime, setLastKnownDateTime] = useState(initial.lastKnownDateTime);
  const [circumstances, setCircumstances] = useState(initial.circumstances);
  const [shelterLocation, setShelterLocation] = useState(initial.shelterLocation);

  const [reporterName, setReporterName] = useState(
    initial.reporterName || user?.name || ''
  );
  const [reporterContact, setReporterContact] = useState(initial.reporterContact);
  const [relationship, setRelationship] = useState(initial.relationship);

  const [nameError, setNameError] = useState<string | undefined>();
  const [reporterNameError, setReporterNameError] = useState<string | undefined>();
  const [reporterContactError, setReporterContactError] = useState<string | undefined>();
  const [submitting, setSubmitting] = useState(false);
  const [submitResult, setSubmitResult] = useState<SubmitMissingPersonResult | null>(null);

  const photoInputRef = useRef<HTMLInputElement>(null);
  const submitLockRef = useRef(false);
  const clientRequestIdRef = useRef(
    `mp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
  );

  useEffect(() => {
    try {
      const draft: MissingPersonDraft = {
        step,
        fullName,
        approximateAge,
        ageUnknown,
        gender,
        identifyingDescription,
        lastKnownUnknown,
        lastKnownLocation,
        lastKnownDateTime,
        circumstances,
        shelterLocation,
        reporterName,
        reporterContact,
        relationship,
      };
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    } catch {
      // Ignore storage errors
    }
  }, [
    step,
    fullName,
    approximateAge,
    ageUnknown,
    gender,
    identifyingDescription,
    lastKnownUnknown,
    lastKnownLocation,
    lastKnownDateTime,
    circumstances,
    shelterLocation,
    reporterName,
    reporterContact,
    relationship,
  ]);

  const handlePhotoChange = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    const err = validatePhotoFile(file);
    if (err === 'invalid_type') {
      setPhotoError(t.damageReport.invalidTypeError);
      return;
    }
    if (err === 'too_large') {
      setPhotoError(t.damageReport.tooLargeError);
      return;
    }
    setPhotoError(null);
    if (photoPreview) URL.revokeObjectURL(photoPreview);
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
  };

  const handleRemovePhoto = () => {
    if (photoPreview) URL.revokeObjectURL(photoPreview);
    setPhotoFile(undefined);
    setPhotoPreview(null);
  };

  const getStatusLabel = (status?: MissingPersonStatus) => {
    switch (status) {
      case 'under_review':
        return t.missingPerson.statusUnderReview;
      case 'coordinating':
        return t.missingPerson.statusCoordinating;
      case 'update_available':
        return t.missingPerson.statusUpdateAvailable;
      case 'closed':
        return t.missingPerson.statusClosed;
      default:
        return t.missingPerson.statusSubmitted;
    }
  };

  // Authentication Gate: Missing-person reporting requires authentication
  if (!isAuthenticated) {
    return (
      <AppShell title={t.missingPerson.pageTitle} showBack>
        <Card className="text-center py-8 px-5 space-y-4">
          <div className="mx-auto h-14 w-14 rounded-2xl bg-navy-900 text-white flex items-center justify-center">
            <Lock className="h-7 w-7" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-xl font-bold text-navy-900">
              {t.missingPerson.authRequiredTitle}
            </h2>
            <p className="text-sm text-slate-600 max-w-xs mx-auto leading-relaxed">
              {t.missingPerson.authRequiredDesc}
            </p>
          </div>
          <Button
            variant="primary"
            size="lg"
            fullWidth
            leftIcon={<LogIn className="h-5 w-5" aria-hidden="true" />}
            onClick={() =>
              navigate(`${ROUTES.login}?returnTo=${encodeURIComponent(ROUTES.missingPerson)}`)
            }
          >
            {t.missingPerson.signInToContinueBtn}
          </Button>
        </Card>
      </AppShell>
    );
  }

  const handleNextStep1 = () => {
    if (!fullName.trim()) {
      setNameError(t.missingPerson.fullNameError);
      return;
    }
    setNameError(undefined);
    setStep(2);
  };

  const handleNextStep3 = () => {
    let valid = true;
    if (!reporterName.trim()) {
      setReporterNameError(t.missingPerson.reporterNameError);
      valid = false;
    } else {
      setReporterNameError(undefined);
    }
    if (!reporterContact.trim()) {
      setReporterContactError(t.missingPerson.reporterContactError);
      valid = false;
    } else {
      setReporterContactError(undefined);
    }
    if (valid) setStep(4);
  };

  const handleSubmit = async () => {
    if (submitLockRef.current || submitting) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setSubmitResult({
        ok: false,
        reason: 'network_error',
        message: t.offline.offlineBanner,
      });
      return;
    }

    submitLockRef.current = true;
    setSubmitting(true);
    try {
      const result = await submitMissingPersonReport({
        fullName: fullName.trim(),
        approximateAge: ageUnknown ? undefined : approximateAge.trim() || undefined,
        ageUnknown,
        gender: gender || undefined,
        identifyingDescription: identifyingDescription.trim() || undefined,
        photoFile,
        lastKnownUnknown,
        lastKnownLocation: lastKnownUnknown ? undefined : lastKnownLocation,
        lastKnownDateTime: lastKnownUnknown ? undefined : lastKnownDateTime.trim() || undefined,
        circumstances: lastKnownUnknown ? undefined : circumstances.trim() || undefined,
        shelterLocation: shelterLocation.trim() || undefined,
        reporterName: reporterName.trim(),
        reporterContact: reporterContact.trim(),
        relationship: relationship.trim() || undefined,
        clientRequestId: clientRequestIdRef.current,
      });
      setSubmitResult(result);
      if (result.ok) {
        clientRequestIdRef.current = `mp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        try {
          sessionStorage.removeItem(DRAFT_KEY);
        } catch {
          // Ignore storage errors
        }
      }
    } finally {
      submitLockRef.current = false;
      setSubmitting(false);
    }
  };

  const handleReset = () => {
    if (photoPreview) URL.revokeObjectURL(photoPreview);
    try {
      sessionStorage.removeItem(DRAFT_KEY);
    } catch {
      // Ignore storage errors
    }
    setStep(1);
    setFullName('');
    setApproximateAge('');
    setAgeUnknown(false);
    setGender('');
    setIdentifyingDescription('');
    setPhotoFile(undefined);
    setPhotoPreview(null);
    setLastKnownUnknown(false);
    setLastKnownLocation({ mode: 'manual', locality: '' });
    setLastKnownDateTime('');
    setCircumstances('');
    setShelterLocation('');
    setRelationship('');
    setSubmitResult(null);
  };

  if (submitResult) {
    return (
      <AppShell title={t.missingPerson.pageTitle} showBack>
        {submitResult.ok ? (
          <Card className="py-7 px-5 space-y-4 border-teal-200 bg-teal-50/40">
            <div className="text-center space-y-3">
              <div className="mx-auto h-14 w-14 rounded-2xl bg-teal-600 text-white flex items-center justify-center">
                <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <h2 className="text-xl font-bold text-navy-900">
                  {t.missingPerson.submittedTitle}
                </h2>
                <p className="text-sm text-slate-700 leading-relaxed">
                  {t.missingPerson.submittedNotice}
                </p>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-3.5 space-y-2 text-sm">
              {submitResult.referenceId && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-600">{t.damageReport.submittedRefLabel}</span>
                  <strong className="font-mono text-navy-900">{submitResult.referenceId}</strong>
                </div>
              )}
              {submitResult.submittedAt && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-600">{t.damageReport.submittedAtLabel}</span>
                  <span className="font-medium text-slate-900">{submitResult.submittedAt}</span>
                </div>
              )}
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-600">{t.damageReport.submittedStatusLabel}</span>
                <StatusBadge label={getStatusLabel(submitResult.status)} tone="info" />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 pt-1">
              <Button variant="primary" fullWidth onClick={() => navigate(ROUTES.myReports)}>
                {t.damageReport.goToMyReportsBtn}
              </Button>
              <Button variant="outline" fullWidth onClick={() => navigate(ROUTES.home)}>
                {t.placeholder.backToHome}
              </Button>
              <Button variant="ghost" fullWidth onClick={handleReset}>
                {t.missingPerson.reportAnotherBtn}
              </Button>
            </div>
          </Card>
        ) : submitResult.reason === 'auth_required' ? (
          <Card className="text-center py-8 px-5 space-y-4 border-amber-200 bg-amber-50/40">
            <div className="mx-auto h-14 w-14 rounded-2xl bg-navy-900 text-white flex items-center justify-center">
              <Lock className="h-7 w-7" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-xl font-bold text-navy-900">
                {t.missingPerson.authRequiredTitle}
              </h2>
              <p className="text-sm text-slate-700 leading-relaxed">
                {t.missingPerson.authRequiredDesc}
              </p>
            </div>
            <div className="grid grid-cols-1 gap-2.5 pt-2">
              <Button
                variant="primary"
                fullWidth
                leftIcon={<LogIn className="h-5 w-5" aria-hidden="true" />}
                onClick={() =>
                  navigate(`${ROUTES.login}?returnTo=${encodeURIComponent(ROUTES.missingPerson)}`)
                }
              >
                {t.missingPerson.signInToContinueBtn}
              </Button>
              <Button variant="outline" fullWidth onClick={() => setSubmitResult(null)}>
                {t.damageReport.backBtn}
              </Button>
            </div>
          </Card>
        ) : submitResult.reason === 'backend_unavailable' ? (
          <Card className="text-center py-8 px-5 space-y-4 border-amber-200 bg-amber-50/40">
            <div className="mx-auto h-14 w-14 rounded-2xl bg-amber-600 text-white flex items-center justify-center">
              <Info className="h-8 w-8" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-xl font-bold text-navy-900">
                {t.damageReport.backendUnavailableTitle}
              </h2>
              <p className="text-sm text-slate-700 leading-relaxed">
                {t.damageReport.backendUnavailableDesc}
              </p>
            </div>
            <div className="grid grid-cols-1 gap-2.5 pt-2">
              <Button variant="primary" fullWidth onClick={() => setSubmitResult(null)}>
                {t.damageReport.backBtn}
              </Button>
              <Button variant="outline" fullWidth onClick={() => navigate(ROUTES.home)}>
                {t.placeholder.backToHome}
              </Button>
            </div>
          </Card>
        ) : (
          <div className="space-y-3">
            <ErrorState
              title={t.damageReport.submitErrorTitle}
              description={submitResult.message || t.damageReport.submitErrorDesc}
              onRetry={() => void handleSubmit()}
            />
            <Button variant="outline" fullWidth onClick={() => setSubmitResult(null)}>
              {t.damageReport.backBtn}
            </Button>
          </div>
        )}
      </AppShell>
    );
  }

  const stepTitles = [
    t.missingPerson.step1Title,
    t.missingPerson.step2Title,
    t.missingPerson.step3Title,
    t.missingPerson.step4Title,
  ];

  return (
    <AppShell title={t.missingPerson.pageTitle} showBack>
      <p className="text-sm text-slate-600 leading-relaxed">{t.missingPerson.intro}</p>

      <div className="flex items-start gap-2 text-xs font-medium text-teal-900 bg-teal-50 border border-teal-200 rounded-xl p-3">
        <ShieldCheck className="h-4 w-4 text-teal-700 shrink-0 mt-0.5" aria-hidden="true" />
        <span>{t.missingPerson.privacyBanner}</span>
      </div>

      <StepProgressBar currentStep={step} totalSteps={4} title={stepTitles[step - 1]} />

      {/* Step 1: Person's Information */}
      {step === 1 && (
        <div className="space-y-4">
          <Card className="space-y-4">
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-600">
                  {t.missingPerson.fullNameLabel}
                </span>
                <FieldVoiceHelp
                  label={t.missingPerson.fullNameLabel}
                  enGuidance="Say or enter the full name of the missing person."
                  orGuidance="ନିଖୋଜ ବ୍ୟକ୍ତିଙ୍କ ସମ୍ପୂର୍ଣ୍ଣ ନାମ ଏଠାରେ କୁହନ୍ତୁ କିମ୍ବା ଲେଖନ୍ତୁ।"
                />
              </div>
              <TextInput
                label=""
                placeholder={t.missingPerson.fullNamePlaceholder}
                required
                enableVoice
                error={nameError}
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  if (e.target.value.trim()) setNameError(undefined);
                }}
              />
            </div>

            <ToggleSwitch
              label={t.missingPerson.ageUnknownLabel}
              checked={ageUnknown}
              onChange={setAgeUnknown}
            />

            {!ageUnknown && (
              <TextInput
                label={t.missingPerson.ageLabel}
                placeholder={t.missingPerson.agePlaceholder}
                type="number"
                inputMode="numeric"
                min={0}
                max={120}
                value={approximateAge}
                onChange={(e) => setApproximateAge(e.target.value)}
              />
            )}

            <SelectField
              label={t.missingPerson.genderLabel}
              value={gender}
              onChange={(e) => setGender(e.target.value)}
              options={[
                { value: 'prefer_not', label: t.missingPerson.genderPreferNot },
                { value: 'female', label: t.missingPerson.genderFemale },
                { value: 'male', label: t.missingPerson.genderMale },
                { value: 'other', label: t.missingPerson.genderOther },
              ]}
            />

            {/* Private Photo Upload */}
            <div className="space-y-2">
              <p className="text-base font-semibold text-slate-900">{t.missingPerson.photoLabel}</p>
              <p className="text-xs text-slate-600">{t.missingPerson.photoPrivacyNote}</p>
              <input
                ref={photoInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => {
                  handlePhotoChange(e.target.files);
                  e.target.value = '';
                }}
              />
              {!photoPreview ? (
                <Button
                  variant="outline"
                  fullWidth
                  leftIcon={<Camera className="h-5 w-5" aria-hidden="true" />}
                  onClick={() => photoInputRef.current?.click()}
                >
                  {t.damageReport.galleryBtn}
                </Button>
              ) : (
                <div className="space-y-2">
                  <img
                    src={photoPreview}
                    alt={fullName || t.missingPerson.photoLabel}
                    className="w-full h-44 object-cover rounded-xl border border-slate-200"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      variant="outline"
                      leftIcon={<RefreshCw className="h-4 w-4" aria-hidden="true" />}
                      onClick={() => photoInputRef.current?.click()}
                    >
                      {t.damageReport.replacePhotoBtn}
                    </Button>
                    <Button
                      variant="ghost"
                      className="text-red-600 hover:bg-red-50"
                      leftIcon={<Trash2 className="h-4 w-4" aria-hidden="true" />}
                      onClick={handleRemovePhoto}
                    >
                      {t.damageReport.removePhotoBtn}
                    </Button>
                  </div>
                </div>
              )}
              {photoError && (
                <p className="text-xs font-medium text-red-600 flex items-center gap-1" role="alert">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {photoError}
                </p>
              )}
            </div>

            <TextArea
              label={t.missingPerson.identifyingDescLabel}
              placeholder={t.missingPerson.identifyingDescPlaceholder}
              rows={2}
              value={identifyingDescription}
              onChange={(e) => setIdentifyingDescription(e.target.value)}
            />
          </Card>

          <Button variant="primary" size="lg" fullWidth onClick={handleNextStep1}>
            {t.damageReport.nextBtn}
          </Button>
        </div>
      )}

      {/* Step 2: Last Known Information */}
      {step === 2 && (
        <div className="space-y-4">
          <Card className="space-y-4">
            <ToggleSwitch
              label={t.missingPerson.lastKnownUnknownLabel}
              checked={lastKnownUnknown}
              onChange={setLastKnownUnknown}
            />

            {!lastKnownUnknown && (
              <>
                <p className="text-xs font-medium text-royal-700 bg-royal-50 border border-royal-200 rounded-xl p-3">
                  {t.missingPerson.lastKnownLocationNote}
                </p>
                <DamageLocationPicker
                  value={lastKnownLocation}
                  onChange={setLastKnownLocation}
                />
                <TextInput
                  label={t.missingPerson.lastKnownDateTimeLabel}
                  placeholder={t.missingPerson.lastKnownDateTimePlaceholder}
                  enableVoice
                  value={lastKnownDateTime}
                  onChange={(e) => setLastKnownDateTime(e.target.value)}
                />
                <TextArea
                  label={t.missingPerson.circumstancesLabel}
                  placeholder={t.missingPerson.circumstancesPlaceholder}
                  rows={2}
                  value={circumstances}
                  onChange={(e) => setCircumstances(e.target.value)}
                />
              </>
            )}

            <TextInput
              label={t.missingPerson.shelterLocationLabel}
              placeholder={t.missingPerson.shelterLocationPlaceholder}
              enableVoice
              value={shelterLocation}
              onChange={(e) => setShelterLocation(e.target.value)}
            />
          </Card>

          <div className="grid grid-cols-2 gap-3">
            <Button variant="outline" onClick={() => setStep(1)}>
              {t.damageReport.backBtn}
            </Button>
            <Button variant="primary" onClick={() => setStep(3)}>
              {t.damageReport.nextBtn}
            </Button>
          </div>
        </div>
      )}

      {/* Step 3: Reporter Information */}
      {step === 3 && (
        <div className="space-y-4">
          <Card className="space-y-4">
            <TextInput
              label={t.missingPerson.reporterNameLabel}
              placeholder={t.missingPerson.reporterNamePlaceholder}
              required
              enableVoice
              error={reporterNameError}
              value={reporterName}
              onChange={(e) => {
                setReporterName(e.target.value);
                if (e.target.value.trim()) setReporterNameError(undefined);
              }}
            />
            <TextInput
              label={t.missingPerson.reporterContactLabel}
              placeholder={t.missingPerson.reporterContactPlaceholder}
              type="tel"
              inputMode="numeric"
              required
              error={reporterContactError}
              value={reporterContact}
              onChange={(e) => {
                setReporterContact(e.target.value);
                if (e.target.value.trim()) setReporterContactError(undefined);
              }}
            />
            <TextInput
              label={t.missingPerson.relationshipLabel}
              placeholder={t.missingPerson.relationshipPlaceholder}
              enableVoice
              value={relationship}
              onChange={(e) => setRelationship(e.target.value)}
            />
          </Card>

          <div className="grid grid-cols-2 gap-3">
            <Button variant="outline" onClick={() => setStep(2)}>
              {t.damageReport.backBtn}
            </Button>
            <Button variant="primary" onClick={handleNextStep3}>
              {t.damageReport.nextBtn}
            </Button>
          </div>
        </div>
      )}

      {/* Step 4: Review & Submit */}
      {step === 4 && (
        <div className="space-y-4">
          <Card className="border-royal-200 bg-royal-50/50 space-y-1.5">
            <div className="flex items-start gap-2.5">
              <Info className="h-5 w-5 text-royal-700 shrink-0 mt-0.5" aria-hidden="true" />
              <p className="text-xs text-slate-700 leading-relaxed">
                Please check your report carefully. After final submission, your report will be sent to the Staff Officer for review.
              </p>
            </div>
          </Card>

          <Card className="divide-y divide-slate-100 text-sm" padding="none">
            <div className="p-4 flex items-start justify-between gap-3">
              <div className="space-y-1">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Category: Missing People Report
                </p>
                <p className="text-xs font-bold text-slate-500">
                  {t.missingPerson.reviewPersonSection}
                </p>
                <p className="text-base font-bold text-navy-900">{fullName}</p>
                <p className="text-xs text-slate-600">
                  {t.missingPerson.ageLabel}:{' '}
                  {ageUnknown ? t.missingPerson.unknownValue : approximateAge || t.missingPerson.unknownValue}
                </p>
                {photoPreview && (
                  <img
                    src={photoPreview}
                    alt={fullName}
                    className="h-14 w-14 rounded-xl object-cover border border-slate-200 mt-1"
                  />
                )}
              </div>
              <button
                type="button"
                onClick={() => setStep(1)}
                className="inline-flex items-center gap-1 text-xs font-bold text-royal-600 min-h-9 px-2.5 rounded-lg hover:bg-royal-50 shrink-0"
              >
                <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.damageReport.editBtn}</span>
              </button>
            </div>

            <div className="p-4 flex items-start justify-between gap-3">
              <div className="space-y-1">
                <p className="text-xs font-bold text-slate-500">
                  {t.missingPerson.reviewLastKnownSection}
                </p>
                <p className="text-slate-900 font-semibold">
                  {lastKnownUnknown
                    ? t.missingPerson.unknownValue
                    : lastKnownLocation.locality || t.missingPerson.unknownValue}
                </p>
                {lastKnownDateTime && !lastKnownUnknown && (
                  <p className="text-xs text-slate-600">{lastKnownDateTime}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setStep(2)}
                className="inline-flex items-center gap-1 text-xs font-bold text-royal-600 min-h-9 px-2.5 rounded-lg hover:bg-royal-50 shrink-0"
              >
                <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.damageReport.editBtn}</span>
              </button>
            </div>

            <div className="p-4 flex items-start justify-between gap-3">
              <div className="space-y-1">
                <p className="text-xs font-bold text-slate-500">
                  {t.missingPerson.reviewReporterSection}
                </p>
                <p className="text-slate-900 font-semibold">{reporterName}</p>
                <p className="text-xs text-slate-600">{reporterContact}</p>
              </div>
              <button
                type="button"
                onClick={() => setStep(3)}
                className="inline-flex items-center gap-1 text-xs font-bold text-royal-600 min-h-9 px-2.5 rounded-lg hover:bg-royal-50 shrink-0"
              >
                <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.damageReport.editBtn}</span>
              </button>
            </div>
          </Card>

          <div className="grid grid-cols-2 gap-3">
            <Button variant="outline" onClick={() => setStep(1)} disabled={submitting}>
              Edit Report
            </Button>
            <Button
              variant="primary"
              loading={submitting}
              onClick={() => void handleSubmit()}
            >
              {submitting ? t.missingPerson.submittingBtn : 'Confirm & Submit'}
            </Button>
          </div>
        </div>
      )}
    </AppShell>
  );
}
