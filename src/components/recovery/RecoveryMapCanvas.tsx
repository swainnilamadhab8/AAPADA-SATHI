import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  Building2,
  Calendar,
  CheckCircle2,
  Crosshair,
  HeartPulse,
  Info,
  MapPin,
  Minus,
  Navigation,
  Plus,
  WifiOff,
  X,
} from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import {
  DEMO_ROAD_EDGES,
  DEMO_ROAD_NODES,
  type ComputedPath,
  type DemoRoadNode,
  type DemoRoadObstacle,
} from '../../services/demoRoutingEngine';
import type { RecoveryReport } from '../../services/recoveryService';
import type { UserCoordinates } from '../../services/sheltersService';
import { Button, Card, StatusBadge } from '../ui';
import {
  getRecoveryCategoryIcon,
  getRecoveryCategoryLabel,
  getRecoveryStatusMeta,
  resolveRecoveryReportText,
} from './recoveryHelpers';

export interface RecoveryMapCanvasProps {
  reports: RecoveryReport[];
  userLocation: UserCoordinates | null;
  demoNodes: DemoRoadNode[];
  demoObstacles: DemoRoadObstacle[];
  showDemoOverlay: boolean;
  activeRoute: ComputedPath | null;
  alternateRoute: ComputedPath | null;
  blockedEdgeIds: Set<string>;
  startNodeId: string;
  endNodeId: string;
  onSelectDestination: (nodeId: string) => void;
  onRecenter: () => void;
  onOpenReportDetails: (report: RecoveryReport) => void;
  hideCoordinates?: boolean;
}

const TILE_SIZE = 256;
const MIN_ZOOM = 9;
const MAX_ZOOM = 15;

function latLonToWorldPx(lat: number, lon: number, zoom: number) {
  const scale = TILE_SIZE * Math.pow(2, zoom);
  const clampedLat = Math.max(-85.0511, Math.min(85.0511, lat));
  const sinLat = Math.sin((clampedLat * Math.PI) / 180);
  const x = ((lon + 180) / 360) * scale;
  const y =
    (0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI)) * scale;
  return { x, y };
}

function worldPxToLatLon(wx: number, wy: number, zoom: number) {
  const scale = TILE_SIZE * Math.pow(2, zoom);
  const lon = (wx / scale) * 360 - 180;
  const n = Math.PI - (2 * Math.PI * wy) / scale;
  const lat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
  return { lat, lon };
}

