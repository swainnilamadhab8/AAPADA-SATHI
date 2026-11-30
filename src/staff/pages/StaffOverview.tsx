import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight, Layers, MapPin, RefreshCw, Sparkles } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useStaffAuth } from '../auth/StaffAuthContext';
import { BackendErrorCard, BackendLoadingCard } from '../components/BackendStateView';
import { PRIORITY_META, PriorityBadge, PriorityReportCard } from '../components/PriorityBadge';
import { PriorityOverrideModal } from '../components/PriorityOverrideModal';
import { StaffLayout } from '../layouts/StaffLayout';
import {
  fetchLiveStaffReports,
  fetchStaffClusters,
  fetchStaffReliefApplications,
  isReportClosed,
  type BackendStaffReportSummary,
  type StaffIncidentCluster,
} from '../services/staffBackendService';
import type { StaffPriorityLevel } from '../types/staff';

export function StaffOverview() {
  const { session } = useStaffAuth();
  const navigate = useNavigate();
  const isGuestOfficer = session?.role === 'Operations Officer';

  const [reports, setReports] = useState<BackendStaffReportSummary[]>([]);
  const [clusters, setClusters] = useState<StaffIncidentCluster[]>([]);
  const [reliefCount, setReliefCount] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [errorState, setErrorState] = useState<{ status: number; error: string } | null>(null);
  const [overrideTarget, setOverrideTarget] = useState<BackendStaffReportSummary | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorState(null);
    const [repRes, clRes, relRes] = await Promise.all([
      fetchLiveStaffReports(),
      fetchStaffClusters(),
      isGuestOfficer
        ? Promise.resolve({ ok: true as const, applications: [] })
        : fetchStaffReliefApplications(),
    ]);
    setLoading(false);
    if (!repRes.ok) {
      setErrorState({ status: repRes.status, error: repRes.error });
      return;
    }
    setReports(repRes.reports);
    if (clRes.ok) setClusters(clRes.clusters);
    if (relRes.ok) setReliefCount(relRes.applications.length);
  }, [isGuestOfficer]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const openReports = useMemo(
    () => reports.filter((r) => !isReportClosed(r.status)),
    [reports]
  );

  const priorityCounts = useMemo(() => {
    const counts: Record<StaffPriorityLevel, number> = {
      critical: 0,
      high: 0,
      medium: 0,
      normal: 0,
    };
    for (const r of openReports) {
      const lvl = r.effectivePriority || 'normal';
      counts[lvl] = (counts[lvl] || 0) + 1;
    }
    return counts;
  }, [openReports]);

  const roleMetrics = useMemo(() => {
    const todayStr = new Date().toISOString().slice(0, 10);
    const pendingReviews = reports.filter((r) =>
      ['submitted', 'received', 'forwarded', 'under_review'].includes(r.status)
    ).length;
    const reviewedToday = reports.filter(
      (r) =>
        r.lastUpdatedAt &&
        r.lastUpdatedAt.slice(0, 10) === todayStr &&
        !['submitted', 'received', 'forwarded'].includes(r.status)
    ).length;
    const followUps = reports.filter((r) =>
      ['info_required', 'field_verification_required', 'under_review'].includes(r.status)
    ).length;

    if (isGuestOfficer) {
      return [
        { label: 'Critical Guest Reports', value: priorityCounts.critical },
        { label: 'High Priority Guest Reports', value: priorityCounts.high },
        { label: 'Pending Guest Reviews', value: pendingReviews },
        { label: 'Reports Reviewed Today', value: reviewedToday },
      ];
    }
    return [
      { label: 'Critical Personal Cases', value: priorityCounts.critical },
      { label: 'High Priority Cases', value: priorityCounts.high },
      { label: 'Pending Citizen Follow-ups', value: followUps },
      { label: 'Relief Applications', value: reliefCount },
    ];
  }, [isGuestOfficer, priorityCounts, reliefCount, reports]);

  const attentionReports = useMemo(() => openReports.slice(0, 6), [openReports]);

  const staffName =
    session?.displayName ||
    (isGuestOfficer ? 'Guest Report Officer' : 'Citizen Personal Case Officer');

  return (
    <StaffLayout pageTitle="Home" breadcrumb="Home">
      {/* Simple Story Banner for Hackathon Judges & Staff */}
      <section className="rounded-2xl border border-blue-200 bg-gradient-to-r from-blue-50 via-white to-indigo-50 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-800 uppercase tracking-wider">
            <Sparkles className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
            {isGuestOfficer ? 'Guest Reports Overview' : 'Citizen Cases Overview'}
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Namaskar, {staffName}
          </h1>
          <p className="text-sm sm:text-base text-slate-700">
            Here are the reports that need your attention.
          </p>
          <p className="text-xs text-slate-600 pt-1">
            Citizens submit reports → AI prioritizes urgency &amp; groups duplicates → Staff reviews urgent cases first → Citizens track progress
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void loadData()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => navigate('/demo-staff/priority-queue')}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-blue-800"
          >
            Open Priority Queue
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </section>

      {loading && <BackendLoadingCard message="Loading prioritized reports..." />}

      {!loading && errorState && (
        <BackendErrorCard
          status={errorState.status}
          error={errorState.error}
          onRetry={() => void loadData()}
        />
      )}

      {!loading && !errorState && (
        <>
          {/* Four Large Priority Cards */}
          <section aria-label="Priority summary">
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              {(['critical', 'high', 'medium', 'normal'] as StaffPriorityLevel[]).map((lvl) => {
                const meta = PRIORITY_META[lvl];
                return (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => navigate(`/demo-staff/priority-queue?priority=${lvl}`)}
                    className={`rounded-2xl border-2 p-5 text-left transition-all shadow-xs ${meta.cardClass}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 text-xs font-extrabold tracking-wider text-slate-900">
                        <span className={`h-3 w-3 rounded-full ${meta.dot}`} aria-hidden="true" />
                        {meta.label}
                      </span>
                      <ArrowRight className="h-4 w-4 text-slate-500" aria-hidden="true" />
                    </div>
                    <p className="text-4xl font-extrabold text-slate-900 mt-3">
                      {priorityCounts[lvl]}
                    </p>
                    <p className="text-sm font-medium text-slate-700 mt-1">{meta.subtitle}</p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Role-Specific Summary Strip */}
          <section aria-label="Role summary" className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {roleMetrics.map((m) => (
              <div
                key={m.label}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
              >
                <p className="text-xs font-semibold text-slate-600">{m.label}</p>
                <p className="text-2xl font-extrabold text-slate-900 mt-1">{m.value}</p>
              </div>
            ))}
          </section>

          {/* Repeated Incidents Preview */}
          {clusters.length > 0 && (
            <section className="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Layers className="h-5 w-5 text-indigo-700" aria-hidden="true" />
                  <h2 className="text-base font-bold text-slate-900">
                    Possible Related Incidents ({clusters.length})
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/demo-staff/clusters')}
                  className="text-xs font-bold text-indigo-800 hover:underline inline-flex items-center gap-1"
                >
                  View all clusters
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {clusters.slice(0, 2).map((cl) => (
                  <div
                    key={cl.clusterId}
                    className="rounded-xl border border-indigo-200 bg-white p-3.5 flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <PriorityBadge priority={cl.highestPriority} />
                        <span className="text-xs font-semibold text-slate-600 inline-flex items-center gap-1">
                          <MapPin className="h-3 w-3 text-blue-600" aria-hidden="true" />
                          {cl.locationLabel}
                        </span>
                      </div>
                      <p className="text-sm font-bold text-slate-900">{cl.title}</p>
                      <p className="text-xs text-slate-600 line-clamp-2">{cl.summary}</p>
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
            </section>
          )}

          {/* Reports Needing Attention */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">
                  Reports Needing Attention
                </h2>
                <p className="text-xs text-slate-600">
                  Sorted by urgency: Critical → High → Medium → Normal (oldest pending first)
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => navigate('/demo-staff/map')}
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5"
                >
                  <MapPin className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
                  Incident Map
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/demo-staff/priority-queue')}
                  className="rounded-xl bg-blue-50 border border-blue-200 px-3 py-2 text-xs font-bold text-blue-800 hover:bg-blue-100"
                >
                  View all ({openReports.length})
                </button>
              </div>
            </div>

            {attentionReports.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center space-y-2">
                <p className="text-base font-bold text-slate-900">All caught up</p>
                <p className="text-sm text-slate-600">
                  There are no pending reports in your assigned queue right now.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {attentionReports.map((report) => (
                  <PriorityReportCard
                    key={report.id}
                    report={report}
                    onReview={(r) => navigate(`/demo-staff/reports/${encodeURIComponent(r.id)}`)}
                    onChangePriority={(r) => setOverrideTarget(r)}
                  />
                ))}
              </div>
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
