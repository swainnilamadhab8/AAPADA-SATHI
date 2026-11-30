import { useCallback, useEffect, useMemo, useState } from 'react';
import { ShieldAlert, Users } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useStaffAuth } from '../auth/StaffAuthContext';
import { BackendErrorCard, BackendLoadingCard } from '../components/BackendStateView';
import { PriorityBadge } from '../components/PriorityBadge';
import { StaffLayout } from '../layouts/StaffLayout';
import {
  fetchLiveStaffReports,
  formatBackendStatus,
  type BackendStaffReportSummary,
} from '../services/staffBackendService';

type MissingFilter = 'all' | 'new' | 'critical' | 'under_review' | 'follow_up' | 'closed';

export function MissingPersons() {
  const { session } = useStaffAuth();
  const navigate = useNavigate();
  const isGuestOfficer = session?.role === 'Operations Officer';

  const [filter, setFilter] = useState<MissingFilter>('all');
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
    setReports(res.reports.filter((r) => r.category === 'missing_person'));
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filtered = useMemo(() => {
    return reports.filter((r) => {
      if (filter === 'new') return ['submitted', 'received', 'forwarded'].includes(r.status);
      if (filter === 'critical') return r.effectivePriority === 'critical';
      if (filter === 'under_review') return r.status === 'under_review';
      if (filter === 'follow_up') {
        return ['info_required', 'field_verification_required'].includes(r.status);
      }
      if (filter === 'closed') return r.status === 'resolved' || r.status === 'rejected';
      return true;
    });
  }, [filter, reports]);

  return (
    <StaffLayout pageTitle="Missing Persons" breadcrumb="Missing Persons">
      <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-rose-700" aria-hidden="true" />
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
              Missing-Person Cases
            </h1>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 border border-rose-200 px-3 py-1 text-xs font-bold text-rose-900">
            <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
            {isGuestOfficer ? 'Reporter contacts masked' : 'Authorized Case Access'}
          </span>
        </div>
        <p className="text-sm text-slate-600">
          Sensitive missing-person reports are kept separated from the public map and restricted by role.
        </p>

        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'new', label: 'New Cases' },
              { id: 'critical', label: 'Critical Cases' },
              { id: 'under_review', label: 'Under Review' },
              { id: 'follow_up', label: 'Follow-up' },
              { id: 'closed', label: 'Located / Closed' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold border ${
                filter === f.id
                  ? 'bg-blue-700 text-white border-blue-700'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </section>

      {loading && <BackendLoadingCard message="Loading missing-person cases..." />}

      {!loading && errorState && (
        <BackendErrorCard
          status={errorState.status}
          error={errorState.error}
          onRetry={() => void loadData()}
        />
      )}

      {!loading && !errorState && filtered.length === 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
          No missing-person cases match this filter in your queue.
        </div>
      )}

      {!loading && !errorState && filtered.length > 0 && (
        <div className="space-y-3">
          {filtered.map((rep) => (
            <article
              key={rep.id}
              className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <PriorityBadge priority={rep.effectivePriority} />
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-800">
                    {formatBackendStatus(rep.status)}
                  </span>
                  <span className="text-xs font-mono text-slate-500">
                    {rep.referenceId || rep.id}
                  </span>
                </div>
                <h2 className="text-base font-bold text-slate-900">
                  {rep.missingPersonMasked ? `Missing Person (${rep.missingPersonMasked})` : rep.title}
                </h2>
                {rep.aiPriority?.explanation && (
                  <p className="text-xs text-slate-700">{rep.aiPriority.explanation}</p>
                )}
                <p className="text-xs text-slate-500">
                  Location: {rep.locationLabel || 'Odisha'} •{' '}
                  {new Date(rep.submittedAt).toLocaleString('en-IN')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate(`/demo-staff/reports/${encodeURIComponent(rep.id)}`)}
                className="rounded-xl bg-blue-700 px-4 py-2 text-xs font-bold text-white hover:bg-blue-800"
              >
                Review Case
              </button>
            </article>
          ))}
        </div>
      )}
    </StaffLayout>
  );
}
