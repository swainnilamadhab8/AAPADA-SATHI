import { CheckCircle2, Paperclip, RefreshCw, Trash2, UploadCloud, WifiOff } from 'lucide-react';
import { useConnectivity } from '../../context/ConnectivityContext';
import { useLanguage } from '../../i18n/LanguageContext';
import {
  normalizeQueueStatus,
  type QueueItemStatus,
} from '../../services/offlineQueueService';
import { Button, Card, StatusBadge, type StatusTone } from '../ui';

export function PendingQueueCard() {
  const { t } = useLanguage();
  const {
    status,
    queuedItems,
    isSyncing,
    removeFromQueue,
    syncNow,
  } = useConnectivity();

  if (queuedItems.length === 0) return null;

  const getStatusMeta = (
    itemStatus: QueueItemStatus
  ): { label: string; tone: StatusTone } => {
    switch (normalizeQueueStatus(itemStatus)) {
      case 'PENDING_SYNC':
        return {
          label: status === 'offline' ? t.offline.savedOfflineLabel : t.offline.statusWaiting,
          tone: 'warning',
        };
      case 'SYNCING':
        return { label: t.offline.syncingLabel, tone: 'info' };
      case 'SYNCED':
        return { label: t.offline.syncedTitle, tone: 'success' };
      case 'SYNC_FAILED':
        return { label: t.offline.syncFailedLabel, tone: 'critical' };
    }
  };

  const hasPending = queuedItems.some((i) => {
    const norm = normalizeQueueStatus(i.status);
    return norm === 'PENDING_SYNC' || norm === 'SYNC_FAILED';
  });

  return (
    <Card className="bg-amber-50/50 border-amber-200 space-y-3" padding="md">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <WifiOff className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <h2 className="text-base font-bold text-navy-900">{t.offline.queueTitle}</h2>
            <p className="text-xs text-slate-700 leading-snug">{t.offline.queueIntro}</p>
          </div>
        </div>
        {hasPending && (
          <Button
            variant="primary"
            size="md"
            disabled={status === 'offline' || isSyncing}
            loading={isSyncing}
            leftIcon={<UploadCloud className="h-4 w-4" aria-hidden="true" />}
            onClick={() => void syncNow()}
          >
            {isSyncing ? t.offline.syncingLabel : t.offline.syncNowBtn}
          </Button>
        )}
      </div>

      <div className="space-y-2.5">
        {queuedItems.map((item) => {
          const norm = normalizeQueueStatus(item.status);
          const meta = getStatusMeta(item.status);
          const photoCount = item.photoCount ?? item.attachments?.length ?? 0;

          return (
            <div
              key={item.id}
              className="bg-white rounded-xl border border-slate-200 p-3 space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-navy-900 truncate">{item.title}</p>
                  {norm === 'SYNCED' && item.serverReferenceId ? (
                    <p className="text-[11px] font-mono font-bold text-teal-800">
                      {t.offline.serverReportIdLabel}: {item.serverReferenceId}
                    </p>
                  ) : (
                    item.tempReportId && (
                      <p className="text-[11px] font-mono text-slate-600">
                        {t.offline.tempReportIdLabel}: {item.tempReportId}
                      </p>
                    )
                  )}
                  <p className="text-[11px] text-slate-500">
                    {new Date(item.createdAt).toLocaleString()}
                  </p>
                </div>
                <StatusBadge label={meta.label} tone={meta.tone} />
              </div>

              {photoCount > 0 && (
                <p className="text-xs text-teal-800 font-medium flex items-center gap-1.5">
                  <Paperclip className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {t.emergencyReport.photosAttachedLabel.replace(
                      '{count}',
                      String(photoCount)
                    )}
                  </span>
                </p>
              )}

              {norm === 'SYNC_FAILED' && item.lastError && (
                <p className="text-xs text-red-700 font-medium">{item.lastError}</p>
              )}

              {item.hasUnattachedFiles && (
                <p className="text-[11px] text-amber-800">{t.offline.unattachedFilesNote}</p>
              )}

              {norm === 'SYNCED' ? (
                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="text-xs text-teal-700 font-semibold flex items-center gap-1">
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    <span>{t.offline.syncedTitle}</span>
                  </span>
                  <Button
                    variant="ghost"
                    onClick={() => void removeFromQueue(item.id)}
                  >
                    {t.offline.dismissLabel}
                  </Button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    variant="outline"
                    disabled={status === 'offline' || isSyncing || norm === 'SYNCING'}
                    loading={norm === 'SYNCING'}
                    leftIcon={<RefreshCw className="h-4 w-4" aria-hidden="true" />}
                    onClick={() => void syncNow(item.id)}
                  >
                    {norm === 'SYNCING' ? t.offline.syncingLabel : t.offline.syncNowBtn}
                  </Button>
                  <Button
                    variant="ghost"
                    leftIcon={<Trash2 className="h-4 w-4 text-red-600" aria-hidden="true" />}
                    onClick={() => void removeFromQueue(item.id)}
                  >
                    {t.offline.discardBtn}
                  </Button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </Card>
  );
}
