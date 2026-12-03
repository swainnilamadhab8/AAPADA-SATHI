import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Edit3,
  Home,
  Info,
  Landmark,
  Lock,
  LogIn,
  ShieldCheck,
  TrafficCone,
  TreePine,
  Waves,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { AppShell } from '../components/layout';
import { getRecoveryCategoryLabel } from '../components/recovery';
import {
  DamageLocationPicker,
  PhotoUploader,
  StepProgressBar,
} from '../components/reporting';
import { Button, Card, ErrorState, StatusBadge, TextArea, TextInput } from '../components/ui';
import { useConnectivity } from '../context/ConnectivityContext';
import { useLanguage } from '../i18n/LanguageContext';
import { ROUTES } from '../routes/routes';
import { type QueuedPhotoBlob } from '../services/offlineQueueService';
import {
  submitDamageReport,
  type DamageCategory,
  type DamageLocation,
  type SubmitDamageResult,
  type UploadedPhoto,
} from '../services/damageReportService';

const DRAFT_KEY = 'odc_damage_report_draft';

interface DamageDraft {
  step: number;
  category: DamageCategory | null;
  location: DamageLocation;
  whatHappened: string;
  whereHappened: string;
  additionalDetails: string;
}

function loadDraft(): DamageDraft {
  try {
    const raw = sessionStorage.getItem(DRAFT_KEY);
    if (raw) return JSON.parse(raw) as DamageDraft;
  } catch {
    // Ignore storage errors
  }
  return {
    step: 1,
    category: null,
    location: { mode: 'manual', locality: '' },
    whatHappened: '',
    whereHappened: '',
    additionalDetails: '',
  };
}

