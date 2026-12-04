import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Info,
  UploadCloud,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { AppShell } from '../components/layout';
import { PendingQueueCard } from '../components/offline/PendingQueueCard';
import { DamageLocationPicker, GuestPhotoUploader } from '../components/reporting';
import { EmergencyCategoryVisual } from '../components/reporting/EmergencyCategoryVisual';
import { Button, Card, ErrorState, FieldVoiceHelp, StatusBadge, TextArea, TextInput } from '../components/ui';
import { useConnectivity } from '../context/ConnectivityContext';
import { useLanguage } from '../i18n/LanguageContext';
import { isTtsSupported, speakText } from '../services/ttsService';
import { ROUTES } from '../routes/routes';
import type { DamageLocation } from '../services/damageReportService';
import {
  submitEmergencyReport,
  type EmergencyCategory,
  type EmergencyPhotoItem,
  type SubmitEmergencyResult,
} from '../services/emergencyReportService';
import {
  clearIdbDraft,
  loadIdbDraft,
  normalizeQueueStatus,
  saveIdbDraft,
  type QueuedPhotoBlob,
} from '../services/offlineQueueService';

const DRAFT_KEY = 'odc_emergency_report_draft';

interface EmergencyDraft {
  category: EmergencyCategory | null;
  location: DamageLocation;
  description: string;
  contactPhone: string;
}

function loadDraft(): EmergencyDraft {
  try {
    const raw = sessionStorage.getItem(DRAFT_KEY);
    if (raw) return JSON.parse(raw) as EmergencyDraft;
  } catch {
    // Ignore storage errors
  }
  return {
    category: null,
    location: { mode: 'manual', locality: '' },
    description: '',
    contactPhone: '',
  };
}

