import { RefreshCw, SignalLow, Wifi, WifiOff, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useConnectivity } from '../../context/ConnectivityContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { ROUTES } from '../../routes/routes';
import { normalizeQueueStatus } from '../../services/offlineQueueService';

export function ConnectivityBanner() {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const {
    status,
    justRestored,
    bannerDismissed,
    dismissBanner,
    queuedItems,
    isSyncing,
    syncNow,
  } = useConnectivity();

  const pendingCount = queuedItems.filter(
    (i) => normalizeQueueStatus(i.status) !== 'SYNCED'
  ).length;

  // Compact always-visible connection status indicator when online
  if (status === 'online' && !justRestored) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="border-b border-emerald-200 bg-emerald-50/90 text-emerald-950 px-4 py-1.5 flex items-center justify-between gap-2 text-xs"
      >
        <div className="flex items-center gap-2 font-semibold">
          <span
            className="h-2.5 w-2.5 rounded-full bg-emerald-500 shrink-0"
            aria-hidden="true"
          />
          <span>{t.offline.onlineLabel}</span>
        </div>

        {pendingCount > 0 && (
          <div className="flex items-center gap-2">
            <span className="font-medium text-amber-900">
              {pendingCount} {t.offline.statusWaiting}
            </span>
            <button
              type="button"
              disabled={isSyncing}
              onClick={() => void syncNow()}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-royal-600 text-white font-bold hover:bg-royal-700 disabled:opacity-60"
            >
              <RefreshCw
                className={`h-3 w-3 ${isSyncing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{isSyncing ? t.offline.syncingLabel : t.offline.syncNowBtn}</span>
            </button>
          </div>
        )}
      </div>
    );
  }

  if (bannerDismissed && status !== 'offline' && status !== 'poor') {
    return null;
  }

  const config =
    status === 'offline'
      ? {
          bg: 'bg-amber-50 border-amber-300 text-amber-950',
          icon: <WifiOff className="h-5 w-5 text-orange-600 shrink-0" aria-hidden="true" />,
          dot: 'bg-orange-500',
          text: t.offline.offlineBanner,
          dismissible: false,
        }
      : status === 'reconnecting'
        ? {
            bg: 'bg-royal-50 border-royal-200 text-navy-900',
            icon: (
              <RefreshCw
                className="h-5 w-5 text-royal-600 animate-spin shrink-0"
                aria-hidden="true"
              />
            ),
            dot: 'bg-royal-600',
            text: t.offline.reconnectingBanner,
            dismissible: true,
          }
        : status === 'poor'
          ? {
              bg: 'bg-amber-50 border-amber-300 text-amber-950',
              icon: <SignalLow className="h-5 w-5 text-orange-600 shrink-0" aria-hidden="true" />,
              dot: 'bg-orange-500',
              text: t.offline.poorBanner,
              dismissible: false,
            }
          : {
              bg: 'bg-emerald-50 border-emerald-200 text-emerald-950',
              icon: <Wifi className="h-5 w-5 text-emerald-700 shrink-0" aria-hidden="true" />,
              dot: 'bg-emerald-500',
              text: t.offline.restoredBanner,
              dismissible: true,
            };

  return (
    <div
      role="status"
      aria-live="polite"
      className={`border-b px-4 py-2.5 flex items-start gap-2.5 ${config.bg}`}
    >
      <div className="mt-0.5 flex items-center gap-1.5">
        <span className={`h-2.5 w-2.5 rounded-full ${config.dot} shrink-0`} aria-hidden="true" />
        {config.icon}
      </div>
      <div className="flex-1 min-w-0 text-sm leading-snug space-y-1">
        <p className="font-semibold">{config.text}</p>
        {pendingCount > 0 && status !== 'offline' && (
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs">
              {pendingCount} {t.offline.pendingCountLabel}
            </span>
            <button
              type="button"
              disabled={isSyncing}
              onClick={() => void syncNow()}
              className="text-xs font-bold underline text-royal-700 min-h-8"
            >
              {isSyncing ? t.offline.syncingLabel : t.offline.syncNowBtn}
            </button>
            <button
              type="button"
              onClick={() => navigate(ROUTES.myReports)}
              className="text-xs font-semibold underline text-slate-700 min-h-8"
            >
              {t.offline.viewQueueBtn}
            </button>
          </div>
        )}
      </div>

      {config.dismissible && (
        <button
          type="button"
          onClick={dismissBanner}
          aria-label={t.offline.dismissLabel}
          className="h-8 w-8 rounded-lg flex items-center justify-center hover:bg-black/5 shrink-0"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
