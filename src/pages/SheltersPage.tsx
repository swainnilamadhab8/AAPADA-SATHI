import { useMemo, useState } from 'react';
import { Building2, List, Map as MapIcon, MapPin, RefreshCw } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { AppShell } from '../components/layout';
import {
  ShelterFinderCard,
  ShelterMapView,
  resolveShelterStatus,
  resolveShelterText,
} from '../components/shelters';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  SearchInput,
} from '../components/ui';
import { useShelters } from '../context/SheltersContext';
import { useLanguage } from '../i18n/LanguageContext';
import { shelterDetailPath } from '../routes/routes';
import { calculateDistanceKm } from '../services/sheltersService';

type ViewMode = 'list' | 'map';
type ShelterFilter = 'all' | 'nearby' | 'accessible' | 'available' | 'facilities';

export function SheltersPage() {
  const { language, t } = useLanguage();
  const navigate = useNavigate();
  const {
    shelters,
    loading,
    error,
    userLocation,
    locationState,
    requestLocation,
    refreshShelters,
  } = useShelters();

  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<ShelterFilter>('all');

  const sheltersWithDistance = useMemo(() => {
    return shelters.map((shelter) => ({
      shelter,
      distanceKm: userLocation
        ? calculateDistanceKm(userLocation, shelter.latitude, shelter.longitude)
        : null,
    }));
  }, [shelters, userLocation]);

  const filteredShelters = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = sheltersWithDistance.filter(({ shelter }) => {
      if (q) {
        const text = resolveShelterText(shelter, language);
        const hay = `${text.name} ${text.address} ${shelter.locality}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (activeFilter === 'accessible') {
        return (shelter.accessibilityFeatures?.length ?? 0) > 0;
      }
      if (activeFilter === 'available') {
        return resolveShelterStatus(shelter) === 'available';
      }
      if (activeFilter === 'facilities') {
        return (shelter.facilities?.length ?? 0) > 0;
      }
      return true;
    });

    if (activeFilter === 'nearby' && userLocation) {
      list = [...list].sort((a, b) => {
        if (a.distanceKm === null) return 1;
        if (b.distanceKm === null) return -1;
        return a.distanceKm - b.distanceKm;
      });
    }

    return list;
  }, [sheltersWithDistance, searchQuery, activeFilter, language, userLocation]);

  const filterChips: { value: ShelterFilter; label: string; disabled?: boolean }[] = [
    { value: 'all', label: t.shelters.filterAll },
    { value: 'nearby', label: t.shelters.filterNearby, disabled: !userLocation },
    { value: 'accessible', label: t.shelters.filterAccessible },
    { value: 'available', label: t.shelters.filterAvailable },
    { value: 'facilities', label: t.shelters.filterFacilities },
  ];

  return (
    <AppShell title={t.shelters.pageTitle} showBack>
      <p className="text-sm text-slate-600 leading-relaxed">{t.shelters.intro}</p>

      {/* Permission-based Location Card */}
      <Card className="bg-white space-y-2.5" padding="md">
        <div className="flex items-start gap-3">
          <div className="h-10 w-10 rounded-xl bg-royal-50 text-royal-600 flex items-center justify-center shrink-0">
            <MapPin className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="space-y-0.5 flex-1">
            <p className="text-sm font-bold text-navy-900">
              {locationState === 'granted'
                ? t.shelters.locationActive
                : locationState === 'denied'
                  ? t.shelters.locationDenied
                  : locationState === 'unsupported'
                    ? t.shelters.locationUnsupported
                    : t.shelters.locationPromptTitle}
            </p>
            {locationState === 'idle' && (
              <p className="text-xs text-slate-600 leading-snug">
                {t.shelters.locationPromptDesc}
              </p>
            )}
          </div>
        </div>
        {locationState !== 'granted' && locationState !== 'unsupported' && (
          <Button
            variant="outline"
            fullWidth
            loading={locationState === 'requesting'}
            leftIcon={<MapPin className="h-4 w-4" aria-hidden="true" />}
            onClick={requestLocation}
          >
            {locationState === 'requesting'
              ? t.shelters.locationRequesting
              : t.shelters.useLocationBtn}
          </Button>
        )}
      </Card>

      {/* Search Bar */}
      <SearchInput
        label={t.shelters.searchLabel}
        placeholder={t.shelters.searchPlaceholder}
        clearLabel={t.shelters.searchClear}
        value={searchQuery}
        onChange={setSearchQuery}
      />

      {/* List/Map Toggle & Refresh */}
      <div className="flex items-center justify-between gap-2">
        <div className="grid grid-cols-2 gap-1 bg-slate-200/70 p-1 rounded-xl" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'list'}
            onClick={() => setViewMode('list')}
            className={[
              'min-h-10 px-3.5 py-1.5 rounded-lg text-sm font-bold inline-flex items-center gap-1.5 transition-colors',
              viewMode === 'list' ? 'bg-white text-navy-900 shadow-sm' : 'text-slate-600',
            ].join(' ')}
          >
            <List className="h-4 w-4" aria-hidden="true" />
            <span>{t.shelters.listViewBtn}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'map'}
            onClick={() => setViewMode('map')}
            className={[
              'min-h-10 px-3.5 py-1.5 rounded-lg text-sm font-bold inline-flex items-center gap-1.5 transition-colors',
              viewMode === 'map' ? 'bg-white text-navy-900 shadow-sm' : 'text-slate-600',
            ].join(' ')}
          >
            <MapIcon className="h-4 w-4" aria-hidden="true" />
            <span>{t.shelters.mapViewBtn}</span>
          </button>
        </div>

        <Button
          variant="outline"
          loading={loading}
          leftIcon={<RefreshCw className="h-4 w-4" aria-hidden="true" />}
          onClick={() => void refreshShelters()}
        >
          {t.shelters.refreshBtn}
        </Button>
      </div>

      {/* Simple Filter Chips */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1" role="group">
        {filterChips.map((chip) => {
          const selected = activeFilter === chip.value;
          return (
            <button
              key={chip.value}
              type="button"
              disabled={chip.disabled}
              aria-pressed={selected}
              onClick={() => setActiveFilter(chip.value)}
              className={[
                'min-h-10 px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border transition-colors',
                'disabled:opacity-45 disabled:cursor-not-allowed',
                selected
                  ? 'bg-navy-900 text-white border-navy-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-royal-600',
              ].join(' ')}
            >
              {chip.label}
            </button>
          );
        })}
      </div>

      {/* Results Area */}
      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState onRetry={() => void refreshShelters()} />
      ) : shelters.length === 0 ? (
        <EmptyState
          icon={<Building2 className="h-7 w-7 text-teal-700" aria-hidden="true" />}
          title={t.shelters.emptyTitle}
          description={t.shelters.emptyDesc}
        />
      ) : filteredShelters.length === 0 ? (
        <EmptyState
          title={t.shelters.emptyFilteredTitle}
          description={t.shelters.emptyFilteredDesc}
          actionLabel={t.shelters.filterAll}
          onAction={() => {
            setSearchQuery('');
            setActiveFilter('all');
          }}
        />
      ) : viewMode === 'map' ? (
        <ShelterMapView
          shelters={filteredShelters.map((x) => x.shelter)}
          userLocation={userLocation}
          onRecenter={requestLocation}
          onSelectShelter={(shelter) => navigate(shelterDetailPath(shelter.id))}
        />
      ) : (
        <div className="space-y-3">
          {filteredShelters.map(({ shelter, distanceKm }) => (
            <ShelterFinderCard
              key={shelter.id}
              shelter={shelter}
              distanceKm={distanceKm}
              onViewDetails={(s) => navigate(shelterDetailPath(s.id))}
            />
          ))}
        </div>
      )}
    </AppShell>
  );
}
