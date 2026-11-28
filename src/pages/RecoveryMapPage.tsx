import { useMemo, useState } from 'react';
import { List, Map as MapIcon, RefreshCw, ShieldCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { AppShell } from '../components/layout';
import {
  RecoveryMapCanvas,
  RecoveryReportCard,
  resolveRecoveryReportText,
} from '../components/recovery';
import {
  Button,
  EmptyState,
  ErrorState,
  LoadingState,
  SearchInput,
} from '../components/ui';
import { useRecovery } from '../context/RecoveryContext';
import { useShelters } from '../context/SheltersContext';
import { useLanguage } from '../i18n/LanguageContext';
import { recoveryDetailPath } from '../routes/routes';
import type { RecoveryCategory, RecoveryStatus } from '../services/recoveryService';

type ViewMode = 'map' | 'list';
type CategoryFilter = 'all' | RecoveryCategory;
type StatusFilter = 'all' | Exclude<RecoveryStatus, 'unable_to_verify'>;

export function RecoveryMapPage() {
  const { language, t } = useLanguage();
  const navigate = useNavigate();
  const { reports, fromCache, lastUpdated, loading, error, refreshReports } = useRecovery();
  const { userLocation, requestLocation } = useShelters();

  const [viewMode, setViewMode] = useState<ViewMode>('map');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  const filteredReports = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return reports.filter((r) => {
      if (categoryFilter !== 'all' && r.category !== categoryFilter) return false;
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (q) {
        const text = resolveRecoveryReportText(r, language);
        const hay = `${text.title} ${text.shortDescription} ${r.locality} ${r.referenceId}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [reports, categoryFilter, statusFilter, searchQuery, language]);

  const categoryChips: { value: CategoryFilter; label: string }[] = [
    { value: 'all', label: t.recovery.filterAll },
    { value: 'tree', label: t.recovery.catTree },
    { value: 'electric_pole', label: t.recovery.catElectricPole },
    { value: 'road', label: t.recovery.catRoad },
    { value: 'building', label: t.recovery.catBuilding },
    { value: 'flooding', label: t.recovery.catFlooding },
    { value: 'infrastructure', label: t.recovery.catInfrastructure },
    { value: 'shelter', label: t.recovery.catShelter },
    { value: 'other', label: t.recovery.catOther },
  ];

  const statusChips: { value: StatusFilter; label: string }[] = [
    { value: 'all', label: t.recovery.filterAll },
    { value: 'submitted', label: t.recovery.statusSubmitted },
    { value: 'under_review', label: t.recovery.statusUnderReview },
    { value: 'verified', label: t.recovery.statusVerified },
    { value: 'forwarded', label: t.recovery.statusForwarded },
    { value: 'resolved', label: t.recovery.statusResolved },
  ];

  return (
    <AppShell title={t.recovery.pageTitle} showBack>
      <p className="text-sm text-slate-600 leading-relaxed">{t.recovery.intro}</p>

      <SearchInput
        label={t.recovery.searchLabel}
        placeholder={t.recovery.searchPlaceholder}
        clearLabel={t.recovery.searchClear}
        value={searchQuery}
        onChange={setSearchQuery}
      />

      {/* Map/List Toggle & Refresh */}
      <div className="flex items-center justify-between gap-2">
        <div className="grid grid-cols-2 gap-1 bg-slate-200/70 p-1 rounded-xl" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'map'}
            onClick={() => setViewMode('map')}
            className={[
              'min-h-10 px-3.5 py-1.5 rounded-lg text-sm font-bold inline-flex items-center gap-1.5 transition-colors',
              viewMode === 'map' ? 'bg-white text-navy-900 shadow-sm' : 'text-slate-600',
            ].join(' ')}
          >
            <MapIcon className="h-4 w-4" aria-hidden="true" />
            <span>{t.map.mapViewBtn}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'list'}
            onClick={() => setViewMode('list')}
            className={[
              'min-h-10 px-3.5 py-1.5 rounded-lg text-sm font-bold inline-flex items-center gap-1.5 transition-colors',
              viewMode === 'list' ? 'bg-white text-navy-900 shadow-sm' : 'text-slate-600',
            ].join(' ')}
          >
            <List className="h-4 w-4" aria-hidden="true" />
            <span>{t.map.listViewBtn}</span>
          </button>
        </div>

        <Button
          variant="outline"
          loading={loading}
          leftIcon={<RefreshCw className="h-4 w-4" aria-hidden="true" />}
          onClick={() => void refreshReports()}
        >
          {t.shelters.refreshBtn}
        </Button>
      </div>

      {/* Category Filter */}
      <div className="space-y-1.5">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-600 px-0.5">
          {t.recovery.categoryFilterLabel}
        </p>
        <div className="flex items-center gap-2 overflow-x-auto pb-1" role="group">
          {categoryChips.map((chip) => {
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
      </div>

      {/* Status Filter */}
      <div className="space-y-1.5">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-600 px-0.5">
          {t.recovery.statusFilterLabel}
        </p>
        <div className="flex items-center gap-2 overflow-x-auto pb-1" role="group">
          {statusChips.map((chip) => {
            const selected = statusFilter === chip.value;
            return (
              <button
                key={chip.value}
                type="button"
                aria-pressed={selected}
                onClick={() => setStatusFilter(chip.value)}
                className={[
                  'min-h-10 px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border transition-colors',
                  selected
                    ? 'bg-royal-600 text-white border-royal-600'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-royal-600',
                ].join(' ')}
              >
                {chip.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Content */}
      {fromCache && (
        <p className="text-xs font-medium text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
          {t.offline.cachedDataNotice}
          {lastUpdated ? ` (${t.offline.lastUpdatedPrefix}: ${lastUpdated})` : ''}
        </p>
      )}
      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState onRetry={() => void refreshReports()} />
      ) : viewMode === 'map' ? (
        <RecoveryMapCanvas
          reports={filteredReports}
          userLocation={userLocation}
          onRecenter={requestLocation}
          onOpenReportDetails={(r) => navigate(recoveryDetailPath(r.id))}
        />
      ) : reports.length === 0 ? (
        <EmptyState
          title={t.recovery.emptyTitle}
          description={t.recovery.emptyDesc}
        />
      ) : filteredReports.length === 0 ? (
        <EmptyState
          title={t.recovery.emptyFilteredTitle}
          description={t.recovery.emptyFilteredDesc}
          actionLabel={t.recovery.filterAll}
          onAction={() => {
            setCategoryFilter('all');
            setStatusFilter('all');
            setSearchQuery('');
          }}
        />
      ) : (
        <div className="space-y-3">
          {filteredReports.map((report) => (
            <RecoveryReportCard
              key={report.id}
              report={report}
              onViewDetails={(r) => navigate(recoveryDetailPath(r.id))}
            />
          ))}
        </div>
      )}

      {/* Privacy Notice */}
      <p className="text-xs text-center text-slate-500 flex items-center justify-center gap-1.5 px-2">
        <ShieldCheck className="h-4 w-4 text-teal-600 shrink-0" aria-hidden="true" />
        <span>{t.recovery.privacyNotice}</span>
      </p>
    </AppShell>
  );
}
