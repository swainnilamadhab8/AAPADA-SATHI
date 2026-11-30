import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useStaffAuth } from '../auth/StaffAuthContext';
import { BackendErrorCard, BackendLoadingCard } from '../components/BackendStateView';
import { PriorityReportCard } from '../components/PriorityBadge';
import { PriorityOverrideModal } from '../components/PriorityOverrideModal';
import { StaffLayout } from '../layouts/StaffLayout';
import {
  fetchLiveStaffReports,
  isReportClosed,
  type BackendStaffReportSummary,
} from '../services/staffBackendService';

type QueueFilter =
  | 'all'
  | 'my_assigned'
  | 'critical'
  | 'high'
  | 'medium'
  | 'normal'
  | 'new'
  | 'in_progress'
  | 'waiting_for_info'
  | 'escalated'
  | 'resolved'
  | 'pending'
  | 'reviewed';

const FILTER_OPTIONS: Array<{ id: QueueFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'my_assigned', label: 'My Assigned' },
  { id: 'critical', label: 'Critical' },
  { id: 'high', label: 'High' },
  { id: 'medium', label: 'Medium' },
  { id: 'normal', label: 'Normal' },
  { id: 'new', label: 'New' },
  { id: 'in_progress', label: 'In Progress' },
  { id: 'waiting_for_info', label: 'Waiting for Information' },
  { id: 'escalated', label: 'Escalated' },
  { id: 'resolved', label: 'Resolved' },
];

export function PriorityQueuePage() {
  const { session } = useStaffAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialFilter = (searchParams.get('priority') as QueueFilter) || 'all';

  const [filter, setFilter] = useState<QueueFilter>(
    FILTER_OPTIONS.some((f) => f.id === initialFilter) ? initialFilter : 'all'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [reports, setReports] = useState<BackendStaffReportSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorState, setErrorState] = useState<{ status: number; error: string } | null>(null);
  const [overrideTarget, setOverrideTarget] = useState<BackendStaffReportSummary | null>(null);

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

  const handleFilterChange = (next: QueueFilter) => {
    setFilter(next);
    if (['critical', 'high', 'medium', 'normal'].includes(next)) {
      setSearchParams({ priority: next });
    } else {
      setSearchParams({});
    }
  };

  const filteredReports = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return reports.filter((r) => {
      if (filter === 'my_assigned' && r.assignment?.assignedStaffId !== session?.staffId) {
        return false;
      }
      if (filter === 'new' && !['submitted', 'received', 'forwarded'].includes(r.status)) {
        return false;
      }
      if (filter === 'in_progress' && r.ownershipStatus !== 'in_progress') return false;
      if (filter === 'waiting_for_info' && r.ownershipStatus !== 'waiting_for_info') return false;
      if (filter === 'escalated' && r.ownershipStatus !== 'escalated' && !r.escalatedToBoth) {
        return false;
      }
      if (filter === 'resolved' && !isReportClosed(r.status)) return false;
      if (filter === 'pending' && isReportClosed(r.status)) return false;
      if (
        filter === 'reviewed' &&
        ['submitted', 'received', 'forwarded'].includes(r.status)
      ) {
        return false;
      }
      if (['critical', 'high', 'medium', 'normal'].includes(filter)) {
        if ((r.effectivePriority || 'normal') !== filter) return false;
      }
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        (r.description || '').toLowerCase().includes(q) ||
        (r.locationLabel || '').toLowerCase().includes(q) ||
        (r.referenceId || r.id).toLowerCase().includes(q)
      );
    });
  }, [filter, reports, searchQuery, session?.staffId]);

  const isGuestOfficer = session?.role === 'Operations Officer';

  return (
    <StaffLayout
      pageTitle="Priority Queue"
      breadcrumb="Priority Queue"
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
    >
      <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
              AI Priority Queue
            </h1>
            <p className="text-sm text-slate-600">
              {isGuestOfficer
                ? 'Showing Guest Mode submissions ordered by urgency.'
                : 'Showing authenticated citizen submissions ordered by urgency.'}
            </p>
          </div>
          <span className="rounded-full bg-blue-50 border border-blue-200 px-3 py-1 text-xs font-bold text-blue-900">
            {filteredReports.length} reports
          </span>
        </div>

        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Priority filters">
          {FILTER_OPTIONS.map((opt) => {
            const active = filter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleFilterChange(opt.id)}
                className={`rounded-xl px-3.5 py-2 text-xs font-bold transition-colors border ${
                  active
                    ? 'bg-blue-700 text-white border-blue-700'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </section>

      {loading && <BackendLoadingCard message="Loading priority queue..." />}

      {!loading && errorState && (
        <BackendErrorCard
          status={errorState.status}
          error={errorState.error}
          onRetry={() => void loadData()}
        />
      )}

      {!loading && !errorState && filteredReports.length === 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center space-y-1">
          <p className="text-base font-bold text-slate-900">No matching reports</p>
          <p className="text-sm text-slate-600">
            Try switching to "All" or clearing your search filter.
          </p>
        </div>
      )}

      {!loading && !errorState && filteredReports.length > 0 && (
        <div className="space-y-3">
          {filteredReports.map((report) => (
            <PriorityReportCard
              key={report.id}
              report={report}
              onReview={(r) => navigate(`/demo-staff/reports/${encodeURIComponent(r.id)}`)}
              onChangePriority={(r) => setOverrideTarget(r)}
            />
          ))}
        </div>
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
