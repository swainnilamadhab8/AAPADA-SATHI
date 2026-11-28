import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, ClipboardList, Clock, Search } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  BackendErrorCard,
  BackendLoadingCard,
  LiveBackendBanner,
} from '../components/BackendStateView';
import { StaffPageHeader } from '../components/StaffPageHeader';
import { StatCard } from '../components/StatCard';
import { StatusBadge } from '../components/StatusBadge';
import { StaffLayout } from '../layouts/StaffLayout';
import {
  backendStatusTone,
  fetchLiveStaffReports,
  formatBackendCategory,
  formatBackendStatus,
  type BackendStaffReportSummary,
} from '../services/staffBackendService';

export function FieldVerification() {
  const navigate = useNavigate();

  const [reports, setReports] = useState<BackendStaffReportSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorState, setErrorState] = useState<{ status: number; error: string } | null>(
    null
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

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

  const fieldCases = useMemo(
    () =>
      [...reports]
        .filter(
          (r) =>
            r.status === 'field_verification_required' ||
            r.gpsStatus === 'GPS_MISMATCH' ||
            r.workflowUpdate?.workflowType === 'field_verification' ||
            r.damageAssessment?.fieldVerificationNeeded
        )
        .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()),
    [reports]
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return fieldCases.filter((rep) => {
      if (statusFilter !== 'all' && rep.status !== statusFilter) return false;
      if (!q) return true;
      return (
        rep.referenceId.toLowerCase().includes(q) ||
        (rep.locationLabel || '').toLowerCase().includes(q) ||
        rep.title.toLowerCase().includes(q)
      );
    });
  }, [fieldCases, searchQuery, statusFilter]);

  return (
    <StaffLayout
      pageTitle="Field Verification"
      breadcrumb="Field Verification"
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
    >
      <StaffPageHeader
        title="Field Verification"
        subtitle="Manage cases requiring on-site field inspection and record verification updates."
        badgeLabel="LIVE BACKEND"
      />

      <LiveBackendBanner
        onRefresh={() => void loadData()}
        refreshing={loading}
        subtitle="Synced with /api/staff/reports"
      />

      {loading && reports.length === 0 ? (
        <BackendLoadingCard />
      ) : errorState ? (
        <BackendErrorCard
          error={errorState.error}
          status={errorState.status}
          onRetry={() => void loadData()}
        />
      ) : (
        <>
          <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatCard
              label="Total Field Cases"
              value={fieldCases.length}
              delta="Live backend queue"
              icon={ClipboardList}
              tone="neutral"
            />
            <StatCard
              label="Pending Field Visit"
              value={
                fieldCases.filter((r) => r.status === 'field_verification_required').length
              }
              delta="Awaiting inspection"
              icon={Clock}
              tone="priority"
            />
            <StatCard
              label="Verified"
              value={fieldCases.filter((r) => r.status === 'verified').length}
              delta="Marked verified"
              icon={CheckCircle2}
              tone="verified"
            />
          </section>

          <section className="staff-card p-4 flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search
                className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search Report ID or location..."
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 bg-white text-xs text-slate-800"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700"
            >
              <option value="all">All Statuses</option>
              <option value="field_verification_required">Field Verification Required</option>
              <option value="verified">Verified</option>
              <option value="info_required">More Info Required</option>
              <option value="resolved">Resolved</option>
            </select>
          </section>

          <section className="staff-card overflow-hidden">
            {filtered.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500">
                No backend reports currently flagged for field verification.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      <th className="py-3 px-4">Report ID & Type</th>
                      <th className="py-3 px-4">Location</th>
                      <th className="py-3 px-4">Current Status</th>
                      <th className="py-3 px-4">Assigned Reviewer</th>
                      <th className="py-3 px-4">Last Updated</th>
                      <th className="py-3 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {filtered.map((rep) => (
                      <tr
                        key={rep.id}
                        onClick={() =>
                          navigate(
                            `/demo-staff/field-verification/${encodeURIComponent(rep.id)}`
                          )
                        }
                        className="hover:bg-slate-50 cursor-pointer"
                      >
                        <td className="py-3 px-4 space-y-0.5">
                          <p className="font-mono font-bold text-slate-800">{rep.referenceId}</p>
                          <p className="text-[11px] text-slate-500">
                            {formatBackendCategory(rep.category)}
                          </p>
                        </td>
                        <td className="py-3 px-4 text-slate-700">
                          {rep.locationLabel || 'Not provided'}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <StatusBadge
                            label={formatBackendStatus(rep.status)}
                            tone={backendStatusTone(rep.status)}
                          />
                        </td>
                        <td className="py-3 px-4 text-slate-700 whitespace-nowrap">
                          {rep.workflowUpdate?.reviewerName ||
                            rep.staffDecision?.reviewerName ||
                            'Not assigned'}
                        </td>
                        <td className="py-3 px-4 font-mono text-slate-500 whitespace-nowrap">
                          {new Date(rep.lastUpdatedAt || rep.submittedAt).toLocaleString()}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate(
                                `/demo-staff/field-verification/${encodeURIComponent(rep.id)}`
                              );
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-blue-200 bg-blue-50 text-xs font-semibold text-blue-800"
                          >
                            <span>Open Case</span>
                            <ArrowRight className="h-3 w-3" aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </StaffLayout>
  );
}
