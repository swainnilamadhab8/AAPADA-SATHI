import {
  Accessibility,
  Building2,
  CheckCircle2,
  Clock,
  Info,
  MapPin,
  Navigation,
  Phone,
  Share2,
  Users,
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { AppShell } from '../components/layout';
import {
  ShelterStatusBadge,
  resolveShelterStatus,
  resolveShelterText,
} from '../components/shelters';
import { Button, Card, EmptyState, ListenButton, StatusBadge } from '../components/ui';
import { useShelters } from '../context/SheltersContext';
import { useLanguage } from '../i18n/LanguageContext';
import { ROUTES } from '../routes/routes';
import { buildDirectionsUrl, calculateDistanceKm } from '../services/sheltersService';

export function ShelterDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { language, t } = useLanguage();
  const { getShelterById, userLocation } = useShelters();

  const shelter = id ? getShelterById(decodeURIComponent(id)) : undefined;

  if (!shelter) {
    return (
      <AppShell title={t.shelters.pageTitle} showBack>
        <EmptyState
          title={t.shelters.notFoundTitle}
          description={t.shelters.notFoundDesc}
          actionLabel={t.shelters.backToShelters}
          onAction={() => navigate(ROUTES.shelters)}
        />
      </AppShell>
    );
  }

  const text = resolveShelterText(shelter, language);
  const status = resolveShelterStatus(shelter);
  const distanceKm = userLocation
    ? calculateDistanceKm(userLocation, shelter.latitude, shelter.longitude)
    : null;
  const directionsUrl = buildDirectionsUrl(shelter.latitude, shelter.longitude);
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleShare = async () => {
    if (!canShare) return;
    try {
      await navigator.share({
        title: text.name,
        text: `${text.name}\n${text.address}${directionsUrl ? `\n${directionsUrl}` : ''}`,
      });
    } catch {
      // User cancelled share
    }
  };

  return (
    <AppShell title={text.name} showBack>
      {/* Top Priority Summary */}
      <Card className="space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-3">
            <div className="h-12 w-12 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
              <Building2 className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="space-y-0.5">
              <h2 className="text-xl font-bold text-navy-900 leading-snug">{text.name}</h2>
              {text.shelterType && (
                <p className="text-xs font-semibold text-royal-600">{text.shelterType}</p>
              )}
            </div>
          </div>
          <ShelterStatusBadge status={status} />
        </div>

        <div className="flex items-start gap-2 text-sm text-slate-700">
          <MapPin className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{text.address || shelter.locality}</span>
        </div>

        {distanceKm !== null && (
          <p className="text-sm font-bold text-teal-700 pl-6">
            {distanceKm} {t.shelters.distanceAway}
          </p>
        )}

        <ListenButton
          text={`${text.name}. ${text.address || shelter.locality}.${
            distanceKm !== null ? ` ${distanceKm} ${t.shelters.distanceAway}.` : ''
          }`}
        />
      </Card>

      {/* Primary Directions & Share Actions */}
      <Card className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
            {t.shelters.mapLocationLabel}
          </span>
          <StatusBadge
            label={
              shelter.hasVerifiedSafeRoute
                ? t.shelters.verifiedRouteBadge
                : t.shelters.suggestedRouteBadge
            }
            tone={shelter.hasVerifiedSafeRoute ? 'success' : 'info'}
          />
        </div>

        {directionsUrl ? (
          <>
            <a
              href={directionsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full min-h-14 px-5 py-3.5 rounded-2xl bg-royal-600 hover:bg-royal-700 text-white text-lg font-semibold inline-flex items-center justify-center gap-2.5 shadow-sm transition-colors"
            >
              <Navigation className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>{t.shelters.directionsBtn}</span>
            </a>
            {!shelter.hasVerifiedSafeRoute && (
              <p className="flex items-start gap-2 text-xs text-slate-600 leading-snug">
                <Info className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{t.shelters.directionsDisclaimer}</span>
              </p>
            )}
          </>
        ) : (
          <p className="text-sm text-slate-600">{t.shelters.directionsUnavailable}</p>
        )}

        {canShare && (
          <Button
            variant="outline"
            fullWidth
            leftIcon={<Share2 className="h-5 w-5" aria-hidden="true" />}
            onClick={() => void handleShare()}
          >
            {t.shelters.shareLocationBtn}
          </Button>
        )}
      </Card>

      {/* Capacity, Occupancy & Contact */}
      <Card className="space-y-3 text-sm text-slate-700">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
          <span>
            <strong className="text-slate-900">{t.shelters.capacityLabel}:</strong>{' '}
            {typeof shelter.capacity === 'number'
              ? shelter.capacity
              : t.shelters.infoUnavailable}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
          <span>
            <strong className="text-slate-900">{t.shelters.occupancyLabel}:</strong>{' '}
            {typeof shelter.occupancy === 'number'
              ? shelter.occupancy
              : t.shelters.infoUnavailable}
          </span>
        </div>

        {shelter.contactVerified && shelter.contactPhone && (
          <div className="pt-1">
            <a
              href={`tel:${shelter.contactPhone}`}
              className="w-full min-h-12 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-semibold inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {t.shelters.callBtn}: {shelter.contactPhone}
              </span>
            </a>
          </div>
        )}

        {shelter.lastUpdated && (
          <div className="flex items-center gap-2 text-xs text-slate-500 pt-1">
            <Clock className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
            <span>
              {t.shelters.lastUpdatedLabel}: {shelter.lastUpdated}
            </span>
          </div>
        )}
      </Card>

      {/* Facilities & Accessibility */}
      {(text.facilities.length > 0 || text.accessibility.length > 0) && (
        <Card className="space-y-4">
          {text.facilities.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-base font-bold text-navy-900">{t.shelters.facilitiesLabel}</h3>
              <ul className="space-y-1.5">
                {text.facilities.map((item, idx) => (
                  <li key={idx} className="flex items-center gap-2 text-sm text-slate-700">
                    <CheckCircle2 className="h-4 w-4 text-teal-600 shrink-0" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {text.accessibility.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-base font-bold text-navy-900">
                {t.shelters.accessibilityLabel}
              </h3>
              <ul className="space-y-1.5">
                {text.accessibility.map((item, idx) => (
                  <li key={idx} className="flex items-center gap-2 text-sm text-slate-700">
                    <Accessibility className="h-4 w-4 text-royal-600 shrink-0" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Card>
      )}
    </AppShell>
  );
}
