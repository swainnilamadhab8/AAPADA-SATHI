import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight, Camera, Clock, FilterX, MapPin, Search, Sparkles } from 'lucide-react';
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

export function EvidenceQueue() {
  const navigate = useNavigate();

  const [reports, setReports] = useState<BackendStaffReportSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorState, setErrorState] = useState<{ status: number; error: string } | null>(
    null
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [decisionFilter, setDecisionFilter] = useState('all');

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

  const queueItems = useMemo(
    () =>
      [...reports]
        .filter((r) => r.photoCount > 0 || Boolean(r.assessmentResult))
        .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()),
    [reports]
  );

  const summary = useMemo(
    () => ({
      awaitingReview: queueItems.filter((r) => !r.staffDecision).length,
      withImageEvidence: queueItems.filter((r) => r.photoCount > 0).length,
      needingFieldVerification: queueItems.filter(
        (r) =>
          r.status === 'field_verification_required' ||
          r.gpsStatus === 'GPS_MISMATCH' ||
          r.assessmentResult === 'Needs Review'
      ).length,
      withAiSignals: queueItems.filter((r) => Boolean(r.aiSignalAvailable)).length,
    }),
    [queueItems]
  );

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return queueItems.filter((rep) => {
      if (typeFilter !== 'all' && rep.category !== typeFilter) return false;
      if (decisionFilter === 'pending' && rep.staffDecision) return false;
      if (decisionFilter === 'reviewed' && !rep.staffDecision) return false;
      if (!q) return true;
      return (
        rep.referenceId.toLowerCase().includes(q) ||
        (rep.locationLabel || '').toLowerCase().includes(q) ||
        rep.title.toLowerCase().includes(q)
      );
    });
  }, [queueItems, searchQuery, typeFilter, decisionFilter]);

  const hasFilters = Boolean(
    searchQuery.trim() || typeFilter !== 'all' || decisionFilter !== 'all'
  );

  return (
    <StaffLayout
      pageTitle="Evidence Review"
      breadcrumb="Evidence Queue"
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
    >
      <StaffPageHeader
        title="Evidence Review"
        subtitle="Review submitted evidence and supporting signals before taking further action."
        badgeLabel="LIVE BACKEND"
      />

      <LiveBackendBanner
        onRefresh={() => void loadData()}
        refreshing={loading}
        subtitle="Advisory verification queue from /api/staff/reports"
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
          <section aria-label="Evidence Summary">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard
                label="Evidence items awaiting review"
                value={summary.awaitingReview}
                delta="No staff decision yet"
                icon={Clock}
                tone="pending"
              />
              <StatCard
                label="Reports with image evidence"
                value={summary.withImageEvidence}
                delta="Uploaded photo(s) on server"
                icon={Camera}
                tone="neutral"
              />
              <StatCard
                label="Needing verification / review"
                value={summary.needingFieldVerification}
                delta="GPS mismatch or flagged"
                icon={MapPin}
                tone="priority"
              />
              <StatCard
                label="Reports with AI signals"
                value={summary.withAiSignals}
                delta="Advisory backend signals"
                icon={Sparkles}
                tone="verified"
              />
            </div>
          </section>

          <section className="staff-card p-4">
            <div className="flex flex-col sm:flex-row gap-2.5">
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
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="px-2.5 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700"
              >
                <option value="all">All Report Types</option>
                <option value="emergency">Emergency</option>
                <option value="damage">Personal Damage</option>
                <option value="missing_person">Missing Person</option>
              </select>

              <select
                value={decisionFilter}
                onChange={(e) => setDecisionFilter(e.target.value)}
                className="px-2.5 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700"
              >
                <option value="all">All Review States</option>
                <option value="pending">Awaiting Decision</option>
                <option value="reviewed">Decision Recorded</option>
              </select>

              {hasFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setTypeFilter('all');
                    setDecisionFilter('all');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700"
                >
                  <FilterX className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </section>

          <section className="staff-card overflow-hidden">
            {filteredItems.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500">
                No evidence reports match your current filters.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      <th className="py-3 px-4">Report ID & Type</th>
                      <th className="py-3 px-4">Location</th>
                      <th className="py-3 px-4">Submitted</th>
                      <th className="py-3 px-4">Evidence</th>
                      <th className="py-3 px-4">Assessment / Decision</th>
                      <th className="py-3 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {filteredItems.map((rep) => (
                      <tr
                        key={rep.id}
                        onClick={() =>
                          navigate(`/demo-staff/evidence/${encodeURIComponent(rep.id)}`)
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
                        <td className="py-3 px-4 font-mono text-slate-500 whitespace-nowrap">
                          {rep.submittedAt.slice(0, 10)}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap font-semibold text-slate-700">
                          {rep.photoCount} photo(s)
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap space-x-1.5">
                          {rep.assessmentResult && (
                            <StatusBadge label={rep.assessmentResult} tone="pending" />
                          )}
                          {rep.staffDecision ? (
                            <StatusBadge
                              label={rep.staffDecision.decision.replace(/_/g, ' ')}
                              tone="verified"
                            />
                          ) : (
                            <StatusBadge
                              label={formatBackendStatus(rep.status)}
                              tone={backendStatusTone(rep.status)}
                            />
                          )}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate(`/demo-staff/evidence/${encodeURIComponent(rep.id)}`);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-blue-200 bg-blue-50 text-xs font-semibold text-blue-800"
                          >
                            <span>View Evidence</span>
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
