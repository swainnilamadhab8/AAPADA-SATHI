import { useEffect, useMemo, useState } from 'react';
import { Bell, CheckCircle2, ClipboardList, History, RefreshCw } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { AlertListCard } from '../components/alerts';
import { AppShell } from '../components/layout';
import { Button, Card, EmptyState, ErrorState, ListenButton, LoadingState, StatusBadge } from '../components/ui';
import { useAlerts } from '../context/AlertsContext';
import { useLanguage } from '../i18n/LanguageContext';
import { alertDetailPath } from '../routes/routes';
import { getApiBaseUrl, type AlertSeverity, type DisasterAlert } from '../services/alertsService';

type AlertsTab = 'active' | 'updates' | 'history';
type SeverityFilter = 'all' | AlertSeverity;

interface CitizenStatusNotification {
  id: string;
  kind: string;
  channel: string;
  reportId?: string;
  referenceId?: string;
  status?: string | null;
  area?: string;
  titleEn: string;
  titleOr?: string;
  messageEn: string;
  messageOr?: string;
  updatedBy?: string | null;
  deliveryStatus?: string;
  createdAt: string;
}

export function AlertsPage() {
  const { t, language } = useLanguage();
  const navigate = useNavigate();
  const {
    activeAlerts,
    historyAlerts,
    readIds,
    unreadCount,
    loading,
    error,
    refreshAlerts,
  } = useAlerts();

  const [tab, setTab] = useState<AlertsTab>('active');
  const [severityFilter, setSeverityFilter] = useState<SeverityFilter>('all');
  const [reportUpdates, setReportUpdates] = useState<CitizenStatusNotification[]>([]);
  const [updatesLoading, setUpdatesLoading] = useState(false);

  useEffect(() => {
    const baseUrl = getApiBaseUrl();
    if (!baseUrl) return;
    let cancelled = false;
    setUpdatesLoading(true);
    fetch(`${baseUrl}/api/citizen/notifications`, { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (!cancelled && Array.isArray(data)) {
          setReportUpdates(data as CitizenStatusNotification[]);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setUpdatesLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const filteredActive = useMemo(() => {
    if (severityFilter === 'all') return activeAlerts;
    return activeAlerts.filter((a) => a.severity === severityFilter);
  }, [activeAlerts, severityFilter]);

  const groupedHistory = useMemo(() => {
    const groups = new Map<string, DisasterAlert[]>();
    for (const item of historyAlerts) {
      const dateKey = item.receivedDate || item.issuedAt;
      const existing = groups.get(dateKey) ?? [];
      existing.push(item);
      groups.set(dateKey, existing);
    }
    return Array.from(groups.entries());
  }, [historyAlerts]);

  const filterChips: { value: SeverityFilter; label: string }[] = [
    { value: 'all', label: t.alerts.filterAll },
    { value: 'critical', label: t.alerts.severityCritical },
    { value: 'warning', label: t.alerts.severityWarning },
    { value: 'advisory', label: t.alerts.severityAdvisory },
    { value: 'info', label: t.alerts.severityInfo },
  ];

  const handleOpenAlert = (alert: DisasterAlert) => {
    navigate(alertDetailPath(alert.id));
  };

  return (
    <AppShell title={t.alerts.pageTitle} showBack>
      <div className="space-y-2">
        <p className="text-sm text-slate-600 leading-relaxed">{t.alerts.intro}</p>

        <div className="flex items-center justify-between gap-2 pt-1">
          <StatusBadge
            label={
              unreadCount > 0
                ? `${unreadCount} ${t.alerts.unreadCountLabel}`
                : t.alerts.allCaughtUp
            }
            tone={unreadCount > 0 ? 'info' : 'success'}
          />

          <Button
            variant="outline"
            size="md"
            loading={loading}
            leftIcon={<RefreshCw className="h-4 w-4" aria-hidden="true" />}
            onClick={() => void refreshAlerts()}
          >
            {t.alerts.refreshBtn}
          </Button>
        </div>
      </div>

      {/* Tab Switcher: Active Alerts vs Report Updates vs Notification History */}
      <div className="grid grid-cols-3 gap-1.5 bg-slate-200/70 p-1 rounded-2xl" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'active'}
          onClick={() => setTab('active')}
          className={[
            'min-h-11 px-2 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition-colors',
            tab === 'active'
              ? 'bg-white text-navy-900 shadow-sm'
              : 'text-slate-600 hover:text-navy-900',
          ].join(' ')}
        >
          <Bell className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="truncate">{t.alerts.tabActive}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'updates'}
          onClick={() => setTab('updates')}
          className={[
            'min-h-11 px-2 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition-colors',
            tab === 'updates'
              ? 'bg-white text-navy-900 shadow-sm'
              : 'text-slate-600 hover:text-navy-900',
          ].join(' ')}
        >
          <ClipboardList className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="truncate">{t.alerts.tabUpdates}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'history'}
          onClick={() => setTab('history')}
          className={[
            'min-h-11 px-2 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition-colors',
            tab === 'history'
              ? 'bg-white text-navy-900 shadow-sm'
              : 'text-slate-600 hover:text-navy-900',
          ].join(' ')}
        >
          <History className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="truncate">{t.alerts.tabHistory}</span>
        </button>
      </div>

      {tab === 'active' && (
        <>
          {/* Severity Filters */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1" role="group">
            {filterChips.map((chip) => {
              const selected = severityFilter === chip.value;
              return (
                <button
                  key={chip.value}
                  type="button"
                  onClick={() => setSeverityFilter(chip.value)}
                  aria-pressed={selected}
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
            <ErrorState onRetry={() => void refreshAlerts()} />
          ) : activeAlerts.length === 0 ? (
            <EmptyState
              icon={<CheckCircle2 className="h-7 w-7 text-teal-600" aria-hidden="true" />}
              title={t.alerts.emptyActiveTitle}
              description={t.alerts.emptyActiveDesc}
            />
          ) : filteredActive.length === 0 ? (
            <EmptyState
              title={t.alerts.emptyFilteredTitle}
              description={t.alerts.emptyFilteredDesc}
              actionLabel={t.alerts.filterAll}
              onAction={() => setSeverityFilter('all')}
            />
          ) : (
            <div className="space-y-3">
              {filteredActive.map((alert) => (
                <AlertListCard
                  key={alert.id}
                  alert={alert}
                  isRead={readIds.has(alert.id)}
                  onViewDetails={handleOpenAlert}
                />
              ))}
            </div>
          )}
        </>
      )}

      {tab === 'updates' && (
        <>
          {updatesLoading ? (
            <LoadingState />
          ) : reportUpdates.length === 0 ? (
            <EmptyState
              icon={<ClipboardList className="h-7 w-7 text-slate-500" aria-hidden="true" />}
              title={t.alerts.emptyUpdatesTitle}
              description={t.alerts.emptyUpdatesDesc}
            />
          ) : (
            <div className="space-y-3">
              {reportUpdates.map((item) => {
                const title = language === 'or' && item.titleOr ? item.titleOr : item.titleEn;
                const message = language === 'or' && item.messageOr ? item.messageOr : item.messageEn;
                return (
                  <Card key={item.id} className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-bold text-navy-900">{title}</h3>
                      {item.status && <StatusBadge label={item.status.replace(/_/g, ' ').toUpperCase()} tone="info" />}
                    </div>
                    <p className="text-sm text-slate-700 leading-relaxed">{message}</p>
                    <div className="flex items-center justify-between gap-2 flex-wrap pt-1">
                      <span className="text-[11px] text-slate-500">
                        {new Date(item.createdAt).toLocaleString()}
                      </span>
                      <ListenButton text={`${title}. ${message}`} />
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </>
      )}

      {tab === 'history' && (
        <>
          {loading ? (
            <LoadingState />
          ) : error ? (
            <ErrorState onRetry={() => void refreshAlerts()} />
          ) : groupedHistory.length === 0 ? (
            <EmptyState
              icon={<History className="h-7 w-7 text-slate-500" aria-hidden="true" />}
              title={t.alerts.emptyHistoryTitle}
              description={t.alerts.emptyHistoryDesc}
            />
          ) : (
            <div className="space-y-5">
              {groupedHistory.map(([dateLabel, items]) => (
                <section key={dateLabel} className="space-y-2.5">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-slate-600 px-1">
                    {dateLabel}
                  </h2>
                  <div className="space-y-3">
                    {items.map((alert) => (
                      <AlertListCard
                        key={alert.id}
                        alert={alert}
                        isRead={readIds.has(alert.id)}
                        onViewDetails={handleOpenAlert}
                      />
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}
        </>
      )}
    </AppShell>
  );
}