export function RecoveryMapCanvas({
  reports,
  userLocation,
  demoNodes,
  demoObstacles,
  showDemoOverlay,
  activeRoute,
  alternateRoute,
  blockedEdgeIds,
  startNodeId,
  endNodeId,
  onSelectDestination,
  onRecenter,
  onOpenReportDetails,
  hideCoordinates = false,
}: RecoveryMapCanvasProps) {
  const { language, t } = useLanguage();
  const isOr = language === 'or';
  const containerRef = useRef<HTMLDivElement>(null);
  const [viewport, setViewport] = useState({ width: 420, height: 420 });

  // Center on coastal Odisha corridor (Bhubaneswar - Pipili - Puri - Konark)
  const [center, setCenter] = useState<{ lat: number; lon: number }>({
    lat: 20.05,
    lon: 85.92,
  });
  const [zoom, setZoom] = useState(10);
  const [tileErrors, setTileErrors] = useState(0);
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [showLegend, setShowLegend] = useState(false);

  const [selectedReport, setSelectedReport] = useState<RecoveryReport | null>(null);
  const [selectedObstacle, setSelectedObstacle] = useState<DemoRoadObstacle | null>(null);
  const [selectedNode, setSelectedNode] = useState<DemoRoadNode | null>(null);

  const dragRef = useRef<{
    startX: number;
    startY: number;
    startWorldX: number;
    startWorldY: number;
  } | null>(null);

  useEffect(() => {
    const updateSize = () => {
      if (!containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setViewport({ width: rect.width, height: rect.height });
      }
    };
    updateSize();
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  useEffect(() => {
    const handleOnline = () => {
      setIsOffline(false);
      setTileErrors(0);
    };
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Re-center when user location arrives or destination changes
  useEffect(() => {
    if (userLocation) {
      setCenter({ lat: userLocation.latitude, lon: userLocation.longitude });
    }
  }, [userLocation]);

  useEffect(() => {
    const dest = demoNodes.find((n) => n.id === endNodeId);
    const start = demoNodes.find((n) => n.id === startNodeId);
    if (dest && start) {
      setCenter({
        lat: (dest.latitude + start.latitude) / 2,
        lon: (dest.longitude + start.longitude) / 2,
      });
    }
  }, [demoNodes, endNodeId, startNodeId]);

  const mappableReports = useMemo(
    () =>
      reports.filter(
        (r): r is RecoveryReport & { latitude: number; longitude: number } =>
          typeof r.latitude === 'number' && typeof r.longitude === 'number'
      ),
    [reports]
  );

  const nodeById = useMemo(() => {
    const map = new Map<string, DemoRoadNode>();
    for (const n of DEMO_ROAD_NODES) map.set(n.id, n);
    return map;
  }, []);

  const edgeById = useMemo(() => {
    const map = new Map<string, (typeof DEMO_ROAD_EDGES)[number]>();
    for (const e of DEMO_ROAD_EDGES) map.set(e.id, e);
    return map;
  }, []);

  const centerWorld = latLonToWorldPx(center.lat, center.lon, zoom);

  const project = (lat: number, lon: number) => {
    const pt = latLonToWorldPx(lat, lon, zoom);
    return {
      x: viewport.width / 2 + (pt.x - centerWorld.x),
      y: viewport.height / 2 + (pt.y - centerWorld.y),
    };
  };

  // Compute visible OSM tiles
  const tiles = useMemo(() => {
    const maxTile = Math.pow(2, zoom);
    const minWorldX = centerWorld.x - viewport.width / 2;
    const minWorldY = centerWorld.y - viewport.height / 2;
    const maxWorldX = centerWorld.x + viewport.width / 2;
    const maxWorldY = centerWorld.y + viewport.height / 2;

    const startTileX = Math.floor(minWorldX / TILE_SIZE);
    const endTileX = Math.floor(maxWorldX / TILE_SIZE);
    const startTileY = Math.max(0, Math.floor(minWorldY / TILE_SIZE));
    const endTileY = Math.min(maxTile - 1, Math.floor(maxWorldY / TILE_SIZE));

    const list: { key: string; tx: number; ty: number; left: number; top: number; url: string }[] = [];
    for (let tx = startTileX; tx <= endTileX; tx++) {
      const wrappedX = ((tx % maxTile) + maxTile) % maxTile;
      for (let ty = startTileY; ty <= endTileY; ty++) {
        list.push({
          key: `${zoom}-${tx}-${ty}`,
          tx: wrappedX,
          ty,
          left: tx * TILE_SIZE - minWorldX,
          top: ty * TILE_SIZE - minWorldY,
          url: `https://tile.openstreetmap.org/${zoom}/${wrappedX}/${ty}.png`,
        });
      }
    }
    return list;
  }, [centerWorld.x, centerWorld.y, viewport.height, viewport.width, zoom]);

  const showOfflineFallback = isOffline || tileErrors >= 4;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      startWorldX: centerWorld.x,
      startWorldY: centerWorld.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    const nextCenter = worldPxToLatLon(
      dragRef.current.startWorldX - dx,
      dragRef.current.startWorldY - dy,
      zoom
    );
    setCenter(nextCenter);
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const handleRecenterClick = () => {
    if (userLocation) {
      setCenter({ lat: userLocation.latitude, lon: userLocation.longitude });
      setZoom(12);
    } else {
      setCenter({ lat: 20.05, lon: 85.92 });
      setZoom(10);
    }
    onRecenter();
  };

  // Helper for edge polyline screen points
  const edgeLine = (edgeId: string) => {
    const edge = edgeById.get(edgeId);
    if (!edge) return null;
    const from = nodeById.get(edge.from);
    const to = nodeById.get(edge.to);
    if (!from || !to) return null;
    const p1 = project(from.latitude, from.longitude);
    const p2 = project(to.latitude, to.longitude);
    return { p1, p2, edge };
  };

  return (
    <div className="space-y-3">
      <div
        ref={containerRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        className="relative h-[430px] sm:h-[480px] w-full rounded-2xl border-2 border-slate-200 bg-[#DCEAF7] overflow-hidden shadow-card select-none touch-none cursor-grab active:cursor-grabbing"
      >
        {/* OpenStreetMap Slippy Tiles */}
        {!showOfflineFallback ? (
          <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
            {tiles.map((tile) => (
              <img
                key={tile.key}
                src={tile.url}
                alt=""
                draggable={false}
                onError={() => setTileErrors((c) => c + 1)}
                style={{
                  position: 'absolute',
                  left: `${tile.left}px`,
                  top: `${tile.top}px`,
                  width: `${TILE_SIZE}px`,
                  height: `${TILE_SIZE}px`,
                }}
              />
            ))}
          </div>
        ) : (
          /* Offline Odisha Vector Fallback (never a blank grid) */
          <svg
            viewBox={`0 0 ${viewport.width} ${viewport.height}`}
            className="absolute inset-0 w-full h-full pointer-events-none"
            aria-hidden="true"
          >
            <rect width={viewport.width} height={viewport.height} fill="#EBF3FA" />
            {/* Bay of Bengal coastal water band (projected roughly along SE Odisha coast) */}
            {(() => {
              const p1 = project(19.72, 85.4);
              const p2 = project(19.86, 86.15);
              const p3 = project(20.65, 87.05);
              const d = `M ${p1.x} ${p1.y} Q ${p2.x} ${p2.y} ${p3.x} ${p3.y} L ${viewport.width + 200} ${viewport.height + 200} L -200 ${viewport.height + 200} Z`;
              return <path d={d} fill="#BAE6FD" opacity="0.7" />;
            })()}
            {/* Demo River Corridor (Daya / Kushabhadra) */}
            {(() => {
              const r1 = project(20.32, 85.75);
              const r2 = project(20.08, 85.94);
              const r3 = project(19.86, 86.11);
              return (
                <path
                  d={`M ${r1.x} ${r1.y} Q ${r2.x} ${r2.y} ${r3.x} ${r3.y}`}
                  stroke="#38BDF8"
                  strokeWidth="6"
                  fill="none"
                  opacity="0.75"
                />
              );
            })()}
            {/* All Demo Road Network Edges */}
            {DEMO_ROAD_EDGES.map((edge) => {
              const from = nodeById.get(edge.from);
              const to = nodeById.get(edge.to);
              if (!from || !to) return null;
              const p1 = project(from.latitude, from.longitude);
              const p2 = project(to.latitude, to.longitude);
              return (
                <line
                  key={edge.id}
                  x1={p1.x}
                  y1={p1.y}
                  x2={p2.x}
                  y2={p2.y}
                  stroke="#FFFFFF"
                  strokeWidth={edge.roadType === 'highway' ? 6 : 4}
                  strokeLinecap="round"
                />
              );
            })}
          </svg>
        )}

        {/* SVG Route & Blocked Road Segment Overlay */}
        <svg
          viewBox={`0 0 ${viewport.width} ${viewport.height}`}
          className="absolute inset-0 w-full h-full pointer-events-none z-10"
          aria-hidden="true"
        >
          {/* Alternate Route (dashed teal/indigo line) */}
          {alternateRoute &&
            alternateRoute.edgeIds.map((eid) => {
              const seg = edgeLine(eid);
              if (!seg) return null;
              return (
                <line
                  key={`alt-${eid}`}
                  x1={seg.p1.x}
                  y1={seg.p1.y}
                  x2={seg.p2.x}
                  y2={seg.p2.y}
                  stroke="#0D9488"
                  strokeWidth="5"
                  strokeDasharray="10 7"
                  strokeLinecap="round"
                  opacity="0.9"
                />
              );
            })}

          {/* Primary Suggested Demo Route (solid blue line) */}
          {activeRoute &&
            activeRoute.edgeIds.map((eid) => {
              const seg = edgeLine(eid);
              if (!seg) return null;
              const isBlocked = blockedEdgeIds.has(eid);
              return (
                <line
                  key={`pri-${eid}`}
                  x1={seg.p1.x}
                  y1={seg.p1.y}
                  x2={seg.p2.x}
                  y2={seg.p2.y}
                  stroke={isBlocked ? '#DC2626' : '#2563EB'}
                  strokeWidth="6"
                  strokeLinecap="round"
                  opacity="0.92"
                />
              );
            })}

          {/* Blocked Road Segments (red highlight) */}
          {showDemoOverlay &&
            Array.from(blockedEdgeIds).map((eid) => {
              const seg = edgeLine(eid);
              if (!seg) return null;
              return (
                <line
                  key={`blk-${eid}`}
                  x1={seg.p1.x}
                  y1={seg.p1.y}
                  x2={seg.p2.x}
                  y2={seg.p2.y}
                  stroke="#DC2626"
                  strokeWidth="6"
                  strokeDasharray="6 5"
                  strokeLinecap="round"
                />
              );
            })}
        </svg>

        {/* Top-Left: Legend + Demo/Offline Pills */}
        <div className="absolute top-3 left-3 z-20 flex flex-col items-start gap-1.5">
          <button
            type="button"
            onClick={() => setShowLegend((v) => !v)}
            aria-expanded={showLegend}
            className="min-h-10 px-3 py-1.5 rounded-xl bg-white/95 backdrop-blur border border-slate-200 shadow-sm text-xs font-bold text-navy-900 inline-flex items-center gap-1.5 hover:border-royal-600"
          >
            <Info className="h-4 w-4 text-teal-600" aria-hidden="true" />
            <span>{t.map.legendBtn}</span>
          </button>

          {showDemoOverlay && (
            <span className="px-2.5 py-1 rounded-full bg-amber-100/95 border border-amber-300 text-[10px] font-extrabold uppercase tracking-wide text-amber-950 shadow-sm">
              {isOr ? 'ଡେମୋ ତଥ୍ୟ / SIMULATED' : 'DEMO DATA / SIMULATED'}
            </span>
          )}

          {showOfflineFallback && (
            <span className="px-2.5 py-1 rounded-full bg-slate-800/90 text-white text-[10px] font-semibold inline-flex items-center gap-1 shadow-sm">
              <WifiOff className="h-3 w-3" aria-hidden="true" />
              <span>
                {isOr ? 'ଅଫଲାଇନ୍ ମାନଚିତ୍ର ମୋଡ୍' : 'Offline Vector Map Fallback'}
              </span>
            </span>
          )}
        </div>

        {/* Top-Right: My Location */}
        <button
          type="button"
          onClick={handleRecenterClick}
          aria-label={t.map.recenterBtn}
          className="absolute top-3 right-3 z-20 min-h-10 px-3 py-1.5 rounded-xl bg-white/95 backdrop-blur border border-slate-200 shadow-sm text-xs font-bold text-navy-900 inline-flex items-center gap-1.5 hover:border-royal-600"
        >
          <Crosshair className="h-4 w-4 text-royal-600" aria-hidden="true" />
          <span>{t.map.recenterBtn}</span>
        </button>

        {/* Bottom-Left: OSM Attribution */}
        {!showOfflineFallback && (
          <div className="absolute bottom-2 left-2 z-20 rounded bg-white/85 px-1.5 py-0.5 text-[10px] text-slate-600 pointer-events-none">
            © OpenStreetMap contributors
          </div>
        )}

        {/* Bottom-Right: Zoom Controls */}
        <div className="absolute bottom-3 right-3 z-20 flex flex-col gap-1.5">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(MAX_ZOOM, z + 1))}
            aria-label={t.map.zoomInLabel}
            className="h-11 w-11 rounded-xl bg-white/95 border border-slate-200 shadow-sm flex items-center justify-center text-navy-900 hover:border-royal-600"
          >
            <Plus className="h-5 w-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(MIN_ZOOM, z - 1))}
            aria-label={t.map.zoomOutLabel}
            className="h-11 w-11 rounded-xl bg-white/95 border border-slate-200 shadow-sm flex items-center justify-center text-navy-900 hover:border-royal-600"
          >
            <Minus className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* User GPS Location Marker */}
        {userLocation && (() => {
          const pt = project(userLocation.latitude, userLocation.longitude);
          if (pt.x < -20 || pt.x > viewport.width + 20 || pt.y < -20 || pt.y > viewport.height + 20) {
            return null;
          }
          return (
            <div
              style={{ left: `${pt.x}px`, top: `${pt.y}px` }}
              className="absolute -translate-x-1/2 -translate-y-1/2 z-20 pointer-events-none"
              title={t.shelters.legendUserLocation}
            >
              <span className="h-4 w-4 rounded-full bg-royal-600 border-2 border-white shadow block ring-4 ring-royal-600/30" />
            </div>
          );
        })()}

        {/* Demo Destinations / Landmarks / Shelters */}
        {showDemoOverlay &&
          demoNodes.map((node) => {
            const pt = project(node.latitude, node.longitude);
            if (pt.x < -30 || pt.x > viewport.width + 30 || pt.y < -30 || pt.y > viewport.height + 30) {
              return null;
            }
            const isDest = node.id === endNodeId;
            const isStart = node.id === startNodeId;
            const Icon =
              node.kind === 'shelter' || node.kind === 'relief'
                ? Building2
                : node.kind === 'hospital'
                  ? HeartPulse
                  : MapPin;

            return (
              <button
                key={node.id}
                type="button"
                onClick={() => {
                  setSelectedNode(node);
                  setSelectedObstacle(null);
                  setSelectedReport(null);
                }}
                style={{ left: `${pt.x}px`, top: `${pt.y}px` }}
                aria-label={isOr ? node.nameOr : node.name}
                className="absolute -translate-x-1/2 -translate-y-1/2 z-10 group flex flex-col items-center"
              >
                <span
                  className={[
                    'h-8 w-8 rounded-full border-2 border-white shadow-md flex items-center justify-center transition-transform',
                    isDest
                      ? 'bg-red-600 text-white scale-110 ring-4 ring-red-500/30'
                      : isStart
                        ? 'bg-royal-700 text-white ring-4 ring-royal-500/25'
                        : node.kind === 'shelter'
                          ? 'bg-teal-600 text-white'
                          : 'bg-navy-900 text-white',
                  ].join(' ')}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="mt-0.5 px-1.5 py-0.5 rounded bg-white/90 text-[10px] font-bold text-navy-900 shadow-sm whitespace-nowrap max-w-[110px] truncate">
                  {isOr ? node.nameOr : node.name}
                </span>
              </button>
            );
          })}

        {/* Demo Road Hazard Markers */}
        {showDemoOverlay &&
          demoObstacles.map((obs) => {
            const edge = edgeById.get(obs.edgeId);
            if (!edge) return null;
            const from = nodeById.get(edge.from);
            const to = nodeById.get(edge.to);
            if (!from || !to) return null;
            const lat = (from.latitude + to.latitude) / 2;
            const lon = (from.longitude + to.longitude) / 2;
            const pt = project(lat, lon);
            if (pt.x < -30 || pt.x > viewport.width + 30 || pt.y < -30 || pt.y > viewport.height + 30) {
              return null;
            }
            const isBlocked = obs.blocksRoute;
            return (
              <button
                key={obs.id}
                type="button"
                onClick={() => {
                  setSelectedObstacle(obs);
                  setSelectedNode(null);
                  setSelectedReport(null);
                }}
                style={{ left: `${pt.x}px`, top: `${pt.y}px` }}
                aria-label={isOr ? obs.titleOr : obs.title}
                className={[
                  'absolute -translate-x-1/2 -translate-y-1/2 z-15 h-8 w-8 rounded-full border-2 border-white shadow-md flex items-center justify-center text-white',
                  isBlocked ? 'bg-red-600' : 'bg-amber-500',
                ].join(' ')}
              >
                {isBlocked ? (
                  <AlertOctagon className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            );
          })}

        {/* Live Citizen / Verified Recovery Report Markers */}
        {mappableReports.map((report) => {
          const pt = project(report.latitude, report.longitude);
          if (pt.x < -30 || pt.x > viewport.width + 30 || pt.y < -30 || pt.y > viewport.height + 30) {
            return null;
          }
          const Icon = getRecoveryCategoryIcon(report.category);
          const colorClass =
            report.status === 'resolved'
              ? 'bg-teal-600 text-white border-white'
              : report.status === 'verified' || report.status === 'forwarded'
                ? 'bg-red-600 text-white border-white'
                : 'bg-amber-500 text-white border-white';
          const text = resolveRecoveryReportText(report, language);

          return (
            <button
              key={report.id}
              type="button"
              onClick={() => {
                setSelectedReport(report);
                setSelectedObstacle(null);
                setSelectedNode(null);
              }}
              style={{ left: `${pt.x}px`, top: `${pt.y}px` }}
              aria-label={text.title}
              className={`absolute -translate-x-1/2 -translate-y-1/2 z-15 h-9 w-9 rounded-full border-2 shadow-md flex items-center justify-center ${colorClass}`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
            </button>
          );
        })}

        {/* Legend Overlay */}
        {showLegend && (
          <div className="absolute top-14 left-3 z-30 w-64 rounded-2xl bg-white/95 backdrop-blur border border-slate-200 shadow-lg p-3 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-bold text-navy-900">{t.map.legendBtn}</span>
              <button
                type="button"
                onClick={() => setShowLegend(false)}
                aria-label={t.common.cancel}
                className="p-1 text-slate-500 hover:text-navy-900"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="space-y-1.5 text-slate-700">
              <div className="flex items-center gap-2">
                <span className="h-1.5 w-5 rounded bg-royal-600 shrink-0" />
                <span>{isOr ? 'ସୁପାରିଶ ଡେମୋ ରାସ୍ତା' : 'Suggested Demo Route'}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-1.5 w-5 border-t-2 border-dashed border-teal-600 shrink-0" />
                <span>{isOr ? 'ବିକଳ୍ପ ରାସ୍ତା' : 'Alternate Route'}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-3.5 w-3.5 rounded-full bg-red-600 shrink-0" />
                <span>{isOr ? 'ରାସ୍ତା ବନ୍ଦ / ଅବରୋଧ' : 'Road Blocked (Red)'}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-3.5 w-3.5 rounded-full bg-amber-500 shrink-0" />
                <span>{isOr ? 'ସମ୍ଭାବ୍ୟ ବିପଦ' : 'Possible Hazard (Orange)'}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-3.5 w-3.5 rounded-full bg-teal-600 shrink-0" />
                <span>{isOr ? 'ସଫା / ଆଶ୍ରୟସ୍ଥଳ' : 'Reported Clear / Shelter'}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-3.5 w-3.5 rounded-full bg-royal-600 ring-2 ring-royal-300 shrink-0" />
                <span>{t.shelters.legendUserLocation}</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Selected Demo Node Card */}
      {selectedNode && (
        <Card className="border-royal-200 space-y-2.5" padding="md">
          <div className="flex items-start justify-between gap-2">
            <div>
              <StatusBadge label="DEMO LOCATION" tone="warning" />
              <h3 className="text-base font-bold text-navy-900 mt-1">
                {isOr ? selectedNode.nameOr : selectedNode.name}
              </h3>
              {!hideCoordinates && (
                <p className="text-xs text-slate-500">
                  {selectedNode.latitude.toFixed(4)}, {selectedNode.longitude.toFixed(4)}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setSelectedNode(null)}
              className="p-1.5 text-slate-500 hover:text-navy-900"
              aria-label={t.common.cancel}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <Button
            variant="primary"
            fullWidth
            leftIcon={<Navigation className="h-4 w-4" aria-hidden="true" />}
            onClick={() => {
              onSelectDestination(selectedNode.id);
              setSelectedNode(null);
            }}
          >
            {isOr ? 'ଏଠାକୁ ଡେମୋ ରାସ୍ତା ଦେଖନ୍ତୁ' : 'Navigate Here (Demo Route)'}
          </Button>
        </Card>
      )}

      {/* Selected Demo Obstacle / Hazard Card */}
      {selectedObstacle && (
        <Card className="border-red-200 bg-red-50/40 space-y-2" padding="md">
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <StatusBadge
                  label={selectedObstacle.blocksRoute ? (isOr ? 'ରାସ୍ତା ବନ୍ଦ' : 'Road Blocked') : (isOr ? 'ସମ୍ଭାବ୍ୟ ବିପଦ' : 'Possible Hazard')}
                  tone={selectedObstacle.blocksRoute ? 'critical' : 'warning'}
                />
                <StatusBadge label="DEMO DATA / SIMULATED" tone="neutral" />
              </div>
              <h3 className="text-base font-bold text-navy-900">
                {isOr ? selectedObstacle.titleOr : selectedObstacle.title}
              </h3>
              <p className="text-xs text-slate-700">
                <strong className="text-navy-900">{isOr ? 'ସ୍ଥାନ:' : 'Location:'}</strong>{' '}
                {isOr ? selectedObstacle.locationOr : selectedObstacle.location}
              </p>
              <p className="text-xs text-slate-600 flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{selectedObstacle.reportedAt} (Simulated)</span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedObstacle(null)}
              className="p-1.5 text-slate-500 hover:text-navy-900"
              aria-label={t.common.cancel}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </Card>
      )}

      {/* Selected Live Recovery Report Card */}
      {selectedReport && (
        <Card className="border-royal-600 space-y-2.5" padding="md">
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-xs font-bold text-royal-600">
                  {getRecoveryCategoryLabel(selectedReport.category, t)}
                </span>
                <StatusBadge
                  label={getRecoveryStatusMeta(selectedReport.status, t).label}
                  tone={getRecoveryStatusMeta(selectedReport.status, t).tone}
                  icon={
                    selectedReport.status === 'resolved' ? (
                      <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                    ) : undefined
                  }
                />
              </div>
              <h3 className="text-base font-bold text-navy-900 leading-snug">
                {resolveRecoveryReportText(selectedReport, language).title}
              </h3>
              <p className="text-xs text-slate-600">
                {resolveRecoveryReportText(selectedReport, language).shortDescription}
              </p>
              <p className="text-xs text-slate-500">
                {selectedReport.locality} • {selectedReport.submittedAt}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedReport(null)}
              className="p-1.5 text-slate-500 hover:text-navy-900"
              aria-label={t.common.cancel}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <Button
            variant="primary"
            fullWidth
            onClick={() => onOpenReportDetails(selectedReport)}
          >
            {t.recovery.viewDetailsBtn}
          </Button>
        </Card>
      )}
    </div>
  );
}
