import { useCallback, useEffect, useMemo, useState } from 'react';
import { Flame, Layers, MapPin } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { BackendErrorCard, BackendLoadingCard } from '../components/BackendStateView';
import { PRIORITY_META, PriorityBadge } from '../components/PriorityBadge';
import { StaffLayout } from '../layouts/StaffLayout';
import {
  fetchStaffHotspots,
  formatBackendCategory,
  isReportClosed,
  type StaffHotspotData,
} from '../services/staffBackendService';
import type { StaffPriorityLevel } from '../types/staff';

const MIN_LAT = 17.75;
const MAX_LAT = 22.6;
const MIN_LNG = 81.35;
const MAX_LNG = 87.55;

function projectOdisha(lat: number, lng: number) {
  const x = ((lng - MIN_LNG) / (MAX_LNG - MIN_LNG)) * 90 + 5;
  const y = (1 - (lat - MIN_LAT) / (MAX_LAT - MIN_LAT)) * 84 + 8;
  return {
    x: Math.max(4, Math.min(96, x)),
    y: Math.max(6, Math.min(94, y)),
  };
}

const PIN_COLOR: Record<StaffPriorityLevel, string> = {
  critical: '#dc2626',
  high: '#f97316',
  medium: '#eab308',
  normal: '#16a34a',
};

interface MapMarkerItem {
  kind: 'cluster' | 'report';
  id: string;
  title: string;
  locationLabel: string;
  district?: string | null;
  category: string;
  damageCategory?: string | null;
  priority: StaffPriorityLevel;
  reportCount: number;
  pendingCount: number;
  latestAt: string;
  latitude: number;
  longitude: number;
  summary: string;
  detailRoute: string;
}

