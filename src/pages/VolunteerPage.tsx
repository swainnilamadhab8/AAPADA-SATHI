import { useCallback, useEffect, useState } from 'react';
import {
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  HeartHandshake,
  Info,
  Lock,
  LogIn,
  MapPin,
  RefreshCw,
  ShieldAlert,
  Users,
  WifiOff,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { AppShell } from '../components/layout';
import {
  ActionCard,
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  OptionCardGroup,
  SelectField,
  StatusBadge,
  TextArea,
  TextInput,
} from '../components/ui';
import { useLanguage } from '../i18n/LanguageContext';
import { ROUTES } from '../routes/routes';
import { fetchCitizenProfile } from '../services/profileService';
import {
  fetchMyVolunteerInterests,
  fetchVerifiedOpportunities,
  fetchVolunteerProfile,
  submitOpportunityInterest,
  submitVolunteerRegistration,
  withdrawOpportunityInterest,
  type SubmitVolunteerResult,
  type VolunteerCategory,
  type VolunteerInterestItem,
  type VolunteerOpportunity,
  type VolunteerProfile,
  type VolunteerRegistrationStatus,
} from '../services/volunteerService';

type VolunteerTab = 'overview' | 'register' | 'opportunities' | 'my_volunteering';

const DRAFT_KEY = 'odc_volunteer_draft';

interface VolunteerDraft {
  clientRequestId: string;
  fullName: string;
  contact: string;
  district: string;
  preferredArea: string;
  categories: VolunteerCategory[];
  skills: string;
  availability: 'weekends' | 'weekdays' | 'flexible';
  languages: string[];
  additionalInfo: string;
}

function makeClientId() {
  return `vol-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function loadDraft(): VolunteerDraft {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as VolunteerDraft;
      if (parsed.clientRequestId) return parsed;
    }
  } catch {
    // Ignore storage errors
  }
  return {
    clientRequestId: makeClientId(),
    fullName: '',
    contact: '',
    district: '',
    preferredArea: '',
    categories: [],
    skills: '',
    availability: 'flexible',
    languages: ['odia'],
    additionalInfo: '',
  };
}

export function VolunteerPage() {
  const { language, t } = useLanguage();
  const { isAuthenticated, user } = useAuth();
  const navigate = useNavigate();

  const [tab, setTab] = useState<VolunteerTab>('overview');

  // Registration form state
  const initialDraft = loadDraft();
  const [clientRequestId, setClientRequestId] = useState(initialDraft.clientRequestId);
  const [fullName, setFullName] = useState(initialDraft.fullName);
  const [contact, setContact] = useState(initialDraft.contact);
  const [district, setDistrict] = useState(initialDraft.district);
  const [preferredArea, setPreferredArea] = useState(initialDraft.preferredArea);
  const [categories, setCategories] = useState<VolunteerCategory[]>(initialDraft.categories);
  const [skills, setSkills] = useState(initialDraft.skills);
  const [availability, setAvailability] = useState<'weekends' | 'weekdays' | 'flexible'>(
    initialDraft.availability
  );
  const [languages, setLanguages] = useState<string[]>(initialDraft.languages);
  const [additionalInfo, setAdditionalInfo] = useState(initialDraft.additionalInfo);

  const [nameError, setNameError] = useState<string | undefined>();
  const [contactError, setContactError] = useState<string | undefined>();
  const [catError, setCatError] = useState<string | undefined>();
  const [submitting, setSubmitting] = useState(false);
  const [submitResult, setSubmitResult] = useState<SubmitVolunteerResult | null>(null);

  // Opportunities & My Volunteering state
  const [opportunities, setOpportunities] = useState<VolunteerOpportunity[]>([]);
  const [oppLoading, setOppLoading] = useState(false);
  const [oppError, setOppError] = useState(false);
  const [interestSubmittingId, setInterestSubmittingId] = useState<string | null>(null);

  const [volProfile, setVolProfile] = useState<VolunteerProfile | null>(null);
  const [interests, setInterests] = useState<VolunteerInterestItem[]>([]);
  const [myLoading, setMyLoading] = useState(false);
  const [myError, setMyError] = useState(false);

  // Pre-fill from existing Citizen Profile if draft fields are empty
  useEffect(() => {
    void fetchCitizenProfile(language).then((p) => {
      if (!fullName && (p.fullName || user?.name)) {
        setFullName(p.fullName || user?.name || '');
      }
      if (!contact && p.phone) {
        setContact(p.phone);
      }
      if (!district && p.district) {
        setDistrict(p.district);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Persist draft
  useEffect(() => {
    try {
      const draft: VolunteerDraft = {
        clientRequestId,
        fullName,
        contact,
        district,
        preferredArea,
        categories,
        skills,
        availability,
        languages,
        additionalInfo,
      };
      localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    } catch {
      // Ignore storage errors
    }
  }, [
    clientRequestId,
    fullName,
    contact,
    district,
    preferredArea,
    categories,
    skills,
    availability,
    languages,
    additionalInfo,
  ]);

  const loadOpportunities = useCallback(async () => {
    setOppLoading(true);
    setOppError(false);
    try {
      const list = await fetchVerifiedOpportunities();
      setOpportunities(list);
    } catch {
      setOppError(true);
    } finally {
      setOppLoading(false);
    }
  }, []);

  const loadMyVolunteering = useCallback(async () => {
    if (!isAuthenticated) return;
    setMyLoading(true);
    setMyError(false);
    try {
      const [prof, ints] = await Promise.all([
        fetchVolunteerProfile(),
        fetchMyVolunteerInterests(),
      ]);
      setVolProfile(prof);
      setInterests(ints);
    } catch {
      setMyError(true);
    } finally {
      setMyLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (tab === 'opportunities') void loadOpportunities();
    if (tab === 'my_volunteering') void loadMyVolunteering();
  }, [tab, loadOpportunities, loadMyVolunteering]);

  const categoryOptions: Array<{ id: VolunteerCategory; label: string }> = [
    { id: 'awareness', label: t.volunteer.catAwareness },
    { id: 'preparedness', label: t.volunteer.catPreparedness },
    { id: 'food_supplies', label: t.volunteer.catFoodSupplies },
    { id: 'elderly_support', label: t.volunteer.catElderly },
    { id: 'disability_support', label: t.volunteer.catDisability },
    { id: 'relief_center', label: t.volunteer.catReliefCenter },
    { id: 'recovery', label: t.volunteer.catRecovery },
    { id: 'coordination', label: t.volunteer.catCoordination },
    { id: 'other', label: t.volunteer.catOther },
  ];

  const getCategoryLabel = (id: VolunteerCategory) =>
    categoryOptions.find((c) => c.id === id)?.label ?? id;

  const getStatusMeta = (status?: VolunteerRegistrationStatus) => {
    switch (status) {
      case 'under_review':
        return { label: t.volunteer.statusUnderReview, tone: 'warning' as const };
      case 'approved':
        return { label: t.volunteer.statusApproved, tone: 'success' as const };
      case 'info_required':
        return { label: t.volunteer.statusInfoRequired, tone: 'critical' as const };
      case 'inactive':
        return { label: t.volunteer.statusInactive, tone: 'neutral' as const };
      default:
        return { label: t.volunteer.statusSubmitted, tone: 'info' as const };
    }
  };

  const toggleCategory = (id: VolunteerCategory) => {
    setCatError(undefined);
    setCategories((prev) =>
      prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]
    );
  };

  const toggleLanguage = (langCode: string) => {
    setLanguages((prev) =>
      prev.includes(langCode) ? prev.filter((l) => l !== langCode) : [...prev, langCode]
    );
  };

  const handleSubmitRegistration = async () => {
    let valid = true;
    if (!fullName.trim()) {
      setNameError(t.profile.nameRequiredError);
      valid = false;
    } else {
      setNameError(undefined);
    }
    if (!contact.trim()) {
      setContactError(t.missingPerson.reporterContactError);
      valid = false;
    } else {
      setContactError(undefined);
    }
    if (categories.length === 0) {
      setCatError(t.volunteer.categoriesError);
      valid = false;
    } else {
      setCatError(undefined);
    }
    if (!valid || submitting) return;

    setSubmitting(true);
    const res = await submitVolunteerRegistration({
      clientRequestId,
      fullName: fullName.trim(),
      contact: contact.trim(),
      district: district.trim(),
      preferredArea: preferredArea.trim(),
      categories,
      skills: skills.trim() || undefined,
      availability,
      languages,
      additionalInfo: additionalInfo.trim() || undefined,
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

  const handleExpressInterest = async (oppId: string) => {
    if (!isAuthenticated) {
      navigate(`${ROUTES.login}?returnTo=${encodeURIComponent(ROUTES.volunteer)}`);
      return;
    }
    setInterestSubmittingId(oppId);
    const res = await submitOpportunityInterest(oppId);
    setInterestSubmittingId(null);
    if (res.ok) {
      void loadMyVolunteering();
    }
  };

  const handleWithdrawInterest = async (interestId: string) => {
    const ok = await withdrawOpportunityInterest(interestId);
    if (ok) {
      setInterests((prev) => prev.filter((i) => i.id !== interestId));
    }
  };

  return (
    <AppShell title={t.volunteer.pageTitle} showBack>
      <p className="text-sm text-slate-600 leading-relaxed">{t.volunteer.intro}</p>

      {/* 4-Tab Switcher */}
      <div className="grid grid-cols-4 gap-1 bg-slate-200/70 p-1 rounded-xl" role="tablist">
        {(
          [
            { id: 'overview', label: t.volunteer.tabOverview },
            { id: 'register', label: t.volunteer.tabRegister },
            { id: 'opportunities', label: t.volunteer.tabOpportunities },
            { id: 'my_volunteering', label: t.volunteer.tabMyVolunteering },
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
          <div className="grid grid-cols-1 gap-2.5">
            <Button
              variant="primary"
              size="lg"
              fullWidth
              leftIcon={<HeartHandshake className="h-5 w-5" aria-hidden="true" />}
              onClick={() => setTab('register')}
            >
              {t.volunteer.registerCta}
            </Button>
            <Button
              variant="outline"
              fullWidth
              leftIcon={<Users className="h-5 w-5 text-teal-600" aria-hidden="true" />}
              onClick={() => setTab('opportunities')}
            >
              {t.volunteer.opportunitiesCta}
            </Button>
          </div>

          {/* Volunteer Safety Guidelines */}
          <Card className="bg-amber-50/70 border-amber-200 space-y-3">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-5 w-5 text-amber-700 shrink-0" aria-hidden="true" />
              <h2 className="text-base font-bold text-amber-950">{t.volunteer.safetyTitle}</h2>
            </div>
            <ul className="space-y-2 text-sm text-amber-950">
              <li className="flex items-start gap-2">
                <span className="font-bold">•</span>
                <span>{t.volunteer.safetyRule1}</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="font-bold">•</span>
                <span>{t.volunteer.safetyRule2}</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="font-bold">•</span>
                <span>{t.volunteer.safetyRule3}</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="font-bold">•</span>
                <span>{t.volunteer.safetyRule4}</span>
              </li>
            </ul>
          </Card>

          {/* Community Preparedness Link */}
          <ActionCard
            title={t.volunteer.preparednessTitle}
            description={t.volunteer.preparednessDesc}
            icon={<BookOpen className="h-6 w-6" aria-hidden="true" />}
            accent="teal"
            onClick={() => navigate(ROUTES.guides)}
          />
        </div>
      )}

      {/* TAB 2: REGISTER */}
      {tab === 'register' && (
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
                <p className="text-sm text-slate-600">{t.volunteer.authRequiredDesc}</p>
              </div>
              <Button
                variant="primary"
                fullWidth
                leftIcon={<LogIn className="h-5 w-5" aria-hidden="true" />}
                onClick={() =>
                  navigate(`${ROUTES.login}?returnTo=${encodeURIComponent(ROUTES.volunteer)}`)
                }
              >
                {t.missingPerson.signInToContinueBtn}
              </Button>
            </Card>
          ) : submitResult ? (
            submitResult.ok ? (
              <Card className="text-center py-8 px-5 space-y-4 border-teal-200 bg-teal-50/40">
                <div className="mx-auto h-14 w-14 rounded-2xl bg-teal-600 text-white flex items-center justify-center">
                  <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <h2 className="text-xl font-bold text-navy-900">
                    {t.volunteer.regSuccessTitle}
                  </h2>
                  <p className="text-sm text-slate-700 leading-relaxed">
                    {t.volunteer.regSuccessDesc}
                  </p>
                </div>
                <Button
                  variant="primary"
                  fullWidth
                  onClick={() => {
                    setSubmitResult(null);
                    setTab('my_volunteering');
                  }}
                >
                  {t.volunteer.tabMyVolunteering}
                </Button>
              </Card>
            ) : submitResult.reason === 'offline_draft' ? (
              <Card className="text-center py-8 px-5 space-y-4 border-amber-200 bg-amber-50/40">
                <div className="mx-auto h-14 w-14 rounded-2xl bg-amber-600 text-white flex items-center justify-center">
                  <WifiOff className="h-7 w-7" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <h2 className="text-xl font-bold text-navy-900">
                    {t.offline.draftSavedTitle}
                  </h2>
                  <p className="text-sm text-slate-700">{t.offline.draftSavedDesc}</p>
                </div>
                <Button variant="primary" fullWidth onClick={() => void handleSubmitRegistration()}>
                  {t.states.retryBtn}
                </Button>
              </Card>
            ) : submitResult.reason === 'backend_unavailable' ? (
              <Card className="text-center py-8 px-5 space-y-4 border-amber-200 bg-amber-50/40">
                <div className="mx-auto h-14 w-14 rounded-2xl bg-amber-600 text-white flex items-center justify-center">
                  <Info className="h-8 w-8" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <h2 className="text-xl font-bold text-navy-900">
                    {t.damageReport.backendUnavailableTitle}
                  </h2>
                  <p className="text-sm text-slate-700 leading-relaxed">
                    {t.damageReport.backendUnavailableDesc}
                  </p>
                </div>
                <Button variant="primary" fullWidth onClick={() => setSubmitResult(null)}>
                  {t.damageReport.backBtn}
                </Button>
              </Card>
            ) : (
              <ErrorState
                title={t.damageReport.submitErrorTitle}
                description={t.damageReport.submitErrorDesc}
                onRetry={() => void handleSubmitRegistration()}
              />
            )
          ) : (
            <Card className="space-y-4">
              <h2 className="text-lg font-bold text-navy-900">{t.volunteer.formTitle}</h2>

              <TextInput
                label={t.profile.fullName}
                placeholder={t.profile.fullNamePlaceholder}
                required
                enableVoice
                error={nameError}
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  if (e.target.value.trim()) setNameError(undefined);
                }}
              />

              <TextInput
                label={t.missingPerson.reporterContactLabel}
                placeholder={t.missingPerson.reporterContactPlaceholder}
                type="tel"
                inputMode="numeric"
                required
                error={contactError}
                value={contact}
                onChange={(e) => {
                  setContact(e.target.value);
                  if (e.target.value.trim()) setContactError(undefined);
                }}
              />

              <SelectField
                label={t.profile.district}
                placeholder={t.profile.districtSelect}
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                options={[
                  { value: 'balasore', label: 'Balasore' },
                  { value: 'bhadrak', label: 'Bhadrak' },
                  { value: 'cuttack', label: 'Cuttack' },
                  { value: 'ganjam', label: 'Ganjam' },
                  { value: 'jagatsinghpur', label: 'Jagatsinghpur' },
                  { value: 'kendrapara', label: 'Kendrapara' },
                  { value: 'khordha', label: 'Khordha' },
                  { value: 'puri', label: 'Puri' },
                ]}
              />

              <TextInput
                label={t.volunteer.preferredAreaLabel}
                placeholder={t.volunteer.preferredAreaPlaceholder}
                enableVoice
                value={preferredArea}
                onChange={(e) => setPreferredArea(e.target.value)}
              />

              <div className="space-y-2">
                <p className="text-base font-semibold text-slate-900">
                  {t.volunteer.categoriesLabel} <span className="text-red-600">*</span>
                </p>
                <div className="space-y-2">
                  {categoryOptions.map((opt) => {
                    const selected = categories.includes(opt.id);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role="checkbox"
                        aria-checked={selected}
                        onClick={() => toggleCategory(opt.id)}
                        className={[
                          'w-full min-h-12 px-3.5 py-2.5 rounded-xl border-2 text-left flex items-center justify-between gap-2 transition-colors',
                          selected
                            ? 'border-royal-600 bg-royal-50 text-navy-900'
                            : 'border-slate-200 bg-white text-slate-800',
                        ].join(' ')}
                      >
                        <span className="text-sm font-semibold">{opt.label}</span>
                        <span
                          className={[
                            'h-5 w-5 rounded-md border-2 flex items-center justify-center shrink-0',
                            selected
                              ? 'bg-royal-600 border-royal-600 text-white'
                              : 'border-slate-300 bg-white',
                          ].join(' ')}
                        >
                          {selected && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
                {catError && (
                  <p className="text-sm font-medium text-red-600" role="alert">
                    {catError}
                  </p>
                )}
              </div>

              <OptionCardGroup
                label={t.volunteer.availabilityLabel}
                value={availability}
                onChange={(v) => setAvailability(v as 'weekends' | 'weekdays' | 'flexible')}
                options={[
                  { value: 'flexible', label: t.volunteer.availFlexible },
                  { value: 'weekends', label: t.volunteer.availWeekends },
                  { value: 'weekdays', label: t.volunteer.availWeekdays },
                ]}
              />

              <div className="space-y-2">
                <p className="text-base font-semibold text-slate-900">
                  {t.volunteer.languagesLabel}
                </p>
                <div className="flex flex-wrap gap-2">
                  {[
                    { code: 'odia', label: t.volunteer.langOdia },
                    { code: 'english', label: t.volunteer.langEnglish },
                    { code: 'hindi', label: t.volunteer.langHindi },
                  ].map((lang) => {
                    const selected = languages.includes(lang.code);
                    return (
                      <button
                        key={lang.code}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => toggleLanguage(lang.code)}
                        className={[
                          'min-h-10 px-4 py-1.5 rounded-full text-xs font-bold border transition-colors',
                          selected
                            ? 'bg-teal-600 text-white border-teal-600'
                            : 'bg-white text-slate-700 border-slate-300',
                        ].join(' ')}
                      >
                        {lang.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <TextInput
                label={t.volunteer.skillsLabel}
                placeholder={t.volunteer.skillsPlaceholder}
                enableVoice
                value={skills}
                onChange={(e) => setSkills(e.target.value)}
              />

              <TextArea
                label={t.volunteer.additionalInfoLabel}
                placeholder={t.volunteer.additionalInfoPlaceholder}
                rows={2}
                value={additionalInfo}
                onChange={(e) => setAdditionalInfo(e.target.value)}
              />

              <Button
                variant="primary"
                size="lg"
                fullWidth
                loading={submitting}
                onClick={() => void handleSubmitRegistration()}
              >
                {t.volunteer.submitRegBtn}
              </Button>
            </Card>
          )}
        </>
      )}

      {/* TAB 3: VERIFIED OPPORTUNITIES */}
      {tab === 'opportunities' && (
        <div className="space-y-3">
          <div className="flex justify-end">
            <Button
              variant="outline"
              loading={oppLoading}
              leftIcon={<RefreshCw className="h-4 w-4" aria-hidden="true" />}
              onClick={() => void loadOpportunities()}
            >
              {t.myReports.refreshBtn}
            </Button>
          </div>

          {oppLoading ? (
            <LoadingState />
          ) : oppError ? (
            <ErrorState onRetry={() => void loadOpportunities()} />
          ) : opportunities.length === 0 ? (
            <EmptyState
              icon={<Users className="h-7 w-7 text-teal-700" aria-hidden="true" />}
              title={t.volunteer.opportunitiesEmptyTitle}
              description={t.volunteer.opportunitiesEmptyDesc}
            />
          ) : (
            <div className="space-y-3">
              {opportunities.map((opp) => {
                const alreadyRequested = interests.some((i) => i.opportunityId === opp.id);
                return (
                  <Card key={opp.id} className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-xs font-bold text-royal-600">
                          {getCategoryLabel(opp.category)}
                        </span>
                        <h3 className="text-base font-bold text-navy-900">{opp.title}</h3>
                      </div>
                      <StatusBadge label={t.alerts.readBadge} tone="success" />
                    </div>

                    <p className="text-sm text-slate-700">{opp.description}</p>

                    <div className="space-y-1 text-xs text-slate-600">
                      <p>
                        <strong>{t.volunteer.organizerLabel}:</strong> {opp.organizer}
                      </p>
                      <p className="flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                        <span>{opp.location}</span>
                      </p>
                      <p className="flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                        <span>{opp.datePeriod}</span>
                      </p>
                      {opp.requirements && (
                        <p>
                          <strong>{t.volunteer.requirementsLabel}:</strong> {opp.requirements}
                        </p>
                      )}
                      {opp.deadline && (
                        <p>
                          <strong>{t.volunteer.deadlineLabel}:</strong> {opp.deadline}
                        </p>
                      )}
                    </div>

                    <Button
                      variant={alreadyRequested ? 'outline' : 'primary'}
                      fullWidth
                      disabled={alreadyRequested}
                      loading={interestSubmittingId === opp.id}
                      onClick={() => void handleExpressInterest(opp.id)}
                    >
                      {alreadyRequested
                        ? t.volunteer.interestSubmittedLabel
                        : t.volunteer.expressInterestBtn}
                    </Button>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: MY VOLUNTEERING */}
      {tab === 'my_volunteering' && (
        <div className="space-y-4">
          {!isAuthenticated ? (
            <Card className="text-center py-8 px-5 space-y-4">
              <div className="mx-auto h-14 w-14 rounded-2xl bg-navy-900 text-white flex items-center justify-center">
                <Lock className="h-7 w-7" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <h2 className="text-lg font-bold text-navy-900">
                  {t.volunteer.authRequiredTitle}
                </h2>
                <p className="text-sm text-slate-600">{t.volunteer.authRequiredDesc}</p>
              </div>
              <Button
                variant="primary"
                fullWidth
                onClick={() =>
                  navigate(`${ROUTES.login}?returnTo=${encodeURIComponent(ROUTES.volunteer)}`)
                }
              >
                {t.missingPerson.signInToContinueBtn}
              </Button>
            </Card>
          ) : myLoading ? (
            <LoadingState />
          ) : myError ? (
            <ErrorState onRetry={() => void loadMyVolunteering()} />
          ) : (
            <>
              <Card className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-bold text-navy-900">
                    {t.volunteer.myProfileTitle}
                  </h2>
                  {volProfile && (
                    <StatusBadge
                      label={getStatusMeta(volProfile.status).label}
                      tone={getStatusMeta(volProfile.status).tone}
                    />
                  )}
                </div>

                {volProfile ? (
                  <div className="space-y-2 text-sm text-slate-700">
                    <p>
                      <strong>{t.profile.district}:</strong> {volProfile.district} (
                      {volProfile.preferredArea})
                    </p>
                    <p>
                      <strong>{t.volunteer.categoriesLabel}:</strong>{' '}
                      {volProfile.categories.map(getCategoryLabel).join(', ')}
                    </p>
                    {volProfile.skills && (
                      <p>
                        <strong>{t.volunteer.skillsLabel}:</strong> {volProfile.skills}
                      </p>
                    )}
                    <Button
                      variant="outline"
                      fullWidth
                      onClick={() => setTab('register')}
                    >
                      {t.volunteer.updateProfileBtn}
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <p className="text-sm text-slate-600">{t.volunteer.intro}</p>
                    <Button variant="primary" fullWidth onClick={() => setTab('register')}>
                      {t.volunteer.registerCta}
                    </Button>
                  </div>
                )}
              </Card>

              <Card className="space-y-3">
                <h2 className="text-base font-bold text-navy-900">
                  {t.volunteer.myInterestsTitle}
                </h2>
                {interests.length === 0 ? (
                  <p className="text-sm text-slate-600">{t.volunteer.opportunitiesEmptyDesc}</p>
                ) : (
                  <div className="space-y-2.5">
                    {interests.map((item) => (
                      <div
                        key={item.id}
                        className="p-3 rounded-xl border border-slate-200 flex items-center justify-between gap-2"
                      >
                        <div>
                          <p className="text-sm font-bold text-navy-900">
                            {item.opportunityTitle}
                          </p>
                          <p className="text-xs text-slate-500">{item.submittedAt}</p>
                        </div>
                        <Button
                          variant="ghost"
                          onClick={() => void handleWithdrawInterest(item.id)}
                        >
                          {t.volunteer.withdrawBtn}
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </>
          )}
        </div>
      )}
    </AppShell>
  );
}
