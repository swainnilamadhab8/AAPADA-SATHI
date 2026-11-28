import { useState } from 'react';
import {
  BriefcaseMedical,
  Bot,
  Building2,
  ClipboardList,
  FileWarning,
  HeartHandshake,
  LogIn,
  MapPin,
  PhoneCall,
  ShieldCheck,
  Waves,
  Wind,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { getCategoryLabel, getSeverityLabel, resolveAlertContent } from '../components/alerts';
import { AppShell } from '../components/layout';
import { PendingQueueCard } from '../components/offline/PendingQueueCard';
import {
  getShelterStatusLabel,
  resolveShelterStatus,
  resolveShelterText,
} from '../components/shelters';
import {
  Button,
  Card,
  EmergencyActionCard,
  EmptyState,
  OfficialAlertCard,
  SectionHeader,
  ShelterCard,
  type OfficialAlert,
  type ShelterItem,
} from '../components/ui';
import { useAlerts } from '../context/AlertsContext';
import { useAccessibility } from '../context/AccessibilityContext';
import { useShelters } from '../context/SheltersContext';
import { useLanguage } from '../i18n/LanguageContext';
import { ROUTES, alertDetailPath, shelterDetailPath } from '../routes/routes';
import { calculateDistanceKm } from '../services/sheltersService';

type LocationStatus = 'unset' | 'granted' | 'denied';

function readSavedDistrict(): string {
  try {
    const raw = localStorage.getItem('odc_citizen_profile');
    if (!raw) return '';
    const parsed = JSON.parse(raw) as { district?: string };
    return parsed.district ? parsed.district.toUpperCase() : '';
  } catch {
    return '';
  }
}

export function HomePage() {
  const { language, t } = useLanguage();
  const { isAuthenticated } = useAuth();
  const { settings } = useAccessibility();
  const { activeAlerts } = useAlerts();
  const { shelters, userLocation } = useShelters();
  const navigate = useNavigate();

  const [locationStatus, setLocationStatus] = useState<LocationStatus>('unset');
  const savedDistrict = readSavedDistrict();

  // Verified backend connections populate these; never fabricate data.
  const topAlert = activeAlerts[0] ?? null;
  const activeAlert: OfficialAlert | null = topAlert
    ? (() => {
        const resolved = resolveAlertContent(topAlert, language);
        return {
          id: topAlert.id,
          title: resolved.title,
          category: getCategoryLabel(topAlert.category, t),
          severity: topAlert.severity,
          severityLabel: getSeverityLabel(topAlert.severity, t),
          message: resolved.shortDescription,
          timestamp: topAlert.issuedAt,
        };
      })()
    : null;

  const nearbyShelters: ShelterItem[] = shelters.slice(0, 2).map((s) => {
    const text = resolveShelterText(s, language);
    const status = resolveShelterStatus(s);
    const km = userLocation ? calculateDistanceKm(userLocation, s.latitude, s.longitude) : null;
    return {
      id: s.id,
      name: text.name,
      location: text.address || s.locality,
      distanceText: km !== null ? `${km} ${t.shelters.distanceAway}` : undefined,
      capacityText:
        typeof s.capacity === 'number' ? `${t.shelters.capacityLabel}: ${s.capacity}` : undefined,
      statusLabel: s.statusVerified ? getShelterStatusLabel(status, t) : undefined,
      statusTone:
        status === 'available'
          ? 'success'
          : status === 'limited'
            ? 'warning'
            : status === 'full'
              ? 'critical'
              : 'neutral',
    };
  });

  const handleRequestLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocationStatus('denied');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      () => setLocationStatus('granted'),
      () => setLocationStatus('denied'),
      { timeout: 6000 }
    );
  };

  const locationLabel =
    locationStatus === 'granted'
      ? t.home.locationDetected
      : locationStatus === 'denied'
        ? t.home.locationDenied
        : savedDistrict || t.home.locationNotSet;

  const suggestedQuestions = [
    t.home.aiQuestion1,
    t.home.aiQuestion2,
    t.home.aiQuestion3,
  ];

  const safetyGuides = [
    {
      id: 'cyclone',
      title: t.home.guideCycloneTitle,
      desc: t.home.guideCycloneDesc,
      icon: <Wind className="h-5 w-5 text-royal-600" aria-hidden="true" />,
    },
    {
      id: 'flood',
      title: t.home.guideFloodTitle,
      desc: t.home.guideFloodDesc,
      icon: <Waves className="h-5 w-5 text-teal-600" aria-hidden="true" />,
    },
    {
      id: 'kit',
      title: t.home.guideKitTitle,
      desc: t.home.guideKitDesc,
      icon: <BriefcaseMedical className="h-5 w-5 text-red-600" aria-hidden="true" />,
    },
    {
      id: 'after',
      title: t.home.guideAfterTitle,
      desc: t.home.guideAfterDesc,
      icon: <ShieldCheck className="h-5 w-5 text-navy-900" aria-hidden="true" />,
    },
  ];

  return (
    <AppShell>
      {/* A. Compact Greeting & Location Indicator */}
      <section className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-xl font-bold text-navy-900 leading-tight truncate">
            {t.home.greeting}
          </h2>
          <p className="text-sm text-slate-600 leading-snug">{t.home.greetingSub}</p>
        </div>

        <button
          type="button"
          onClick={handleRequestLocation}
          className="inline-flex items-center gap-1.5 min-h-10 px-3 py-1.5 rounded-full bg-white border border-slate-200 shadow-sm text-xs font-semibold text-navy-900 hover:border-royal-600 shrink-0 transition-colors"
        >
          <MapPin
            className={`h-4 w-4 shrink-0 ${
              locationStatus === 'granted' ? 'text-teal-600' : 'text-royal-600'
            }`}
            aria-hidden="true"
          />
          <span className="max-w-28 truncate">
            {locationStatus === 'unset' && !savedDistrict
              ? t.home.locationTapToEnable
              : locationLabel}
          </span>
        </button>
      </section>

      <PendingQueueCard />

      {/* B. Emergency Alert Section */}
      <section aria-label={t.nav.alerts}>
        <OfficialAlertCard
          alert={activeAlert}
          emptyTitle={t.home.alertEmptyTitle}
          emptySubtitle={t.home.alertEmptySubtitle}
          viewDetailsLabel={t.home.alertViewDetails}
          onViewDetails={(alert) => navigate(alertDetailPath(alert.id))}
          onOpenCenter={() => navigate(ROUTES.alerts)}
        />
      </section>

      {/* C. Quick Action Grid (4 Core Actions) */}
      <section className="space-y-3">
        <SectionHeader title={t.home.quickActionsTitle} />
        <div className="grid grid-cols-2 gap-3">
          <EmergencyActionCard
            title={t.home.actionShelterTitle}
            subtitle={t.home.actionShelterDesc}
            tone="teal"
            icon={<Building2 className="h-6 w-6" aria-hidden="true" />}
            onClick={() => navigate(ROUTES.shelters)}
          />
          <EmergencyActionCard
            title={t.home.actionAssistTitle}
            subtitle={t.home.actionAssistDesc}
            tone="critical"
            icon={<PhoneCall className="h-6 w-6" aria-hidden="true" />}
            onClick={() => navigate(ROUTES.needAssistance)}
          />
          <EmergencyActionCard
            title={t.home.actionEmergencyTitle}
            subtitle={t.home.actionEmergencyDesc}
            tone="royal"
            icon={<FileWarning className="h-6 w-6" aria-hidden="true" />}
            onClick={() => navigate(ROUTES.emergencyReport)}
          />
          <EmergencyActionCard
            title={t.nav.map}
            subtitle={t.map.pageTitle}
            tone="navy"
            icon={<MapPin className="h-6 w-6" aria-hidden="true" />}
            onClick={() => navigate(ROUTES.map)}
          />
        </div>
      </section>

      {/* D. AI Sahayata Card */}
      <section aria-label={t.home.aiTitle}>
        <Card className="border-teal-200 bg-white space-y-3.5" padding="md">
          <div className="flex items-start gap-3">
            <div className="h-11 w-11 rounded-xl bg-teal-600 text-white flex items-center justify-center shrink-0">
              <Bot className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="min-w-0 space-y-0.5">
              <h2 className="text-lg font-bold text-navy-900 leading-snug">{t.home.aiTitle}</h2>
              <p className="text-sm text-slate-600 leading-snug">{t.home.aiDesc}</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {suggestedQuestions.map((question) => (
              <button
                key={question}
                type="button"
                onClick={() =>
                  navigate(`${ROUTES.aiSahayata}?q=${encodeURIComponent(question)}`)
                }
                className="text-left text-xs font-semibold px-3 py-2 rounded-xl bg-teal-50 text-teal-700 border border-teal-200 hover:bg-teal-100 min-h-10 transition-colors"
              >
                {question}
              </button>
            ))}
          </div>

          <Button
            variant="teal"
            fullWidth
            leftIcon={<Bot className="h-5 w-5" aria-hidden="true" />}
            onClick={() => navigate(ROUTES.aiSahayata)}
          >
            {t.home.aiButton}
          </Button>
        </Card>
      </section>

      {/* E. Nearby Cyclone Shelters (hidden in Simple Mode to reduce clutter) */}
      {!settings.simpleMode && (
        <section className="space-y-3">
        <SectionHeader
          title={t.home.sheltersTitle}
          actionLabel={t.home.sheltersViewAll}
          onAction={() => navigate(ROUTES.shelters)}
        />
        {nearbyShelters.length > 0 ? (
          <div className="space-y-2.5">
            {nearbyShelters.map((shelter) => (
              <ShelterCard
                key={shelter.id}
                shelter={shelter}
                onSelect={(item) => navigate(shelterDetailPath(item.id))}
              />
            ))}
          </div>
        ) : (
          <EmptyState
            icon={<Building2 className="h-7 w-7 text-teal-700" aria-hidden="true" />}
            title={t.home.sheltersEmptyTitle}
            description={t.home.sheltersEmptyDesc}
            actionLabel={t.home.sheltersEmptyAction}
            onAction={() => navigate(ROUTES.shelters)}
          />
        )}
        </section>
      )}

      {/* F. Safety Guides */}
      <section className="space-y-3">
        <SectionHeader title={t.home.guidesTitle} />
        <div className="grid grid-cols-2 gap-3">
          {safetyGuides.map((guide) => (
            <button
              key={guide.id}
              type="button"
              onClick={() => navigate(`${ROUTES.guides}?topic=${guide.id}`)}
              className="bg-white rounded-2xl border border-slate-200 shadow-card p-3.5 text-left flex flex-col gap-2.5 min-h-28 hover:border-royal-600 transition-colors"
            >
              <div className="h-10 w-10 rounded-xl bg-slate-100 flex items-center justify-center shrink-0">
                {guide.icon}
              </div>
              <div className="space-y-0.5">
                <p className="text-sm font-bold text-navy-900 leading-snug">{guide.title}</p>
                <p className="text-xs text-slate-600 leading-snug">{guide.desc}</p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* G. Community Volunteer (Guest Mode) */}
      {!settings.simpleMode && (
        <section>
          <Card className="flex items-center justify-between gap-3" padding="md">
            <div className="flex items-center gap-3 min-w-0">
              <div className="h-11 w-11 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
                <HeartHandshake className="h-6 w-6" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-base font-bold text-navy-900 truncate">
                  {t.volunteer.pageTitle}
                </p>
                <p className="text-xs text-slate-600 truncate">{t.volunteer.tabOverview}</p>
              </div>
            </div>
            <Button variant="outline" onClick={() => navigate(ROUTES.volunteer)}>
              {t.volunteer.tabOpportunities}
            </Button>
          </Card>
        </section>
      )}

      {/* H. Personal Citizen Services Portal (separate from Guest Mode) */}
      {!settings.simpleMode && (
        <section className="space-y-3">
          {!isAuthenticated ? (
            <Card className="space-y-3 border-royal-200 bg-royal-50/40" padding="md">
              <div className="flex items-start gap-3">
                <div className="h-11 w-11 rounded-xl bg-navy-900 text-white flex items-center justify-center shrink-0">
                  <LogIn className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="space-y-0.5">
                  <h3 className="text-base font-bold text-navy-900">
                    {t.home.recentReportsGuestTitle}
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {t.home.recentReportsGuestDesc}
                  </p>
                </div>
              </div>
              <Button
                variant="primary"
                fullWidth
                leftIcon={<LogIn className="h-5 w-5" aria-hidden="true" />}
                onClick={() => navigate(ROUTES.login)}
              >
                {t.home.recentReportsLoginBtn}
              </Button>
            </Card>
          ) : (
            <Card className="space-y-3 border-teal-200 bg-teal-50/40" padding="md">
              <div className="flex items-start gap-3">
                <div className="h-11 w-11 rounded-xl bg-teal-600 text-white flex items-center justify-center shrink-0">
                  <ClipboardList className="h-6 w-6" aria-hidden="true" />
                </div>
                <div className="space-y-0.5">
                  <h3 className="text-base font-bold text-navy-900">
                    {t.citizenDashboard.pageTitle}
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {t.citizenDashboard.subtitle}
                  </p>
                </div>
              </div>
              <Button
                variant="teal"
                fullWidth
                onClick={() => navigate(ROUTES.dashboard)}
              >
                {t.nav.dashboard}
              </Button>
            </Card>
          )}
        </section>
      )}
    </AppShell>
  );
}
