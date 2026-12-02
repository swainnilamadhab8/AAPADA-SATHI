import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  MapPin,
  Minus,
  Plus,
  RefreshCw,
  ShieldCheck,
  WifiOff,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { BackendErrorCard, BackendLoadingCard } from '../components/BackendStateView';
import { PriorityBadge } from '../components/PriorityBadge';
import { StaffLayout } from '../layouts/StaffLayout';
import {
  fetchStaffHotspots,
  formatBackendCategory,
  formatBackendStatus,
  isReportClosed,
  updateHazardMapStatus,
  type BackendStaffReportSummary,
  type StaffHotspotData,
} from '../services/staffBackendService';

const TILE_SIZE = 256;
const MIN_ZOOM = 8;
const MAX_ZOOM = 15;

function latLonToWorldPx(lat: number, lon: number, zoom: number) {
  const scale = TILE_SIZE * Math.pow(2, zoom);
  const clampedLat = Math.max(-85.0511, Math.min(85.0511, lat));
  const sinLat = Math.sin((clampedLat * Math.PI) / 180);
  return {
    x: ((lon + 180) / 360) * scale,
    y: (0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI)) * scale,
  };
}

function worldPxToLatLon(wx: number, wy: number, zoom: number) {
  const scale = TILE_SIZE * Math.pow(2, zoom);
  const lon = (wx / scale) * 360 - 180;
  const n = Math.PI - (2 * Math.PI * wy) / scale;
  const lat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
  return { lat, lon };
}

