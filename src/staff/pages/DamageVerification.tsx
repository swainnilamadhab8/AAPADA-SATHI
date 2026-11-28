import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight, Camera, CheckCircle2, Clock, FileWarning, MapPin, Search } from 'lucide-react';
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
  formatBackendStatus,
  type BackendStaffReportSummary,
} from '../services/staffBackendService';

export function DamageVerification() {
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

  const damageReports = useMemo(
    () =>
      [...reports]
        .filter((r) => r.category === 'damage')
        .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()),
    [reports]
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return damageReports.filter((rep) => {
      if (statusFilter !== 'all' && rep.status !== statusFilter) return false;
      if (!q) return true;
      return (
        rep.referenceId.toLowerCase().includes(q) ||
        (rep.damageCategory || '').toLowerCase().includes(q) ||
        (rep.locationLabel || '').toLowerCase().includes(q) ||
        rep.title.toLowerCase().includes(q)
      );
    });
  }, [damageReports, searchQuery, statusFilter]);

  return (
    <StaffLayout
      pageTitle="Damage Verification"
      breadcrumb="Damage Assessment"
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
    >
      <StaffPageHeader
        title="Damage Assessment & Verification"
        subtitle="Review citizen-reported structural, electrical, flood, and road damage cases."
        badgeLabel="LIVE BACKEND"
      />

      <LiveBackendBanner
        onRefresh={() => void loadData()}
        refreshing={loading}
        subtitle="Personal damage reports from /api/staff/reports (review only — no aid approval)"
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
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              label="Total Damage Cases"
              value={damageReports.length}
              delta="Live backend queue"
              icon={FileWarning}
              tone="neutral"
            />
            <StatCard
              label="Pending / Under Review"
              value={
                damageReports.filter(
                  (r) =>
                    r.status === 'submitted' ||
                    r.status === 'received' ||
                    r.status === 'under_review'
                ).length
              }
              delta="Awaiting damage review"
              icon={Clock}
              tone="pending"
            />
            <StatCard
              label="Field Verification"
              value={
                damageReports.filter(
                  (r) =>
                    r.status === 'field_verification_required' ||
                    r.damageAssessment?.fieldVerificationNeeded
                ).length
              }
              delta="Site inspection flagged"
              icon={MapPin}
              tone="priority"
            />
            <StatCard
              label="Assessed"
              value={damageReports.filter((r) => Boolean(r.damageAssessment)).length}
              delta="Staff assessment saved"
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
                placeholder="Search Report ID, damage category, or location..."
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 bg-white text-xs text-slate-800"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700"
            >
              <option value="all">All Statuses</option>
              <option value="submitted">Submitted</option>
              <option value="received">Received</option>
              <option value="under_review">Under Review</option>
              <option value="field_verification_required">Field Verification Required</option>
              <option value="verified">Verified</option>
              <option value="resolved">Resolved</option>
            </select>
          </section>

          <section className="staff-card overflow-hidden">
            {filtered.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500">
                No damage reports match your current filters.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      <th className="py-3 px-4">Report ID</th>
                      <th className="py-3 px-4">Damage Category</th>
                      <th className="py-3 px-4">Location</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Evidence</th>
                      <th className="py-3 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {filtered.map((rep) => (
                      <tr
                        key={rep.id}
                        onClick={() =>
                          navigate(`/demo-staff/damage/${encodeURIComponent(rep.id)}`)
                        }
                        className="hover:bg-slate-50 cursor-pointer"
                      >
                        <td className="py-3 px-4 font-mono font-bold text-slate-800 whitespace-nowrap">
                          {rep.referenceId}
                        </td>
                        <td className="py-3 px-4 font-medium text-slate-800">
                          {rep.damageAssessment?.damageCategory ||
                            rep.damageCategory ||
                            'Personal Damage'}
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
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
                            <Camera className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                            {rep.photoCount}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate(`/demo-staff/damage/${encodeURIComponent(rep.id)}`);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-blue-200 bg-blue-50 text-xs font-semibold text-blue-800"
                          >
                            <span>Review Case</span>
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
