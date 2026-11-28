import { useMemo, useState } from 'react';
import { Crosshair, MapPin, Navigation } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import {
  buildDirectionsUrl,
  type ShelterRecord,
  type ShelterStatus,
  type UserCoordinates,
} from '../../services/sheltersService';
import { Button, Card, EmptyState } from '../ui';
import { resolveShelterStatus, resolveShelterText } from './shelterHelpers';
import { ShelterStatusBadge } from './ShelterStatusBadge';

export interface ShelterMapViewProps {
  shelters: ShelterRecord[];
  userLocation: UserCoordinates | null;
  onRecenter: () => void;
  onSelectShelter: (shelter: ShelterRecord) => void;
}

const markerColorByStatus: Record<ShelterStatus, string> = {
  available: 'bg-teal-600 border-white text-white',
  limited: 'bg-amber-500 border-white text-white',
  full: 'bg-red-600 border-white text-white',
  unknown: 'bg-navy-900 border-white text-white',
};

export function ShelterMapView({
  shelters,
  userLocation,
  onRecenter,
  onSelectShelter,
}: ShelterMapViewProps) {
  const { language, t } = useLanguage();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const mappableShelters = useMemo(
    () =>
      shelters.filter(
        (s): s is ShelterRecord & { latitude: number; longitude: number } =>
          typeof s.latitude === 'number' && typeof s.longitude === 'number'
      ),
    [shelters]
  );

  const bounds = useMemo(() => {
    const lats = mappableShelters.map((s) => s.latitude);
    const lons = mappableShelters.map((s) => s.longitude);
    if (userLocation) {
      lats.push(userLocation.latitude);
      lons.push(userLocation.longitude);
    }
    if (lats.length === 0 || lons.length === 0) return null;

    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const minLon = Math.min(...lons);
    const maxLon = Math.max(...lons);

    const latSpan = Math.max(maxLat - minLat, 0.02);
    const lonSpan = Math.max(maxLon - minLon, 0.02);
    return { minLat, latSpan, minLon, lonSpan };
  }, [mappableShelters, userLocation]);

  const projectPoint = (lat: number, lon: number) => {
    if (!bounds) return { x: 50, y: 50 };
    const x = 12 + ((lon - bounds.minLon) / bounds.lonSpan) * 76;
    const y = 86 - ((lat - bounds.minLat) / bounds.latSpan) * 72;
    return { x, y };
  };

  if (mappableShelters.length === 0) {
    return (
      <EmptyState
        icon={<MapPin className="h-7 w-7 text-royal-600" aria-hidden="true" />}
        title={t.shelters.mapNoCoordinatesTitle}
        description={t.shelters.mapNoCoordinatesDesc}
      />
    );
  }

  const selectedShelter = mappableShelters.find((s) => s.id === selectedId) ?? null;
  const selectedText = selectedShelter ? resolveShelterText(selectedShelter, language) : null;
  const selectedDirections = selectedShelter
    ? buildDirectionsUrl(selectedShelter.latitude, selectedShelter.longitude)
    : null;

  return (
    <div className="space-y-3">
      {/* Interactive Coordinate Canvas */}
      <div className="relative h-80 w-full rounded-2xl border-2 border-slate-200 bg-[#E6EFF8] overflow-hidden shadow-card">
        {/* Subtle grid */}
        <div
          className="absolute inset-0 opacity-35"
          style={{
            backgroundImage:
              'linear-gradient(to right, #CBD5E1 1px, transparent 1px), linear-gradient(to bottom, #CBD5E1 1px, transparent 1px)',
            backgroundSize: '32px 32px',
          }}
          aria-hidden="true"
        />

        {/* Recenter button */}
        <button
          type="button"
          onClick={onRecenter}
          aria-label={t.shelters.recenterBtn}
          className="absolute top-3 right-3 z-10 min-h-11 px-3 py-2 rounded-xl bg-white border border-slate-200 shadow-sm text-xs font-bold text-navy-900 inline-flex items-center gap-1.5 hover:border-royal-600"
        >
          <Crosshair className="h-4 w-4 text-royal-600" aria-hidden="true" />
          <span>{t.shelters.recenterBtn}</span>
        </button>

        {/* User Location Pin (only if permission granted) */}
        {userLocation && (() => {
          const pt = projectPoint(userLocation.latitude, userLocation.longitude);
          return (
            <div
              style={{ left: `${pt.x}%`, top: `${pt.y}%` }}
              className="absolute -translate-x-1/2 -translate-y-1/2 z-10"
              title={t.shelters.legendUserLocation}
            >
              <span className="h-4 w-4 rounded-full bg-royal-600 border-2 border-white shadow block ring-4 ring-royal-600/25" />
            </div>
          );
        })()}

        {/* Verified Shelter Markers */}
        {mappableShelters.map((shelter) => {
          const pt = projectPoint(shelter.latitude, shelter.longitude);
          const status = resolveShelterStatus(shelter);
          const label = resolveShelterText(shelter, language).name;
          const isSelected = selectedId === shelter.id;

          return (
            <button
              key={shelter.id}
              type="button"
              onClick={() => setSelectedId(shelter.id)}
              aria-label={label}
              style={{ left: `${pt.x}%`, top: `${pt.y}%` }}
              className={[
                'absolute -translate-x-1/2 -translate-y-1/2 z-10 h-10 w-10 rounded-full border-2 shadow-md flex items-center justify-center transition-transform',
                markerColorByStatus[status],
                isSelected ? 'scale-125 ring-4 ring-navy-900/20' : 'hover:scale-110',
              ].join(' ')}
            >
              <MapPin className="h-5 w-5" aria-hidden="true" />
            </button>
          );
        })}
      </div>

      {/* Selected Shelter Preview */}
      {selectedShelter && selectedText && (
        <Card className="space-y-3 border-royal-200" padding="md">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-navy-900">{selectedText.name}</h3>
              <p className="text-xs text-slate-600">{selectedText.address}</p>
            </div>
            <ShelterStatusBadge status={resolveShelterStatus(selectedShelter)} />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <Button variant="primary" onClick={() => onSelectShelter(selectedShelter)}>
              {t.shelters.viewDetailsBtn}
            </Button>
            {selectedDirections && (
              <a
                href={selectedDirections}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-12 px-4 py-2.5 rounded-xl border-2 border-slate-300 bg-white text-navy-900 font-semibold text-base inline-flex items-center justify-center gap-2"
              >
                <Navigation className="h-4 w-4" aria-hidden="true" />
                <span>{t.shelters.directionsBtn}</span>
              </a>
            )}
          </div>
        </Card>
      )}

      {/* Simple Map Legend */}
      <Card padding="sm" className="space-y-2">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-600">
          {t.shelters.legendTitle}
        </p>
        <div className="flex flex-wrap gap-3 text-xs font-medium text-slate-700">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full bg-teal-600 inline-block" />
            {t.shelters.statusAvailable}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full bg-amber-500 inline-block" />
            {t.shelters.statusLimited}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full bg-red-600 inline-block" />
            {t.shelters.statusFull}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full bg-navy-900 inline-block" />
            {t.shelters.statusUnknown}
          </span>
          {userLocation && (
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full bg-royal-600 inline-block" />
              {t.shelters.legendUserLocation}
            </span>
          )}
        </div>
      </Card>
    </div>
  );
}
