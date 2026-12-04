import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Crosshair,
  List,
  Map as MapIcon,
  Navigation,
  RefreshCw,
  Route as RouteIcon,
  ShieldCheck,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { AppShell } from '../components/layout';
import {
  RecoveryMapCanvas,
  RecoveryReportCard,
  resolveRecoveryReportText,
} from '../components/recovery';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  SearchInput,
  SearchableSelect,
  StatusBadge,
} from '../components/ui';
import { useRecovery } from '../context/RecoveryContext';
import { useShelters } from '../context/SheltersContext';
import { useLanguage } from '../i18n/LanguageContext';
import { recoveryDetailPath } from '../routes/routes';
import {
  DEMO_ROAD_NODES,
  DEMO_ROAD_OBSTACLES,
  calculateDemoRoute,
  findNearestDemoNode,
} from '../services/demoRoutingEngine';
import type { RecoveryCategory, RecoveryStatus } from '../services/recoveryService';

type ViewMode = 'map' | 'list';
type CategoryFilter = 'all' | RecoveryCategory;
type StatusFilter = 'all' | Exclude<RecoveryStatus, 'unable_to_verify'>;

export function RecoveryMapPage() {
  const { language, t } = useLanguage();
  const isOr = language === 'or';
  const navigate = useNavigate();
  const { reports, fromCache, lastUpdated, loading, error, refreshReports } = useRecovery();
  const { userLocation, locationState, requestLocation } = useShelters();

  const [viewMode, setViewMode] = useState<ViewMode>('map');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  // Demo Navigation state
  const [startNodeId, setStartNodeId] = useState<string>('bhubaneswar');
  const [endNodeId, setEndNodeId] = useState<string>('shelter-konark');
  const [useAlternate, setUseAlternate] = useState(false);

  useEffect(() => {
    if (userLocation) {
      const nearest = findNearestDemoNode(userLocation.latitude, userLocation.longitude);
      setStartNodeId(nearest.id);
    }
  }, [userLocation]);

  useEffect(() => {
    setUseAlternate(false);
  }, [startNodeId, endNodeId]);

  const filteredDemoNodes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return DEMO_ROAD_NODES;
    return DEMO_ROAD_NODES.filter(
      (n) =>
        n.name.toLowerCase().includes(q) ||
        n.nameOr.toLowerCase().includes(q) ||
        n.kind.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  const quickDestinations = useMemo(
    () =>
      DEMO_ROAD_NODES.filter(
        (n) =>
          (n.kind === 'shelter' || n.kind === 'relief' || n.kind === 'hospital') &&
          n.id !== startNodeId
      ),
    [startNodeId]
  );

  const routeResult = useMemo(() => {
    if (!startNodeId || !endNodeId || startNodeId === endNodeId) return null;
    return calculateDemoRoute(startNodeId, endNodeId, language);
  }, [startNodeId, endNodeId, language]);

  const displayedRoute = useMemo(() => {
    if (!routeResult) return null;
    if (useAlternate && routeResult.alternativeRoute) {
      return routeResult.alternativeRoute;
    }
    return routeResult.primaryRoute ?? routeResult.alternativeRoute;
  }, [routeResult, useAlternate]);

  const blockedEdgeIds = useMemo(() => {
    const set = new Set<string>();
    for (const obs of DEMO_ROAD_OBSTACLES) {
      if (obs.blocksRoute) set.add(obs.edgeId);
    }
    return set;
  }, []);

  const filteredReports = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return reports.filter((r) => {
      if (categoryFilter !== 'all' && r.category !== categoryFilter) return false;
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (q) {
        const text = resolveRecoveryReportText(r, language);
        const hay = `${text.title} ${text.shortDescription} ${r.locality} ${r.referenceId}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [reports, categoryFilter, statusFilter, searchQuery, language]);

  const categoryChips: { value: CategoryFilter; label: string }[] = [
    { value: 'all', label: t.recovery.filterAll },
    { value: 'tree', label: t.recovery.catTree },
    { value: 'electric_pole', label: t.recovery.catElectricPole },
    { value: 'road', label: t.recovery.catRoad },
    { value: 'building', label: t.recovery.catBuilding },
    { value: 'flooding', label: t.recovery.catFlooding },
    { value: 'infrastructure', label: t.recovery.catInfrastructure },
    { value: 'shelter', label: t.recovery.catShelter },
    { value: 'other', label: t.recovery.catOther },
  ];

  const statusChips: { value: StatusFilter; label: string }[] = [
    { value: 'all', label: t.recovery.filterAll },
    { value: 'submitted', label: t.recovery.statusSubmitted },
    { value: 'under_review', label: t.recovery.statusUnderReview },
    { value: 'verified', label: t.recovery.statusVerified },
    { value: 'forwarded', label: t.recovery.statusForwarded },
    { value: 'resolved', label: t.recovery.statusResolved },
  ];

  const destinationOptions = DEMO_ROAD_NODES.map((n) => ({
    value: n.id,
    label: isOr ? `${n.nameOr} (${n.name})` : n.name,
  }));

  return (
    <AppShell title={t.recovery.pageTitle} showBack>
      {/* Prominent DEMO Mode Banner & Disclaimer */}
      <Card className="border-amber-300 bg-amber-50/70 space-y-1.5" padding="md">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <StatusBadge label="DEMO DATA / SIMULATED" tone="warning" />
          <span className="text-[11px] font-semibold text-amber-950">
            {isOr ? 'ଓଡ଼ିଶା ବିପର୍ଯ୍ୟୟ ନେଭିଗେସନ୍ ଡେମୋ' : 'Odisha Disaster Navigation Demo'}
          </span>
        </div>
        <p className="text-xs text-amber-950 leading-relaxed">
          Navigation and hazard information may be delayed or simulated. Verify local conditions
          and follow official disaster authorities. Do not enter flooded roads or hazardous areas.
        </p>
      </Card>

      <SearchInput
        label={t.recovery.searchLabel}
        placeholder={
          isOr
            ? 'ଆଶ୍ରୟସ୍ଥଳୀ, ଗ୍ରାମ କିମ୍ବା ବିପଦ ଖୋଜନ୍ତୁ...'
            : 'Search shelters, villages, or road reports...'
        }
        clearLabel={t.recovery.searchClear}
        value={searchQuery}
        onChange={setSearchQuery}
      />

      {/* Map/List Toggle & Refresh */}
      <div className="flex items-center justify-between gap-2">
        <div className="grid grid-cols-2 gap-1 bg-slate-200/70 p-1 rounded-xl" role="tablist">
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
            <span>{t.map.mapViewBtn}</span>
          </button>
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
            <span>{t.map.listViewBtn}</span>
          </button>
        </div>

        <Button
          variant="outline"
          loading={loading}
          leftIcon={<RefreshCw className="h-4 w-4" aria-hidden="true" />}
          onClick={() => void refreshReports()}
        >
          {t.shelters.refreshBtn}
        </Button>
      </div>

      {/* Demo Navigation Controls (Map View) */}
      {viewMode === 'map' && (
        <Card className="space-y-3 border-royal-200" padding="md">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <Navigation className="h-4 w-4 text-royal-600 shrink-0" aria-hidden="true" />
              <h2 className="text-sm font-bold text-navy-900">
                {isOr ? 'ଡେମୋ ରାସ୍ତା ନେଭିଗେସନ୍' : 'Demo Route Navigation'}
              </h2>
            </div>
            <Button
              type="button"
              variant="outline"
              size="md"
              leftIcon={<Crosshair className="h-4 w-4 text-royal-600" aria-hidden="true" />}
              onClick={requestLocation}
            >
              {userLocation
                ? isOr
                  ? 'GPS ସଂଯୁକ୍ତ'
                  : 'GPS Active'
                : isOr
                  ? 'ମୋ ସ୍ଥାନ ବ୍ୟବହାର କରନ୍ତୁ'
                  : 'Use My GPS'}
            </Button>
          </div>

          {locationState === 'denied' && (
            <p className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
              {t.shelters.locationDenied}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <SearchableSelect
              label={isOr ? 'ଆରମ୍ଭ ସ୍ଥାନ (Origin)' : 'Start Location (Demo / Nearest GPS)'}
              placeholder={isOr ? 'ଆରମ୍ଭ ସ୍ଥାନ ବାଛନ୍ତୁ' : 'Select start'}
              searchPlaceholder={t.profile.searchOptionPlaceholder}
              emptyText={t.profile.noMatchingLocations}
              value={startNodeId}
              options={destinationOptions}
              onChange={setStartNodeId}
            />
            <SearchableSelect
              label={isOr ? 'ଗନ୍ତବ୍ୟ ସ୍ଥାନ (Destination)' : 'Destination (Shelter / Hub)'}
              placeholder={isOr ? 'ଗନ୍ତବ୍ୟ ବାଛନ୍ତୁ' : 'Select destination'}
              searchPlaceholder={t.profile.searchOptionPlaceholder}
              emptyText={t.profile.noMatchingLocations}
              value={endNodeId}
              options={destinationOptions}
              onChange={setEndNodeId}
            />
          </div>

          {/* Quick Destination Chips */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {quickDestinations.map((dest) => {
              const selected = dest.id === endNodeId;
              return (
                <button
                  key={dest.id}
                  type="button"
                  onClick={() => setEndNodeId(dest.id)}
                  className={[
                    'min-h-9 px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap border transition-colors',
                    selected
                      ? 'bg-royal-600 text-white border-royal-600'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-royal-500',
                  ].join(' ')}
                >
                  {isOr ? dest.nameOr : dest.name}
                </button>
              );
            })}
          </div>
        </Card>
      )}

      {/* Content */}
      {fromCache && (
        <p className="text-xs font-medium text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
          {t.offline.cachedDataNotice}
          {lastUpdated ? ` (${t.offline.lastUpdatedPrefix}: ${lastUpdated})` : ''}
        </p>
      )}

      {loading && reports.length === 0 && viewMode === 'list' ? (
        <LoadingState />
      ) : error && viewMode === 'list' ? (
        <ErrorState onRetry={() => void refreshReports()} />
      ) : viewMode === 'map' ? (
        <div className="space-y-3">
          <RecoveryMapCanvas
            reports={filteredReports}
            userLocation={userLocation}
            demoNodes={filteredDemoNodes}
            demoObstacles={DEMO_ROAD_OBSTACLES}
            showDemoOverlay
            activeRoute={displayedRoute}
            alternateRoute={
              routeResult?.alternativeRoute &&
              routeResult.alternativeRoute !== displayedRoute
                ? routeResult.alternativeRoute
                : null
            }
            blockedEdgeIds={blockedEdgeIds}
            startNodeId={startNodeId}
            endNodeId={endNodeId}
            hideCoordinates
            onSelectDestination={(nodeId) => setEndNodeId(nodeId)}
            onRecenter={requestLocation}
            onOpenReportDetails={(r) => navigate(recoveryDetailPath(r.id))}
          />

          {/* Calculated Demo Route Summary */}
          {routeResult && displayedRoute && (
            <Card className="border-royal-200 space-y-2.5" padding="md">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <RouteIcon className="h-4 w-4 text-royal-600 shrink-0" aria-hidden="true" />
                  <h3 className="text-sm font-bold text-navy-900">
                    {isOr ? 'ଡେମୋ ରାସ୍ତା ବିବରଣୀ' : 'Calculated Demo Route'}
                  </h3>
                </div>
                <StatusBadge label="DEMO DATA / SIMULATED" tone="warning" />
              </div>

              <div className="flex items-center gap-4 text-sm font-bold text-navy-900">
                <span>{displayedRoute.totalDistanceKm.toFixed(1)} km</span>
                <span className="text-slate-400">•</span>
                <span>~{displayedRoute.totalMinutes} min</span>
                {routeResult.condition !== 'CLEAR' && (
                  <>
                    <span className="text-slate-400">•</span>
                    <span className="text-red-700 inline-flex items-center gap-1 text-xs">
                      <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                      {routeResult.condition === 'BLOCKED'
                        ? isOr
                          ? 'ରାସ୍ତାରେ ଅବରୋଧ'
                          : 'Hazard on Primary Route'
                        : isOr
                          ? 'ସତର୍କତା ଆବଶ୍ୟକ'
                          : 'Caution Advised'}
                    </span>
                  </>
                )}
              </div>

              {displayedRoute.roadNames.length > 0 && (
                <p className="text-xs text-slate-600">
                  <strong className="text-slate-800">{isOr ? 'ରାସ୍ତା:' : 'Via:'}</strong>{' '}
                  {displayedRoute.roadNames.join(' → ')}
                </p>
              )}

              {displayedRoute.obstacles.length > 0 && (
                <div className="rounded-xl bg-red-50 border border-red-200 p-2.5 text-xs text-red-900 space-y-1">
                  <p className="font-bold">
                    {isOr
                      ? 'ସତର୍କତା: ଏହି ରାସ୍ତାରେ ସିମୁଲେଟେଡ୍ ବିପଦ ଅଛି:'
                      : 'Warning: Route passes simulated hazard(s):'}
                  </p>
                  {displayedRoute.obstacles.map((o) => (
                    <p key={o.id}>• {isOr ? o.titleOr : o.title}</p>
                  ))}
                </div>
              )}

              {routeResult.alternativeRoute &&
                routeResult.primaryRoute &&
                routeResult.alternativeRoute !== routeResult.primaryRoute && (
                  <Button
                    type="button"
                    variant="outline"
                    fullWidth
                    onClick={() => setUseAlternate((v) => !v)}
                  >
                    {useAlternate
                      ? isOr
                        ? 'ମୁଖ୍ୟ ଡେମୋ ରାସ୍ତା ଦେଖନ୍ତୁ'
                        : 'Show Primary Demo Route'
                      : isOr
                        ? `ବିକଳ୍ପ ରାସ୍ତା ଦେଖନ୍ତୁ (${routeResult.alternativeRoute.totalDistanceKm.toFixed(1)} km)`
                        : `Switch to Alternate Route (${routeResult.alternativeRoute.totalDistanceKm.toFixed(1)} km)`}
                  </Button>
                )}
            </Card>
          )}
        </div>
      ) : (
        <>
          {/* Category & Status Filters (List View) */}
          <div className="space-y-2">
            <div className="flex items-center gap-2 overflow-x-auto pb-1" role="group">
              {categoryChips.map((chip) => {
                const selected = categoryFilter === chip.value;
                return (
                  <button
                    key={chip.value}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setCategoryFilter(chip.value)}
                    className={[
                      'min-h-10 px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border transition-colors',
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
            <div className="flex items-center gap-2 overflow-x-auto pb-1" role="group">
              {statusChips.map((chip) => {
                const selected = statusFilter === chip.value;
                return (
                  <button
                    key={chip.value}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setStatusFilter(chip.value)}
                    className={[
                      'min-h-10 px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border transition-colors',
                      selected
                        ? 'bg-royal-600 text-white border-royal-600'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-royal-600',
                    ].join(' ')}
                  >
                    {chip.label}
                  </button>
                );
              })}
            </div>
          </div>

          {reports.length === 0 ? (
            <EmptyState
              title={t.recovery.emptyTitle}
              description={t.recovery.emptyDesc}
            />
          ) : filteredReports.length === 0 ? (
            <EmptyState
              title={t.recovery.emptyFilteredTitle}
              description={t.recovery.emptyFilteredDesc}
              actionLabel={t.recovery.filterAll}
              onAction={() => {
                setCategoryFilter('all');
                setStatusFilter('all');
                setSearchQuery('');
              }}
            />
          ) : (
            <div className="space-y-3">
              {filteredReports.map((report) => (
                <RecoveryReportCard
                  key={report.id}
                  report={report}
                  onViewDetails={(r) => navigate(recoveryDetailPath(r.id))}
                />
              ))}
            </div>
          )}
        </>
      )}

      {/* Privacy Notice */}
      <p className="text-xs text-center text-slate-500 flex items-center justify-center gap-1.5 px-2">
        <ShieldCheck className="h-4 w-4 text-teal-600 shrink-0" aria-hidden="true" />
        <span>{t.recovery.privacyNotice}</span>
      </p>
    </AppShell>
  );
}
