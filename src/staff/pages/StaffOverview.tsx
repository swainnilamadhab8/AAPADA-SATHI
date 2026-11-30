import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight, ClipboardList, HandCoins, RefreshCw } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useStaffAuth } from '../auth/StaffAuthContext';
import { BackendErrorCard, BackendLoadingCard } from '../components/BackendStateView';
import { PriorityReportCard } from '../components/PriorityBadge';
import { PriorityOverrideModal } from '../components/PriorityOverrideModal';
import { StaffLayout } from '../layouts/StaffLayout';
import {
  fetchLiveStaffReports,
  fetchStaffReliefApplications,
  isReportClosed,
  type BackendStaffReportSummary,
} from '../services/staffBackendService';

export function StaffOverview() {
  const { session } = useStaffAuth();
  const navigate = useNavigate();
  const isGuestOfficer = session?.role === 'Operations Officer';

  const [reports, setReports] = useState<BackendStaffReportSummary[]>([]);
  const [reliefApps, setReliefApps] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);
  const [errorState, setErrorState] = useState<{ status: number; error: string } | null>(null);
  const [overrideTarget, setOverrideTarget] = useState<BackendStaffReportSummary | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorState(null);
    const [repRes, relRes] = await Promise.all([
      fetchLiveStaffReports(),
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
    if (relRes.ok) setReliefApps(relRes.applications);
  }, [isGuestOfficer]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const openReports = useMemo(
    () => reports.filter((r) => !isReportClosed(r.status)),
    [reports]
  );

  const recentSubmissions = useMemo(
    () =>
      [...reports]
        .sort(
          (a, b) =>
            new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()
        )
        .slice(0, 4),
    [reports]
  );

  const guestCards = useMemo(() => {
    const critical = openReports.filter((r) => r.effectivePriority === 'critical').length;
    const high = openReports.filter((r) => r.effectivePriority === 'high').length;
    const pending = reports.filter((r) =>
      ['submitted', 'received', 'forwarded', 'under_review', 'info_required'].includes(r.status)
    ).length;
    return [
      { label: 'Total Guest Reports', value: reports.length, tone: 'border-slate-200 bg-white text-slate-900' },
      { label: 'Critical Guest Reports', value: critical, tone: 'border-red-200 bg-red-50/70 text-red-900' },
      { label: 'High Priority Reports', value: high, tone: 'border-orange-200 bg-orange-50/70 text-orange-900' },
      { label: 'Pending Guest Reviews', value: pending, tone: 'border-blue-200 bg-blue-50/70 text-blue-900' },
    ];
  }, [openReports, reports]);

  const personalCards = useMemo(() => {
    const pending = reports.filter((r) =>
      ['submitted', 'received', 'forwarded', 'under_review', 'info_required'].includes(r.status)
    ).length;
    const inProgress = reports.filter(
      (r) => r.status === 'in_progress' || r.status === 'action_taken'
    ).length;
    const reliefPending = reliefApps.filter((a) => {
      const st = String(a.status || 'submitted').toLowerCase();
      return st !== 'resolved' && st !== 'rejected';
    }).length;
    return [
      { label: 'Total Personal Reports', value: reports.length, tone: 'border-slate-200 bg-white text-slate-900' },
      { label: 'Pending Personal Reviews', value: pending, tone: 'border-blue-200 bg-blue-50/70 text-blue-900' },
      { label: 'Cases In Progress', value: inProgress, tone: 'border-amber-200 bg-amber-50/70 text-amber-900' },
      { label: 'Relief Applications Pending Review', value: reliefPending, tone: 'border-emerald-200 bg-emerald-50/70 text-emerald-900' },
    ];
  }, [reliefApps, reports]);

  const summaryCards = isGuestOfficer ? guestCards : personalCards;
  const attentionReports = useMemo(() => {
    if (isGuestOfficer) {
      return openReports
        .filter((r) => r.effectivePriority === 'critical' || r.effectivePriority === 'high')
        .slice(0, 5);
    }
    return openReports.slice(0, 5);
  }, [isGuestOfficer, openReports]);

  const staffName =
    session?.displayName ||
    (isGuestOfficer ? 'Guest Report Officer' : 'Citizen Personal Case Officer');

  return (
    <StaffLayout pageTitle="Home" breadcrumb="Home">
      <section className="rounded-2xl border border-blue-200 bg-white p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-bold text-blue-700 uppercase tracking-wider">
            {isGuestOfficer ? 'Guest Mode Workload' : 'Authenticated Citizen Cases'}
          </p>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Namaskar, {staffName}
          </h1>
          <p className="text-sm text-slate-600">
            {isGuestOfficer
              ? 'Review and prioritize reports submitted through Guest Mode.'
              : 'Review authenticated citizen reports, follow-ups, and relief applications.'}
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
            {isGuestOfficer ? 'Guest Reports' : 'Personal Reports'}
          </button>
          <button
            type="button"
            onClick={() =>
              navigate(isGuestOfficer ? '/demo-staff/priority-queue' : '/demo-staff/relief-applications')
            }
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-4 py-2 text-xs font-bold text-white hover:bg-blue-800"
          >
            {isGuestOfficer ? (
              <>
                Priority Queue
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </>
            ) : (
              <>
                <HandCoins className="h-3.5 w-3.5" aria-hidden="true" />
                Relief Applications
              </>
            )}
          </button>
        </div>
      </section>

      {loading && <BackendLoadingCard message="Loading assigned workload..." />}

      {!loading && errorState && (
        <BackendErrorCard
          status={errorState.status}
          error={errorState.error}
          onRetry={() => void loadData()}
        />
      )}

      {!loading && !errorState && (
        <>
          {/* 4 Clean Role-Specific Summary Cards */}
          <section aria-label="Workload summary" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {summaryCards.map((c) => (
              <div key={c.label} className={`rounded-2xl border p-5 ${c.tone}`}>
                <p className="text-xs font-bold opacity-85">{c.label}</p>
                <p className="text-3xl font-extrabold mt-2">{c.value}</p>
              </div>
            ))}
          </section>

          {/* Immediate Attention Section */}
          <section className="space-y-3">
            <h2 className="text-lg font-extrabold text-slate-900">
              {isGuestOfficer
                ? 'Reports Requiring Immediate Attention'
                : 'Personal Cases Requiring Attention'}
            </h2>
            {attentionReports.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
                No urgent pending reports in your queue right now.
              </div>
            ) : (
              <div className="space-y-3">
                {attentionReports.map((rep) => (
                  <PriorityReportCard
                    key={rep.id}
                    report={rep}
                    onReview={(r) => navigate(`/demo-staff/reports/${encodeURIComponent(r.id)}`)}
                    onChangePriority={isGuestOfficer ? (r) => setOverrideTarget(r) : undefined}
                  />
                ))}
              </div>
            )}
          </section>

          {/* Recent Submissions */}
          <section className="space-y-3">
            <h2 className="text-lg font-extrabold text-slate-900">
              {isGuestOfficer
                ? 'Recent Guest Submissions'
                : 'Recent Authenticated Citizen Submissions'}
            </h2>
            {recentSubmissions.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
                No submissions found in this queue.
              </div>
            ) : (
              <div className="space-y-3">
                {recentSubmissions.map((rep) => (
                  <PriorityReportCard
                    key={rep.id}
                    report={rep}
                    onReview={(r) => navigate(`/demo-staff/reports/${encodeURIComponent(r.id)}`)}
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