export function EmergencyReportPage() {
  const { t, language } = useLanguage();
  const { user } = useAuth();
  const { status: connStatus, queuedItems, addToQueue, syncNow, isSyncing } = useConnectivity();
  const navigate = useNavigate();

  const initial = loadDraft();
  const [category, setCategory] = useState<EmergencyCategory | null>(initial.category);
  const [location, setLocation] = useState<DamageLocation>(initial.location);
  const [description, setDescription] = useState(initial.description);
  const [contactPhone, setContactPhone] = useState(initial.contactPhone);

  const [catError, setCatError] = useState<string | undefined>();
  const [locError, setLocError] = useState<string | undefined>();
  const [descError, setDescError] = useState<string | undefined>();
  const [photos, setPhotos] = useState<EmergencyPhotoItem[]>([]);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitResult, setSubmitResult] = useState<SubmitEmergencyResult | null>(null);
  const [offlineSavedInfo, setOfflineSavedInfo] = useState<{
    clientRequestId: string;
    tempReportId: string;
    photoCount: number;
    quotaExceeded?: boolean;
  } | null>(null);

  useEffect(() => {
    void (async () => {
      const idbDraft = await loadIdbDraft<EmergencyDraft & { savedPhotos?: QueuedPhotoBlob[] }>(
        DRAFT_KEY
      );
      if (!idbDraft) return;
      if (idbDraft.category && !category) setCategory(idbDraft.category);
      if (idbDraft.description && !description) setDescription(idbDraft.description);
      if (idbDraft.contactPhone && !contactPhone) setContactPhone(idbDraft.contactPhone);
      if (idbDraft.location && (idbDraft.location.locality || idbDraft.location.latitude)) {
        setLocation(idbDraft.location);
      }
      if (idbDraft.savedPhotos && idbDraft.savedPhotos.length > 0 && photos.length === 0) {
        setPhotos(
          idbDraft.savedPhotos.map((p) => ({
            id: p.id,
            file: new File([p.blob], p.name, { type: p.type }),
            fileName: p.name,
            sizeBytes: p.sizeBytes,
            previewUrl: URL.createObjectURL(p.blob),
          }))
        );
      }
    })();
    // Only hydrate IndexedDB draft once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const draft: EmergencyDraft = { category, location, description, contactPhone };
    try {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    } catch {
      // Ignore storage errors
    }
    const savedPhotos: QueuedPhotoBlob[] = photos.map((p) => ({
      id: p.id,
      name: p.fileName,
      type: p.file.type || 'image/jpeg',
      sizeBytes: p.sizeBytes,
      blob: p.file,
    }));
    void saveIdbDraft(DRAFT_KEY, { ...draft, savedPhotos });
  }, [category, location, description, contactPhone, photos]);

  const categories: { id: EmergencyCategory; label: string; enLabel: string }[] = [
    { id: 'trapped_rescue', label: t.emergencyReport.catTrapped, enLabel: 'Trapped / Rescue' },
    { id: 'road_blocked', label: t.emergencyReport.catRoad, enLabel: 'Fallen Tree / Blocked Road' },
    { id: 'electric_hazard', label: t.emergencyReport.catElectric, enLabel: 'Fallen Electric Pole' },
    { id: 'fire_hazard', label: t.emergencyReport.catFire, enLabel: 'Fire / Gas Hazard' },
    { id: 'medical_emergency', label: t.emergencyReport.catMedical, enLabel: 'Medical Emergency' },
    { id: 'flood_water', label: t.emergencyReport.catFlood, enLabel: 'Flood' },
    { id: 'lightning_storm', label: t.emergencyReport.catLightning, enLabel: 'Lightning / Storm' },
    { id: 'other_urgent', label: t.emergencyReport.catOther, enLabel: 'Other Emergency' },
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    let valid = true;

    if (!category) {
      setCatError(t.emergencyReport.categoryError);
      valid = false;
    } else {
      setCatError(undefined);
    }

    if (!location.locality.trim() && typeof location.latitude !== 'number') {
      setLocError(t.damageReport.locationRequiredError);
      valid = false;
    } else {
      setLocError(undefined);
    }

    if (!description.trim()) {
      setDescError(t.emergencyReport.descError);
      valid = false;
    } else {
      setDescError(undefined);
    }

    if (!valid || !category) return;

    const clientRequestId = `emg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const payload = {
      category,
      location: {
        ...location,
        locality: location.locality.trim() || 'Odisha (Detected Location)',
      },
      description: description.trim(),
      contactPhone: contactPhone.trim() || undefined,
      clientRequestId,
    };

    const saveOfflinePending = async () => {
      const tempReportId = `LOCAL-EMG-${String(Date.now()).slice(-6)}`;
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
        id: clientRequestId,
        userId: user?.id ?? 'guest',
        formType: 'emergency',
        clientRequestId,
        tempReportId,
        title: `${t.emergencyReport.pageTitle} (${payload.location.locality})`,
        payload: payload as unknown as Record<string, unknown>,
        attachments,
        photoCount: attachments.length,
        createdAt: new Date().toISOString(),
        attempts: 0,
        status: 'PENDING_SYNC',
      });
      await clearIdbDraft(DRAFT_KEY);
      for (const item of photos) {
        URL.revokeObjectURL(item.previewUrl);
      }
      setPhotos([]);
      setOfflineSavedInfo({
        clientRequestId,
        tempReportId,
        photoCount: attachments.length,
        quotaExceeded: queueRes.quotaExceeded,
      });
    };

    if (connStatus === 'offline' || (typeof navigator !== 'undefined' && !navigator.onLine)) {
      await saveOfflinePending();
      return;
    }

    setSubmitting(true);
    setUploadProgress(photos.length > 0 ? 0 : null);
    const res = await submitEmergencyReport(
      { ...payload, photos },
      photos.length > 0 ? (pct) => setUploadProgress(pct) : undefined
    );
    setSubmitting(false);
    setUploadProgress(null);

    if (!res.ok && res.reason === 'network_error') {
      await saveOfflinePending();
      return;
    }

    setSubmitResult(res);

    if (res.ok) {
      for (const item of photos) {
        URL.revokeObjectURL(item.previewUrl);
      }
      setPhotos([]);
      await clearIdbDraft(DRAFT_KEY);
    }
  };

  const handleReset = () => {
    void clearIdbDraft(DRAFT_KEY);
    for (const item of photos) {
      URL.revokeObjectURL(item.previewUrl);
    }
    setCategory(null);
    setLocation({ mode: 'manual', locality: '' });
    setDescription('');
    setContactPhone('');
    setPhotos([]);
    setUploadProgress(null);
    setSubmitResult(null);
    setOfflineSavedInfo(null);
  };

  if (offlineSavedInfo) {
    const liveItem = queuedItems.find(
      (i) => i.clientRequestId === offlineSavedInfo.clientRequestId
    );
    const liveStatus = liveItem ? normalizeQueueStatus(liveItem.status) : 'PENDING_SYNC';
    const isSynced = liveStatus === 'SYNCED';
    const isFailed = liveStatus === 'SYNC_FAILED';
    const isCurrentlySyncing = liveStatus === 'SYNCING' || isSyncing;

    return (
      <AppShell title={t.emergencyReport.pageTitle} showBack>
        <Card
          className={`py-7 px-5 space-y-4 ${
            isSynced
              ? 'border-teal-200 bg-teal-50/40'
              : isFailed
                ? 'border-red-300 bg-red-50/40'
                : 'border-amber-300 bg-amber-50/50'
          }`}
        >
          <div className="text-center space-y-2.5">
            <div
              className={`mx-auto h-14 w-14 rounded-2xl text-white flex items-center justify-center ${
                isSynced ? 'bg-teal-600' : isFailed ? 'bg-red-600' : 'bg-amber-600'
              }`}
            >
              {isSynced ? (
                <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
              ) : (
                <Clock className="h-8 w-8" aria-hidden="true" />
              )}
            </div>
            <div className="flex justify-center">
              <StatusBadge
                label={
                  isSynced
                    ? t.offline.syncedTitle
                    : isCurrentlySyncing
                      ? t.offline.syncingLabel
                      : isFailed
                        ? t.offline.syncFailedLabel
                        : t.offline.statusWaiting
                }
                tone={
                  isSynced
                    ? 'success'
                    : isCurrentlySyncing
                      ? 'info'
                      : isFailed
                        ? 'critical'
                        : 'warning'
                }
              />
            </div>
            <h2 className="text-xl font-bold text-navy-900">
              {isSynced ? t.offline.syncedTitle : t.offline.draftSavedTitle}
            </h2>
            <p className="text-sm text-slate-700 leading-relaxed">
              {isSynced
                ? t.emergencyReport.submittedDesc
                : isFailed && liveItem?.lastError
                  ? liveItem.lastError
                  : t.offline.pendingSyncSavedMessage}
            </p>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-3.5 space-y-2 text-sm">
            {isSynced && liveItem?.serverReferenceId ? (
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-600">{t.offline.serverReportIdLabel}</span>
                <strong className="font-mono text-teal-800">{liveItem.serverReferenceId}</strong>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-600">{t.offline.tempReportIdLabel}</span>
                <strong className="font-mono text-navy-900">{offlineSavedInfo.tempReportId}</strong>
              </div>
            )}
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
              <span className="text-slate-600">{t.emergencyReport.photoSectionTitle}</span>
              <strong className="text-navy-900">
                {t.emergencyReport.photosAttachedLabel.replace(
                  '{count}',
                  String(offlineSavedInfo.photoCount)
                )}
              </strong>
            </div>
            {offlineSavedInfo.quotaExceeded && (
              <p className="text-xs text-amber-800 pt-1">{t.offline.unattachedFilesNote}</p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-2.5">
            {!isSynced && (
              <Button
                variant="primary"
                fullWidth
                disabled={connStatus === 'offline' || isCurrentlySyncing}
                loading={isCurrentlySyncing}
                leftIcon={<UploadCloud className="h-4 w-4" aria-hidden="true" />}
                onClick={() => void syncNow(offlineSavedInfo.clientRequestId)}
              >
                {isCurrentlySyncing ? t.offline.syncingLabel : t.offline.syncNowBtn}
              </Button>
            )}
            <Button variant="outline" fullWidth onClick={handleReset}>
              {t.emergencyReport.reportAnotherBtn}
            </Button>
            <Button variant="ghost" fullWidth onClick={() => navigate(ROUTES.home)}>
              {t.placeholder.backToHome}
            </Button>
          </div>
        </Card>
      </AppShell>
    );
  }

  if (submitResult) {
    return (
      <AppShell title={t.emergencyReport.pageTitle} showBack>
        {submitResult.ok ? (
          <Card className="py-7 px-5 space-y-4 border-teal-200 bg-teal-50/40">
            <div className="text-center space-y-2.5">
              <div className="mx-auto h-14 w-14 rounded-2xl bg-teal-600 text-white flex items-center justify-center">
                <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
              </div>
              <h2 className="text-xl font-bold text-navy-900">
                {t.emergencyReport.submittedTitle}
              </h2>
              <p className="text-sm text-slate-700">{t.emergencyReport.submittedDesc}</p>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-3.5 space-y-2 text-sm">
              {submitResult.referenceId && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-600">{t.damageReport.submittedRefLabel}</span>
                  <strong className="font-mono text-navy-900">{submitResult.referenceId}</strong>
                </div>
              )}
              {submitResult.assignedDepartment && (
                <div className="pt-2 border-t border-slate-100">
                  <span className="text-xs font-bold text-slate-500">Assigned Response Unit</span>
                  <p className="text-sm font-bold text-navy-900">
                    {submitResult.assignedDepartment}
                    {submitResult.departmentCode ? ` (${submitResult.departmentCode})` : ''}
                  </p>
                </div>
              )}
              {typeof submitResult.photoCount === 'number' && submitResult.photoCount > 0 && (
                <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                  <span className="text-slate-600">{t.emergencyReport.photoSectionTitle}</span>
                  <strong className="text-navy-900">
                    {t.emergencyReport.photosAttachedLabel.replace(
                      '{count}',
                      String(submitResult.photoCount)
                    )}
                  </strong>
                </div>
              )}
              {typeof submitResult.rejectedPhotoCount === 'number' &&
                submitResult.rejectedPhotoCount > 0 && (
                  <p className="pt-2 border-t border-slate-100 text-xs text-amber-800">
                    {t.emergencyReport.rejectedPhotosNotice.replace(
                      '{count}',
                      String(submitResult.rejectedPhotoCount)
                    )}
                  </p>
                )}
            </div>

            <div className="grid grid-cols-1 gap-2.5">
              <Button variant="primary" fullWidth onClick={() => navigate(ROUTES.home)}>
                {t.placeholder.backToHome}
              </Button>
              <Button variant="outline" fullWidth onClick={handleReset}>
                {t.emergencyReport.reportAnotherBtn}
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
            <div className="grid grid-cols-1 gap-2.5">
              <Button variant="primary" fullWidth onClick={() => navigate(ROUTES.needAssistance)}>
                {t.home.actionAssistTitle}
              </Button>
              <Button variant="outline" fullWidth onClick={() => setSubmitResult(null)}>
                {t.damageReport.backBtn}
              </Button>
            </div>
          </Card>
        ) : (
          <ErrorState
            title={t.damageReport.submitErrorTitle}
            description={t.damageReport.submitErrorDesc}
            onRetry={() => setSubmitResult(null)}
          />
        )}
      </AppShell>
    );
  }

  return (
    <AppShell title={t.emergencyReport.pageTitle} showBack>
      <div className="space-y-2">
        <StatusBadge label={t.emergencyReport.guestBadge} tone="info" />
        <p className="text-sm text-slate-600 leading-relaxed">{t.emergencyReport.subtitle}</p>
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <Card className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-bold text-navy-900">{t.emergencyReport.categoryLabel}</p>
            <FieldVoiceHelp
              label={t.emergencyReport.categoryLabel}
              enGuidance="Tap the picture that best matches your emergency."
              orGuidance="ଆପଣଙ୍କ ଜରୁରୀ ପରିସ୍ଥିତି ସହ ମେଳ ଖାଉଥିବା ଚିତ୍ରକୁ ଛୁଅନ୍ତୁ।"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            {categories.map((cat) => {
              const selected = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setCategory(cat.id);
                    setCatError(undefined);
                    if (isTtsSupported()) {
                      speakText(cat.label, language, { speechId: `emergency-cat-${cat.id}` });
                    }
                  }}
                  className={[
                    'relative aspect-square w-full rounded-2xl border-2 p-2.5 flex flex-col items-center justify-center gap-2 text-center transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal-600 focus-visible:ring-offset-2',
                    selected
                      ? 'bg-red-50 border-red-600 ring-2 ring-red-500/30 text-red-950 font-bold shadow-md'
                      : 'bg-white border-slate-200 text-navy-900 font-semibold shadow-card hover:border-royal-400 hover:shadow-md',
                  ].join(' ')}
                  aria-pressed={selected}
                  aria-label={language === 'or' ? `${cat.label} (${cat.enLabel})` : cat.label}
                >
                  {selected && (
                    <span className="absolute top-1.5 right-1.5 z-10 inline-flex items-center gap-1 rounded-full bg-red-600 px-2 py-0.5 text-[10px] font-bold text-white shadow-sm">
                      <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                      {t.emergencyReport.selectedBadge}
                    </span>
                  )}
                  <div className="w-full flex items-center justify-center">
                    <EmergencyCategoryVisual category={cat.id} selected={selected} />
                  </div>
                  <div className="w-full space-y-0.5">
                    <span className="block text-xs sm:text-sm leading-tight">{cat.label}</span>
                    {language === 'or' && (
                      <span className="block text-[10px] font-medium text-slate-500 leading-tight">
                        {cat.enLabel}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
          {catError && (
            <p role="alert" className="text-xs font-semibold text-red-700">
              {catError}
            </p>
          )}
        </Card>

        <Card className="space-y-3">
          <DamageLocationPicker
            value={location}
            error={locError}
            onChange={(loc) => {
              setLocation(loc);
              if (loc.locality.trim() || typeof loc.latitude === 'number') setLocError(undefined);
            }}
          />
        </Card>

        <Card className="space-y-4">
          <TextArea
            label={t.emergencyReport.descLabel}
            placeholder={t.emergencyReport.descPlaceholder}
            rows={3}
            required
            error={descError}
            value={description}
            onChange={(e) => {
              setDescription(e.target.value);
              if (e.target.value.trim()) setDescError(undefined);
            }}
          />

          <TextInput
            label={t.emergencyReport.contactLabel}
            placeholder={t.emergencyReport.contactPlaceholder}
            type="tel"
            inputMode="numeric"
            value={contactPhone}
            onChange={(e) => setContactPhone(e.target.value)}
          />
        </Card>

        <Card className="space-y-3">
          <GuestPhotoUploader
            photos={photos}
            onChange={setPhotos}
            category={category || 'other_urgent'}
            onReviewCategory={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            disabled={submitting}
          />
        </Card>

        {submitting && uploadProgress !== null && (
          <div className="rounded-xl border border-royal-200 bg-royal-50/60 p-3 space-y-1.5">
            <div className="flex items-center justify-between text-xs font-semibold text-navy-900">
              <span>
                {t.emergencyReport.uploadingProgressLabel.replace(
                  '{percent}',
                  String(uploadProgress)
                )}
              </span>
              <span>{uploadProgress}%</span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
              <div
                className="h-full bg-royal-600 transition-all duration-150"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
          </div>
        )}

        <Button
          type="submit"
          variant="danger"
          size="lg"
          fullWidth
          loading={submitting}
          leftIcon={<AlertTriangle className="h-5 w-5" aria-hidden="true" />}
        >
          {submitting ? t.emergencyReport.submittingBtn : t.emergencyReport.submitBtn}
        </Button>
      </form>

      <PendingQueueCard />
    </AppShell>
  );
}
