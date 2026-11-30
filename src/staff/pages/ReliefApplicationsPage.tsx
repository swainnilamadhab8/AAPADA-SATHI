import { useCallback, useEffect, useState } from 'react';
import { HandCoins } from 'lucide-react';
import { BackendErrorCard, BackendLoadingCard } from '../components/BackendStateView';
import { StaffLayout } from '../layouts/StaffLayout';
import {
  fetchStaffReliefApplications,
  formatBackendStatus,
  updateStaffReliefApplicationStatus,
} from '../services/staffBackendService';

export function ReliefApplicationsPage() {
  const [applications, setApplications] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);
  const [errorState, setErrorState] = useState<{ status: number; error: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorState(null);
    const res = await fetchStaffReliefApplications();
    setLoading(false);
    if (!res.ok) {
      setErrorState({ status: res.status, error: res.error });
      return;
    }
    setApplications(res.applications);
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleStatusChange = async (
    id: string,
    nextStatus: 'under_review' | 'info_required' | 'resolved'
  ) => {
    setBusyId(id);
    setMsg(null);
    const res = await updateStaffReliefApplicationStatus(id, nextStatus);
    setBusyId(null);
    if (!res.ok) {
      setMsg(res.error);
      return;
    }
    setMsg(`Application updated to ${formatBackendStatus(nextStatus)}.`);
    void loadData();
  };

  return (
    <StaffLayout pageTitle="Relief Applications" breadcrumb="Relief Applications">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-1">
        <div className="flex items-center gap-2">
          <HandCoins className="h-5 w-5 text-blue-700" aria-hidden="true" />
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
            Citizen Relief Applications
          </h1>
        </div>
        <p className="text-sm text-slate-600">
          Review relief applications submitted by authenticated citizens and update their review status.
        </p>
      </section>

      {msg && (
        <p
          role="status"
          className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-xs font-semibold text-blue-900"
        >
          {msg}
        </p>
      )}

      {loading && <BackendLoadingCard message="Loading relief applications..." />}

      {!loading && errorState && (
        <BackendErrorCard
          status={errorState.status}
          error={errorState.error}
          onRetry={() => void loadData()}
        />
      )}

      {!loading && !errorState && applications.length === 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center space-y-1">
          <p className="text-base font-bold text-slate-900">No relief applications yet</p>
          <p className="text-sm text-slate-600">
            Relief applications submitted through authenticated citizen accounts will appear here.
          </p>
        </div>
      )}

      {!loading && !errorState && applications.length > 0 && (
        <div className="space-y-3">
          {applications.map((app, idx) => {
            const id = String(app.id || app.referenceId || idx);
            const status = String(app.status || 'submitted');
            return (
              <article
                key={id}
                className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-base font-bold text-slate-900">
                      {String(app.programTitle || app.programName || 'Relief Application')}
                    </p>
                    <p className="text-xs text-slate-600">
                      Ref: {String(app.referenceId || id)} • Status:{' '}
                      <strong>{formatBackendStatus(status)}</strong>
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busyId === id}
                      onClick={() => void handleStatusChange(id, 'under_review')}
                      className="rounded-xl border border-blue-300 bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-900 hover:bg-blue-100 disabled:opacity-60"
                    >
                      Mark Under Review
                    </button>
                    <button
                      type="button"
                      disabled={busyId === id}
                      onClick={() => void handleStatusChange(id, 'info_required')}
                      className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100 disabled:opacity-60"
                    >
                      Request Info
                    </button>
                    <button
                      type="button"
                      disabled={busyId === id}
                      onClick={() => void handleStatusChange(id, 'resolved')}
                      className="rounded-xl bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-60"
                    >
                      Mark Reviewed / Resolved
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </StaffLayout>
  );
}
