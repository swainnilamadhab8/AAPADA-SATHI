import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Check,
  CheckCircle2,
  ClipboardList,
  Edit3,
  FileCheck2,
  HandCoins,
  HelpCircle,
  Info,
  Lock,
  LogIn,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Upload,
  WifiOff,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { AppShell } from '../components/layout';
import { getReliefStatusMeta } from '../components/relief/reliefHelpers';
import { StepProgressBar } from '../components/reporting';
import {
  ActionCard,
  AlertBanner,
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  SelectField,
  StatusBadge,
  TextArea,
  TextInput,
} from '../components/ui';
import { useLanguage } from '../i18n/LanguageContext';
import { ROUTES, reliefDetailPath } from '../routes/routes';
import { fetchCitizenProfile } from '../services/profileService';
import {
  fetchMyReliefApplications,
  fetchReliefPrograms,
  submitReliefApplication,
  validateReliefDocument,
  type ReliefApplicationRecord,
  type ReliefDocumentUpload,
  type ReliefProgram,
  type SubmitReliefResult,
} from '../services/reliefService';

type ReliefTab = 'overview' | 'programs' | 'apply' | 'my_apps';

const DRAFT_KEY = 'odc_relief_draft';

interface ReliefDraft {
  clientRequestId: string;
  step: number;
  programId: string;
  programName: string;
  applicantName: string;
  applicantContact: string;
  district: string;
  locality: string;
  incidentType: string;
  incidentDate: string;
  damageReportRef: string;
  lossDescription: string;
}

