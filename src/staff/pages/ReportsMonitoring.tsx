import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  BackendErrorCard,
  BackendLoadingCard,
  LiveBackendBanner,
} from '../components/BackendStateView';
import { StaffPageHeader } from '../components/StaffPageHeader';
import { StatusBadge } from '../components/StatusBadge';
import { StaffLayout } from '../layouts/StaffLayout';
import {
  backendStatusTone,
  fetchLiveStaffReports,
  formatBackendCategory,
  formatBackendStatus,
  type BackendStaffReportSummary,
} from '../services/staffBackendService';

const PAGE_SIZE = 6;

export function ReportsMonitoring() {
  const navigate = useNavigate();

  const [reports, setReports] = useState<BackendStaffReportSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorState, setErrorState] = useState<{ status: number; error: string } | null>(
    null
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  const loadReports = useCallback(async () => {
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
    void loadReports();
  }, [loadReports]);

  const filteredReports = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...reports]
      .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime())
      .filter((rep) => {
        if (!q) return true;
        return (
          rep.referenceId.toLowerCase().includes(q) ||
          (rep.locationLabel || '').toLowerCase().includes(q) ||
          rep.title.toLowerCase().includes(q)
        );
      });
  }, [reports, searchQuery]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredReports.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedReports = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredReports.slice(start, start + PAGE_SIZE);
  }, [filteredReports, safePage]);

  const getCasePath = (rep: BackendStaffReportSummary): string => {
    if (rep.status === 'field_verification_required') {
      return `/demo-staff/field-verification/${encodeURIComponent(rep.id)}`;
    }
    if (rep.category === 'missing_person') {
      return `/demo-staff/missing-persons/${encodeURIComponent(rep.id)}`;
    }
    if (rep.category === 'damage') {
      return `/demo-staff/damage/${encodeURIComponent(rep.id)}`;
    }
    return `/demo-staff/evidence/${encodeURIComponent(rep.id)}`;
  };

  return (
    <StaffLayout
      pageTitle="My Work Queue"
      breadcrumb="My Work Queue"
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
    >
      <StaffPageHeader
        title="My Work Queue"
        subtitle="Open a report, review the details, then record the next action."
        badgeLabel="LIVE BACKEND"
      />

      <LiveBackendBanner
        onRefresh={() => void loadReports()}
        refreshing={loading}
        subtitle="All report types are in one queue. Emergencies and field visits are listed first."
      />

      {loading && reports.length === 0 ? (
        <BackendLoadingCard />
      ) : errorState ? (
        <BackendErrorCard
          error={errorState.error}
          status={errorState.status}
          onRetry={() => void loadReports()}
        />
      ) : (
        <>
          <section aria-label="Search work queue" className="staff-card p-4 space-y-3">
            <div className="relative">
              <Search
                className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search report ID, location, or title..."
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 bg-white text-xs text-slate-800"
              />
            </div>
            <p className="text-xs text-slate-500">
              Showing <strong>{filteredReports.length}</strong> reports
            </p>
          </section>

          <section aria-label="Reports Table" className="staff-card overflow-hidden">
            {filteredReports.length === 0 ? (
              <div className="p-10 text-center space-y-2">
                <p className="text-sm font-bold text-slate-900">No reports found</p>
                <p className="text-xs text-slate-500">
                  No backend reports match your current filters.
                </p>
              </div>
            ) : (
              <>
                <div className="hidden lg:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        <th className="py-3 px-4">Report ID</th>
                        <th className="py-3 px-4">Report Type</th>
                        <th className="py-3 px-4">Title / Summary</th>
                        <th className="py-3 px-4">Location</th>
                        <th className="py-3 px-4">Submitted At</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      {paginatedReports.map((rep) => (
                        <tr
                          key={rep.id}
                          onClick={() =>
                            navigate(getCasePath(rep))
                          }
                          className="hover:bg-slate-50 cursor-pointer"
                        >
                          <td className="py-3 px-4 font-mono font-bold text-slate-800 whitespace-nowrap">
                            {rep.referenceId}
                          </td>
                          <td className="py-3 px-4 font-medium text-slate-700 whitespace-nowrap">
                            {formatBackendCategory(rep.category)}
                          </td>
                          <td className="py-3 px-4 text-slate-800 max-w-xs truncate">
                            {rep.title}
                          </td>
                          <td className="py-3 px-4 text-slate-700">
                            {rep.locationLabel || 'Not provided'}
                          </td>
                          <td className="py-3 px-4 font-mono text-slate-500 whitespace-nowrap">
                            {new Date(rep.submittedAt).toLocaleString()}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <StatusBadge
                              label={formatBackendStatus(rep.status)}
                              tone={backendStatusTone(rep.status)}
                            />
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                navigate(getCasePath(rep));
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-xs font-semibold text-blue-800"
                            >
                              <span>Open Report</span>
                              <ArrowRight className="h-3 w-3" aria-hidden="true" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="lg:hidden divide-y divide-slate-100">
                  {paginatedReports.map((rep) => (
                    <div key={rep.id} className="p-4 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-mono font-bold text-slate-800">
                          {rep.referenceId}
                        </span>
                        <StatusBadge
                          label={formatBackendStatus(rep.status)}
                          tone={backendStatusTone(rep.status)}
                        />
                      </div>
                      <p className="text-sm font-semibold text-slate-900">{rep.title}</p>
                      <p className="text-xs text-slate-600">
                        {formatBackendCategory(rep.category)} •{' '}
                        {rep.locationLabel || 'Not provided'}
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          navigate(getCasePath(rep))
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-blue-200 bg-blue-50 text-xs font-semibold text-blue-800"
                      >
                        <span>Open Report</span>
                        <ArrowRight className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="px-4 py-3 border-t border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3 flex-wrap">
                  <p className="text-xs text-slate-600">
                    Page <strong>{safePage}</strong> of <strong>{totalPages}</strong> (
                    {filteredReports.length} records)
                  </p>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={safePage <= 1}
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 disabled:opacity-45"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Prev</span>
                    </button>
                    <button
                      type="button"
                      disabled={safePage >= totalPages}
                      onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 disabled:opacity-45"
                    >
                      <span>Next</span>
                      <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </>
            )}
          </section>
        </>
      )}
    </StaffLayout>
  );
}
