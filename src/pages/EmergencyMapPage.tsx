import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  List,
  Map as MapIcon,
  MapPin,
  Navigation,
  RefreshCw,
  Route as RouteIcon,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { AppShell } from '../components/layout';
import { EmergencyMapCanvas } from '../components/map/EmergencyMapCanvas';
import { ShelterFinderCard, resolveShelterText } from '../components/shelters';
import {
  Button,
  Card,
  EmptyState,
  LoadingState,
  SearchInput,
  SearchableSelect,
  StatusBadge,
} from '../components/ui';
import { useConnectivity } from '../context/ConnectivityContext';
import { useShelters } from '../context/SheltersContext';
import { useLanguage } from '../i18n/LanguageContext';
import { writeIdbCache } from '../services/offlineCacheService';
import { ROUTES, shelterDetailPath } from '../routes/routes';
import {
  DEMO_ROAD_NODES,
  DEMO_ROAD_OBSTACLES,
  calculateDemoRoute,
  findNearestDemoNode,
  type RouteCalculationResult,
} from '../services/demoRoutingEngine';
import {
  fetchMapLayerFeatures,
  getMapLayersStatus,
  type MapLayerId,
  type MapOverlayFeature,
} from '../services/mapService';
import { calculateDistanceKm } from '../services/sheltersService';

type ViewMode = 'map' | 'list';

const ALL_LAYER_IDS: MapLayerId[] = [
  'roads',
  'rivers',
  'bridges',
  'shelters',
  'hospitals',
  'flood',
  'warnings',
  'hazards',
  'recovery',
  'villages',
];

