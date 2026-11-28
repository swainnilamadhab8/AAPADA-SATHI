import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowUpDown, ClipboardList, LogIn, RefreshCw, WifiOff } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { AppShell } from '../components/layout';
import { PendingQueueCard } from '../components/offline/PendingQueueCard';
import { CitizenReportListCard } from '../components/reports/CitizenReportListCard';
import { useConnectivity } from '../context/ConnectivityContext';
import { normalizeQueueStatus } from '../services/offlineQueueService';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  SearchInput,
} from '../components/ui';
import { useLanguage } from '../i18n/LanguageContext';
import { ROUTES, reportDetailPath } from '../routes/routes';
import {
  fetchAllMyReports,
  type CitizenReportCategory,
  type CitizenReportRecord,
} from '../services/myReportsService';

type CategoryFilter = 'all' | CitizenReportCategory;
type SortOrder = 'newest' | 'oldest';

export function MyReportsPage() {
  const { t } = useLanguage();
  const { isAuthenticated, user } = useAuth();
  const { queuedItems } = useConnectivity();
  const navigate = useNavigate();

  const [reports, setReports] = useState<CitizenReportRecord[]>([]);
  const [fromCache, setFromCache] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [sortOrder, setSortOrder] = useState<SortOrder>('newest');
  const [searchQuery, setSearchQuery] = useState('');

  const loadReports = useCallback(async () => {
    if (!isAuthenticated || !user) return;
    setLoading(true);
    setError(false);
    try {
      const res = await fetchAllMyReports(user.id);
      setReports(res.reports);
      setFromCache(res.fromCache);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, user]);

  const syncedCount = useMemo(
    () => queuedItems.filter((i) => normalizeQueueStatus(i.status) === 'SYNCED').length,
    [queuedItems]
  );

  useEffect(() => {
    void loadReports();
  }, [loadReports, syncedCount]);

  const summary = useMemo(() => {
    let underReview = 0;
    let actionRequired = 0;
    let resolved = 0;
    for (const r of reports) {
      if (r.status === 'under_review' || r.status === 'in_progress' || r.status === 'received') {
        underReview += 1;
      } else if (r.status === 'info_required') {
        actionRequired += 1;
      } else if (r.status === 'resolved' || r.status === 'closed') {
        resolved += 1;
      }
    }
    return { total: reports.length, underReview, actionRequired, resolved };
  }, [reports]);

  const filteredReports = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = reports.filter((r) => {
      if (categoryFilter !== 'all' && r.category !== categoryFilter) return false;
      if (q) {
        const hay = `${r.title} ${r.referenceId ?? ''} ${r.locationLabel ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      const cmp = a.submittedAt.localeCompare(b.submittedAt);
      return sortOrder === 'newest' ? -cmp : cmp;
    });
  }, [reports, categoryFilter, searchQuery, sortOrder]);

  const filterChips: { value: CategoryFilter; label: string }[] = [
    { value: 'all', label: t.myReports.tabAll },
    { value: 'emergency', label: t.myReports.tabEmergency },
    { value: 'damage', label: t.myReports.tabDamage },
    { value: 'missing_person', label: t.myReports.tabMissing },
    { value: 'relief', label: t.myReports.tabRelief },
  ];

  return (
    <AppShell title={t.myReports.pageTitle}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-slate-600 leading-snug">{t.myReports.intro}</p>
        {isAuthenticated && (
          <Button
            variant="outline"
            loading={loading}
            leftIcon={<RefreshCw className="h-4 w-4" aria-hidden="true" />}
            onClick={() => void loadReports()}
          >
            {t.myReports.refreshBtn}
          </Button>
        )}
      </div>

      <PendingQueueCard />

      {!isAuthenticated ? (
        <Card className="text-center py-8 px-5 space-y-4">
          <div className="mx-auto h-14 w-14 rounded-2xl bg-royal-50 text-royal-600 flex items-center justify-center">
            <LogIn className="h-7 w-7" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-navy-900">
              {t.home.recentReportsGuestTitle}
            </h2>
            <p className="text-sm text-slate-600 max-w-xs mx-auto">
              {t.home.recentReportsGuestDesc}
            </p>
          </div>
          <Button
            variant="primary"
            fullWidth
            leftIcon={<LogIn className="h-5 w-5" aria-hidden="true" />}
            onClick={() => navigate(ROUTES.login)}
          >
            {t.home.recentReportsLoginBtn}
          </Button>
        </Card>
      ) : (
        <>
          {/* Summary Cards (Strictly from actual backend records) */}
          <div className="grid grid-cols-2 gap-2.5">
            <Card padding="sm" className="text-center space-y-0.5">
              <p className="text-2xl font-bold text-navy-900">{summary.total}</p>
              <p className="text-xs font-semibold text-slate-600">{t.myReports.summaryTotal}</p>
            </Card>
            <Card padding="sm" className="text-center space-y-0.5">
              <p className="text-2xl font-bold text-amber-600">{summary.underReview}</p>
              <p className="text-xs font-semibold text-slate-600">
                {t.myReports.summaryUnderReview}
              </p>
            </Card>
            <Card padding="sm" className="text-center space-y-0.5">
              <p className="text-2xl font-bold text-red-600">{summary.actionRequired}</p>
              <p className="text-xs font-semibold text-slate-600">
                {t.myReports.summaryActionRequired}
              </p>
            </Card>
            <Card padding="sm" className="text-center space-y-0.5">
              <p className="text-2xl font-bold text-teal-600">{summary.resolved}</p>
              <p className="text-xs font-semibold text-slate-600">
                {t.myReports.summaryResolved}
              </p>
            </Card>
          </div>

          {fromCache && (
            <div className="flex items-center gap-2 text-xs font-medium text-amber-900 bg-amber-50 border border-amber-200 rounded-xl p-3">
              <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t.myReports.cachedNotice}</span>
            </div>
          )}

          {/* Search & Sort */}
          <div className="space-y-2.5">
            <SearchInput
              label={t.myReports.searchLabel}
              placeholder={t.myReports.searchPlaceholder}
              clearLabel={t.myReports.searchClear}
              value={searchQuery}
              onChange={setSearchQuery}
            />

            <div className="flex items-center justify-end">
              <button
                type="button"
                onClick={() => setSortOrder((s) => (s === 'newest' ? 'oldest' : 'newest'))}
                className="min-h-10 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-navy-900 inline-flex items-center gap-1.5 hover:border-royal-600"
              >
                <ArrowUpDown className="h-3.5 w-3.5 text-royal-600" aria-hidden="true" />
                <span>
                  {sortOrder === 'newest' ? t.myReports.sortNewest : t.myReports.sortOldest}
                </span>
              </button>
            </div>
          </div>

          {/* Category Filters */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1" role="group">
            {filterChips.map((chip) => {
              const selected = categoryFilter === chip.value;
              return (
                <button
                  key={chip.value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setCategoryFilter(chip.value)}
                  className={[
                    'min-h-10 px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border transition-colors',
                    selected
                      ? 'bg-navy-900 text-white border-navy-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-royal-600',
                  ].join(' ')}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>

          {loading ? (
            <LoadingState />
          ) : error ? (
            <ErrorState onRetry={() => void loadReports()} />
          ) : reports.length === 0 ? (
            <Card className="text-center py-8 px-5 space-y-4">
              <div className="mx-auto h-14 w-14 rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center">
                <ClipboardList className="h-7 w-7" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <h2 className="text-lg font-bold text-navy-900">{t.myReports.emptyTitle}</h2>
                <p className="text-sm text-slate-600 max-w-xs mx-auto">
                  {t.myReports.emptyDesc}
                </p>
              </div>
              <div className="grid grid-cols-1 gap-2.5 pt-1">
                <Button variant="primary" fullWidth onClick={() => navigate(ROUTES.report)}>
                  {t.myReports.reportDamageBtn}
                </Button>
                <Button
                  variant="outline"
                  fullWidth
                  onClick={() => navigate(ROUTES.needAssistance)}
                >
                  {t.myReports.requestAssistanceBtn}
                </Button>
              </div>
            </Card>
          ) : filteredReports.length === 0 ? (
            <EmptyState
              title={t.recovery.emptyFilteredTitle}
              description={t.recovery.emptyFilteredDesc}
              actionLabel={t.myReports.tabAll}
              onAction={() => {
                setCategoryFilter('all');
                setSearchQuery('');
              }}
            />
          ) : (
            <div className="space-y-3">
              {filteredReports.map((report) => (
                <CitizenReportListCard
                  key={report.id}
                  report={report}
                  onViewDetails={(r) => navigate(reportDetailPath(r.id))}
                />
              ))}
            </div>
          )}
        </>
      )}
    </AppShell>
  );
}
