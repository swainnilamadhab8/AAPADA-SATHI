import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ClipboardList,
  Clock,
  Filter,
  Lock,
  MapPin,
  RefreshCw,
  Sparkles,
  UserCheck,
  UserSearch,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useStaffAuth } from '../auth/StaffAuthContext';
import { BackendErrorCard, BackendLoadingCard } from '../components/BackendStateView';
import { PriorityBadge } from '../components/PriorityBadge';
import { PriorityOverrideModal } from '../components/PriorityOverrideModal';
import { StaffLayout } from '../layouts/StaffLayout';
import {
  fetchUnifiedStaffOverview,
  formatBackendCategory,
  formatBackendStatus,
  type BackendStaffReportSummary,
  type UnifiedOverviewMetrics,
} from '../services/staffBackendService';

export function StaffOverview() {
  const { session } = useStaffAuth();
  const navigate = useNavigate();
  const isGuestOfficer = session?.role === 'Operations Officer';

  const [metrics, setMetrics] = useState<UnifiedOverviewMetrics | null>(null);
  const [reports, setReports] = useState<BackendStaffReportSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorState, setErrorState] = useState<{ status: number; error: string } | null>(null);
  const [overrideTarget, setOverrideTarget] = useState<BackendStaffReportSummary | null>(null);

  // Unified Overview Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'guest' | 'personal'>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | 'emergency' | 'personal'>('all');
  const [priorityFilter, setPriorityFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [staffFilter, setStaffFilter] = useState<string>('all');

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorState(null);
    const res = await fetchUnifiedStaffOverview();
    setLoading(false);
    if (!res.ok) {
      setErrorState({ status: res.status, error: res.error });
      return;
    }
    setMetrics(res.metrics);
    setReports(res.reports);
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const assignedStaffOptions = useMemo(() => {
    const set = new Set<string>();
    for (const r of reports) {
      if (r.assignment?.assignedStaffName) set.add(r.assignment.assignedStaffName);
    }
    return Array.from(set);
  }, [reports]);

  const filteredReports = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return reports.filter((r) => {
      const ch = r.submissionChannel || 'guest';
      if (sourceFilter !== 'all' && ch !== sourceFilter) return false;
      if (typeFilter === 'emergency' && r.category !== 'emergency') return false;
      if (typeFilter === 'personal' && r.category === 'emergency') return false;
      if (priorityFilter !== 'all' && (r.effectivePriority || 'normal') !== priorityFilter) {
        return false;
      }
      if (statusFilter !== 'all') {
        if (statusFilter === 'awaiting') {
          if (!['submitted', 'received', 'forwarded'].includes(r.status)) return false;
        } else if (statusFilter === 'verifying') {
          if (
            ![
              'under_review',
              'info_required',
              'field_verification_required',
              'verified',
              'in_progress',
              'action_taken',
            ].includes(r.status)
          ) {
            return false;
          }
        } else if (r.status !== statusFilter) {
          return false;
        }
      }
      if (staffFilter !== 'all') {
        if (staffFilter === 'unassigned') {
          if (r.assignment?.assignedStaffName) return false;
        } else if (r.assignment?.assignedStaffName !== staffFilter) {
          return false;
        }
      }
      if (q) {
        const hay = `${r.referenceId || r.id} ${r.title} ${r.locationLabel || ''} ${r.district || ''} ${r.block || ''} ${r.village || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [reports, sourceFilter, typeFilter, priorityFilter, statusFilter, staffFilter, searchQuery]);

  const staffName =
    session?.displayName ||
    (isGuestOfficer ? 'Guest & Emergency Officer' : 'Login Citizen Case Officer');

  const metricCards = metrics
    ? [
        { label: 'Total Reports', value: metrics.total, tone: 'border-slate-200 bg-white text-slate-900' },
        { label: 'Critical', value: metrics.critical, tone: 'border-red-200 bg-red-50/70 text-red-900' },
        { label: 'High Priority', value: metrics.high, tone: 'border-orange-200 bg-orange-50/70 text-orange-900' },
        { label: 'Medium Priority', value: metrics.medium, tone: 'border-amber-200 bg-amber-50/70 text-amber-900' },
        { label: 'Low Priority', value: metrics.low, tone: 'border-emerald-200 bg-emerald-50/70 text-emerald-900' },
        { label: 'Awaiting Review', value: metrics.awaitingReview, tone: 'border-blue-200 bg-blue-50/70 text-blue-900' },
        { label: 'Under Verification', value: metrics.underVerification, tone: 'border-indigo-200 bg-indigo-50/70 text-indigo-900' },
        { label: 'Resolved', value: metrics.resolved, tone: 'border-teal-200 bg-teal-50/70 text-teal-900' },
      ]
    : [];

  return (
    <StaffLayout
      pageTitle="Unified Report Overview"
      breadcrumb="Overview"
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
    >
      {/* Role Header */}
      <section className="rounded-2xl border border-blue-200 bg-white p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-bold text-blue-700 uppercase tracking-wider">
            {isGuestOfficer
              ? 'Staff 1 — Guest & Emergency Officer'
              : 'Staff 2 — Login Citizen Case Officer'}
          </p>
          <h1 className="text-2xl font-extrabold text-slate-900">Namaskar, {staffName}</h1>
          <p className="text-sm text-slate-600">
            Unified view of all Guest Mode and Login Mode reports. Actions and sensitive personal
            details remain scoped to your assigned role.
          </p>
        </div>

        <div className="flex flex-wrap gap-2 shrink-0">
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
            onClick={() => navigate('/demo-staff/reports')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-blue-300 bg-blue-50 px-3.5 py-2 text-xs font-bold text-blue-900 hover:bg-blue-100"
          >
            <ClipboardList className="h-3.5 w-3.5" aria-hidden="true" />
            {isGuestOfficer ? 'Guest Queue' : 'Personal Queue'}
          </button>
          <button
            type="button"
            onClick={() =>
              navigate(isGuestOfficer ? '/demo-staff/hazard-map' : '/demo-staff/missing-persons')
            }
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-4 py-2 text-xs font-bold text-white hover:bg-blue-800"
          >
            {isGuestOfficer ? (
              <>
                <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                Hazard Map
              </>
            ) : (
              <>
                <UserSearch className="h-3.5 w-3.5" aria-hidden="true" />
                Missing People Cases
              </>
            )}
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </section>

      {loading && <BackendLoadingCard message="Loading unified report overview..." />}

      {!loading && errorState && (
        <BackendErrorCard
          status={errorState.status}
          error={errorState.error}
          onRetry={() => void loadData()}
        />
      )}

      {!loading && !errorState && (
        <>
          {/* 8 Unified Situation Metrics */}
          <section
            aria-label="Unified situation metrics"
            className="grid grid-cols-2 sm:grid-cols-4 gap-3"
          >
            {metricCards.map((c) => (
              <div key={c.label} className={`rounded-2xl border p-4 ${c.tone}`}>
                <p className="text-xs font-bold opacity-85">{c.label}</p>
                <p className="text-2xl sm:text-3xl font-extrabold mt-1">{c.value}</p>
              </div>
            ))}
          </section>

          {/* Filters */}
          <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h2 className="text-sm font-extrabold text-slate-900 inline-flex items-center gap-1.5">
                <Filter className="h-4 w-4 text-blue-700" aria-hidden="true" />
                Unified Report Filters ({filteredReports.length} of {reports.length})
              </h2>
              <button
                type="button"
                onClick={() => {
                  setSourceFilter('all');
                  setTypeFilter('all');
                  setPriorityFilter('all');
                  setStatusFilter('all');
                  setStaffFilter('all');
                  setSearchQuery('');
                }}
                className="text-xs font-semibold text-blue-700 hover:underline"
              >
                Reset Filters
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
              <label className="text-xs font-semibold text-slate-700 space-y-1">
                <span>Source</span>
                <select
                  value={sourceFilter}
                  onChange={(e) => setSourceFilter(e.target.value as 'all' | 'guest' | 'personal')}
                  className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs"
                >
                  <option value="all">All (Guest + Login)</option>
                  <option value="guest">Guest Mode</option>
                  <option value="personal">Login Mode</option>
                </select>
              </label>

              <label className="text-xs font-semibold text-slate-700 space-y-1">
                <span>Report Type</span>
                <select
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value as 'all' | 'emergency' | 'personal')}
                  className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs"
                >
                  <option value="all">All Types</option>
                  <option value="emergency">Emergency Reports</option>
                  <option value="personal">Personal / Damage / Missing</option>
                </select>
              </label>

              <label className="text-xs font-semibold text-slate-700 space-y-1">
                <span>AI Priority</span>
                <select
                  value={priorityFilter}
                  onChange={(e) => setPriorityFilter(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs"
                >
                  <option value="all">All Priorities</option>
                  <option value="critical">Critical</option>
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="normal">Low</option>
                </select>
              </label>

              <label className="text-xs font-semibold text-slate-700 space-y-1">
                <span>Status</span>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs"
                >
                  <option value="all">All Statuses</option>
                  <option value="awaiting">Awaiting Review</option>
                  <option value="verifying">Under Verification</option>
                  <option value="info_required">Needs More Info</option>
                  <option value="resolved">Resolved</option>
                  <option value="rejected">Rejected</option>
                </select>
              </label>

              <label className="text-xs font-semibold text-slate-700 space-y-1">
                <span>Assigned Staff</span>
                <select
                  value={staffFilter}
                  onChange={(e) => setStaffFilter(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs"
                >
                  <option value="all">All Staff</option>
                  <option value="unassigned">Unassigned</option>
                  {assignedStaffOptions.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </section>

          {/* Unified Report List */}
          <section className="space-y-3">
            {filteredReports.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
                No reports match the current filters.
              </div>
            ) : (
              filteredReports.map((rep) => {
                const sourceLabel = rep.submissionChannel === 'personal' ? 'Login' : 'Guest';
                const canManage = Boolean(rep.canManage);
                const locParts = [rep.village, rep.block, rep.district].filter(Boolean);
                const locDisplay =
                  locParts.length > 0 ? locParts.join(', ') : rep.locationLabel || 'Odisha';

                return (
                  <article
                    key={rep.id}
                    className="rounded-2xl border border-slate-200 bg-white p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <PriorityBadge priority={rep.effectivePriority} />
                        <span className="text-xs font-mono font-bold text-slate-700">
                          {rep.referenceId || rep.id}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                            sourceLabel === 'Guest'
                              ? 'bg-amber-50 border border-amber-200 text-amber-900'
                              : 'bg-teal-50 border border-teal-200 text-teal-900'
                          }`}
                        >
                          {sourceLabel}
                        </span>
                        <span className="rounded-full bg-blue-50 border border-blue-200 px-2 py-0.5 text-[11px] font-bold text-blue-900">
                          {formatBackendCategory(
                            rep.emergencyType || rep.damageCategory || rep.category
                          )}
                        </span>
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-800">
                          {formatBackendStatus(rep.status)}
                        </span>
                      </div>

                      <h3 className="text-base font-bold text-slate-900 leading-snug">
                        {rep.title}
                      </h3>

                      {rep.aiAssistant?.summary && canManage && (
                        <p className="text-xs text-slate-600 flex items-start gap-1.5">
                          <Sparkles
                            className="h-3.5 w-3.5 text-blue-600 shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                          <span className="line-clamp-2">{rep.aiAssistant.summary}</span>
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
                          {locDisplay}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                          {new Date(rep.submittedAt).toLocaleString('en-IN')}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                          {rep.assignment?.assignedStaffName || 'Unassigned'}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {canManage ? (
                        <>
                          <button
                            type="button"
                            onClick={() => setOverrideTarget(rep)}
                            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            Priority
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              navigate(`/demo-staff/reports/${encodeURIComponent(rep.id)}`)
                            }
                            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-4 py-2 text-xs font-bold text-white hover:bg-blue-800"
                          >
                            <span>Open Report</span>
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-600">
                          <Lock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                          {sourceLabel === 'Guest'
                            ? 'Handled by Staff 1'
                            : 'Handled by Staff 2'}
                        </span>
                      )}
                    </div>
                  </article>
                );
              })
            )}
          </section>
        </>
      )}

      {overrideTarget && (
        <PriorityOverrideModal
          report={overrideTarget}
          onClose={() => setOverrideTarget(null)}
          onSaved={() => void loadData()}
        />
      )}
    </StaffLayout>
  );
}