export function IncidentMapPage() {
  const navigate = useNavigate();
  const containerRef = useRef<HTMLDivElement>(null);
  const [viewport, setViewport] = useState({ width: 720, height: 460 });
  const [center, setCenter] = useState({ lat: 20.15, lon: 85.85 });
  const [zoom, setZoom] = useState(9);
  const [tileErrors, setTileErrors] = useState(0);
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  const [hotspotData, setHotspotData] = useState<StaffHotspotData | null>(null);
  const [verificationFilter, setVerificationFilter] = useState<
    'active' | 'verified' | 'pending' | 'resolved'
  >('active');
  const [selected, setSelected] = useState<BackendStaffReportSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorState, setErrorState] = useState<{ status: number; error: string } | null>(null);
  const [statusBusy, setStatusBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const dragRef = useRef<{
    startX: number;
    startY: number;
    startWorldX: number;
    startWorldY: number;
  } | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorState(null);
    const res = await fetchStaffHotspots();
    setLoading(false);
    if (!res.ok) {
      setErrorState({ status: res.status, error: res.error });
      return;
    }
    setHotspotData(res.data);
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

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
    const onOnline = () => {
      setIsOffline(false);
      setTileErrors(0);
    };
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const mappableReports = useMemo(() => {
    if (!hotspotData) return [];
    return hotspotData.mappableReports.filter((r) => {
      const closed = isReportClosed(r.status);
      const isVerified = r.status === 'verified' || r.status === 'in_progress';
      if (verificationFilter === 'active') return !closed;
      if (verificationFilter === 'verified') return isVerified;
      if (verificationFilter === 'pending') return !closed && !isVerified;
      return r.status === 'resolved';
    });
  }, [hotspotData, verificationFilter]);

  const centerWorld = latLonToWorldPx(center.lat, center.lon, zoom);
  const project = (lat: number, lon: number) => {
    const pt = latLonToWorldPx(lat, lon, zoom);
    return {
      x: viewport.width / 2 + (pt.x - centerWorld.x),
      y: viewport.height / 2 + (pt.y - centerWorld.y),
    };
  };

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

    const list: { key: string; left: number; top: number; url: string }[] = [];
    for (let tx = startTileX; tx <= endTileX; tx++) {
      const wrappedX = ((tx % maxTile) + maxTile) % maxTile;
      for (let ty = startTileY; ty <= endTileY; ty++) {
        list.push({
          key: `${zoom}-${tx}-${ty}`,
          left: tx * TILE_SIZE - minWorldX,
          top: ty * TILE_SIZE - minWorldY,
          url: `https://tile.openstreetmap.org/${zoom}/${wrappedX}/${ty}.png`,
        });
      }
    }
    return list;
  }, [centerWorld.x, centerWorld.y, viewport.height, viewport.width, zoom]);

  const showOfflineFallback = isOffline || tileErrors >= 4;

  const handleStatusUpdate = async (
    reportId: string,
    nextStatus: 'verified' | 'in_progress' | 'resolved' | 'rejected'
  ) => {
    setStatusBusy(true);
    setStatusMsg(null);
    const res = await updateHazardMapStatus(
      reportId,
      nextStatus,
      `Hazard map status updated to ${nextStatus}`
    );
    setStatusBusy(false);
    if (!res.ok) {
      setStatusMsg(res.error);
      return;
    }
    setStatusMsg(`Updated hazard status to ${formatBackendStatus(nextStatus)}.`);
    await loadData();
    setSelected((prev) => (prev && prev.id === reportId ? { ...prev, status: nextStatus } : prev));
  };

  return (
    <StaffLayout pageTitle="Hazard Map" breadcrumb="Hazard Map">
      <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
              Public Hazard &amp; Emergency Map
            </h1>
            <p className="text-sm text-slate-600">
              Displays actual report coordinates when available. Pending reports are visibly marked
              as unverified until confirmed by Staff 1.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadData()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh Map
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          {(
            [
              { id: 'active', label: 'Active (Verified + Pending)' },
              { id: 'verified', label: 'Verified Hazards Only' },
              { id: 'pending', label: 'Pending / Unverified Only' },
              { id: 'resolved', label: 'Resolved Hazards' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setVerificationFilter(tab.id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold border transition-colors ${
                verificationFilter === tab.id
                  ? 'bg-blue-700 text-white border-blue-700'
                  : 'bg-white text-slate-700 border-slate-300 hover:border-blue-400'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </section>

      {loading && <BackendLoadingCard message="Loading hazard coordinates..." />}

      {!loading && errorState && (
        <BackendErrorCard
          status={errorState.status}
          error={errorState.error}
          onRetry={() => void loadData()}
        />
      )}

      {!loading && !errorState && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Interactive Map Canvas */}
          <div className="lg:col-span-8 space-y-3">
            <div
              ref={containerRef}
              onPointerDown={(e) => {
                if ((e.target as HTMLElement).closest('button')) return;
                dragRef.current = {
                  startX: e.clientX,
                  startY: e.clientY,
                  startWorldX: centerWorld.x,
                  startWorldY: centerWorld.y,
                };
              }}
              onPointerMove={(e) => {
                if (!dragRef.current) return;
                const dx = e.clientX - dragRef.current.startX;
                const dy = e.clientY - dragRef.current.startY;
                setCenter(
                  worldPxToLatLon(
                    dragRef.current.startWorldX - dx,
                    dragRef.current.startWorldY - dy,
                    zoom
                  )
                );
              }}
              onPointerUp={() => {
                dragRef.current = null;
              }}
              onPointerLeave={() => {
                dragRef.current = null;
              }}
              className="relative h-[440px] w-full rounded-2xl border border-slate-200 bg-[#DCEAF7] overflow-hidden select-none touch-none cursor-grab active:cursor-grabbing"
            >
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
                <div className="absolute inset-0 bg-[#EBF3FA] flex items-center justify-center pointer-events-none">
                  <div className="rounded-xl bg-slate-800/90 text-white px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5">
                    <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Offline Fallback — Map tiles unavailable</span>
                  </div>
                </div>
              )}

              {/* Map Legend */}
              <div className="absolute top-3 left-3 z-20 rounded-xl bg-white/95 border border-slate-200 p-2.5 text-[11px] space-y-1 shadow-sm">
                <p className="font-bold text-slate-900">Hazard Legend</p>
                <div className="flex items-center gap-1.5">
                  <span className="h-3 w-3 rounded-full bg-red-600 inline-block" />
                  <span>Verified Active Hazard</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="h-3 w-3 rounded-full bg-amber-500 ring-2 ring-amber-200 inline-block" />
                  <span>Pending / Unverified Report</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="h-3 w-3 rounded-full bg-emerald-600 inline-block" />
                  <span>Resolved Hazard</span>
                </div>
              </div>

              {/* Zoom Controls */}
              <div className="absolute bottom-3 right-3 z-20 flex flex-col gap-1.5">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(MAX_ZOOM, z + 1))}
                  aria-label="Zoom in"
                  className="h-10 w-10 rounded-xl bg-white/95 border border-slate-200 shadow-sm flex items-center justify-center text-slate-900 hover:border-blue-600"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(MIN_ZOOM, z - 1))}
                  aria-label="Zoom out"
                  className="h-10 w-10 rounded-xl bg-white/95 border border-slate-200 shadow-sm flex items-center justify-center text-slate-900 hover:border-blue-600"
                >
                  <Minus className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              {!showOfflineFallback && (
                <div className="absolute bottom-2 left-2 z-20 rounded bg-white/85 px-1.5 py-0.5 text-[10px] text-slate-600 pointer-events-none">
                  © OpenStreetMap contributors
                </div>
              )}

              {/* Actual Coordinate Markers */}
              {mappableReports.map((r) => {
                if (typeof r.latitude !== 'number' || typeof r.longitude !== 'number') return null;
                const pt = project(r.latitude, r.longitude);
                if (pt.x < -30 || pt.x > viewport.width + 30 || pt.y < -30 || pt.y > viewport.height + 30) {
                  return null;
                }
                const isVerified = r.status === 'verified' || r.status === 'in_progress';
                const isResolved = r.status === 'resolved';
                const markerClass = isResolved
                  ? 'bg-emerald-600 text-white border-white'
                  : isVerified
                    ? 'bg-red-600 text-white border-white'
                    : 'bg-amber-500 text-white border-white ring-4 ring-amber-400/35';

                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      setSelected(r);
                      setStatusMsg(null);
                    }}
                    style={{ left: `${pt.x}px`, top: `${pt.y}px` }}
                    aria-label={`${r.title} (${isVerified ? 'Verified' : 'Unverified'})`}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 z-10 h-9 w-9 rounded-full border-2 shadow-md flex items-center justify-center ${markerClass}`}
                  >
                    {isResolved ? (
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    ) : isVerified ? (
                      <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                );
              })}
            </div>

            {mappableReports.length === 0 && (
              <p className="text-xs text-slate-600 bg-white rounded-xl border border-slate-200 p-3">
                No guest reports with valid GPS coordinates match the current filter. Reports without
                GPS coordinates remain visible in Guest Reports.
              </p>
            )}
          </div>

          {/* Selected Hazard Inspector */}
          <div className="lg:col-span-4 space-y-3">
            {selected ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <PriorityBadge priority={selected.effectivePriority} />
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      selected.status === 'verified' || selected.status === 'in_progress'
                        ? 'bg-red-100 text-red-900'
                        : selected.status === 'resolved'
                          ? 'bg-emerald-100 text-emerald-900'
                          : 'bg-amber-100 text-amber-900'
                    }`}
                  >
                    {selected.status === 'verified' || selected.status === 'in_progress'
                      ? 'Verified Hazard'
                      : selected.status === 'resolved'
                        ? 'Resolved'
                        : 'Pending / Unverified'}
                  </span>
                </div>

                {selected.isDemoData && (
                  <span className="inline-block rounded bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                    DEMO / SIMULATED RECORD
                  </span>
                )}

                <h2 className="text-base font-extrabold text-slate-900">{selected.title}</h2>
                <p className="text-xs text-slate-600">
                  <strong>Category:</strong>{' '}
                  {formatBackendCategory(selected.damageCategory || selected.category)}
                </p>
                <p className="text-xs text-slate-600 flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-blue-600 shrink-0" aria-hidden="true" />
                  <span>
                    {selected.locationLabel || 'Odisha'} (
                    {selected.latitude?.toFixed(4)}, {selected.longitude?.toFixed(4)})
                  </span>
                </p>

                {statusMsg && (
                  <p className="rounded-xl bg-blue-50 border border-blue-200 px-3 py-2 text-xs font-semibold text-blue-900">
                    {statusMsg}
                  </p>
                )}

                <div className="space-y-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    disabled={statusBusy}
                    onClick={() => void handleStatusUpdate(selected.id, 'verified')}
                    className="w-full rounded-xl bg-blue-700 px-3 py-2 text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-60"
                  >
                    Verify Hazard on Map
                  </button>
                  <button
                    type="button"
                    disabled={statusBusy}
                    onClick={() => void handleStatusUpdate(selected.id, 'resolved')}
                    className="w-full rounded-xl bg-emerald-700 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-60"
                  >
                    Mark Hazard Resolved
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate(`/demo-staff/reports/${encodeURIComponent(selected.id)}`)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50"
                  >
                    Open Full Report
                  </button>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-600">
                Select any marker on the Hazard Map to inspect its linked report and update its
                verified hazard status.
              </div>
            )}
          </div>
        </div>
      )}
    </StaffLayout>
  );
}
