import { useCallback, useEffect, useMemo, useState } from 'react';
import { History } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { BackendErrorCard, BackendLoadingCard } from '../components/BackendStateView';
import { PriorityBadge } from '../components/PriorityBadge';
import { StaffLayout } from '../layouts/StaffLayout';
import {
  fetchLiveStaffReports,
  formatBackendStatus,
  type BackendStaffReportSummary,
} from '../services/staffBackendService';

export function HistoryPage() {
  const navigate = useNavigate();
  const [reports, setReports] = useState<BackendStaffReportSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorState, setErrorState] = useState<{ status: number; error: string } | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorState(null);
    const res = await fetchLiveStaffReports();
    setLoading(false);
    if (!res.ok) {
      setErrorState({ status: res.status, error: res.error });
      return;
    }
    setReports(res.reports);
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const historyItems = useMemo(() => {
    return [...reports]
      .filter(
        (r) =>
          r.staffDecision ||
          r.workflowUpdate ||
          r.staffPriorityOverride ||
          r.handedOverFrom ||
          !['submitted', 'received', 'forwarded'].includes(r.status)
      )
      .sort(
        (a, b) =>
          new Date(b.lastUpdatedAt || b.submittedAt).getTime() -
          new Date(a.lastUpdatedAt || a.submittedAt).getTime()
      );
  }, [reports]);

  return (
    <StaffLayout pageTitle="History" breadcrumb="History">
      <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-1">
        <div className="flex items-center gap-2">
          <History className="h-5 w-5 text-blue-700" aria-hidden="true" />
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
            Review &amp; Priority Audit History
          </h1>
        </div>
        <p className="text-sm text-slate-600">
          Recent staff reviews, priority overrides, handovers, and status updates in your queue.
        </p>
      </section>

      {loading && <BackendLoadingCard message="Loading history..." />}

      {!loading && errorState && (
        <BackendErrorCard
          status={errorState.status}
          error={errorState.error}
          onRetry={() => void loadData()}
        />
      )}

      {!loading && !errorState && historyItems.length === 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
          <p className="text-sm text-slate-600">No staff review actions recorded yet.</p>
        </div>
      )}

      {!loading && !errorState && historyItems.length > 0 && (
        <div className="space-y-3">
          {historyItems.map((r) => (
            <div
              key={r.id}
              className="rounded-2xl border border-slate-200 bg-white p-4 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <PriorityBadge priority={r.effectivePriority} />
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-800">
                    {formatBackendStatus(r.status)}
                  </span>
                  <span className="text-xs font-mono text-slate-500">{r.referenceId || r.id}</span>
                </div>
                <p className="text-sm font-bold text-slate-900">{r.title}</p>
                {r.staffPriorityOverride && (
                  <p className="text-xs text-blue-900">
                    Priority override ({r.staffPriorityOverride.priority.toUpperCase()}):{' '}
                    {r.staffPriorityOverride.reason}
                  </p>
                )}
                {r.workflowUpdate?.note && (
                  <p className="text-xs text-slate-600">{r.workflowUpdate.note}</p>
                )}
                <p className="text-[11px] text-slate-500">
                  Updated:{' '}
                  {new Date(r.lastUpdatedAt || r.submittedAt).toLocaleString('en-IN')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate(`/demo-staff/reports/${encodeURIComponent(r.id)}`)}
                className="rounded-xl bg-blue-700 px-4 py-2 text-xs font-bold text-white hover:bg-blue-800"
              >
                Open Case
              </button>
            </div>
          ))}
        </div>
      )}
    </StaffLayout>
  );
}
