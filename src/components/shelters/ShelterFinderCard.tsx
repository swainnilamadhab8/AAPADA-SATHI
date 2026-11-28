import {
  Accessibility,
  Building2,
  Clock,
  MapPin,
  Navigation,
  Users,
} from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import {
  buildDirectionsUrl,
  type ShelterRecord,
} from '../../services/sheltersService';
import { Button, Card } from '../ui';
import { resolveShelterStatus, resolveShelterText } from './shelterHelpers';
import { ShelterStatusBadge } from './ShelterStatusBadge';

export interface ShelterFinderCardProps {
  shelter: ShelterRecord;
  distanceKm: number | null;
  onViewDetails: (shelter: ShelterRecord) => void;
}

export function ShelterFinderCard({
  shelter,
  distanceKm,
  onViewDetails,
}: ShelterFinderCardProps) {
  const { language, t } = useLanguage();
  const text = resolveShelterText(shelter, language);
  const status = resolveShelterStatus(shelter);
  const directionsUrl = buildDirectionsUrl(shelter.latitude, shelter.longitude);

  const hasCapacity = typeof shelter.capacity === 'number';
  const hasOccupancy = typeof shelter.occupancy === 'number';

  return (
    <Card className="space-y-3" padding="md">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-3 min-w-0">
          <div className="h-11 w-11 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
            <Building2 className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="min-w-0 space-y-0.5">
            <h3 className="text-base font-bold text-navy-900 leading-snug">{text.name}</h3>
            {text.shelterType && (
              <p className="text-xs font-semibold text-royal-600">{text.shelterType}</p>
            )}
          </div>
        </div>
        <ShelterStatusBadge status={status} />
      </div>

      <div className="space-y-1.5 text-sm text-slate-700">
        <p className="flex items-start gap-2">
          <MapPin className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{text.address || shelter.locality}</span>
        </p>

        {distanceKm !== null && (
          <p className="text-xs font-bold text-teal-700 pl-6">
            {distanceKm} {t.shelters.distanceAway}
          </p>
        )}

        <div className="flex items-center gap-4 flex-wrap text-xs text-slate-600 pl-6">
          <span className="inline-flex items-center gap-1">
            <Users className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            <span>
              {t.shelters.capacityLabel}:{' '}
              <strong>{hasCapacity ? shelter.capacity : t.shelters.infoUnavailable}</strong>
            </span>
          </span>
          {hasOccupancy && (
            <span>
              {t.shelters.occupancyLabel}: <strong>{shelter.occupancy}</strong>
            </span>
          )}
        </div>

        {text.accessibility.length > 0 && (
          <p className="flex items-center gap-2 text-xs text-slate-600">
            <Accessibility className="h-4 w-4 text-royal-600 shrink-0" aria-hidden="true" />
            <span>{text.accessibility.join(', ')}</span>
          </p>
        )}

        {shelter.lastUpdated && (
          <p className="flex items-center gap-2 text-xs text-slate-500">
            <Clock className="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
            <span>
              {t.shelters.lastUpdatedLabel}: {shelter.lastUpdated}
            </span>
          </p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2.5 pt-1">
        <Button variant="primary" onClick={() => onViewDetails(shelter)}>
          {t.shelters.viewDetailsBtn}
        </Button>

        {directionsUrl ? (
          <a
            href={directionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-12 px-4 py-2.5 rounded-xl border-2 border-slate-300 bg-white text-navy-900 hover:border-royal-600 hover:bg-royal-50 text-base font-semibold inline-flex items-center justify-center gap-2 transition-colors"
          >
            <Navigation className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t.shelters.directionsBtn}</span>
          </a>
        ) : (
          <Button variant="outline" disabled>
            {t.shelters.directionsBtn}
          </Button>
        )}
      </div>
    </Card>
  );
}