export function DamageReportPage() {
  const { t } = useLanguage();
  const { isAuthenticated, user } = useAuth();
  const { addToQueue } = useConnectivity();
  const navigate = useNavigate();

  const initialDraft = loadDraft();
  const [step, setStep] = useState(initialDraft.step);
  const [category, setCategory] = useState<DamageCategory | null>(initialDraft.category);
  const [photos, setPhotos] = useState<UploadedPhoto[]>([]);
  const [location, setLocation] = useState<DamageLocation>(initialDraft.location);
  const [whatHappened, setWhatHappened] = useState(initialDraft.whatHappened);
  const [whereHappened, setWhereHappened] = useState(initialDraft.whereHappened);
  const [additionalDetails, setAdditionalDetails] = useState(initialDraft.additionalDetails);

  const [locationError, setLocationError] = useState<string | undefined>();
  const [whatError, setWhatError] = useState<string | undefined>();
  const [submitting, setSubmitting] = useState(false);
  const [submitResult, setSubmitResult] = useState<SubmitDamageResult | null>(null);
  const submitLockRef = useRef(false);
  const clientRequestIdRef = useRef(
    `dmg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
  );

  useEffect(() => {
    try {
      const draft: DamageDraft = {
        step,
        category,
        location,
        whatHappened,
        whereHappened,
        additionalDetails,
      };
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    } catch {
      // Ignore storage errors
    }
  }, [step, category, location, whatHappened, whereHappened, additionalDetails]);

  const categories: {
    id: DamageCategory;
    title: string;
    desc: string;
    icon: typeof TreePine;
  }[] = [
    { id: 'tree', title: t.recovery.catTree, desc: t.damageReport.catTreeDesc, icon: TreePine },
    {
      id: 'building',
      title: t.recovery.catBuilding,
      desc: t.damageReport.catBuildingDesc,
      icon: Home,
    },
    { id: 'road', title: t.recovery.catRoad, desc: t.damageReport.catRoadDesc, icon: TrafficCone },
    {
      id: 'flooding',
      title: t.recovery.catFlooding,
      desc: t.damageReport.catFloodingDesc,
      icon: Waves,
    },
    {
      id: 'infrastructure',
      title: t.recovery.catInfrastructure,
      desc: t.damageReport.catInfrastructureDesc,
      icon: Landmark,
    },
    {
      id: 'shelter',
      title: t.recovery.catShelter,
      desc: t.damageReport.catShelterDesc,
      icon: Building2,
    },
    {
      id: 'other',
      title: t.recovery.catOther,
      desc: t.damageReport.catOtherDesc,
      icon: AlertCircle,
    },
  ];

  const stepTitles = [
    t.damageReport.step1Title,
    t.damageReport.step2Title,
    t.damageReport.step3Title,
    t.damageReport.step4Title,
    t.damageReport.step5Title,
  ];

  const handleSelectCategory = (id: DamageCategory) => {
    setCategory(id);
    setStep(2);
  };

  const handleNextFromLocation = () => {
    if (!location.locality.trim()) {
      setLocationError(t.damageReport.locationRequiredError);
      return;
    }
    setLocationError(undefined);
    setStep(4);
  };

  const handleNextFromDescription = () => {
    if (!whatHappened.trim()) {
      setWhatError(t.damageReport.whatHappenedError);
      return;
    }
    setWhatError(undefined);
    setStep(5);
  };

  const handleSubmit = async () => {
    if (!category || submitLockRef.current || submitting) return;
    const saveOfflineDamage = async () => {
      const cid = clientRequestIdRef.current;
      const tempReportId = `LOCAL-DMG-${String(Date.now()).slice(-6)}`;
      const attachments: QueuedPhotoBlob[] = await Promise.all(
        photos.map(async (p) => {
          const ab = await p.file.arrayBuffer();
          return {
            id: p.id,
            name: p.fileName,
            type: p.file.type || 'image/jpeg',
            sizeBytes: p.sizeBytes,
            blob: new Blob([ab], { type: p.file.type || 'image/jpeg' }),
          };
        })
      );
      const queueRes = await addToQueue({
        id: cid,
        userId: user?.id ?? 'guest',
        formType: 'damage',
        clientRequestId: cid,
        tempReportId,
        title: `${getRecoveryCategoryLabel(category, t)} — ${location.locality}`,
        payload: {
          category,
          photos: [],
          location,
          whatHappened: whatHappened.trim(),
          whereHappened: whereHappened.trim() || location.locality.trim(),
          additionalDetails: additionalDetails.trim() || undefined,
        },
        attachments,
        photoCount: attachments.length,
        createdAt: new Date().toISOString(),
        attempts: 0,
        status: 'PENDING_SYNC',
      });
      if (queueRes.quotaExceeded) {
        await addToQueue({
          id: cid,
          userId: user?.id ?? 'guest',
          formType: 'damage',
          clientRequestId: cid,
          tempReportId,
          title: `${getRecoveryCategoryLabel(category, t)} — ${location.locality}`,
          payload: {
            category,
            photos: [],
            location,
            whatHappened: whatHappened.trim(),
            whereHappened: whereHappened.trim() || location.locality.trim(),
            additionalDetails: additionalDetails.trim() || undefined,
          },
          photoCount: attachments.length,
          hasUnattachedFiles: true,
          createdAt: new Date().toISOString(),
          attempts: 0,
          status: 'PENDING_SYNC',
        });
      }
      clientRequestIdRef.current = `dmg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setSubmitResult({
        ok: false,
        reason: 'network_error',
        message: t.offline.draftSavedDesc,
      });
    };

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      await saveOfflineDamage();
      return;
    }

    submitLockRef.current = true;
    setSubmitting(true);
    try {
      const result = await submitDamageReport({
        category,
        photos,
        location,
        whatHappened: whatHappened.trim(),
        whereHappened: whereHappened.trim() || location.locality.trim(),
        additionalDetails: additionalDetails.trim() || undefined,
        clientRequestId: clientRequestIdRef.current,
      });
      if (!result.ok && result.reason === 'network_error') {
        await saveOfflineDamage();
        return;
      }
      setSubmitResult(result);
      if (result.ok) {
        clientRequestIdRef.current = `dmg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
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
    for (const p of photos) URL.revokeObjectURL(p.previewUrl);
    try {
      sessionStorage.removeItem(DRAFT_KEY);
    } catch {
      // Ignore storage errors
    }
    setStep(1);
    setCategory(null);
    setPhotos([]);
    setLocation({ mode: 'manual', locality: '' });
    setWhatHappened('');
    setWhereHappened('');
    setAdditionalDetails('');
    setSubmitResult(null);
  };

  if (!isAuthenticated) {
    return (
      <AppShell title={t.damageReport.pageTitle} showBack>
        <Card className="text-center py-8 px-5 space-y-4">
          <div className="mx-auto h-14 w-14 rounded-2xl bg-navy-900 text-white flex items-center justify-center">
            <Lock className="h-7 w-7" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-navy-900">{t.home.recentReportsGuestTitle}</h2>
            <p className="text-sm text-slate-600 max-w-xs mx-auto">
              {t.home.recentReportsGuestDesc}
            </p>
          </div>
          <Button
            variant="primary"
            fullWidth
            leftIcon={<LogIn className="h-5 w-5" aria-hidden="true" />}
            onClick={() => navigate(`${ROUTES.login}?returnTo=${encodeURIComponent(ROUTES.report)}`)}
          >
            {t.home.recentReportsLoginBtn}
          </Button>
        </Card>
      </AppShell>
    );
  }

  if (submitResult) {
    return (
      <AppShell title={t.damageReport.pageTitle}>
        {submitResult.ok ? (
          <Card className="py-7 px-5 space-y-4 border-teal-200 bg-teal-50/40">
            <div className="text-center space-y-3">
              <div className="mx-auto h-14 w-14 rounded-2xl bg-teal-600 text-white flex items-center justify-center">
                <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <h2 className="text-xl font-bold text-navy-900">{t.damageReport.submittedTitle}</h2>
                <p className="text-sm text-slate-700">{t.damageReport.submittedDesc}</p>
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
                <StatusBadge
                  label={submitResult.status || t.recovery.statusSubmitted}
                  tone="info"
                />
              </div>
              {submitResult.assignedDepartment && (
                <div className="pt-2 border-t border-slate-100 space-y-1">
                  <span className="text-xs font-bold text-slate-500">Assigned Department</span>
                  <p className="text-sm font-bold text-navy-900">
                    {submitResult.assignedDepartment}
                    {submitResult.departmentCode ? ` (${submitResult.departmentCode})` : ''}
                  </p>
                </div>
              )}
              {submitResult.aiVerification?.summary && (
                <div className="pt-2 border-t border-slate-100 space-y-1">
                  <span className="text-xs font-bold text-slate-500">AI Verification</span>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    {submitResult.aiVerification.summary}
                  </p>
                </div>
              )}
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-3.5 space-y-1">
              <p className="text-xs font-bold text-navy-900">
                {t.damageReport.whatHappensNextTitle}
              </p>
              <p className="text-xs text-slate-600 leading-relaxed">
                {t.damageReport.whatHappensNextDesc}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-2.5 pt-1">
              <Button variant="primary" fullWidth onClick={() => navigate(ROUTES.myReports)}>
                {t.damageReport.goToMyReportsBtn}
              </Button>
              <Button variant="outline" fullWidth onClick={() => navigate(ROUTES.home)}>
                {t.placeholder.backToHome}
              </Button>
              <Button variant="ghost" fullWidth onClick={handleReset}>
                {t.damageReport.reportAnotherBtn}
              </Button>
            </div>
          </Card>
        ) : submitResult.reason === 'auth_required' ? (
          <Card className="text-center py-8 px-5 space-y-4 border-amber-200 bg-amber-50/40">
            <div className="mx-auto h-14 w-14 rounded-2xl bg-navy-900 text-white flex items-center justify-center">
              <Lock className="h-7 w-7" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-lg font-bold text-navy-900">{t.home.recentReportsGuestTitle}</h2>
              <p className="text-sm text-slate-600 max-w-xs mx-auto">
                {t.home.recentReportsGuestDesc}
              </p>
            </div>
            <div className="grid grid-cols-1 gap-2.5 pt-2">
              <Button
                variant="primary"
                fullWidth
                leftIcon={<LogIn className="h-5 w-5" aria-hidden="true" />}
                onClick={() => navigate(`${ROUTES.login}?returnTo=${encodeURIComponent(ROUTES.report)}`)}
              >
                {t.home.recentReportsLoginBtn}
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

  return (
    <AppShell title={t.damageReport.pageTitle}>
      <p className="text-sm text-slate-600 leading-relaxed">{t.damageReport.intro}</p>

      <StepProgressBar currentStep={step} totalSteps={5} title={stepTitles[step - 1]} />

      {/* Step 1: Category Selection */}
      {step === 1 && (
        <div className="grid grid-cols-2 gap-3">
          {categories.map((cat) => {
            const Icon = cat.icon;
            const selected = category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleSelectCategory(cat.id)}
                className={[
                  'min-h-32 p-3.5 rounded-2xl border-2 text-left flex flex-col justify-between gap-2.5 shadow-card transition-colors',
                  selected
                    ? 'border-royal-600 bg-royal-50'
                    : 'border-slate-200 bg-white hover:border-royal-600',
                ].join(' ')}
              >
                <div className="h-10 w-10 rounded-xl bg-royal-50 text-royal-600 flex items-center justify-center shrink-0">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="space-y-0.5">
                  <span className="block text-sm font-bold text-navy-900 leading-snug">
                    {cat.title}
                  </span>
                  <span className="block text-xs text-slate-600 leading-snug">{cat.desc}</span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Step 2: Photo Upload + AI Assistance */}
      {step === 2 && category && (
        <div className="space-y-4">
          <PhotoUploader category={category} photos={photos} onChange={setPhotos} />
          <div className="grid grid-cols-2 gap-3 pt-2">
            <Button variant="outline" onClick={() => setStep(1)}>
              {t.damageReport.backBtn}
            </Button>
            <Button variant="primary" onClick={() => setStep(3)}>
              {photos.length > 0 ? t.damageReport.nextBtn : t.damageReport.skipPhotoBtn}
            </Button>
          </div>
        </div>
      )}

      {/* Step 3: Location */}
      {step === 3 && (
        <div className="space-y-4">
          <DamageLocationPicker
            value={location}
            onChange={(loc) => {
              setLocation(loc);
              if (loc.locality.trim()) setLocationError(undefined);
            }}
            error={locationError}
          />
          <div className="grid grid-cols-2 gap-3 pt-2">
            <Button variant="outline" onClick={() => setStep(2)}>
              {t.damageReport.backBtn}
            </Button>
            <Button variant="primary" onClick={handleNextFromLocation}>
              {t.damageReport.nextBtn}
            </Button>
          </div>
        </div>
      )}

      {/* Step 4: Simple Description */}
      {step === 4 && (
        <div className="space-y-4">
          <Card className="space-y-4">
            <TextArea
              label={t.damageReport.whatHappenedLabel}
              placeholder={t.damageReport.whatHappenedPlaceholder}
              required
              error={whatError}
              value={whatHappened}
              onChange={(e) => {
                setWhatHappened(e.target.value);
                if (e.target.value.trim()) setWhatError(undefined);
              }}
            />
            <TextInput
              label={t.damageReport.whereHappenedLabel}
              placeholder={t.damageReport.whereHappenedPlaceholder}
              enableVoice
              value={whereHappened}
              onChange={(e) => setWhereHappened(e.target.value)}
            />
            <TextArea
              label={t.damageReport.additionalDetailsLabel}
              placeholder={t.damageReport.additionalDetailsPlaceholder}
              rows={2}
              value={additionalDetails}
              onChange={(e) => setAdditionalDetails(e.target.value)}
            />
          </Card>

          <div className="grid grid-cols-2 gap-3">
            <Button variant="outline" onClick={() => setStep(3)}>
              {t.damageReport.backBtn}
            </Button>
            <Button variant="primary" onClick={handleNextFromDescription}>
              {t.damageReport.nextBtn}
            </Button>
          </div>
        </div>
      )}

      {/* Step 5: Review & Submit with Per-Section Edit Controls */}
      {step === 5 && category && (
        <div className="space-y-4">
          <Card className="divide-y divide-slate-100 text-sm" padding="none">
            <div className="p-4 flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-slate-500">
                  {t.damageReport.reviewCategoryLabel}
                </p>
                <p className="text-base font-bold text-navy-900 mt-0.5">
                  {getRecoveryCategoryLabel(category, t)}
                </p>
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
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-slate-500">
                  {t.damageReport.reviewPhotosLabel}
                </p>
                {photos.length > 0 ? (
                  <div className="flex gap-2 pt-2 overflow-x-auto">
                    {photos.map((p) => (
                      <img
                        key={p.id}
                        src={p.previewUrl}
                        alt={p.fileName}
                        className="h-16 w-16 rounded-xl object-cover border border-slate-200 shrink-0"
                      />
                    ))}
                  </div>
                ) : (
                  <p className="text-slate-600 mt-0.5">{t.damageReport.reviewNoPhotos}</p>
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
              <div>
                <p className="text-xs font-bold text-slate-500">
                  {t.damageReport.reviewLocationLabel}
                </p>
                <p className="text-slate-900 font-semibold mt-0.5">{location.locality}</p>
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

            <div className="p-4 flex items-start justify-between gap-3">
              <div className="space-y-1.5 min-w-0 flex-1">
                <div>
                  <p className="text-xs font-bold text-slate-500">
                    {t.damageReport.reviewDescriptionLabel}
                  </p>
                  <p className="text-slate-800 mt-0.5">{whatHappened}</p>
                  {whereHappened && (
                    <p className="text-xs text-slate-600 mt-0.5">{whereHappened}</p>
                  )}
                </div>
                {additionalDetails && (
                  <div>
                    <p className="text-xs font-bold text-slate-500">
                      {t.damageReport.reviewAdditionalLabel}
                    </p>
                    <p className="text-xs text-slate-700 mt-0.5">{additionalDetails}</p>
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => setStep(4)}
                className="inline-flex items-center gap-1 text-xs font-bold text-royal-600 min-h-9 px-2.5 rounded-lg hover:bg-royal-50 shrink-0"
              >
                <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.damageReport.editBtn}</span>
              </button>
            </div>
          </Card>

          <div className="flex items-start gap-2 text-xs text-slate-600 bg-white border border-slate-200 rounded-xl p-3">
            <ShieldCheck className="h-4 w-4 text-teal-600 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{t.damageReport.privacyExplanation}</span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Button variant="outline" onClick={() => setStep(4)} disabled={submitting}>
              {t.damageReport.backBtn}
            </Button>
            <Button
              variant="primary"
              loading={submitting}
              onClick={() => void handleSubmit()}
            >
              {submitting ? t.damageReport.submittingBtn : t.damageReport.submitBtn}
            </Button>
          </div>
        </div>
      )}
    </AppShell>
  );
}
