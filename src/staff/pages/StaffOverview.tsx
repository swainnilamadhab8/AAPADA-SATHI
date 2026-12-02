import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ClipboardList,
  MapPin,
  RefreshCw,
  Sparkles,
  UserSearch,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useStaffAuth } from '../auth/StaffAuthContext';
import { BackendErrorCard, BackendLoadingCard } from '../components/BackendStateView';
import { PriorityReportCard } from '../components/PriorityBadge';
import { PriorityOverrideModal } from '../components/PriorityOverrideModal';
import { StaffLayout } from '../layouts/StaffLayout';
import {
  fetchLiveStaffReports,
  formatBackendStatus,
  isReportClosed,
  type BackendStaffReportSummary,
} from '../services/staffBackendService';

export function StaffOverview() {
  const { session } = useStaffAuth();
  const navigate = useNavigate();
  const isGuestOfficer = session?.role === 'Operations Officer';

  const [reports, setReports] = useState<BackendStaffReportSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorState, setErrorState] = useState<{ status: number; error: string } | null>(null);
  const [overrideTarget, setOverrideTarget] = useState<BackendStaffReportSummary | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorState(null);
    const repRes = await fetchLiveStaffReports();
    setLoading(false);
    if (!repRes.ok) {
      setErrorState({ status: repRes.status, error: repRes.error });
      return;
    }
    setReports(repRes.reports);
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const openReports = useMemo(
    () => reports.filter((r) => !isReportClosed(r.status)),
    [reports]
  );

  const guestCards = useMemo(() => {
    const newEmergency = reports.filter(
      (r) =>
        r.category === 'emergency' &&
        ['submitted', 'received', 'forwarded'].includes(r.status)
    ).length;
    const criticalOrHigh = openReports.filter(
      (r) => r.effectivePriority === 'critical' || r.effectivePriority === 'high'
    ).length;
    const awaitingVerification = reports.filter((r) =>
      ['submitted', 'received', 'forwarded', 'under_review', 'info_required'].includes(r.status)
    ).length;
    const verifiedHazards = reports.filter(
      (r) => r.status === 'verified' || r.status === 'in_progress'
    ).length;

    return [
      { label: 'Total Guest Reports', value: reports.length, tone: 'border-slate-200 bg-white text-slate-900' },
      { label: 'New Emergency Reports', value: newEmergency, tone: 'border-blue-200 bg-blue-50/70 text-blue-900' },
      { label: 'Critical / High Priority', value: criticalOrHigh, tone: 'border-red-200 bg-red-50/70 text-red-900' },
      { label: 'Awaiting Verification', value: awaitingVerification, tone: 'border-amber-200 bg-amber-50/70 text-amber-900' },
      { label: 'Verified Hazards', value: verifiedHazards, tone: 'border-emerald-200 bg-emerald-50/70 text-emerald-900' },
    ];
  }, [openReports, reports]);

  const personalCards = useMemo(() => {
    const newPersonal = reports.filter((r) =>
      ['submitted', 'received', 'forwarded'].includes(r.status)
    ).length;
    const awaitingEvidence = reports.filter(
      (r) =>
        r.status === 'info_required' ||
        (r.category !== 'missing_person' && r.photoCount === 0 && !isReportClosed(r.status))
    ).length;
    const missingPeople = reports.filter((r) => r.category === 'missing_person').length;
    const underReview = reports.filter((r) =>
      ['under_review', 'verified', 'in_progress', 'action_taken'].includes(r.status)
    ).length;
    const resolvedCases = reports.filter((r) => r.status === 'resolved').length;

    return [
      { label: 'Total Personal Reports', value: reports.length, tone: 'border-slate-200 bg-white text-slate-900' },
      { label: 'New Personal Cases', value: newPersonal, tone: 'border-blue-200 bg-blue-50/70 text-blue-900' },
      { label: 'Awaiting Evidence / Info', value: awaitingEvidence, tone: 'border-amber-200 bg-amber-50/70 text-amber-900' },
      { label: 'Missing People Cases', value: missingPeople, tone: 'border-rose-200 bg-rose-50/70 text-rose-900' },
      { label: 'Cases Under Review', value: underReview, tone: 'border-indigo-200 bg-indigo-50/70 text-indigo-900' },
      { label: 'Resolved Cases', value: resolvedCases, tone: 'border-emerald-200 bg-emerald-50/70 text-emerald-900' },
    ];
  }, [reports]);

  const aiSuggestionsNeedingReview = useMemo(
    () =>
      openReports
        .filter(
          (r) =>
            !r.staffDecision &&
            (r.aiPriority?.requiresHumanReview ||
              (r.aiAssistant?.missingInformation?.length ?? 0) > 0 ||
              r.effectivePriority === 'critical' ||
              r.effectivePriority === 'high')
        )
        .slice(0, 4),
    [openReports]
  );

  const recentActivity = useMemo(
    () =>
      [...reports]
        .sort(
          (a, b) =>
            new Date(b.lastUpdatedAt || b.submittedAt).getTime() -
            new Date(a.lastUpdatedAt || a.submittedAt).getTime()
        )
        .slice(0, 5),
    [reports]
  );

  const summaryCards = isGuestOfficer ? guestCards : personalCards;
  const staffName =
    session?.displayName ||
    (isGuestOfficer ? 'Guest & Emergency Report Officer' : 'Personal Citizen Case Officer');

  return (
    <StaffLayout pageTitle="Overview" breadcrumb="Overview">
      <section className="rounded-2xl border border-blue-200 bg-white p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-bold text-blue-700 uppercase tracking-wider">
            {isGuestOfficer ? 'Staff 1 — Guest & Emergency Desk' : 'Staff 2 — Personal Citizen Cases Desk'}
          </p>
          <h1 className="text-2xl font-extrabold text-slate-900">Namaskar, {staffName}</h1>
          <p className="text-sm text-slate-600">
            {isGuestOfficer
              ? 'Review guest emergency submissions, verify public hazards on the map, and prepare local alerts.'
              : 'Review authenticated citizen loss claims, missing people cases, and evidence requests.'}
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

      {loading && <BackendLoadingCard message="Loading live queue metrics..." />}

      {!loading && errorState && (
        <BackendErrorCard
          status={errorState.status}
          error={errorState.error}
          onRetry={() => void loadData()}
        />
      )}

      {!loading && !errorState && (
        <>
          <section
            aria-label="Queue metrics"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5"
          >
            {summaryCards.map((c) => (
              <div key={c.label} className={`rounded-2xl border p-4 ${c.tone}`}>
                <p className="text-xs font-bold opacity-85">{c.label}</p>
                <p className="text-3xl font-extrabold mt-1.5">{c.value}</p>
              </div>
            ))}
          </section>

          {isGuestOfficer && (
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-blue-700" aria-hidden="true" />
                <h2 className="text-lg font-extrabold text-slate-900">
                  AI Suggestions Requiring Review
                </h2>
              </div>
              {aiSuggestionsNeedingReview.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
                  No unreviewed AI priority or hazard suggestions right now.
                </div>
              ) : (
                <div className="space-y-3">
                  {aiSuggestionsNeedingReview.map((rep) => (
                    <PriorityReportCard
                      key={rep.id}
                      report={rep}
                      onReview={(r) => navigate(`/demo-staff/reports/${encodeURIComponent(r.id)}`)}
                      onChangePriority={(r) => setOverrideTarget(r)}
                    />
                  ))}
                </div>
              )}
            </section>
          )}

          <section className="space-y-3">
            <h2 className="text-lg font-extrabold text-slate-900">
              {isGuestOfficer ? 'Recent Emergency Activity' : 'Recent Case Activity'}
            </h2>
            {recentActivity.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
                No activity recorded in this queue yet.
              </div>
            ) : (
              <div className="space-y-2.5">
                {recentActivity.map((rep) => (
                  <div
                    key={rep.id}
                    className="rounded-2xl border border-slate-200 bg-white p-4 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-mono font-bold text-slate-500">
                          {rep.referenceId || rep.id}
                        </span>
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700">
                          {formatBackendStatus(rep.status)}
                        </span>
                      </div>
                      <p className="text-sm font-bold text-slate-900 truncate">{rep.title}</p>
                      <p className="text-xs text-slate-500">
                        {rep.locationLabel || 'Odisha'} •{' '}
                        {new Date(rep.lastUpdatedAt || rep.submittedAt).toLocaleString('en-IN')}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate(`/demo-staff/reports/${encodeURIComponent(rep.id)}`)}
                      className="rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-800 hover:bg-blue-100"
                    >
                      Open
                    </button>
                  </div>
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