function makeClientId() {
  return `rel-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function loadDraft(): ReliefDraft {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as ReliefDraft;
      if (parsed.clientRequestId) return parsed;
    }
  } catch {
    // Ignore storage errors
  }
  return {
    clientRequestId: makeClientId(),
    step: 1,
    programId: '',
    programName: '',
    applicantName: '',
    applicantContact: '',
    district: '',
    locality: '',
    incidentType: 'cyclone',
    incidentDate: '',
    damageReportRef: '',
    lossDescription: '',
  };
}

export function ReliefCenterPage() {
  const { language, t } = useLanguage();
  const { isAuthenticated, user } = useAuth();
  const navigate = useNavigate();

  if (!isAuthenticated) {
    return (
      <AppShell title={t.relief.pageTitle} showBack>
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
            onClick={() => navigate(`${ROUTES.login}?returnTo=${encodeURIComponent(ROUTES.relief)}`)}
          >
            {t.home.recentReportsLoginBtn}
          </Button>
        </Card>
      </AppShell>
    );
  }

  const [tab, setTab] = useState<ReliefTab>('overview');

  // Programs & Eligibility Guidance state
  const [programs, setPrograms] = useState<ReliefProgram[]>([]);
  const [programsLoading, setProgramsLoading] = useState(false);
  const [programsError, setProgramsError] = useState(false);
  const [selectedGuideProgram, setSelectedGuideProgram] = useState<ReliefProgram | null>(null);
  const [checkedCriteria, setCheckedCriteria] = useState<Set<number>>(new Set());

  // Application Wizard state
  const initialDraft = loadDraft();
  const [clientRequestId, setClientRequestId] = useState(initialDraft.clientRequestId);
  const [step, setStep] = useState(initialDraft.step);
  const [programId, setProgramId] = useState(initialDraft.programId);
  const [programName, setProgramName] = useState(initialDraft.programName);
  const [applicantName, setApplicantName] = useState(initialDraft.applicantName);
  const [applicantContact, setApplicantContact] = useState(initialDraft.applicantContact);
  const [district, setDistrict] = useState(initialDraft.district);
  const [locality, setLocality] = useState(initialDraft.locality);
  const [incidentType, setIncidentType] = useState(initialDraft.incidentType);
  const [incidentDate, setIncidentDate] = useState(initialDraft.incidentDate);
  const [damageReportRef, setDamageReportRef] = useState(initialDraft.damageReportRef);
  const [lossDescription, setLossDescription] = useState(initialDraft.lossDescription);
  const [documents, setDocuments] = useState<ReliefDocumentUpload[]>([]);

  const [docError, setDocError] = useState<string | null>(null);
  const [lossError, setLossError] = useState<string | undefined>();
  const [submitting, setSubmitting] = useState(false);
  const [submitResult, setSubmitResult] = useState<SubmitReliefResult | null>(null);

  // My Applications state
  const [myApps, setMyApps] = useState<ReliefApplicationRecord[]>([]);
  const [appsLoading, setAppsLoading] = useState(false);
  const [appsError, setAppsError] = useState(false);

  useEffect(() => {
    void fetchCitizenProfile(language).then((p) => {
      if (!applicantName && (p.fullName || user?.name)) {
        setApplicantName(p.fullName || user?.name || '');
      }
      if (!applicantContact && p.phone) setApplicantContact(p.phone);
      if (!district && p.district) setDistrict(p.district);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    try {
      const draft: ReliefDraft = {
        clientRequestId,
        step,
        programId,
        programName,
        applicantName,
        applicantContact,
        district,
        locality,
        incidentType,
        incidentDate,
        damageReportRef,
        lossDescription,
      };
      localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    } catch {
      // Ignore storage errors
    }
  }, [
    clientRequestId,
    step,
    programId,
    programName,
    applicantName,
    applicantContact,
    district,
    locality,
    incidentType,
    incidentDate,
    damageReportRef,
    lossDescription,
  ]);

  const loadPrograms = useCallback(async () => {
    setProgramsLoading(true);
    setProgramsError(false);
    try {
      const list = await fetchReliefPrograms();
      setPrograms(list);
    } catch {
      setProgramsError(true);
    } finally {
      setProgramsLoading(false);
    }
  }, []);

  const loadMyApps = useCallback(async () => {
    if (!isAuthenticated) return;
    setAppsLoading(true);
    setAppsError(false);
    try {
      const list = await fetchMyReliefApplications();
      setMyApps(list);
    } catch {
      setAppsError(true);
    } finally {
      setAppsLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (tab === 'programs' || tab === 'apply') void loadPrograms();
    if (tab === 'my_apps') void loadMyApps();
  }, [tab, loadPrograms, loadMyApps]);

  const handleSelectProgramForApply = (prog: ReliefProgram) => {
    setProgramId(prog.id);
    setProgramName(language === 'or' && prog.odiaName ? prog.odiaName : prog.name);
    setSelectedGuideProgram(null);
    setTab('apply');
    setStep(2);
  };

  const handleUploadDoc = (docTypeId: string, docLabel: string, files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    const err = validateReliefDocument(file);
    if (err === 'invalid_type') {
      setDocError(t.relief.docInvalidError);
      return;
    }
    if (err === 'too_large') {
      setDocError(t.relief.docTooLargeError);
      return;
    }
    setDocError(null);
    setDocuments((prev) => [
      ...prev.filter((d) => d.docTypeId !== docTypeId),
      { docTypeId, docLabel, file },
    ]);
  };

  const handleRemoveDoc = (docTypeId: string) => {
    setDocuments((prev) => prev.filter((d) => d.docTypeId !== docTypeId));
  };

  const handleSubmitApp = async () => {
    if (submitting) return;
    setSubmitting(true);
    const res = await submitReliefApplication({
      clientRequestId,
      programId,
      programName,
      applicantName: applicantName.trim(),
      applicantContact: applicantContact.trim(),
      district: district.trim(),
      locality: locality.trim(),
      incidentType,
      incidentDate: incidentDate || undefined,
      damageReportRef: damageReportRef.trim() || undefined,
      lossDescription: lossDescription.trim(),
      documents,
    });
    setSubmitting(false);
    setSubmitResult(res);
    if (res.ok) {
      try {
        localStorage.removeItem(DRAFT_KEY);
      } catch {
        // Ignore
      }
      setClientRequestId(makeClientId());
    }
  };

  const stepTitles = [
    t.relief.step1Title,
    t.relief.step2Title,
    t.relief.step3Title,
    t.relief.step4Title,
    t.relief.step5Title,
    t.relief.step6Title,
  ];

  const activeProgramObj = programs.find((p) => p.id === programId) ?? null;

  return (
    <AppShell title={t.relief.pageTitle} showBack>
      <p className="text-sm text-slate-600 leading-relaxed">{t.relief.intro}</p>

      {/* 4-Tab Switcher */}
      <div className="grid grid-cols-4 gap-1 bg-slate-200/70 p-1 rounded-xl" role="tablist">
        {(
          [
            { id: 'overview', label: t.relief.tabOverview },
            { id: 'programs', label: t.relief.tabPrograms },
            { id: 'apply', label: t.relief.tabApply },
            { id: 'my_apps', label: t.relief.tabMyApps },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
            className={[
              'min-h-10 px-1.5 py-1.5 rounded-lg text-[11px] font-bold transition-colors truncate',
              tab === item.id ? 'bg-white text-navy-900 shadow-sm' : 'text-slate-600',
            ].join(' ')}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* TAB 1: OVERVIEW */}
      {tab === 'overview' && (
        <div className="space-y-4">
          <Card className="bg-royal-50/70 border-royal-200 space-y-1.5">
            <h2 className="text-base font-bold text-navy-900">{t.relief.understandTitle}</h2>
            <p className="text-sm text-slate-700 leading-relaxed">{t.relief.understandDesc}</p>
          </Card>

          <div className="space-y-2.5">
            <ActionCard
              title={t.relief.programsCardTitle}
              description={t.relief.programsCardDesc}
              icon={<HandCoins className="h-6 w-6" aria-hidden="true" />}
              accent="teal"
              onClick={() => setTab('programs')}
            />
            <ActionCard
              title={t.relief.applyCardTitle}
              description={t.relief.applyCardDesc}
              icon={<FileCheck2 className="h-6 w-6" aria-hidden="true" />}
              accent="royal"
              onClick={() => setTab('apply')}
            />
            <ActionCard
              title={t.relief.myAppsCardTitle}
              description={t.relief.myAppsCardDesc}
              icon={<ClipboardList className="h-6 w-6" aria-hidden="true" />}
              accent="navy"
              onClick={() => setTab('my_apps')}
            />
          </div>

          <Card className="space-y-3">
            <div className="flex items-center gap-2">
              <HelpCircle className="h-5 w-5 text-royal-600 shrink-0" aria-hidden="true" />
              <h3 className="text-base font-bold text-navy-900">{t.relief.faqTitle}</h3>
            </div>
            <div className="space-y-2.5 text-sm">
              <div>
                <p className="font-bold text-navy-900">{t.relief.faq1Q}</p>
                <p className="text-slate-600">{t.relief.faq1A}</p>
              </div>
              <div>
                <p className="font-bold text-navy-900">{t.relief.faq2Q}</p>
                <p className="text-slate-600">{t.relief.faq2A}</p>
              </div>
            </div>
          </Card>

          <Button
            variant="teal"
            fullWidth
            leftIcon={<Bot className="h-5 w-5" aria-hidden="true" />}
            onClick={() =>
              navigate(`${ROUTES.aiSahayata}?q=${encodeURIComponent(t.relief.pageTitle)}`)
            }
          >
            {t.relief.askAiBtn}
          </Button>
        </div>
      )}

      {/* TAB 2: AVAILABLE RELIEF PROGRAMS & ELIGIBILITY GUIDANCE */}
      {tab === 'programs' && (
        <div className="space-y-3">
          {selectedGuideProgram ? (
            <Card className="space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <StatusBadge label={selectedGuideProgram.department} tone="info" />
                  <h2 className="text-lg font-bold text-navy-900 mt-1.5">
                    {language === 'or' && selectedGuideProgram.odiaName
                      ? selectedGuideProgram.odiaName
                      : selectedGuideProgram.name}
                  </h2>
                </div>
                <Button variant="ghost" onClick={() => setSelectedGuideProgram(null)}>
                  {t.damageReport.backBtn}
                </Button>
              </div>

              <div className="space-y-2">
                <h3 className="text-sm font-bold text-navy-900">{t.relief.criteriaLabel}</h3>
                {selectedGuideProgram.eligibilityCriteria.map((item, idx) => {
                  const checked = checkedCriteria.has(idx);
                  return (
                    <button
                      key={idx}
                      type="button"
                      role="checkbox"
                      aria-checked={checked}
                      onClick={() =>
                        setCheckedCriteria((prev) => {
                          const next = new Set(prev);
                          if (next.has(idx)) next.delete(idx);
                          else next.add(idx);
                          return next;
                        })
                      }
                      className="w-full p-3 rounded-xl border border-slate-200 text-left flex items-start gap-2.5 text-sm"
                    >
                      <span
                        className={`h-5 w-5 rounded border-2 flex items-center justify-center shrink-0 mt-0.5 ${
                          checked
                            ? 'bg-teal-600 border-teal-600 text-white'
                            : 'border-slate-300'
                        }`}
                      >
                        {checked && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                      </span>
                      <span>{item}</span>
                    </button>
                  );
                })}
              </div>

              <p className="text-xs font-medium text-amber-900 bg-amber-50 border border-amber-200 rounded-xl p-3">
                {t.relief.eligibilityDisclaimer}
              </p>

              {selectedGuideProgram.requiredDocuments.length > 0 && (
                <div className="space-y-1.5">
                  <h3 className="text-sm font-bold text-navy-900">
                    {t.relief.requiredDocsLabel}
                  </h3>
                  <ul className="space-y-1 text-sm text-slate-700">
                    {selectedGuideProgram.requiredDocuments.map((doc) => (
                      <li key={doc.id}>
                        • {doc.label} ({doc.required ? t.common.required : t.common.optional})
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <Button
                variant="primary"
                size="lg"
                fullWidth
                onClick={() => handleSelectProgramForApply(selectedGuideProgram)}
              >
                {t.relief.startWithProgramBtn}
              </Button>
            </Card>
          ) : programsLoading ? (
            <LoadingState />
          ) : programsError ? (
            <ErrorState onRetry={() => void loadPrograms()} />
          ) : programs.length === 0 ? (
            <EmptyState
              icon={<HandCoins className="h-7 w-7 text-teal-700" aria-hidden="true" />}
              title={t.relief.programsEmptyTitle}
              description={t.relief.programsEmptyDesc}
            />
          ) : (
            <div className="space-y-3">
              {programs.map((prog) => (
                <Card key={prog.id} className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <StatusBadge label={prog.department} tone="info" />
                    {prog.deadline && (
                      <span className="text-xs text-slate-500">{prog.deadline}</span>
                    )}
                  </div>
                  <h3 className="text-base font-bold text-navy-900">
                    {language === 'or' && prog.odiaName ? prog.odiaName : prog.name}
                  </h3>
                  <p className="text-sm text-slate-600">
                    {language === 'or' && prog.odiaDescription
                      ? prog.odiaDescription
                      : prog.description}
                  </p>
                  <Button
                    variant="outline"
                    fullWidth
                    onClick={() => {
                      setCheckedCriteria(new Set());
                      setSelectedGuideProgram(prog);
                    }}
                  >
                    {t.relief.eligibilityTitle}
                  </Button>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: RELIEF APPLICATION FLOW */}
      {tab === 'apply' && (
        <>
          {!isAuthenticated ? (
            <Card className="text-center py-8 px-5 space-y-4">
              <div className="mx-auto h-14 w-14 rounded-2xl bg-navy-900 text-white flex items-center justify-center">
                <Lock className="h-7 w-7" aria-hidden="true" />
              </div>
              <div className="space-y-1.5">
                <h2 className="text-lg font-bold text-navy-900">
                  {t.volunteer.authRequiredTitle}
                </h2>
                <p className="text-sm text-slate-600">{t.home.recentReportsGuestDesc}</p>
              </div>
              <Button
                variant="primary"
                fullWidth
                leftIcon={<LogIn className="h-5 w-5" aria-hidden="true" />}
                onClick={() =>
                  navigate(`${ROUTES.login}?returnTo=${encodeURIComponent(ROUTES.relief)}`)
                }
              >
                {t.missingPerson.signInToContinueBtn}
              </Button>
            </Card>
          ) : submitResult ? (
            submitResult.ok ? (
              <Card className="py-7 px-5 space-y-4 border-teal-200 bg-teal-50/40">
                <div className="text-center space-y-2.5">
                  <div className="mx-auto h-14 w-14 rounded-2xl bg-teal-600 text-white flex items-center justify-center">
                    <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
                  </div>
                  <h2 className="text-xl font-bold text-navy-900">{t.relief.submittedTitle}</h2>
                  <p className="text-sm text-slate-700">{t.relief.submittedDesc}</p>
                </div>
                {submitResult.applicationId && (
                  <div className="bg-white rounded-xl border border-slate-200 p-3 text-sm flex justify-between">
                    <span className="text-slate-600">{t.damageReport.submittedRefLabel}</span>
                    <strong className="font-mono text-navy-900">
                      {submitResult.applicationId}
                    </strong>
                  </div>
                )}
                <Button variant="primary" fullWidth onClick={() => setTab('my_apps')}>
                  {t.relief.tabMyApps}
                </Button>
              </Card>
            ) : submitResult.reason === 'offline_draft' ? (
              <Card className="text-center py-8 px-5 space-y-4 border-amber-200 bg-amber-50/40">
                <div className="mx-auto h-14 w-14 rounded-2xl bg-amber-600 text-white flex items-center justify-center">
                  <WifiOff className="h-7 w-7" aria-hidden="true" />
                </div>
                <p className="text-sm text-slate-700">{t.offline.draftSavedDesc}</p>
                <Button variant="primary" fullWidth onClick={() => void handleSubmitApp()}>
                  {t.states.retryBtn}
                </Button>
              </Card>
            ) : submitResult.reason === 'backend_unavailable' ? (
              <Card className="text-center py-8 px-5 space-y-4 border-amber-200 bg-amber-50/40">
                <div className="mx-auto h-14 w-14 rounded-2xl bg-amber-600 text-white flex items-center justify-center">
                  <Info className="h-8 w-8" aria-hidden="true" />
                </div>
                <p className="text-sm text-slate-700 leading-relaxed">
                  {t.damageReport.backendUnavailableDesc}
                </p>
                <Button variant="primary" fullWidth onClick={() => setSubmitResult(null)}>
                  {t.damageReport.backBtn}
                </Button>
              </Card>
            ) : (
              <ErrorState
                title={t.damageReport.submitErrorTitle}
                description={t.damageReport.submitErrorDesc}
                onRetry={() => void handleSubmitApp()}
              />
            )
          ) : (
            <div className="space-y-4">
              <StepProgressBar currentStep={step} totalSteps={6} title={stepTitles[step - 1]} />

              {/* Step 1: Select Program */}
              {step === 1 && (
                <div className="space-y-3">
                  {programs.length === 0 ? (
                    <AlertBanner
                      severity="warning"
                      title={t.relief.programsEmptyTitle}
                      message={t.relief.noProgramAlert}
                    />
                  ) : (
                    programs.map((prog) => (
                      <button
                        key={prog.id}
                        type="button"
                        onClick={() => handleSelectProgramForApply(prog)}
                        className="w-full p-4 rounded-2xl border-2 border-slate-200 bg-white hover:border-royal-600 text-left space-y-1"
                      >
                        <p className="text-base font-bold text-navy-900">
                          {language === 'or' && prog.odiaName ? prog.odiaName : prog.name}
                        </p>
                        <p className="text-xs text-slate-600">{prog.department}</p>
                      </button>
                    ))
                  )}
                </div>
              )}

              {/* Step 2: Applicant Info */}
              {step === 2 && (
                <div className="space-y-4">
                  <Card className="space-y-4">
                    <TextInput
                      label={t.profile.fullName}
                      enableVoice
                      value={applicantName}
                      onChange={(e) => setApplicantName(e.target.value)}
                      required
                    />
                    <TextInput
                      label={t.profile.phone}
                      type="tel"
                      inputMode="numeric"
                      value={applicantContact}
                      onChange={(e) => setApplicantContact(e.target.value)}
                      required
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

              {/* Step 3: Incident Info */}
              {step === 3 && (
                <div className="space-y-4">
                  <Card className="space-y-4">
                    <SelectField
                      label={t.relief.incidentTypeLabel}
                      value={incidentType}
                      onChange={(e) => setIncidentType(e.target.value)}
                      options={[
                        { value: 'cyclone', label: t.alerts.catCyclone },
                        { value: 'flood', label: t.alerts.catFlood },
                        { value: 'heavy_rain', label: t.alerts.catHeavyRain },
                        { value: 'other', label: t.alerts.catGeneral },
                      ]}
                    />
                    <TextInput
                      label={t.relief.incidentDateLabel}
                      type="date"
                      value={incidentDate}
                      onChange={(e) => setIncidentDate(e.target.value)}
                    />
                    <TextInput
                      label={t.profile.district}
                      enableVoice
                      value={district}
                      onChange={(e) => setDistrict(e.target.value)}
                    />
                    <TextInput
                      label={t.damageReport.locationManualLabel}
                      enableVoice
                      value={locality}
                      onChange={(e) => setLocality(e.target.value)}
                    />
                    <TextInput
                      label={t.relief.damageRefLabel}
                      placeholder={t.relief.damageRefPlaceholder}
                      value={damageReportRef}
                      onChange={(e) => setDamageReportRef(e.target.value)}
                    />
                  </Card>
                  <div className="grid grid-cols-2 gap-3">
                    <Button variant="outline" onClick={() => setStep(2)}>
                      {t.damageReport.backBtn}
                    </Button>
                    <Button variant="primary" onClick={() => setStep(4)}>
                      {t.damageReport.nextBtn}
                    </Button>
                  </div>
                </div>
              )}

              {/* Step 4: Loss Details */}
              {step === 4 && (
                <div className="space-y-4">
                  <Card>
                    <TextArea
                      label={t.relief.lossDescLabel}
                      placeholder={t.relief.lossDescPlaceholder}
                      required
                      error={lossError}
                      value={lossDescription}
                      onChange={(e) => {
                        setLossDescription(e.target.value);
                        if (e.target.value.trim()) setLossError(undefined);
                      }}
                    />
                  </Card>
                  <div className="grid grid-cols-2 gap-3">
                    <Button variant="outline" onClick={() => setStep(3)}>
                      {t.damageReport.backBtn}
                    </Button>
                    <Button
                      variant="primary"
                      onClick={() => {
                        if (!lossDescription.trim()) {
                          setLossError(t.relief.lossDescError);
                          return;
                        }
                        setStep(5);
                      }}
                    >
                      {t.damageReport.nextBtn}
                    </Button>
                  </div>
                </div>
              )}

              {/* Step 5: Documents & Honest Identity Verification Notice */}
              {step === 5 && (
                <div className="space-y-4">
                  <AlertBanner
                    severity="info"
                    title={t.relief.identityNoticeTitle}
                    message={t.relief.identityNoticeDesc}
                  />

                  <Card className="space-y-3">
                    <p className="text-xs text-slate-600">{t.relief.docHelpNote}</p>
                    {docError && (
                      <p className="text-xs font-medium text-red-600 flex items-center gap-1">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{docError}</span>
                      </p>
                    )}

                    {(activeProgramObj?.requiredDocuments ?? [
                      { id: 'supporting', label: t.relief.requiredDocsLabel, required: false },
                    ]).map((reqDoc) => {
                      const uploaded = documents.find((d) => d.docTypeId === reqDoc.id);
                      return (
                        <div
                          key={reqDoc.id}
                          className="p-3 rounded-xl border border-slate-200 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-bold text-navy-900">
                              {reqDoc.label}
                            </span>
                            <StatusBadge
                              label={reqDoc.required ? t.common.required : t.common.optional}
                              tone={reqDoc.required ? 'warning' : 'neutral'}
                            />
                          </div>
                          {uploaded ? (
                            <div className="flex items-center justify-between gap-2 text-xs bg-teal-50 p-2 rounded-lg">
                              <span className="truncate font-medium text-teal-900">
                                {uploaded.file.name}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleRemoveDoc(reqDoc.id)}
                                className="text-red-600 p-1"
                                aria-label={t.damageReport.removePhotoBtn}
                              >
                                <Trash2 className="h-4 w-4" aria-hidden="true" />
                              </button>
                            </div>
                          ) : (
                            <label className="min-h-11 px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-navy-900 inline-flex items-center gap-2 cursor-pointer hover:border-royal-600">
                              <Upload className="h-4 w-4 text-royal-600" aria-hidden="true" />
                              <span>{t.relief.uploadDocBtn}</span>
                              <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp,application/pdf"
                                className="hidden"
                                onChange={(e) => {
                                  handleUploadDoc(reqDoc.id, reqDoc.label, e.target.files);
                                  e.target.value = '';
                                }}
                              />
                            </label>
                          )}
                        </div>
                      );
                    })}
                  </Card>

                  <div className="grid grid-cols-2 gap-3">
                    <Button variant="outline" onClick={() => setStep(4)}>
                      {t.damageReport.backBtn}
                    </Button>
                    <Button variant="primary" onClick={() => setStep(6)}>
                      {t.damageReport.nextBtn}
                    </Button>
                  </div>
                </div>
              )}

              {/* Step 6: Review & Submit */}
              {step === 6 && (
                <div className="space-y-4">
                  <Card className="divide-y divide-slate-100 text-sm" padding="none">
                    <div className="p-4 flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-slate-500">{t.relief.tabPrograms}</p>
                        <p className="font-bold text-navy-900">{programName}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setStep(1)}
                        className="text-xs font-bold text-royal-600 inline-flex items-center gap-1"
                      >
                        <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{t.damageReport.editBtn}</span>
                      </button>
                    </div>
                    <div className="p-4 flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-slate-500">
                          {t.relief.lossDescLabel}
                        </p>
                        <p className="text-slate-800">{lossDescription}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setStep(4)}
                        className="text-xs font-bold text-royal-600 inline-flex items-center gap-1"
                      >
                        <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{t.damageReport.editBtn}</span>
                      </button>
                    </div>
                  </Card>

                  <div className="flex items-start gap-2 text-xs text-slate-600 bg-white border border-slate-200 rounded-xl p-3">
                    <ShieldCheck className="h-4 w-4 text-teal-600 shrink-0 mt-0.5" />
                    <span>{t.relief.eligibilityDisclaimer}</span>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <Button variant="outline" onClick={() => setStep(5)} disabled={submitting}>
                      {t.damageReport.backBtn}
                    </Button>
                    <Button
                      variant="primary"
                      loading={submitting}
                      onClick={() => void handleSubmitApp()}
                    >
                      {t.relief.submitAppBtn}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* TAB 4: MY APPLICATIONS */}
      {tab === 'my_apps' && (
        <div className="space-y-3">
          {!isAuthenticated ? (
            <Card className="text-center py-8 px-5 space-y-4">
              <div className="mx-auto h-14 w-14 rounded-2xl bg-navy-900 text-white flex items-center justify-center">
                <Lock className="h-7 w-7" aria-hidden="true" />
              </div>
              <p className="text-sm text-slate-600">{t.home.recentReportsGuestDesc}</p>
              <Button
                variant="primary"
                fullWidth
                onClick={() =>
                  navigate(`${ROUTES.login}?returnTo=${encodeURIComponent(ROUTES.relief)}`)
                }
              >
                {t.home.recentReportsLoginBtn}
              </Button>
            </Card>
          ) : appsLoading ? (
            <LoadingState />
          ) : appsError ? (
            <ErrorState onRetry={() => void loadMyApps()} />
          ) : myApps.length === 0 ? (
            <EmptyState
              icon={<ClipboardList className="h-7 w-7 text-slate-500" aria-hidden="true" />}
              title={t.relief.myAppsEmptyTitle}
              description={t.relief.myAppsEmptyDesc}
              actionLabel={t.relief.applyCardTitle}
              onAction={() => setTab('apply')}
            />
          ) : (
            <div className="space-y-3">
              <div className="flex justify-end">
                <Button
                  variant="outline"
                  leftIcon={<RefreshCw className="h-4 w-4" aria-hidden="true" />}
                  onClick={() => void loadMyApps()}
                >
                  {t.myReports.refreshBtn}
                </Button>
              </div>
              {myApps.map((app) => {
                const statusMeta = getReliefStatusMeta(app.status, t);
                return (
                  <Card key={app.id} className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-base font-bold text-navy-900">{app.programName}</p>
                        {app.applicationId && (
                          <p className="text-xs font-mono text-slate-500">{app.applicationId}</p>
                        )}
                      </div>
                      <StatusBadge label={statusMeta.label} tone={statusMeta.tone} />
                    </div>
                    <p className="text-xs text-slate-600">{app.submittedAt}</p>
                    <Button
                      variant="outline"
                      fullWidth
                      onClick={() => navigate(reliefDetailPath(app.id))}
                    >
                      {t.myReports.viewDetailsBtn}
                    </Button>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}
    </AppShell>
  );
}
