import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Download,
  Layers,
  MapPin,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { BackendErrorCard, BackendLoadingCard } from '../components/BackendStateView';
import { PriorityBadge } from '../components/PriorityBadge';
import { StaffLayout } from '../layouts/StaffLayout';
import {
  fetchAiSituationBrief,
  fetchStaffSituationOverview,
  formatBackendStatus,
  type AiSituationBrief,
  type SituationOverviewData,
  type SituationOverviewFilters,
} from '../services/staffBackendService';

export function Analytics() {
  const navigate = useNavigate();
  const [filters, setFilters] = useState<SituationOverviewFilters>({
    dateRange: 'all',
    category: 'all',
    priority: 'all',
    status: 'all',
    area: 'all',
  });
  const [data, setData] = useState<SituationOverviewData | null>(null);
  const [brief, setBrief] = useState<AiSituationBrief | null>(null);
  const [briefLoading, setBriefLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [errorState, setErrorState] = useState<{ status: number; error: string } | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorState(null);
    const res = await fetchStaffSituationOverview(filters);
    setLoading(false);
    if (!res.ok) {
      setErrorState({ status: res.status, error: res.error });
      return;
    }
    setData(res.data);
  }, [filters]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleGenerateBrief = async () => {
    setBriefLoading(true);
    const res = await fetchAiSituationBrief(filters);
    setBriefLoading(false);
    setBrief(res);
  };

  const handleExportReport = () => {
    if (!data) return;
    const lines: string[] = [
      'ODISHA DISASTER CONNECT — SITUATION REPORT SUMMARY',
      'Disclaimer: Citizen-submitted report summary only. Not an official government report or approved relief record.',
      `Generated At: ${new Date().toLocaleString('en-IN')}`,
      `Scope: ${data.scope.queueLabel} (Date range: ${data.scope.dateRange})`,
      '',
      '--- SUMMARY ---',
      `Total Citizen Reports: ${data.summaryCards.totalReports}`,
      `Critical Reports: ${data.summaryCards.criticalReports}`,
      `Unresolved Reports: ${data.summaryCards.unresolvedReports}`,
      `Reports Resolved: ${data.summaryCards.resolvedReports}`,
      '',
      '--- CURRENT SITUATION ---',
      ...data.currentSituationStatements.map((s) => `- ${s}`),
      '',
      '--- CATEGORY BREAKDOWN ---',
      ...data.categoryBreakdown.map(
        (c) => `- ${c.category}: ${c.total} total (${c.pending} pending, ${c.criticalOrHigh} critical/high)`
      ),
      '',
      '--- MOST REPORTED AREAS (Report volume, not confirmed severity) ---',
      ...data.areaOverview.map(
        (a) => `- ${a.area}: ${a.total} reports (${a.pending} pending, highest priority: ${a.highestPriority.toUpperCase()}, top: ${a.topCategory})`
      ),
      '',
      '--- CRITICAL / URGENT REPORTS AWAITING ACTION ---',
      ...(data.urgentCases.length
        ? data.urgentCases.map(
            (u) => `- [${u.priority.toUpperCase()}] ${u.referenceId} (${u.category}, ${u.locationLabel}): ${u.reason}`
          )
        : ['- None']),
      '',
      '--- INCIDENT CLUSTERS ---',
      `Total: ${data.clusterOverview.totalClusters}, Confirmed: ${data.clusterOverview.confirmedClusters}, Unresolved: ${data.clusterOverview.unresolvedClusters}, Critical: ${data.clusterOverview.criticalClusters}`,
      '',
      '--- SHELTER COMPLAINT OVERVIEW (Citizen complaints only) ---',
      `Total: ${data.shelterOverview.totalShelterReports}, Unresolved: ${data.shelterOverview.unresolvedShelterComplaints}, Food: ${data.shelterOverview.foodComplaints}, Water: ${data.shelterOverview.waterComplaints}, Sanitation: ${data.shelterOverview.sanitationComplaints}, Medical: ${data.shelterOverview.medicalComplaints}`,
    ];
    if (brief?.available && brief.bullets.length) {
      lines.push('', '--- AI SUMMARY OF CITIZEN REPORTS ---');
      lines.push(`Generated At: ${new Date(brief.generatedAt).toLocaleString('en-IN')}`);
      for (const b of brief.bullets) lines.push(`- ${b}`);
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `odisha-situation-overview-${new Date().toISOString().slice(0, 10)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const maxCatTotal = data?.categoryBreakdown[0]?.total || 1;
  const maxTimeCount = data?.timeSeries.reduce((m, t) => Math.max(m, t.count), 1) || 1;

  return (
    <StaffLayout pageTitle="District Situation Overview" breadcrumb="Situation Overview">
      {/* Header & Export */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-extrabold text-slate-900">
            District Situation Overview
          </h1>
          <p className="text-sm text-slate-600">
            Understand reported incidents, affected areas, and pending assistance at a glance.
          </p>
          {data && (
            <p className="text-xs font-semibold text-blue-800">
              Scope: {data.scope.queueLabel}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void loadData()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </button>
          <button
            type="button"
            disabled={!data}
            onClick={handleExportReport}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-4 py-2 text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export Situation Report
          </button>
        </div>
      </section>

      {/* Filters */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 flex flex-wrap items-center gap-2.5">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'today', label: 'Today' },
              { id: '7d', label: 'Last 7 Days' },
              { id: '30d', label: 'Last 30 Days' },
              { id: 'all', label: 'All Time' },
            ] as const
          ).map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setFilters((f) => ({ ...f, dateRange: r.id }))}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold border ${
                filters.dateRange === r.id
                  ? 'bg-blue-700 text-white border-blue-700'
                  : 'bg-slate-50 text-slate-700 border-slate-200'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>

        <select
          aria-label="Filter by priority"
          value={filters.priority || 'all'}
          onChange={(e) => setFilters((f) => ({ ...f, priority: e.target.value }))}
          className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold"
        >
          <option value="all">All Priorities</option>
          <option value="critical">Critical</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="normal">Normal</option>
        </select>

        {data && (
          <>
            <select
              aria-label="Filter by category"
              value={filters.category || 'all'}
              onChange={(e) => setFilters((f) => ({ ...f, category: e.target.value }))}
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold"
            >
              <option value="all">All Categories</option>
              {data.availableCategories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by area"
              value={filters.area || 'all'}
              onChange={(e) => setFilters((f) => ({ ...f, area: e.target.value }))}
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold"
            >
              <option value="all">All Areas</option>
              {data.availableAreas.map((a) => (
                <option key={a} value={a.toLowerCase()}>
                  {a}
                </option>
              ))}
            </select>
          </>
        )}
      </section>

      {loading && <BackendLoadingCard message="Loading situation overview..." />}

      {!loading && errorState && (
        <BackendErrorCard
          status={errorState.status}
          error={errorState.error}
          onRetry={() => void loadData()}
        />
      )}

      {!loading && !errorState && data && (
        <div className="space-y-5">
          {/* 4 Summary Cards */}
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-bold text-slate-600">Total Citizen Reports</p>
              <p className="text-3xl font-extrabold text-slate-900 mt-1">
                {data.summaryCards.totalReports}
              </p>
            </div>
            <div className="rounded-2xl border border-red-200 bg-red-50/70 p-4">
              <p className="text-xs font-bold text-red-900">Critical Reports</p>
              <p className="text-3xl font-extrabold text-red-900 mt-1">
                {data.summaryCards.criticalReports}
              </p>
            </div>
            <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
              <p className="text-xs font-bold text-amber-900">Unresolved Reports</p>
              <p className="text-3xl font-extrabold text-amber-900 mt-1">
                {data.summaryCards.unresolvedReports}
              </p>
            </div>
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
              <p className="text-xs font-bold text-emerald-900">Reports Resolved</p>
              <p className="text-3xl font-extrabold text-emerald-900 mt-1">
                {data.summaryCards.resolvedReports}
              </p>
            </div>
          </section>

          {/* Current Situation + AI Situation Brief */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <section className="lg:col-span-6 rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
              <h2 className="text-base font-extrabold text-slate-900">Current Situation</h2>
              <ul className="space-y-2 text-sm text-slate-800 list-disc pl-5">
                {data.currentSituationStatements.map((stmt, idx) => (
                  <li key={idx}>{stmt}</li>
                ))}
              </ul>
            </section>

            <section className="lg:col-span-6 rounded-2xl border border-blue-200 bg-blue-50/50 p-5 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-1.5">
                    <Sparkles className="h-4 w-4 text-blue-700" aria-hidden="true" />
                    AI Situation Brief
                  </h2>
                  <p className="text-[11px] font-semibold text-blue-900">
                    AI summary of citizen reports — not an official disaster situation report.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={briefLoading}
                  onClick={() => void handleGenerateBrief()}
                  className="rounded-xl bg-blue-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-60"
                >
                  {briefLoading ? 'Summarizing...' : brief ? 'Refresh AI Brief' : 'Generate AI Brief'}
                </button>
              </div>
              {!brief && (
                <p className="text-xs text-slate-700">
                  Click "Generate AI Brief" to summarize the current filtered statistics in plain language.
                </p>
              )}
              {brief && !brief.available && (
                <p className="text-xs text-slate-700">
                  AI summary unavailable right now. All real database statistics above remain active.
                </p>
              )}
              {brief?.available && brief.bullets.length > 0 && (
                <div className="space-y-2">
                  <ul className="space-y-1.5 text-sm text-slate-800 list-disc pl-5">
                    {brief.bullets.map((b, idx) => (
                      <li key={idx}>{b}</li>
                    ))}
                  </ul>
                  <p className="text-[11px] text-slate-500">
                    Generated: {new Date(brief.generatedAt).toLocaleString('en-IN')}
                  </p>
                </div>
              )}
            </section>
          </div>

          {/* Urgent Attention Required */}
          <section className="rounded-2xl border border-red-200 bg-white p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-red-600" aria-hidden="true" />
                Urgent Attention Required ({data.urgentCases.length})
              </h2>
              <button
                type="button"
                onClick={() => navigate('/demo-staff/priority-queue?priority=critical')}
                className="text-xs font-bold text-blue-700 hover:underline"
              >
                Open Priority Queue
              </button>
            </div>
            {data.urgentCases.length === 0 ? (
              <p className="text-sm text-slate-600">
                No pending critical or high-priority reports in this filtered view.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {data.urgentCases.map((u) => (
                  <div
                    key={u.id}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 flex items-start justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <PriorityBadge priority={u.priority} />
                        <span className="text-xs font-mono text-slate-500">{u.referenceId}</span>
                        {!u.assigned && (
                          <span className="rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-bold text-red-900">
                            Unassigned
                          </span>
                        )}
                      </div>
                      <p className="text-sm font-bold text-slate-900 truncate">{u.title}</p>
                      <p className="text-xs text-slate-700">{u.reason}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate(`/demo-staff/reports/${encodeURIComponent(u.id)}`)}
                      className="shrink-0 rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-800"
                    >
                      Open Report
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Category Breakdown & Most Reported Areas */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <section className="lg:col-span-6 rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
              <h2 className="text-base font-extrabold text-slate-900">Report Category Breakdown</h2>
              {data.categoryBreakdown.length === 0 ? (
                <p className="text-sm text-slate-600">Data unavailable for selected filters.</p>
              ) : (
                <div className="space-y-3">
                  {data.categoryBreakdown.map((c) => (
                    <div key={c.category} className="space-y-1">
                      <div className="flex justify-between text-xs font-semibold text-slate-800">
                        <span>{c.category}</span>
                        <span>
                          {c.total} ({c.pending} pending
                          {c.criticalOrHigh > 0 ? `, ${c.criticalOrHigh} critical/high` : ''})
                        </span>
                      </div>
                      <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-blue-600"
                          style={{ width: `${Math.max(8, Math.round((c.total / maxCatTotal) * 100))}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="lg:col-span-6 rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
              <div>
                <h2 className="text-base font-extrabold text-slate-900">Most Reported Areas</h2>
                <p className="text-[11px] font-semibold text-amber-800">
                  Areas ranked by citizen report volume — not confirmed disaster severity.
                </p>
              </div>
              {data.areaOverview.length === 0 ? (
                <p className="text-sm text-slate-600">Data unavailable for selected filters.</p>
              ) : (
                <div className="space-y-2">
                  {data.areaOverview.map((a) => (
                    <button
                      key={a.area}
                      type="button"
                      onClick={() => navigate('/demo-staff/map')}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 hover:bg-blue-50/50 p-3 flex items-center justify-between gap-2 text-left"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-blue-600 shrink-0" aria-hidden="true" />
                          {a.area}
                        </p>
                        <p className="text-xs text-slate-600">
                          Top: {a.topCategory} • {a.pending} pending
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <PriorityBadge priority={a.highestPriority} />
                        <span className="text-xs font-extrabold text-slate-900">
                          {a.total} reports
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Response Progress & Reports Over Time */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <section className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
              <h2 className="text-base font-extrabold text-slate-900">Response Progress</h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {(
                  [
                    { key: 'submitted', label: 'Submitted', filter: 'new' },
                    { key: 'under_review', label: 'Under Review', filter: 'all' },
                    { key: 'verified', label: 'Verified', filter: 'all' },
                    { key: 'in_progress', label: 'In Progress', filter: 'in_progress' },
                    { key: 'waiting_for_info', label: 'Waiting for Info', filter: 'waiting_for_info' },
                    { key: 'escalated', label: 'Escalated', filter: 'escalated' },
                    { key: 'resolved', label: 'Resolved', filter: 'resolved' },
                    { key: 'referred', label: 'Referred', filter: 'resolved' },
                  ] as const
                ).map((st) => (
                  <button
                    key={st.key}
                    type="button"
                    onClick={() => navigate(`/demo-staff/priority-queue?priority=${st.filter}`)}
                    className="rounded-xl border border-slate-200 bg-slate-50 hover:border-blue-300 p-3 text-left"
                  >
                    <p className="text-[11px] font-bold text-slate-600">{st.label}</p>
                    <p className="text-xl font-extrabold text-slate-900 mt-0.5">
                      {data.progressCounts[st.key]}
                    </p>
                  </button>
                ))}
              </div>
            </section>

            <section className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
              <h2 className="text-base font-extrabold text-slate-900">Reports Over Time</h2>
              {data.timeSeries.length < 2 ? (
                <p className="text-sm text-slate-600">
                  Too few time intervals ({data.summaryCards.totalReports} reports) to show a meaningful trend chart.
                </p>
              ) : (
                <div className="space-y-2">
                  {data.timeSeries.map((pt) => (
                    <div key={pt.label} className="flex items-center gap-2 text-xs">
                      <span className="w-20 font-mono text-slate-600 shrink-0">{pt.label}</span>
                      <div className="flex-1 h-2.5 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-indigo-600"
                          style={{ width: `${Math.max(8, Math.round((pt.count / maxTimeCount) * 100))}%` }}
                        />
                      </div>
                      <span className="w-8 text-right font-bold text-slate-900">{pt.count}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Incident Clusters & Shelter Situation Overview */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <section className="lg:col-span-6 rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-1.5">
                  <Layers className="h-4 w-4 text-indigo-700" aria-hidden="true" />
                  Incident Cluster Overview
                </h2>
                <span className="text-xs font-bold text-indigo-900">
                  {data.clusterOverview.totalClusters} clusters ({data.clusterOverview.criticalClusters} critical)
                </span>
              </div>
              {data.clusterOverview.topClusters.length === 0 ? (
                <p className="text-sm text-slate-600">No incident clusters in this scope.</p>
              ) : (
                <div className="space-y-2">
                  {data.clusterOverview.topClusters.map((cl) => (
                    <div
                      key={cl.clusterId}
                      className="rounded-xl border border-slate-200 bg-slate-50 p-3 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 truncate">{cl.title}</p>
                        <p className="text-xs text-slate-600">
                          {cl.locationLabel} • {cl.reportCount} reports ({cl.pendingCount} pending) •{' '}
                          {formatBackendStatus(cl.status)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          navigate(`/demo-staff/clusters/${encodeURIComponent(cl.clusterId)}`)
                        }
                        className="shrink-0 rounded-lg bg-indigo-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-800"
                      >
                        Open Incident
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="lg:col-span-6 rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
              <div>
                <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-1.5">
                  <Building2 className="h-4 w-4 text-blue-700" aria-hidden="true" />
                  Shelter Situation Overview
                </h2>
                <p className="text-[11px] font-semibold text-slate-600">
                  Based on citizen complaints — not officially verified shelter conditions.
                </p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                  <p className="text-slate-600 font-semibold">Total Shelter Reports</p>
                  <p className="text-xl font-extrabold text-slate-900 mt-0.5">
                    {data.shelterOverview.totalShelterReports}
                  </p>
                </div>
                <div className="rounded-xl bg-amber-50 border border-amber-200 p-3">
                  <p className="text-amber-900 font-semibold">Unresolved</p>
                  <p className="text-xl font-extrabold text-amber-900 mt-0.5">
                    {data.shelterOverview.unresolvedShelterComplaints}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                  <p className="text-slate-600 font-semibold">Food Complaints</p>
                  <p className="text-xl font-extrabold text-slate-900 mt-0.5">
                    {data.shelterOverview.foodComplaints}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                  <p className="text-slate-600 font-semibold">Water Complaints</p>
                  <p className="text-xl font-extrabold text-slate-900 mt-0.5">
                    {data.shelterOverview.waterComplaints}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                  <p className="text-slate-600 font-semibold">Sanitation</p>
                  <p className="text-xl font-extrabold text-slate-900 mt-0.5">
                    {data.shelterOverview.sanitationComplaints}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                  <p className="text-slate-600 font-semibold">Medical</p>
                  <p className="text-xl font-extrabold text-slate-900 mt-0.5">
                    {data.shelterOverview.medicalComplaints}
                  </p>
                </div>
              </div>
            </section>
          </div>
        </div>
      )}
    </StaffLayout>
  );
}