export function EmergencyMapPage() {
  const { language, t } = useLanguage();
  const { status: connStatus } = useConnectivity();
  const navigate = useNavigate();
  const {
    shelters,
    loading,
    userLocation,
    locationState,
    requestLocation,
    refreshShelters,
  } = useShelters();

  const [viewMode, setViewMode] = useState<ViewMode>('map');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeLayers, setActiveLayers] = useState<Set<MapLayerId>>(
    () => new Set<MapLayerId>(ALL_LAYER_IDS)
  );
  const [layerFeatures, setLayerFeatures] = useState<MapOverlayFeature[]>([]);
  const [featuresLoading, setFeaturesLoading] = useState(false);

  // Destination Navigation State
  const [startNodeId, setStartNodeId] = useState('pipili');
  const [endNodeId, setEndNodeId] = useState('shelter-konark');
  const [routeResult, setRouteResult] = useState<RouteCalculationResult | null>(null);
  const [useAlternative, setUseAlternative] = useState(true);

  const loadFeatures = useCallback(async () => {
    setFeaturesLoading(true);
    const items = await fetchMapLayerFeatures();
    setLayerFeatures(items);
    setFeaturesLoading(false);
  }, []);

  useEffect(() => {
    void loadFeatures();
    void writeIdbCache('odc_cache_demo_road_graph_v1', {
      nodes: DEMO_ROAD_NODES,
      obstacles: DEMO_ROAD_OBSTACLES,
    });
  }, [loadFeatures]);

  const layers = useMemo(() => getMapLayersStatus(), []);

  const nodeOptions = useMemo(
    () =>
      DEMO_ROAD_NODES.map((n) => ({
        value: n.id,
        label: language === 'or' ? n.nameOr : n.name,
      })),
    [language]
  );

  const handleUseMyLocationStart = () => {
    requestLocation();
    if (userLocation) {
      const nearest = findNearestDemoNode(userLocation.latitude, userLocation.longitude);
      setStartNodeId(nearest.id);
    }
  };

  const handleFindRoute = () => {
    if (!startNodeId || !endNodeId || startNodeId === endNodeId) return;
    const res = calculateDemoRoute(startNodeId, endNodeId, language);
    setRouteResult(res);
    setUseAlternative(Boolean(res?.alternativeRoute));
  };

  const displayedRoute = useMemo(() => {
    if (!routeResult) return null;
    if (useAlternative && routeResult.alternativeRoute) {
      return routeResult.alternativeRoute;
    }
    return routeResult.primaryRoute;
  }, [routeResult, useAlternative]);

  const blockedEdgeIdsOnPrimary = useMemo(() => {
    if (!routeResult?.primaryRoute) return [];
    return routeResult.primaryRoute.obstacles.map((o) => o.edgeId);
  }, [routeResult]);

  const filteredShelters = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return shelters;
    return shelters.filter((shelter) => {
      const text = resolveShelterText(shelter, language);
      return `${text.name} ${text.address} ${shelter.locality}`.toLowerCase().includes(q);
    });
  }, [shelters, searchQuery, language]);

  const filteredFeatures = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return layerFeatures.filter((item) => {
      if (!activeLayers.has(item.layer)) return false;
      if (!q) return true;
      return `${item.title} ${item.titleOr || ''} ${item.description} ${item.locality}`
        .toLowerCase()
        .includes(q);
    });
  }, [layerFeatures, activeLayers, searchQuery]);

  const filteredObstacles = useMemo(() => {
    if (!activeLayers.has('hazards')) return [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return DEMO_ROAD_OBSTACLES;
    return DEMO_ROAD_OBSTACLES.filter((o) =>
      `${o.title} ${o.titleOr} ${o.location}`.toLowerCase().includes(q)
    );
  }, [activeLayers, searchQuery]);

  const handleToggleLayer = (id: MapLayerId) => {
    setActiveLayers((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleRefresh = () => {
    void refreshShelters();
    void loadFeatures();
  };

  const showSheltersInList = activeLayers.has('shelters');
  const totalListCount =
    (showSheltersInList ? filteredShelters.length : 0) +
    filteredFeatures.length +
    filteredObstacles.length;

  return (
    <AppShell title={t.map.pageTitle}>
      {connStatus === 'offline' && (
        <div
          role="status"
          className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950 space-y-0.5"
        >
          <p className="font-extrabold tracking-wide">{t.offline.offlineDemoMapLabel}</p>
          <p className="text-amber-900">{t.offline.cachedDataNotice}</p>
          <p className="text-amber-900 font-medium">{t.offline.liveUnavailableNote}</p>
        </div>
      )}

      {/* Search Bar */}
      <SearchInput
        label={t.map.searchLabel}
        placeholder={t.map.searchPlaceholder}
        clearLabel={t.map.searchClear}
        value={searchQuery}
        onChange={setSearchQuery}
      />

      {/* Destination Navigation Panel */}
      <Card className="space-y-3 border-royal-200" padding="md">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Navigation className="h-4 w-4 text-royal-600" aria-hidden="true" />
            <h2 className="text-sm font-bold text-navy-900">{t.map.navTitle}</h2>
          </div>
          {routeResult && (
            <button
              type="button"
              onClick={() => setRouteResult(null)}
              className="text-xs font-semibold text-slate-600 hover:underline"
            >
              {t.map.clearRouteBtn}
            </button>
          )}
        </div>

        <SearchableSelect
          label={t.map.fromLabel}
          placeholder={t.map.selectStartPlaceholder}
          searchPlaceholder={t.profile.searchOptionPlaceholder}
          emptyText={t.profile.noMatchingLocations}
          value={startNodeId}
          options={nodeOptions}
          onChange={setStartNodeId}
        />

        <button
          type="button"
          onClick={handleUseMyLocationStart}
          className="text-xs font-bold text-royal-600 hover:underline inline-flex items-center gap-1"
        >
          <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{t.map.useMyLocationOption}</span>
        </button>

        {(locationState === 'denied' || locationState === 'unsupported') && (
          <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
            {language === 'or'
              ? 'ଲୋକେସନ୍ ଅନୁମତି ଉପଲବ୍ଧ ନାହିଁ। ଦୟାକରି ଉପରୁ ଆପଣଙ୍କ ଆରମ୍ଭ ସ୍ଥାନ ବାଛନ୍ତୁ।'
              : 'Location permission unavailable. Please select your starting area manually above.'}
          </p>
        )}

        <SearchableSelect
          label={t.map.toLabel}
          placeholder={t.map.selectDestPlaceholder}
          searchPlaceholder={t.profile.searchOptionPlaceholder}
          emptyText={t.profile.noMatchingLocations}
          value={endNodeId}
          options={nodeOptions}
          onChange={setEndNodeId}
        />

        <Button
          variant="primary"
          fullWidth
          leftIcon={<RouteIcon className="h-4 w-4" aria-hidden="true" />}
          onClick={handleFindRoute}
        >
          {t.map.findRouteBtn}
        </Button>
      </Card>

      {/* Route Warning & Summary Cards */}
      {routeResult && (
        <div className="space-y-3">
          {routeResult.primaryRoute && routeResult.primaryRoute.obstacles.length > 0 && (
            <Card className="border-red-300 bg-red-50/70 space-y-2.5" padding="md">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-sm font-bold text-red-900">{t.map.routeWarningTitle}</h3>
                    <StatusBadge label={t.map.demoIncidentBadge} tone="warning" />
                  </div>
                  <p className="text-xs font-semibold text-red-800">{t.map.routeWarningSubtitle}</p>
                </div>
              </div>

              {routeResult.primaryRoute.obstacles.map((obs) => (
                <div
                  key={obs.id}
                  className="bg-white rounded-xl border border-red-200 p-2.5 text-xs text-slate-700 space-y-0.5"
                >
                  <p>
                    <strong>{t.map.obstacleTypeLabel}:</strong>{' '}
                    {language === 'or' ? obs.titleOr : obs.title}
                  </p>
                  <p>
                    <strong>{t.map.startPointLabel}:</strong>{' '}
                    {language === 'or' ? obs.locationOr : obs.location}
                  </p>
                  <p>
                    <strong>{t.map.obstacleSeverityLabel}:</strong> {obs.severity.toUpperCase()} •{' '}
                    <strong>{t.map.obstacleStatusLabel}:</strong> {obs.reportedAt}
                  </p>
                </div>
              ))}

              {routeResult.alternativeRoute ? (
                <p className="text-xs font-semibold text-teal-800 bg-teal-50 border border-teal-200 rounded-lg p-2.5">
                  {t.map.routeChangedMsg}
                </p>
              ) : (
                routeResult.noAlternativeAvailable && (
                  <p className="text-xs font-bold text-red-900 bg-red-100 rounded-lg p-2.5">
                    ⚠️ {t.map.noAlternativeMsg}
                  </p>
                )
              )}
            </Card>
          )}

          {displayedRoute && (
            <Card className="border-teal-200 space-y-3" padding="md">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-navy-900">{t.map.routeSummaryTitle}</h3>
                <StatusBadge
                  label={
                    useAlternative && routeResult.alternativeRoute
                      ? t.map.conditionClear
                      : routeResult.condition === 'CLEAR'
                        ? t.map.conditionClear
                        : routeResult.condition === 'CAUTION'
                          ? t.map.conditionCaution
                          : t.map.conditionBlocked
                  }
                  tone={
                    useAlternative && routeResult.alternativeRoute
                      ? 'success'
                      : routeResult.condition === 'CLEAR'
                        ? 'success'
                        : routeResult.condition === 'CAUTION'
                          ? 'warning'
                          : 'critical'
                  }
                />
              </div>

              <div className="text-xs text-slate-700 space-y-1">
                <p>
                  <strong>{t.map.startPointLabel}:</strong>{' '}
                  {language === 'or' ? routeResult.startNode.nameOr : routeResult.startNode.name}
                </p>
                <p>
                  <strong>{t.map.destinationLabel}:</strong>{' '}
                  {language === 'or' ? routeResult.endNode.nameOr : routeResult.endNode.name}
                </p>
                <p>
                  <strong>{t.map.distanceLabel}:</strong> {displayedRoute.totalDistanceKm} km •{' '}
                  <strong>{t.map.estTimeLabel}:</strong> ~{displayedRoute.totalMinutes} min
                </p>
                <p>
                  <strong>{t.map.roadsUsedLabel}:</strong>{' '}
                  {displayedRoute.roadNames.join(' → ')}
                </p>
                {displayedRoute.bridgesCrossed.length > 0 && (
                  <p>
                    <strong>{t.map.bridgesCrossedLabel}:</strong>{' '}
                    {displayedRoute.bridgesCrossed.join(', ')}
                  </p>
                )}
              </div>

              <p className="text-[11px] text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                {language === 'or'
                  ? 'ସତର୍କତା: ମାନଚିତ୍ରରେ ଦେଖାଯାଉଥିବା ରାସ୍ତା ସମ୍ପୂର୍ଣ୍ଣ ସୁରକ୍ଷିତ ବୋଲି ଗ୍ୟାରେଣ୍ଟି ନୁହେଁ। ସ୍ଥାନୀୟ ବନ୍ୟା ଓ ରାସ୍ତା ସ୍ଥିତି ଯାଞ୍ଚ କରି OSDMA/ପୋଲିସ୍ ନିର୍ଦ୍ଦେଶ ମାନନ୍ତୁ।'
                  : 'Advisory notice: Displaying a route does not guarantee road safety. Verify local flood/road conditions and follow OSDMA or police instructions.'}
              </p>

              {routeResult.alternativeRoute && (
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    variant={!useAlternative ? 'primary' : 'outline'}
                    onClick={() => setUseAlternative(false)}
                  >
                    {t.map.viewOriginalRouteBtn}
                  </Button>
                  <Button
                    variant={useAlternative ? 'teal' : 'outline'}
                    onClick={() => setUseAlternative(true)}
                  >
                    {t.map.useAlternativeRouteBtn}
                  </Button>
                </div>
              )}
            </Card>
          )}
        </div>
      )}

      {/* View Toggle (Map / List) + Refresh */}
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
          loading={loading || featuresLoading}
          leftIcon={<RefreshCw className="h-4 w-4" aria-hidden="true" />}
          onClick={handleRefresh}
        >
          {t.shelters.refreshBtn}
        </Button>
      </div>

      {locationState === 'denied' && (
        <p className="text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
          {t.shelters.locationDenied}
        </p>
      )}

      {/* Main Map or Synchronized List */}
      {loading ? (
        <LoadingState />
      ) : viewMode === 'map' ? (
        <EmergencyMapCanvas
          features={filteredFeatures}
          userLocation={userLocation}
          layers={layers}
          activeLayers={activeLayers}
          activeRoute={displayedRoute}
          blockedEdgeIdsOnPrimary={blockedEdgeIdsOnPrimary}
          startNodeId={startNodeId}
          endNodeId={endNodeId}
          onSelectDestination={(id) => {
            setEndNodeId(id);
            const res = calculateDemoRoute(startNodeId, id, language);
            setRouteResult(res);
            setUseAlternative(Boolean(res?.alternativeRoute));
          }}
          onToggleLayer={handleToggleLayer}
          onShowAllLayers={() => setActiveLayers(new Set(ALL_LAYER_IDS))}
          onHideAllLayers={() => setActiveLayers(new Set())}
          onResetLayers={() => setActiveLayers(new Set(ALL_LAYER_IDS))}
          onRecenter={requestLocation}
        />
      ) : totalListCount === 0 ? (
        <EmptyState
          icon={<Building2 className="h-7 w-7 text-teal-700" aria-hidden="true" />}
          title={t.map.noLayersEnabledTitle}
          description={t.map.noLayersEnabledDesc}
        />
      ) : (
        <div className="space-y-3">
          {showSheltersInList &&
            filteredShelters.map((shelter) => (
              <ShelterFinderCard
                key={shelter.id}
                shelter={shelter}
                distanceKm={
                  userLocation
                    ? calculateDistanceKm(userLocation, shelter.latitude, shelter.longitude)
                    : null
                }
                onViewDetails={(s) => navigate(shelterDetailPath(s.id))}
              />
            ))}

          {filteredObstacles.map((obs) => (
            <Card key={obs.id} className="border-red-200 bg-red-50/40 space-y-1.5" padding="md">
              <div className="flex items-center gap-1.5 flex-wrap">
                <StatusBadge label={t.map.layerHazards} tone="critical" />
                <StatusBadge label={t.map.demoIncidentBadge} tone="warning" />
              </div>
              <h3 className="text-base font-bold text-navy-900">
                {language === 'or' ? obs.titleOr : obs.title}
              </h3>
              <p className="text-xs text-slate-600">
                {language === 'or' ? obs.locationOr : obs.location} • {obs.reportedAt}
              </p>
            </Card>
          ))}

          {filteredFeatures.map((feature) => (
            <Card key={feature.id} className="space-y-1.5" padding="md">
              <div className="flex items-center gap-1.5 flex-wrap">
                <StatusBadge label={feature.layer.toUpperCase()} tone="info" />
                {feature.isDemoData && <StatusBadge label={t.map.demoDataBadge} tone="warning" />}
              </div>
              <h3 className="text-base font-bold text-navy-900">
                {language === 'or' ? feature.titleOr || feature.title : feature.title}
              </h3>
              <p className="text-xs text-slate-600">
                {language === 'or'
                  ? feature.descriptionOr || feature.description
                  : feature.description}
              </p>
            </Card>
          ))}
        </div>
      )}

      {/* Quick Link to Post-Cyclone Recovery Map */}
      <Button variant="outline" fullWidth onClick={() => navigate(ROUTES.recoveryMap)}>
        {t.map.openRecoveryMapBtn}
      </Button>

      {/* Safety Disclaimer */}
      <p className="text-xs text-center text-slate-500 leading-relaxed px-2">
        {t.map.safetyDisclaimer}
      </p>
    </AppShell>
  );
}