export function IncidentMapPage() {
  const navigate = useNavigate();
  const [hotspotData, setHotspotData] = useState<StaffHotspotData | null>(null);
  const [priorityFilter, setPriorityFilter] = useState<'all' | StaffPriorityLevel>('all');
  const [scopeFilter, setScopeFilter] = useState<
    'all' | 'unresolved' | 'recent' | 'clustered' | 'individual'
  >('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [districtFilter, setDistrictFilter] = useState<string>('all');
  const [selected, setSelected] = useState<MapMarkerItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorState, setErrorState] = useState<{ status: number; error: string } | null>(null);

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

  const allMarkers = useMemo<MapMarkerItem[]>(() => {
    if (!hotspotData) return [];
    const clusteredReportIds = new Set<string>();
    const items: MapMarkerItem[] = [];

    for (const cl of hotspotData.clusters) {
      for (const rid of cl.reportIds) clusteredReportIds.add(rid);
      if (typeof cl.latitude === 'number' && typeof cl.longitude === 'number') {
        items.push({
          kind: 'cluster',
          id: cl.clusterId,
          title: cl.title,
          locationLabel: cl.locationLabel,
          district: cl.district,
          category: cl.category,
          damageCategory: cl.damageCategory,
          priority: cl.highestPriority,
          reportCount: cl.reportCount,
          pendingCount: cl.pendingCount ?? 0,
          latestAt: cl.latestSubmittedAt,
          latitude: cl.latitude,
          longitude: cl.longitude,
          summary: cl.summary,
          detailRoute: `/demo-staff/clusters/${encodeURIComponent(cl.clusterId)}`,
        });
      }
    }

    for (const r of hotspotData.mappableReports) {
      if (clusteredReportIds.has(r.id)) continue;
      items.push({
        kind: 'report',
        id: r.id,
        title: r.title,
        locationLabel: r.locationLabel || 'Odisha',
        district: r.district,
        category: r.category,
        damageCategory: r.damageCategory,
        priority: r.effectivePriority || 'normal',
        reportCount: 1,
        pendingCount: isReportClosed(r.status) ? 0 : 1,
        latestAt: r.submittedAt,
        latitude: r.latitude as number,
        longitude: r.longitude as number,
        summary: r.aiPriority?.reason || r.aiPriority?.explanation || r.description || '',
        detailRoute: `/demo-staff/reports/${encodeURIComponent(r.id)}`,
      });
    }

    return items;
  }, [hotspotData]);

  const districts = useMemo(() => {
    const set = new Set<string>();
    for (const m of allMarkers) {
      if (m.district) set.add(m.district);
    }
    return Array.from(set).sort();
  }, [allMarkers]);

  const filteredMarkers = useMemo(() => {
    const nowMs = Date.now();
    return allMarkers.filter((m) => {
      if (priorityFilter !== 'all' && m.priority !== priorityFilter) return false;
      if (scopeFilter === 'unresolved' && m.pendingCount === 0) return false;
      if (scopeFilter === 'clustered' && m.kind !== 'cluster') return false;
      if (scopeFilter === 'individual' && m.kind !== 'report') return false;
      if (
        scopeFilter === 'recent' &&
        nowMs - new Date(m.latestAt).getTime() > 24 * 60 * 60 * 1000
      ) {
        return false;
      }
      if (categoryFilter !== 'all' && m.category !== categoryFilter) return false;
      if (districtFilter !== 'all' && m.district !== districtFilter) return false;
      return true;
    });
  }, [allMarkers, categoryFilter, districtFilter, priorityFilter, scopeFilter]);

  useEffect(() => {
    if (
      filteredMarkers.length > 0 &&
      (!selected || !filteredMarkers.some((m) => m.id === selected.id))
    ) {
      setSelected(filteredMarkers[0]);
    }
  }, [filteredMarkers, selected]);

  return (
    <StaffLayout pageTitle="Disaster Hotspot Map" breadcrumb="Incident Map">
      <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
              Disaster Hotspot &amp; Incident Map
            </h1>
            <p className="text-xs font-bold text-amber-800 mt-0.5">
              Citizen Report Hotspots — based on submitted reports, not confirmed disaster severity.
            </p>
          </div>
          <span className="rounded-full bg-blue-50 border border-blue-200 px-3 py-1 text-xs font-bold text-blue-900">
            {filteredMarkers.length} markers on map
          </span>
        </div>

        {/* Priority & Scope Filters */}
        <div className="flex flex-wrap items-center gap-2">
          {(['all', 'critical', 'high', 'medium', 'normal'] as const).map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => setPriorityFilter(lvl)}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold border ${
                priorityFilter === lvl
                  ? 'bg-blue-700 text-white border-blue-700'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {lvl === 'all' ? 'All Incidents' : PRIORITY_META[lvl].label}
            </button>
          ))}

          {(
            [
              { id: 'all', label: 'All Types' },
              { id: 'unresolved', label: 'Unresolved' },
              { id: 'recent', label: 'Recently Reported (24h)' },
              { id: 'clustered', label: 'Clustered Incidents' },
              { id: 'individual', label: 'Individual Reports' },
            ] as const
          ).map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setScopeFilter(s.id)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold border ${
                scopeFilter === s.id
                  ? 'bg-indigo-700 text-white border-indigo-700'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by damage category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800"
          >
            <option value="all">All Categories</option>
            <option value="emergency">Emergency</option>
            <option value="damage">Damage Report</option>
            <option value="shelter_complaint">Shelter Complaint</option>
          </select>

          {districts.length > 0 && (
            <select
              aria-label="Filter by district"
              value={districtFilter}
              onChange={(e) => setDistrictFilter(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800"
            >
              <option value="all">All Districts</option>
              {districts.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          )}
        </div>
      </section>

      {loading && <BackendLoadingCard message="Loading disaster hotspot map..." />}

      {!loading && errorState && (
        <BackendErrorCard
          status={errorState.status}
          error={errorState.error}
          onRetry={() => void loadData()}
        />
      )}

      {!loading && !errorState && hotspotData && (
        <>
          {/* Hotspot Analysis Strip (Real Data) */}
          <section className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2">
              <p className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <Flame className="h-4 w-4 text-orange-600" aria-hidden="true" />
                High Concentration Areas
              </p>
              {hotspotData.areas.length === 0 ? (
                <p className="text-xs text-slate-500">No area data yet.</p>
              ) : (
                <ul className="space-y-1 text-xs">
                  {hotspotData.areas.slice(0, 3).map((a) => (
                    <li key={a.area} className="flex justify-between gap-2 text-slate-800">
                      <span className="font-semibold truncate">{a.area}</span>
                      <span className="text-slate-600 shrink-0">
                        {a.totalReports} reports ({a.unresolvedCount} open)
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2">
              <p className="text-xs font-bold text-slate-700">Frequent Damage Categories</p>
              {hotspotData.topCategories.length === 0 ? (
                <p className="text-xs text-slate-500">No categories yet.</p>
              ) : (
                <ul className="space-y-1 text-xs">
                  {hotspotData.topCategories.slice(0, 3).map((c) => (
                    <li key={c.category} className="flex justify-between gap-2 text-slate-800">
                      <span className="font-semibold capitalize">{c.category}</span>
                      <span className="text-slate-600">{c.count}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2">
              <p className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <Layers className="h-4 w-4 text-indigo-600" aria-hidden="true" />
                Active Incident Clusters
              </p>
              {hotspotData.increasingClusters.length === 0 ? (
                <p className="text-xs text-slate-500">No multi-report clusters active.</p>
              ) : (
                <ul className="space-y-1 text-xs">
                  {hotspotData.increasingClusters.slice(0, 3).map((cl) => (
                    <li key={cl.clusterId} className="flex justify-between gap-2 text-slate-800">
                      <span className="font-semibold truncate">{cl.locationLabel}</span>
                      <span className="text-indigo-800 font-bold shrink-0">
                        {cl.reportCount} reports
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-8 rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
              <div className="relative w-full h-80 sm:h-96 rounded-xl bg-gradient-to-br from-sky-50 via-blue-50/50 to-emerald-50/40 border border-slate-200 overflow-hidden">
                <svg
                  viewBox="0 0 100 100"
                  className="w-full h-full"
                  role="img"
                  aria-label="Odisha citizen report concentration map"
                >
                  <defs>
                    <pattern id="odisha-grid" width="10" height="10" patternUnits="userSpaceOnUse">
                      <path d="M 10 0 L 0 0 0 10" fill="none" stroke="#cbd5e1" strokeWidth="0.25" />
                    </pattern>
                  </defs>
                  <rect width="100" height="100" fill="url(#odisha-grid)" />
                  <text x="5" y="96" fontSize="2.6" fill="#64748b" fontWeight="600">
                    Citizen Report Concentration (17.75°N–22.60°N, 81.35°E–87.55°E)
                  </text>

                  {filteredMarkers.map((m) => {
                    const pt = projectOdisha(m.latitude, m.longitude);
                    const isSelected = selected?.id === m.id;
                    return (
                      <g
                        key={m.id}
                        onClick={() => setSelected(m)}
                        className="cursor-pointer"
                      >
                        {m.reportCount > 1 && (
                          <circle
                            cx={pt.x}
                            cy={pt.y}
                            r={Math.min(9, 4 + m.reportCount * 0.7)}
                            fill={PIN_COLOR[m.priority]}
                            fillOpacity="0.18"
                          />
                        )}
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r={isSelected ? 3.3 : m.kind === 'cluster' ? 2.8 : 2.1}
                          fill={PIN_COLOR[m.priority]}
                          stroke="#ffffff"
                          strokeWidth={isSelected ? 0.9 : 0.6}
                        />
                        {m.reportCount > 1 && (
                          <text
                            x={pt.x + 2.8}
                            y={pt.y - 1.6}
                            fontSize="2.7"
                            fill="#0f172a"
                            fontWeight="800"
                          >
                            {m.reportCount}
                          </text>
                        )}
                      </g>
                    );
                  })}
                </svg>

                {filteredMarkers.length === 0 && (
                  <div className="absolute inset-0 flex items-center justify-center bg-white/75 p-4 text-center">
                    <p className="text-sm font-semibold text-slate-700">
                      No mapped reports with valid coordinates match this filter. Reports without GPS remain in the Priority Queue.
                    </p>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-slate-700 pt-1">
                {(['critical', 'high', 'medium', 'normal'] as StaffPriorityLevel[]).map((lvl) => (
                  <span key={lvl} className="inline-flex items-center gap-1.5">
                    <span className={`h-2.5 w-2.5 rounded-full ${PRIORITY_META[lvl].dot}`} />
                    {PRIORITY_META[lvl].label}
                  </span>
                ))}
                <span className="inline-flex items-center gap-1 text-indigo-800 ml-auto">
                  <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                  Shaded halo = clustered report concentration
                </span>
              </div>
            </div>

            <aside className="lg:col-span-4 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-3">
              <h2 className="text-base font-extrabold text-slate-900">Selected Incident</h2>
              {!selected ? (
                <p className="text-sm text-slate-600">
                  Click any marker on the map to inspect its summary.
                </p>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <PriorityBadge priority={selected.priority} />
                    <span className="rounded-full bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 text-xs font-bold text-indigo-900">
                      {selected.reportCount}{' '}
                      {selected.reportCount === 1 ? 'report' : 'related reports'}
                    </span>
                  </div>
                  <p className="text-base font-bold text-slate-900">{selected.title}</p>
                  <p className="text-xs font-semibold text-blue-800">
                    {formatBackendCategory(selected.category)} • {selected.pendingCount} pending
                  </p>
                  {selected.summary && (
                    <p className="text-sm text-slate-700 leading-relaxed">{selected.summary}</p>
                  )}
                  <p className="text-xs text-slate-600 inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
                    {selected.locationLabel} ({selected.latitude.toFixed(4)},{' '}
                    {selected.longitude.toFixed(4)})
                  </p>
                  <button
                    type="button"
                    onClick={() => navigate(selected.detailRoute)}
                    className="w-full rounded-xl bg-blue-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-blue-800"
                  >
                    View Details
                  </button>
                </div>
              )}
            </aside>
          </div>
        </>
      )}
    </StaffLayout>
  );
}
