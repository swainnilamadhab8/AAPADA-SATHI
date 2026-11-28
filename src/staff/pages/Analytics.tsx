import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  ClipboardList,
  Clock,
  FilterX,
  MapPin,
} from 'lucide-react';
import {
  BackendErrorCard,
  BackendLoadingCard,
  LiveBackendBanner,
} from '../components/BackendStateView';
import { CategoryDonutChart } from '../components/CategoryDonutChart';
import { ReportActivityChart } from '../components/ReportActivityChart';
import { StaffPageHeader } from '../components/StaffPageHeader';
import { StatCard } from '../components/StatCard';
import { StatusBadge } from '../components/StatusBadge';
import { StaffLayout } from '../layouts/StaffLayout';
import {
  fetchLiveStaffReports,
  formatBackendStatus,
  type BackendStaffReportSummary,
} from '../services/staffBackendService';

export function Analytics() {
  const [reports, setReports] = useState<BackendStaffReportSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorState, setErrorState] = useState<{ status: number; error: string } | null>(
    null
  );

  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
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

  const filtered = useMemo(
    () =>
      reports.filter((r) => {
        const d = r.submittedAt.slice(0, 10);
        if (dateFrom && d < dateFrom) return false;
        if (dateTo && d > dateTo) return false;
        if (categoryFilter !== 'all' && r.category !== categoryFilter) return false;
        if (statusFilter !== 'all' && r.status !== statusFilter) return false;
        return true;
      }),
    [reports, dateFrom, dateTo, categoryFilter, statusFilter]
  );

  const categories = useMemo(() => {
    const safeTotal = filtered.length || 1;
    return [
      {
        category: 'Emergency' as const,
        count: filtered.filter((r) => r.category === 'emergency').length,
        accentColor: '#dc2626',
      },
      {
        category: 'Personal Damage' as const,
        count: filtered.filter((r) => r.category === 'damage').length,
        accentColor: '#ea580c',
      },
      {
        category: 'Missing Persons' as const,
        count: filtered.filter((r) => r.category === 'missing_person').length,
        accentColor: '#1d4ed8',
      },
    ].map((c) => ({
      ...c,
      percentage: filtered.length ? Math.round((c.count / safeTotal) * 100) : 0,
    }));
  }, [filtered]);

  const dailyActivity = useMemo(() => {
    const dates = Array.from(
      new Set(filtered.map((r) => r.submittedAt.slice(0, 10)))
    ).sort();
    return dates.map((date) => {
      const day = filtered.filter((r) => r.submittedAt.slice(0, 10) === date);
      const [, m, d] = date.split('-');
      return {
        date,
        label: `${d}/${m}`,
        total: day.length,
        emergency: day.filter((r) => r.category === 'emergency').length,
        damage: day.filter((r) => r.category === 'damage').length,
        missing: day.filter((r) => r.category === 'missing_person').length,
      };
    });
  }, [filtered]);

  const byStatus = useMemo(() => {
    const safeTotal = filtered.length || 1;
    const keys = Array.from(new Set(filtered.map((r) => r.status)));
    return keys.map((k) => {
      const count = filtered.filter((r) => r.status === k).length;
      return {
        label: formatBackendStatus(k),
        count,
        percentage: filtered.length ? Math.round((count / safeTotal) * 100) : 0,
      };
    });
  }, [filtered]);

  const byLocation = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of filtered) {
      const loc = r.locationLabel || 'Not provided';
      map.set(loc, (map.get(loc) || 0) + 1);
    }
    return Array.from(map.entries())
      .map(([location, count]) => ({ location, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);
  }, [filtered]);

  const hasFilters = Boolean(
    dateFrom || dateTo || categoryFilter !== 'all' || statusFilter !== 'all'
  );

  return (
    <StaffLayout pageTitle="Analytics & Operations Insights" breadcrumb="Analytics">
      <StaffPageHeader
        title="Analytics & Operations Insights"
        subtitle="Aggregated counts calculated live from /api/staff/reports (no PII exposed)."
        badgeLabel="LIVE BACKEND"
      />

      <LiveBackendBanner
        onRefresh={() => void loadData()}
        refreshing={loading}
        subtitle={`Live aggregation across ${reports.length} backend records`}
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
          <section className="staff-card p-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              <input
                type="date"
                aria-label="From Date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="px-2.5 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700"
              />
              <input
                type="date"
                aria-label="To Date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="px-2.5 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700"
              />
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="px-2.5 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700"
              >
                <option value="all">All Types</option>
                <option value="emergency">Emergency</option>
                <option value="damage">Personal Damage</option>
                <option value="missing_person">Missing Persons</option>
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-2.5 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700"
              >
                <option value="all">All Statuses</option>
                <option value="submitted">Submitted</option>
                <option value="received">Received</option>
                <option value="under_review">Under Review</option>
                <option value="field_verification_required">Field Verification Required</option>
                <option value="verified">Verified</option>
                <option value="resolved">Resolved</option>
              </select>
            </div>
            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setDateFrom('');
                  setDateTo('');
                  setCategoryFilter('all');
                  setStatusFilter('all');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700"
              >
                <FilterX className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reset Filters</span>
              </button>
            )}
          </section>

          {filtered.length === 0 ? (
            <div className="staff-card p-10 text-center space-y-2">
              <BarChart3 className="h-8 w-8 text-slate-400 mx-auto" aria-hidden="true" />
              <p className="text-sm font-bold text-slate-900">
                No backend reports match the selected filters
              </p>
            </div>
          ) : (
            <>
              <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard
                  label="Total Reports"
                  value={filtered.length}
                  delta="Live filtered total"
                  icon={ClipboardList}
                  tone="neutral"
                />
                <StatCard
                  label="Needing Review"
                  value={
                    filtered.filter(
                      (r) =>
                        r.status === 'submitted' ||
                        r.status === 'received' ||
                        r.status === 'under_review'
                    ).length
                  }
                  delta="Submitted / Under Review"
                  icon={Clock}
                  tone="pending"
                />
                <StatCard
                  label="Field Verification Required"
                  value={
                    filtered.filter((r) => r.status === 'field_verification_required').length
                  }
                  delta="Flagged for site visit"
                  icon={AlertTriangle}
                  tone="priority"
                />
                <StatCard
                  label="Resolved Reports"
                  value={filtered.filter((r) => r.status === 'resolved').length}
                  delta="Marked resolved"
                  icon={CheckCircle2}
                  tone="resolved"
                />
              </section>

              <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <ReportActivityChart data={dailyActivity} />
                <CategoryDonutChart
                  categories={categories}
                  totalCount={filtered.length}
                />
              </section>

              <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="staff-card p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-slate-900">Reports by Status</h3>
                    <StatusBadge label="Live Counts" tone="verified" />
                  </div>
                  <div className="space-y-2.5">
                    {byStatus.map((item) => (
                      <div key={item.label} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="font-medium text-slate-700">{item.label}</span>
                          <span className="font-mono text-slate-600">
                            {item.count} ({item.percentage}%)
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-blue-600"
                            style={{ width: `${item.percentage}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="staff-card p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                      <MapPin className="h-4 w-4 text-blue-700" aria-hidden="true" />
                      <span>Top Locations (Aggregated)</span>
                    </h3>
                    <StatusBadge label="No PII" tone="neutral" />
                  </div>
                  <div className="space-y-2">
                    {byLocation.map((loc) => (
                      <div
                        key={loc.location}
                        className="flex justify-between text-xs py-1 border-b border-slate-100 last:border-b-0"
                      >
                        <span className="font-medium text-slate-700">{loc.location}</span>
                        <span className="font-mono text-slate-600">{loc.count}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </section>

              <section className="staff-card p-4 bg-slate-50/70 text-xs text-slate-600">
                <strong>Unavailable:</strong> Automated SLA response-time calculations and
                predictive forecasting are not supported by the current backend schema.
              </section>
            </>
          )}
        </>
      )}
    </StaffLayout>
  );
}
