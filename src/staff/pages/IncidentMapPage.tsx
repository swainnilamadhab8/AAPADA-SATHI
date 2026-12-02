import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  MapPin,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { RecoveryMapCanvas } from '../../components/recovery';
import { LanguageProvider } from '../../i18n/LanguageContext';
import {
  DEMO_ROAD_NODES,
  DEMO_ROAD_OBSTACLES,
  calculateDemoRoute,
} from '../../services/demoRoutingEngine';
import type { RecoveryCategory, RecoveryReport, RecoveryStatus } from '../../services/recoveryService';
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

const EMERGENCY_CATEGORIES: { value: string; label: string }[] = [
  { value: 'trapped_rescue', label: 'Trapped Person / Rescue' },
  { value: 'road_blocked', label: 'Fallen Tree / Blocked Road' },
  { value: 'electric_hazard', label: 'Fallen Electric Pole' },
  { value: 'fire_hazard', label: 'Fire / Gas Hazard' },
  { value: 'medical_emergency', label: 'Medical Emergency' },
  { value: 'flood_water', label: 'Flood' },
  { value: 'lightning_storm', label: 'Lightning / Storm' },
  { value: 'other_urgent', label: 'Other Emergency' },
];

function toRecoveryCategory(raw?: string | null): RecoveryCategory {
  const c = String(raw || '').toLowerCase();
  if (
    c === 'trapped_rescue' ||
    c === 'road_blocked' ||
    c === 'electric_hazard' ||
    c === 'fire_hazard' ||
    c === 'medical_emergency' ||
    c === 'flood_water' ||
    c === 'lightning_storm' ||
    c === 'other_urgent' ||
    c === 'tree' ||
    c === 'electric_pole' ||
    c === 'road' ||
    c === 'flooding'
  ) {
    return c;
  }
  return 'other_urgent';
}

function toRecoveryStatus(status: string): RecoveryStatus {
  const s = String(status || '').toLowerCase();
  if (s === 'verified') return 'verified';
  if (s === 'resolved' || s === 'closed') return 'resolved';
  if (s === 'in_progress') return 'under_review';
  if (s === 'forwarded' || s === 'referred_to_authority') return 'forwarded';
  if (s === 'rejected') return 'unable_to_verify';
  return 'submitted';
}

function toRecoveryReport(r: BackendStaffReportSummary): RecoveryReport {
  const recStatus = toRecoveryStatus(r.status);
  return {
    id: r.id,
    referenceId: r.referenceId || r.id,
    category: toRecoveryCategory(r.emergencyType || r.damageCategory || r.category),
    title: r.title,
    shortDescription: r.description || 'Guest emergency report.',
    locality: r.locationLabel || r.district || 'Odisha',
    latitude: typeof r.latitude === 'number' ? r.latitude : undefined,
    longitude: typeof r.longitude === 'number' ? r.longitude : undefined,
    submittedAt: r.submittedAt,
    status: recStatus,
    verificationTier:
      recStatus === 'resolved'
        ? 'resolved_confirmed'
        : recStatus === 'verified'
          ? 'platform_verified'
          : recStatus === 'under_review'
            ? 'under_verification'
            : 'citizen_submitted',
  };
}

