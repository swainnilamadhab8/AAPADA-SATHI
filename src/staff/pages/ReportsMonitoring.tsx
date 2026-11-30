import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStaffAuth } from '../auth/StaffAuthContext';
import { BackendErrorCard, BackendLoadingCard } from '../components/BackendStateView';
import { PriorityReportCard } from '../components/PriorityBadge';
import { StaffLayout } from '../layouts/StaffLayout';
import {
  fetchLiveStaffReports,
  fetchStaffReliefApplications,
  type BackendStaffReportSummary,
} from '../services/staffBackendService';

export function ReportsMonitoring() {
  const { session } = useStaffAuth();
  const navigate = useNavigate();
  const isGuestOfficer = session?.role === 'Operations Officer';

  const [tab, setTab] = useState<'reports' | 'relief'>('reports');
  const [searchQuery, setSearchQuery] = useState('');
  const [reports, setReports] = useState<BackendStaffReportSummary[]>([]);
  const [reliefApps, setReliefApps] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);
  const [errorState, setErrorState] = useState<{ status: number; error: string } | null>(null);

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

  const filteredReports = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return reports;
    return reports.filter(
      (r) =>
        r.title.toLowerCase().includes(q) ||
        (r.description || '').toLowerCase().includes(q) ||
        (r.locationLabel || '').toLowerCase().includes(q) ||
        (r.referenceId || r.id).toLowerCase().includes(q)
    );
  }, [reports, searchQuery]);

  const pageLabel = isGuestOfficer ? 'Guest Reports' : 'Personal Reports';

  return (
    <StaffLayout
      pageTitle={pageLabel}
      breadcrumb={pageLabel}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
    >
      <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
              {isGuestOfficer ? 'Guest Mode Submissions' : 'Authenticated Citizen Cases'}
            </h1>
            <p className="text-sm text-slate-600">
              {isGuestOfficer
                ? 'Reports submitted without citizen login, sorted by AI urgency.'
                : 'Personal reports, follow-up cases, and relief applications for logged-in citizens.'}
            </p>
          </div>
          {!isGuestOfficer && (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setTab('reports')}
                className={`rounded-xl px-3.5 py-2 text-xs font-bold border ${
                  tab === 'reports'
                    ? 'bg-blue-700 text-white border-blue-700'
                    : 'bg-slate-50 text-slate-700 border-slate-200'
                }`}
              >
                Personal Reports ({reports.length})
              </button>
              <button
                type="button"
                onClick={() => setTab('relief')}
                className={`rounded-xl px-3.5 py-2 text-xs font-bold border ${
                  tab === 'relief'
                    ? 'bg-blue-700 text-white border-blue-700'
                    : 'bg-slate-50 text-slate-700 border-slate-200'
                }`}
              >
                Relief Applications ({reliefApps.length})
              </button>
            </div>
          )}
        </div>
      </section>

      {loading && <BackendLoadingCard message={`Loading ${pageLabel.toLowerCase()}...`} />}

      {!loading && errorState && (
        <BackendErrorCard
          status={errorState.status}
          error={errorState.error}
          onRetry={() => void loadData()}
        />
      )}

      {!loading && !errorState && tab === 'reports' && (
        <div className="space-y-3">
          {filteredReports.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
              No reports found in this queue.
            </div>
          ) : (
            filteredReports.map((rep) => (
              <PriorityReportCard
                key={rep.id}
                report={rep}
                onReview={(r) => navigate(`/demo-staff/reports/${encodeURIComponent(r.id)}`)}
              />
            ))
          )}
        </div>
      )}

      {!loading && !errorState && tab === 'relief' && !isGuestOfficer && (
        <div className="space-y-3">
          {reliefApps.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center space-y-1">
              <p className="text-base font-bold text-slate-900">No relief applications submitted</p>
              <p className="text-sm text-slate-600">
                Citizen relief applications from the authenticated portal will appear here.
              </p>
            </div>
          ) : (
            reliefApps.map((app, i) => (
              <div
                key={String(app.id || i)}
                className="rounded-2xl border border-slate-200 bg-white p-4 space-y-1"
              >
                <p className="text-sm font-bold text-slate-900">
                  {String(app.programTitle || app.referenceId || 'Relief Application')}
                </p>
                <p className="text-xs text-slate-600">
                  Status: {String(app.status || 'submitted')}
                </p>
              </div>
            ))
          )}
        </div>
      )}
    </StaffLayout>
  );
}
