import React, { useMemo, useRef, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  Building2,
  Crosshair,
  HeartPulse,
  Info,
  Layers,
  MapPin,
  Minus,
  Plus,
  Waves,
  Wrench,
  X,
} from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import {
  DEMO_ROAD_EDGES,
  DEMO_ROAD_NODES,
  DEMO_ROAD_OBSTACLES,
  type ComputedPath,
  type DemoRoadNode,
  type DemoRoadObstacle,
} from '../../services/demoRoutingEngine';
import type {
  MapLayerId,
  MapLayerInfo,
  MapOverlayFeature,
} from '../../services/mapService';
import type { UserCoordinates } from '../../services/sheltersService';
import { Card, StatusBadge } from '../ui';

export interface EmergencyMapCanvasProps {
  features: MapOverlayFeature[];
  userLocation: UserCoordinates | null;
  layers: MapLayerInfo[];
  activeLayers: Set<MapLayerId>;
  activeRoute: ComputedPath | null;
  blockedEdgeIdsOnPrimary: string[];
  startNodeId: string;
  endNodeId: string;
  onSelectDestination?: (nodeId: string) => void;
  onToggleLayer: (id: MapLayerId) => void;
  onShowAllLayers: () => void;
  onHideAllLayers: () => void;
  onResetLayers: () => void;
  onRecenter: () => void;
}