export function IncidentMapPage() {
  const navigate = useNavigate();

  const [hotspotData, setHotspotData] = useState<StaffHotspotData | null>(null);
  const [verificationFilter, setVerificationFilter] = useState<
    'active' | 'pending' | 'verified' | 'resolved'
  >('active');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [selected, setSelected] = useState<BackendStaffReportSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorState, setErrorState] = useState<{ status: number; error: string } | null>(null);
  const [statusBusy, setStatusBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [startNodeId] = useState('bhubaneswar');
  const [endNodeId, setEndNodeId] = useState('shelter-konark');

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

  const counts = useMemo(() => {
    const all = hotspotData?.mappableReports || [];
    const pending = all.filter((r) => !isReportClosed(r.status) && r.status !== 'verified' && r.status !== 'in_progress').length;
    const verified = all.filter((r) => r.status === 'verified' || r.status === 'in_progress').length;
    const resolved = all.filter((r) => r.status === 'resolved').length;
    const active = all.filter((r) => !isReportClosed(r.status)).length;
    return { active, pending, verified, resolved };
  }, [hotspotData]);

  const mappableReports = useMemo(() => {
    if (!hotspotData) return [];
    return hotspotData.mappableReports.filter((r) => {
      const closed = isReportClosed(r.status);
      const isVerified = r.status === 'verified' || r.status === 'in_progress';
      if (verificationFilter === 'active' && closed) return false;
      if (verificationFilter === 'verified' && !isVerified) return false;
      if (verificationFilter === 'pending' && (closed || isVerified)) return false;
      if (verificationFilter === 'resolved' && r.status !== 'resolved') return false;

      if (categoryFilter !== 'all') {
        const cat = String(r.emergencyType || r.damageCategory || r.category || '').toLowerCase();
        if (cat !== categoryFilter) return false;
      }
      return true;
    });
  }, [hotspotData, verificationFilter, categoryFilter]);

  const recoveryMapReports = useMemo(
    () => mappableReports.map(toRecoveryReport),
    [mappableReports]
  );

  const demoRoute = useMemo(
    () => calculateDemoRoute(startNodeId, endNodeId, 'en'),
    [startNodeId, endNodeId]
  );

  const blockedEdgeIds = useMemo(() => {
    const set = new Set<string>();
    for (const obs of DEMO_ROAD_OBSTACLES) {
      if (obs.blocksRoute) set.add(obs.edgeId);
    }
    return set;
  }, []);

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
    setStatusMsg(`Updated hazard status to ${formatBackendStatus(nextStatus)} (synced with Citizen Recovery Map).`);
    await loadData();
    setSelected((prev) => (prev && prev.id === reportId ? { ...prev, status: nextStatus } : prev));
  };

  return (
    <StaffLayout pageTitle="Hazard Map" breadcrumb="Hazard Map">
      <div className="space-y-4">
        <div className="staff-card p-4 flex items-center justify-between gap-3 flex-wrap">
          <div className="space-y-1">
            <h2 className="text-sm font-bold text-slate-900">
              Live Guest Hazard Map (Shared Citizen Demo Map)
            </h2>
            <p className="text-xs text-slate-600">
              Reuses the exact Citizen Recovery Map geography &amp; demo corridor overlays alongside live Guest emergency report coordinates. Verified &amp; resolved hazards sync to the Citizen Recovery Map.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadData()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh Map</span>
          </button>
        </div>

        {/* Filter Bar */}
        <div className="staff-card p-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'active', label: `All Active (${counts.active})` },
                { id: 'pending', label: `Pending Review (${counts.pending})` },
                { id: 'verified', label: `Verified Hazards (${counts.verified})` },
                { id: 'resolved', label: `Resolved (${counts.resolved})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setVerificationFilter(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  verificationFilter === tab.id
                    ? 'bg-blue-700 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="hazard-cat-filter" className="text-xs font-semibold text-slate-600">
              Category:
            </label>
            <select
              id="hazard-cat-filter"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs text-slate-800 focus:outline-none focus:border-blue-600"
            >
              <option value="all">All 8 Emergency Categories</option>
              {EMERGENCY_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loading && !hotspotData ? (
          <BackendLoadingCard message="Loading hazard map and guest reports..." />
        ) : errorState ? (
          <BackendErrorCard
            status={errorState.status}
            error={errorState.error}
            onRetry={() => void loadData()}
          />
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
            {/* Reused Citizen RecoveryMapCanvas */}
            <div className="xl:col-span-8 staff-card p-3 space-y-2">
              <LanguageProvider>
                <RecoveryMapCanvas
                  reports={recoveryMapReports}
                  userLocation={null}
                  demoNodes={DEMO_ROAD_NODES}
                  demoObstacles={DEMO_ROAD_OBSTACLES}
                  showDemoOverlay={true}
                  activeRoute={demoRoute?.primaryRoute ?? demoRoute?.alternativeRoute ?? null}
                  alternateRoute={demoRoute?.alternativeRoute ?? null}
                  blockedEdgeIds={blockedEdgeIds}
                  startNodeId={startNodeId}
                  endNodeId={endNodeId}
                  onSelectDestination={(nodeId) => setEndNodeId(nodeId)}
                  onRecenter={() => undefined}
                  onOpenReportDetails={(rec) => {
                    const match = mappableReports.find((r) => r.id === rec.id);
                    if (match) {
                      setSelected(match);
                      setStatusMsg(null);
                    }
                  }}
                />
              </LanguageProvider>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 px-1">
                <span>
                  Amber markers = Pending review • Red markers = Verified hazards • Teal markers = Resolved
                </span>
                <span>
                  {hotspotData && hotspotData.areas.reduce((sum, a) => sum + a.totalReports, 0) > hotspotData.mappableReports.length
                    ? `${hotspotData.areas.reduce((sum, a) => sum + a.totalReports, 0) - hotspotData.mappableReports.length} guest report(s) have no GPS coordinates`
                    : 'All visible guest reports have verified GPS coordinates'}
                </span>
              </div>
            </div>

            {/* Staff Hazard Management Sidebar */}
            <div className="xl:col-span-4 space-y-4">
              {selected ? (
                <div className="staff-card p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-mono text-slate-500">{selected.referenceId}</p>
                      <h3 className="text-sm font-bold text-slate-900">{selected.title}</h3>
                    </div>
                    <PriorityBadge priority={selected.effectivePriority || 'normal'} />
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-800 border border-blue-200 font-semibold">
                      {formatBackendCategory(
                        selected.emergencyType || selected.damageCategory || selected.category
                      )}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-800 border border-slate-200 font-semibold">
                      {formatBackendStatus(selected.status)}
                    </span>
                  </div>

                  {selected.description && (
                    <p className="text-xs text-slate-700 leading-relaxed">{selected.description}</p>
                  )}

                  <div className="rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-xs text-slate-700 space-y-1">
                    <div className="flex items-center gap-1.5 font-semibold">
                      <MapPin className="h-3.5 w-3.5 text-blue-700" />
                      <span>{selected.locationLabel || 'Odisha'}</span>
                    </div>
                    <p className="font-mono text-[11px] text-slate-500">
                      {typeof selected.latitude === 'number' && typeof selected.longitude === 'number'
                        ? `GPS: ${selected.latitude.toFixed(5)}, ${selected.longitude.toFixed(5)}`
                        : 'GPS coordinates unavailable'}
                    </p>
                  </div>

                  {statusMsg && (
                    <div className="rounded-lg bg-blue-50 border border-blue-200 px-3 py-2 text-xs text-blue-900">
                      {statusMsg}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={statusBusy}
                      onClick={() => void handleStatusUpdate(selected.id, 'verified')}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold disabled:opacity-50"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      <span>Verify Hazard</span>
                    </button>
                    <button
                      type="button"
                      disabled={statusBusy}
                      onClick={() => void handleStatusUpdate(selected.id, 'resolved')}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Mark Resolved</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => navigate(`/demo-staff/reports/${encodeURIComponent(selected.id)}`)}
                    className="w-full px-3 py-2 rounded-lg border border-blue-700 text-blue-800 hover:bg-blue-50 text-xs font-semibold"
                  >
                    Open Full Report Details
                  </button>
                </div>
              ) : (
                <div className="staff-card p-4 text-xs text-slate-600 flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
                  <span>
                    Click any marker on the map or select a report below to inspect GPS coordinates and verify or resolve the hazard.
                  </span>
                </div>
              )}

              {/* Mappable Reports List */}
              <div className="staff-card p-4 space-y-2.5 max-h-[380px] overflow-y-auto">
                <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Mappable Guest Reports ({mappableReports.length})
                </h3>
                {mappableReports.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No guest emergency reports with GPS coordinates match the current filter.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {mappableReports.map((r) => {
                      const isSel = selected?.id === r.id;
                      const isVerified = r.status === 'verified' || r.status === 'in_progress';
                      return (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => {
                            setSelected(r);
                            setStatusMsg(null);
                          }}
                          className={`w-full text-left rounded-lg border p-2.5 transition-colors space-y-1 ${
                            isSel
                              ? 'border-blue-600 bg-blue-50/70'
                              : 'border-slate-200 bg-white hover:border-blue-400'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-mono text-slate-500">
                              {r.referenceId}
                            </span>
                            <span
                              className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                                r.status === 'resolved'
                                  ? 'bg-teal-100 text-teal-800'
                                  : isVerified
                                    ? 'bg-red-100 text-red-800'
                                    : 'bg-amber-100 text-amber-900'
                              }`}
                            >
                              {formatBackendStatus(r.status)}
                            </span>
                          </div>
                          <p className="text-xs font-bold text-slate-900 truncate">{r.title}</p>
                          <p className="text-[11px] text-slate-600">
                            {formatBackendCategory(r.emergencyType || r.damageCategory || r.category)} •{' '}
                            {r.locationLabel || 'Odisha'}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </StaffLayout>
  );
}
