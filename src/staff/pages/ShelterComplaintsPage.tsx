import { useCallback, useEffect, useMemo, useState } from 'react';
import { Building2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { BackendErrorCard, BackendLoadingCard } from '../components/BackendStateView';
import { PriorityReportCard } from '../components/PriorityBadge';
import { StaffLayout } from '../layouts/StaffLayout';
import {
  fetchLiveStaffReports,
  isReportClosed,
  type BackendStaffReportSummary,
} from '../services/staffBackendService';

type ShelterFilter = 'all' | 'critical' | 'high' | 'pending' | 'in_progress' | 'resolved';

export function ShelterComplaintsPage() {
  const navigate = useNavigate();
  const [filter, setFilter] = useState<ShelterFilter>('all');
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
    setReports(
      res.reports.filter(
        (r) =>
          r.category === 'shelter_complaint' ||
          `${r.title} ${r.description || ''}`.toLowerCase().includes('shelter')
      )
    );
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filtered = useMemo(() => {
    return reports.filter((r) => {
      if (filter === 'critical') return r.effectivePriority === 'critical';
      if (filter === 'high') return r.effectivePriority === 'high';
      if (filter === 'pending') return !isReportClosed(r.status) && r.status !== 'in_progress';
      if (filter === 'in_progress') return r.status === 'in_progress' || r.status === 'action_taken';
      if (filter === 'resolved') return r.status === 'resolved';
      return true;
    });
  }, [filter, reports]);

  return (
    <StaffLayout pageTitle="Shelter Complaints" breadcrumb="Shelter Complaints">
      <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Building2 className="h-5 w-5 text-blue-700" aria-hidden="true" />
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
            Shelter Complaints
          </h1>
        </div>
        <p className="text-sm text-slate-600">
          Track shelter safety, crowding, water, power, and hygiene complaints reported in your queue.
        </p>
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'critical', label: 'Critical' },
              { id: 'high', label: 'High' },
              { id: 'pending', label: 'Pending' },
              { id: 'in_progress', label: 'In Progress' },
              { id: 'resolved', label: 'Resolved' },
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

      {loading && <BackendLoadingCard message="Loading shelter complaints..." />}

      {!loading && errorState && (
        <BackendErrorCard
          status={errorState.status}
          error={errorState.error}
          onRetry={() => void loadData()}
        />
      )}

      {!loading && !errorState && filtered.length === 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center space-y-1">
          <p className="text-base font-bold text-slate-900">No shelter complaints in this filter</p>
          <p className="text-sm text-slate-600">
            Any citizen shelter safety or supply complaints routed to your desk will appear here.
          </p>
        </div>
      )}

      {!loading && !errorState && filtered.length > 0 && (
        <div className="space-y-3">
          {filtered.map((rep) => (
            <PriorityReportCard
              key={rep.id}
              report={rep}
              onReview={(r) => navigate(`/demo-staff/reports/${encodeURIComponent(r.id)}`)}
            />
          ))}
        </div>
      )}
    </StaffLayout>
  );
}