export function EmergencyMapCanvas({
  features,
  userLocation,
  layers,
  activeLayers,
  activeRoute,
  blockedEdgeIdsOnPrimary,
  startNodeId,
  endNodeId,
  onSelectDestination,
  onToggleLayer,
  onShowAllLayers,
  onHideAllLayers,
  onResetLayers,
  onRecenter,
}: EmergencyMapCanvasProps) {
  const { language, t } = useLanguage();
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(
    null
  );

  const [showLayers, setShowLayers] = useState(false);
  const [showLegend, setShowLegend] = useState(false);
  const [selectedNode, setSelectedNode] = useState<DemoRoadNode | null>(null);
  const [selectedObstacle, setSelectedObstacle] = useState<DemoRoadObstacle | null>(null);
  const [selectedFeature, setSelectedFeature] = useState<MapOverlayFeature | null>(null);

  const layerNames: Record<MapLayerId, string> = {
    roads: t.map.layerRoads,
    rivers: t.map.layerRivers,
    bridges: t.map.layerBridges,
    shelters: t.map.layerShelters,
    hospitals: t.map.layerHospitals,
    flood: t.map.layerFlood,
    warnings: t.map.layerWarnings,
    hazards: t.map.layerHazards,
    recovery: t.map.layerRecovery,
    villages: t.map.layerVillages,
  };

  const nodeMap = useMemo(
    () => new Map(DEMO_ROAD_NODES.map((n) => [n.id, n])),
    []
  );

  const activeEdgeSet = useMemo(
    () => new Set(activeRoute?.edgeIds || []),
    [activeRoute]
  );
  const blockedPrimarySet = useMemo(
    () => new Set(blockedEdgeIdsOnPrimary),
    [blockedEdgeIdsOnPrimary]
  );

  const showRoads = activeLayers.has('roads');
  const showRivers = activeLayers.has('rivers');
  const showBridges = activeLayers.has('bridges');
  const showShelters = activeLayers.has('shelters');
  const showHospitals = activeLayers.has('hospitals');
  const showFlood = activeLayers.has('flood');
  const showWarnings = activeLayers.has('warnings');
  const showHazards = activeLayers.has('hazards');
  const showRecovery = activeLayers.has('recovery');
  const showVillages = activeLayers.has('villages');

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: pan.x,
      origY: pan.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragRef.current) return;
    const dx = (e.clientX - dragRef.current.startX) / zoom;
    const dy = (e.clientY - dragRef.current.startY) / zoom;
    setPan({
      x: Math.max(-280, Math.min(280, dragRef.current.origX + dx)),
      y: Math.max(-220, Math.min(220, dragRef.current.origY + dy)),
    });
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const handleResetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    onRecenter();
  };

  const visibleNodes = DEMO_ROAD_NODES.filter((n) => {
    if (n.kind === 'shelter') return showShelters;
    if (n.kind === 'hospital') return showHospitals;
    if (n.kind === 'relief') return showRecovery || showVillages;
    return showVillages;
  });

  const recoveryFeatures = features.filter((f) => f.layer === 'recovery' && showRecovery);

  const projectLatLonToSvg = (lat: number, lon: number) => {
    // Approximate projection onto the Odisha coastal demo canvas (lat 19.75..20.7, lon 85.7..87.0)
    const x = 140 + ((lon - 85.75) / 1.2) * 780;
    const y = 630 - ((lat - 19.75) / 0.9) * 530;
    return {
      x: Math.max(40, Math.min(960, x)),
      y: Math.max(40, Math.min(680, y)),
    };
  };

  return (
    <div className="space-y-3">
      {/* Demo Map Banner */}
      <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs font-semibold text-amber-900 flex items-center gap-2">
        <Info className="h-4 w-4 text-amber-700 shrink-0" aria-hidden="true" />
        <span>{t.map.demoMapBanner}</span>
      </div>

      {/* Interactive SVG Map Viewport */}
      <div className="relative h-[420px] w-full rounded-2xl border-2 border-slate-300 bg-[#DCECD8] overflow-hidden shadow-card select-none">
        <svg
          viewBox="0 0 1000 720"
          className="w-full h-full touch-none cursor-grab active:cursor-grabbing"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
        >
          <g
            transform={`translate(${500 + pan.x}, ${360 + pan.y}) scale(${zoom}) translate(-500, -360)`}
          >
            {/* Coastal Land & Bay of Bengal */}
            <rect x="-200" y="-200" width="1400" height="1120" fill="#E3F0DF" />
            <path
              d="M 180 690 Q 450 660 680 610 T 980 460 L 1150 460 L 1150 850 L 180 850 Z"
              fill="#BFE3F7"
            />
            <text x="720" y="675" fill="#1E5F8A" fontSize="18" fontWeight="700" opacity="0.75">
              Bay of Bengal (Demo)
            </text>

            {/* Rivers and Canals */}
            {showRivers && (
              <g>
                {/* Mahanadi / Devi River */}
                <path
                  d="M 520 -40 C 560 90, 620 180, 690 250 C 750 310, 820 390, 910 500"
                  fill="none"
                  stroke="#60A5FA"
                  strokeWidth="22"
                  strokeLinecap="round"
                  opacity="0.75"
                />
                {/* Kushabhadra River */}
                <path
                  d="M 380 120 C 440 240, 490 360, 505 490 C 515 560, 480 620, 465 670"
                  fill="none"
                  stroke="#38BDF8"
                  strokeWidth="15"
                  strokeLinecap="round"
                  opacity="0.75"
                />
                {/* Puri Canal */}
                <path
                  d="M 220 260 C 310 340, 380 450, 425 580"
                  fill="none"
                  stroke="#7DD3FC"
                  strokeWidth="8"
                  strokeDasharray="10 6"
                  opacity="0.8"
                />
                <text x="640" y="210" fill="#0369A1" fontSize="13" fontWeight="700">
                  Mahanadi / Devi River
                </text>
                <text x="395" y="425" fill="#0284C7" fontSize="12" fontWeight="700">
                  Kushabhadra River
                </text>
              </g>
            )}

            {/* Flood Zones */}
            {showFlood && (
              <g>
                <ellipse
                  cx="515"
                  cy="315"
                  rx="78"
                  ry="52"
                  fill="#0EA5E9"
                  fillOpacity="0.22"
                  stroke="#0284C7"
                  strokeWidth="2.5"
                  strokeDasharray="6 4"
                />
                <ellipse
                  cx="875"
                  cy="415"
                  rx="70"
                  ry="55"
                  fill="#0EA5E9"
                  fillOpacity="0.22"
                  stroke="#0284C7"
                  strokeWidth="2.5"
                  strokeDasharray="6 4"
                />
              </g>
            )}

            {/* Official Warning Zones */}
            {showWarnings && (
              <g>
                <ellipse
                  cx="590"
                  cy="545"
                  rx="115"
                  ry="72"
                  fill="#F59E0B"
                  fillOpacity="0.16"
                  stroke="#D97706"
                  strokeWidth="2.5"
                  strokeDasharray="8 5"
                />
                <ellipse
                  cx="275"
                  cy="320"
                  rx="85"
                  ry="65"
                  fill="#F59E0B"
                  fillOpacity="0.14"
                  stroke="#D97706"
                  strokeWidth="2"
                  strokeDasharray="8 5"
                />
              </g>
            )}

            {/* Roads & Bridges */}
            {showRoads &&
              DEMO_ROAD_EDGES.map((edge) => {
                const from = nodeMap.get(edge.from);
                const to = nodeMap.get(edge.to);
                if (!from || !to) return null;
                const isHighway = edge.roadType === 'highway';
                const isActive = activeEdgeSet.has(edge.id);
                const isBlockedOnPrimary = blockedPrimarySet.has(edge.id);

                return (
                  <g key={edge.id}>
                    <line
                      x1={from.x}
                      y1={from.y}
                      x2={to.x}
                      y2={to.y}
                      stroke={isHighway ? '#94A3B8' : '#CBD5E1'}
                      strokeWidth={isHighway ? 10 : 7}
                      strokeLinecap="round"
                    />
                    <line
                      x1={from.x}
                      y1={from.y}
                      x2={to.x}
                      y2={to.y}
                      stroke={isHighway ? '#FEF3C7' : '#FFFFFF'}
                      strokeWidth={isHighway ? 6 : 4}
                      strokeLinecap="round"
                    />
                    {/* Active Route Overlay */}
                    {isActive && (
                      <line
                        x1={from.x}
                        y1={from.y}
                        x2={to.x}
                        y2={to.y}
                        stroke={isBlockedOnPrimary ? '#DC2626' : '#2563EB'}
                        strokeWidth={9}
                        strokeLinecap="round"
                        strokeDasharray={isBlockedOnPrimary ? '12 8' : undefined}
                      />
                    )}
                    {/* Highlighted Obstructed Segment from Original Route */}
                    {!isActive && isBlockedOnPrimary && (
                      <line
                        x1={from.x}
                        y1={from.y}
                        x2={to.x}
                        y2={to.y}
                        stroke="#DC2626"
                        strokeWidth={8}
                        strokeLinecap="round"
                        strokeDasharray="10 6"
                      />
                    )}
                    {/* Road Name Label */}
                    <text
                      x={(from.x + to.x) / 2}
                      y={(from.y + to.y) / 2 - 8}
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight="600"
                      fill="#334155"
                    >
                      {language === 'or' ? edge.roadNameOr : edge.roadName}
                    </text>
                  </g>
                );
              })}

            {/* Bridges */}
            {showBridges &&
              DEMO_ROAD_EDGES.filter((e) => e.bridgeName).map((edge) => {
                const from = nodeMap.get(edge.from);
                const to = nodeMap.get(edge.to);
                if (!from || !to) return null;
                const mx = (from.x + to.x) / 2;
                const my = (from.y + to.y) / 2;
                return (
                  <g key={`br-${edge.id}`}>
                    <rect
                      x={mx - 18}
                      y={my - 9}
                      width="36"
                      height="18"
                      rx="4"
                      fill="#1E293B"
                      stroke="#FFFFFF"
                      strokeWidth="2"
                    />
                    <text
                      x={mx}
                      y={my + 4}
                      textAnchor="middle"
                      fontSize="9"
                      fontWeight="700"
                      fill="#FFFFFF"
                    >
                      BR
                    </text>
                  </g>
                );
              })}

            {/* Nodes: Towns, Villages, Shelters, Hospitals, Relief Centers */}
            {visibleNodes.map((node) => {
              const isStart = startNodeId === node.id && Boolean(activeRoute);
              const isEnd = endNodeId === node.id && Boolean(activeRoute);
              const fill =
                node.kind === 'shelter'
                  ? '#0D9488'
                  : node.kind === 'hospital'
                    ? '#DC2626'
                    : node.kind === 'relief'
                      ? '#4F46E5'
                      : '#0F172A';

              return (
                <g
                  key={node.id}
                  className="cursor-pointer"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedNode(node);
                    setSelectedObstacle(null);
                    setSelectedFeature(null);
                  }}
                >
                  {(isStart || isEnd) && (
                    <circle
                      cx={node.x}
                      cy={node.y}
                      r={20}
                      fill={isStart ? '#16A34A' : '#DC2626'}
                      opacity="0.25"
                    />
                  )}
                  <circle
                    cx={node.x}
                    cy={node.y}
                    r={isStart || isEnd ? 13 : 10}
                    fill={isStart ? '#16A34A' : isEnd ? '#DC2626' : fill}
                    stroke="#FFFFFF"
                    strokeWidth="2.5"
                  />
                  <text
                    x={node.x}
                    y={node.y + 22}
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight="700"
                    fill="#0F172A"
                  >
                    {language === 'or' ? node.nameOr : node.name}
                  </text>
                </g>
              );
            })}

            {/* Recovery Markers */}
            {recoveryFeatures.map((feat) => {
              const pt = projectLatLonToSvg(feat.latitude, feat.longitude);
              return (
                <g
                  key={feat.id}
                  className="cursor-pointer"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedFeature(feat);
                    setSelectedNode(null);
                    setSelectedObstacle(null);
                  }}
                >
                  <rect
                    x={pt.x - 10}
                    y={pt.y - 10}
                    width="20"
                    height="20"
                    rx="5"
                    fill="#4F46E5"
                    stroke="#FFFFFF"
                    strokeWidth="2"
                  />
                </g>
              );
            })}

            {/* Reported Hazards / Obstacles */}
            {showHazards &&
              DEMO_ROAD_OBSTACLES.map((obs) => (
                <g
                  key={obs.id}
                  className="cursor-pointer"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedObstacle(obs);
                    setSelectedNode(null);
                    setSelectedFeature(null);
                  }}
                >
                  <circle cx={obs.x} cy={obs.y} r="15" fill="#DC2626" opacity="0.22" />
                  <polygon
                    points={`${obs.x},${obs.y - 12} ${obs.x + 12},${obs.y + 10} ${obs.x - 12},${obs.y + 10}`}
                    fill={obs.severity === 'high' ? '#DC2626' : '#EA580C'}
                    stroke="#FFFFFF"
                    strokeWidth="2"
                  />
                  <text
                    x={obs.x}
                    y={obs.y + 7}
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight="900"
                    fill="#FFFFFF"
                  >
                    !
                  </text>
                </g>
              ))}

            {/* User GPS Marker */}
            {userLocation && (() => {
              const pt = projectLatLonToSvg(userLocation.latitude, userLocation.longitude);
              return (
                <g>
                  <circle cx={pt.x} cy={pt.y} r="16" fill="#2563EB" opacity="0.25" />
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r="8"
                    fill="#2563EB"
                    stroke="#FFFFFF"
                    strokeWidth="2.5"
                  />
                </g>
              );
            })()}
          </g>
        </svg>

        {/* Top-Left Controls: Layers & Legend */}
        <div className="absolute top-3 left-3 z-20 flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setShowLayers((v) => !v);
              setShowLegend(false);
            }}
            aria-expanded={showLayers}
            className="min-h-10 px-3 py-1.5 rounded-xl bg-white border border-slate-200 shadow-sm text-xs font-bold text-navy-900 inline-flex items-center gap-1.5 hover:border-royal-600"
          >
            <Layers className="h-4 w-4 text-royal-600" aria-hidden="true" />
            <span>{t.map.layersBtn}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setShowLegend((v) => !v);
              setShowLayers(false);
            }}
            aria-expanded={showLegend}
            className="min-h-10 px-3 py-1.5 rounded-xl bg-white border border-slate-200 shadow-sm text-xs font-bold text-navy-900 inline-flex items-center gap-1.5 hover:border-royal-600"
          >
            <Info className="h-4 w-4 text-teal-600" aria-hidden="true" />
            <span>{t.map.legendBtn}</span>
          </button>
        </div>

        {/* Top-Right: My Location */}
        <button
          type="button"
          onClick={handleResetView}
          aria-label={t.map.recenterBtn}
          className="absolute top-3 right-3 z-20 min-h-10 px-3 py-1.5 rounded-xl bg-white border border-slate-200 shadow-sm text-xs font-bold text-navy-900 inline-flex items-center gap-1.5 hover:border-royal-600"
        >
          <Crosshair className="h-4 w-4 text-royal-600" aria-hidden="true" />
          <span>{t.map.recenterBtn}</span>
        </button>

        {/* Bottom-Right: Zoom Controls */}
        <div className="absolute bottom-3 right-3 z-20 flex flex-col gap-1.5">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2.4, Math.round((z + 0.3) * 10) / 10))}
            aria-label={t.map.zoomInLabel}
            className="h-10 w-10 rounded-xl bg-white border border-slate-200 shadow-sm flex items-center justify-center text-navy-900 hover:border-royal-600"
          >
            <Plus className="h-5 w-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.8, Math.round((z - 0.3) * 10) / 10))}
            aria-label={t.map.zoomOutLabel}
            className="h-10 w-10 rounded-xl bg-white border border-slate-200 shadow-sm flex items-center justify-center text-navy-900 hover:border-royal-600"
          >
            <Minus className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Bottom-Left Provider Badge */}
        <span className="absolute bottom-3 left-3 z-10 text-[10px] font-bold text-amber-900 bg-amber-50/95 px-2.5 py-1 rounded-lg border border-amber-200">
          {t.map.demoIncidentBadge}
        </span>

        {/* Floating Layers Panel (All 10 Toggles + Show/Hide/Reset) */}
        {showLayers && (
          <div className="absolute inset-x-3 top-14 z-30 bg-white rounded-2xl border border-slate-200 shadow-xl p-3.5 space-y-2.5 max-h-80 overflow-y-auto">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-navy-900">{t.map.layersTitle}</h3>
              <button
                type="button"
                onClick={() => setShowLayers(false)}
                aria-label={t.map.closeLabel}
                className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={onShowAllLayers}
                className="min-h-9 px-2 py-1 rounded-lg bg-royal-50 text-royal-700 text-xs font-bold hover:bg-royal-100"
              >
                {t.map.showAllLayers}
              </button>
              <button
                type="button"
                onClick={onHideAllLayers}
                className="min-h-9 px-2 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-bold hover:bg-slate-200"
              >
                {t.map.hideAllLayers}
              </button>
              <button
                type="button"
                onClick={onResetLayers}
                className="min-h-9 px-2 py-1 rounded-lg bg-slate-100 text-navy-900 text-xs font-bold hover:bg-slate-200"
              >
                {t.map.resetLayers}
              </button>
            </div>

            <div className="space-y-1.5">
              {layers.map((layer) => {
                const isActive = activeLayers.has(layer.id);
                return (
                  <button
                    key={layer.id}
                    type="button"
                    role="switch"
                    aria-checked={isActive}
                    onClick={() => onToggleLayer(layer.id)}
                    className={[
                      'w-full min-h-10 px-3 py-1.5 rounded-xl border text-left flex items-center justify-between gap-2 transition-colors',
                      isActive
                        ? 'bg-royal-50 border-royal-600 text-navy-900'
                        : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300',
                    ].join(' ')}
                  >
                    <span className="text-xs font-semibold">{layerNames[layer.id]}</span>
                    <StatusBadge
                      label={isActive ? t.map.layerAvailable : t.map.layerOff}
                      tone={isActive ? 'info' : 'neutral'}
                    />
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Dynamic Legend Panel */}
        {showLegend && (
          <div className="absolute inset-x-3 top-14 z-30 bg-white rounded-2xl border border-slate-200 shadow-xl p-3.5 space-y-2.5 max-h-72 overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-navy-900">{t.map.legendTitle}</h3>
              <button
                type="button"
                onClick={() => setShowLegend(false)}
                aria-label={t.map.closeLabel}
                className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs font-medium text-slate-700">
              {showRoads && (
                <span className="inline-flex items-center gap-2">
                  <span className="h-1.5 w-4 rounded bg-amber-200 border border-slate-400 shrink-0" />
                  {t.map.layerRoads}
                </span>
              )}
              {showRivers && (
                <span className="inline-flex items-center gap-2">
                  <span className="h-2 w-4 rounded bg-sky-400 shrink-0" />
                  {t.map.layerRivers}
                </span>
              )}
              {showBridges && (
                <span className="inline-flex items-center gap-2">
                  <span className="px-1 rounded bg-navy-900 text-white text-[9px] font-bold">BR</span>
                  {t.map.layerBridges}
                </span>
              )}
              {showShelters && (
                <span className="inline-flex items-center gap-2">
                  <Building2 className="h-3.5 w-3.5 text-teal-600 shrink-0" />
                  {t.map.layerShelters}
                </span>
              )}
              {showHospitals && (
                <span className="inline-flex items-center gap-2">
                  <HeartPulse className="h-3.5 w-3.5 text-red-600 shrink-0" />
                  {t.map.layerHospitals}
                </span>
              )}
              {showFlood && (
                <span className="inline-flex items-center gap-2">
                  <Waves className="h-3.5 w-3.5 text-sky-600 shrink-0" />
                  {t.map.layerFlood}
                </span>
              )}
              {showWarnings && (
                <span className="inline-flex items-center gap-2">
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                  {t.map.layerWarnings}
                </span>
              )}
              {showHazards && (
                <span className="inline-flex items-center gap-2">
                  <AlertOctagon className="h-3.5 w-3.5 text-red-600 shrink-0" />
                  {t.map.layerHazards}
                </span>
              )}
              {showRecovery && (
                <span className="inline-flex items-center gap-2">
                  <Wrench className="h-3.5 w-3.5 text-indigo-600 shrink-0" />
                  {t.map.layerRecovery}
                </span>
              )}
              {showVillages && (
                <span className="inline-flex items-center gap-2">
                  <MapPin className="h-3.5 w-3.5 text-navy-900 shrink-0" />
                  {t.map.layerVillages}
                </span>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Selected Obstacle Detail Card */}
      {selectedObstacle && (
        <Card className="border-red-200 bg-red-50/40 space-y-2" padding="md">
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-1">
              <StatusBadge label={t.map.demoIncidentBadge} tone="warning" />
              <h3 className="text-base font-bold text-navy-900">
                {language === 'or' ? selectedObstacle.titleOr : selectedObstacle.title}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setSelectedObstacle(null)}
              aria-label={t.map.closeDetailsBtn}
              className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-white"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <div className="text-xs text-slate-700 space-y-1">
            <p>
              <strong>{t.map.obstacleTypeLabel}:</strong>{' '}
              {language === 'or' ? selectedObstacle.titleOr : selectedObstacle.title}
            </p>
            <p>
              <strong>{t.map.startPointLabel}:</strong>{' '}
              {language === 'or' ? selectedObstacle.locationOr : selectedObstacle.location}
            </p>
            <p>
              <strong>{t.map.obstacleSeverityLabel}:</strong> {selectedObstacle.severity.toUpperCase()} •{' '}
              {selectedObstacle.reportedAt}
            </p>
          </div>
        </Card>
      )}

      {/* Selected Map Node Detail Card */}
      {selectedNode && (
        <Card className="border-royal-200 space-y-2" padding="md">
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-1">
              <StatusBadge label={selectedNode.kind.toUpperCase()} tone="info" />
              <h3 className="text-base font-bold text-navy-900">
                {language === 'or' ? selectedNode.nameOr : selectedNode.name}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setSelectedNode(null)}
              aria-label={t.map.closeDetailsBtn}
              className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          {onSelectDestination && (
            <button
              type="button"
              onClick={() => {
                onSelectDestination(selectedNode.id);
                setSelectedNode(null);
              }}
              className="w-full min-h-10 px-3 py-2 rounded-xl bg-royal-600 text-white text-xs font-bold hover:bg-royal-700 transition-colors"
            >
              {t.map.toLabel}: {language === 'or' ? selectedNode.nameOr : selectedNode.name}
            </button>
          )}
        </Card>
      )}

      {/* Selected Recovery Feature Card */}
      {selectedFeature && (
        <Card className="border-royal-200 space-y-2" padding="md">
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-1">
              <StatusBadge label={t.map.demoDataBadge} tone="warning" />
              <h3 className="text-base font-bold text-navy-900">
                {language === 'or'
                  ? selectedFeature.titleOr || selectedFeature.title
                  : selectedFeature.title}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setSelectedFeature(null)}
              aria-label={t.map.closeDetailsBtn}
              className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <p className="text-xs text-slate-700">
            {language === 'or'
              ? selectedFeature.descriptionOr || selectedFeature.description
              : selectedFeature.description}
          </p>
        </Card>
      )}
    </div>
  );
}
