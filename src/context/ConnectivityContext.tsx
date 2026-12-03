import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useAuth } from '../auth/AuthContext';
import { submitDamageReport, type UploadedPhoto } from '../services/damageReportService';
import {
  submitEmergencyReport,
  type EmergencyPhotoItem,
} from '../services/emergencyReportService';
import {
  enqueueSubmission,
  listQueuedSubmissions,
  normalizeQueueStatus,
  removeQueuedSubmission,
  type QueuedSubmission,
} from '../services/offlineQueueService';
import { submitReliefApplication } from '../services/reliefService';
import { submitVolunteerRegistration } from '../services/volunteerService';

export type ConnectionQuality = 'online' | 'offline' | 'poor' | 'reconnecting';

interface NetworkInfoLike {
  effectiveType?: string;
  downlink?: number;
  rtt?: number;
  addEventListener?: (type: string, listener: () => void) => void;
  removeEventListener?: (type: string, listener: () => void) => void;
}

function detectConnectionQuality(): ConnectionQuality {
  if (typeof navigator === 'undefined') return 'online';
  if (!navigator.onLine) return 'offline';

  const conn = (navigator as unknown as { connection?: NetworkInfoLike }).connection;
  if (conn) {
    if (conn.effectiveType === 'slow-2g' || conn.effectiveType === '2g') {
      return 'poor';
    }
    if (typeof conn.downlink === 'number' && conn.downlink > 0 && conn.downlink < 0.7) {
      return 'poor';
    }
    if (typeof conn.rtt === 'number' && conn.rtt > 800) {
      return 'poor';
    }
  }
  return 'online';
}

interface ConnectivityContextValue {
  status: ConnectionQuality;
  justRestored: boolean;
  bannerDismissed: boolean;
  dismissBanner: () => void;
  queuedItems: QueuedSubmission[];
  isSyncing: boolean;
  refreshQueue: () => Promise<void>;
  addToQueue: (item: QueuedSubmission) => Promise<{ saved: boolean; quotaExceeded?: boolean }>;
  removeFromQueue: (id: string) => Promise<void>;
  syncNow: (targetId?: string) => Promise<void>;
}

const ConnectivityContext = createContext<ConnectivityContextValue | undefined>(undefined);

async function dispatchQueuedItem(
  item: QueuedSubmission
): Promise<{ ok: boolean; referenceId?: string; error?: string }> {
  if (item.formType === 'emergency') {
    const photos: EmergencyPhotoItem[] = (item.attachments || []).map((att) => {
      const fileBlob =
        att.blob instanceof Blob
          ? att.blob
          : new Blob([att.blob as unknown as BlobPart], { type: att.type || 'image/jpeg' });
      return {
        id: att.id,
        file: new File([fileBlob], att.name, { type: att.type || 'image/jpeg' }),
        fileName: att.name,
        mimeType: att.type || 'image/jpeg',
        sizeBytes: att.sizeBytes,
        previewUrl: '',
        status: 'ready' as const,
      };
    });
    const basePayload = item.payload as unknown as Parameters<typeof submitEmergencyReport>[0];
    const res = await submitEmergencyReport({
      ...basePayload,
      photos,
      clientRequestId: item.clientRequestId,
    } as Parameters<typeof submitEmergencyReport>[0]);
    return {
      ok: res.ok,
      referenceId: res.ok ? res.referenceId : undefined,
      error: res.ok ? undefined : res.message || res.reason,
    };
  }
  if (item.formType === 'damage') {
    const basePayload = item.payload as unknown as Parameters<typeof submitDamageReport>[0];
    const photos: UploadedPhoto[] = (item.attachments || []).map((att) => {
      const fileBlob =
        att.blob instanceof Blob
          ? att.blob
          : new Blob([att.blob as unknown as BlobPart], { type: att.type || 'image/jpeg' });
      return {
        id: att.id,
        file: new File([fileBlob], att.name, { type: att.type || 'image/jpeg' }),
        fileName: att.name,
        mimeType: att.type || 'image/jpeg',
        sizeBytes: att.sizeBytes,
        previewUrl: '',
        status: 'ready' as const,
      };
    });
    const res = await submitDamageReport({
      ...basePayload,
      photos: photos.length > 0 ? photos : basePayload.photos || [],
      clientRequestId: item.clientRequestId,
    });
    if (!res.ok && res.reason === 'auth_required') {
      return {
        ok: false,
        error: 'Session expired — please sign in again to submit this report.',
      };
    }
    return {
      ok: res.ok,
      referenceId: res.ok ? res.referenceId : undefined,
      error: res.ok ? undefined : res.message || res.reason,
    };
  }
  if (item.formType === 'volunteer') {
    const res = await submitVolunteerRegistration(
      item.payload as unknown as Parameters<typeof submitVolunteerRegistration>[0]
    );
    return { ok: res.ok, error: res.ok ? undefined : res.reason };
  }
  if (item.formType === 'relief') {
    const res = await submitReliefApplication(
      item.payload as unknown as Parameters<typeof submitReliefApplication>[0]
    );
    return {
      ok: res.ok,
      referenceId: res.ok ? res.applicationId : undefined,
      error: res.ok ? undefined : res.reason,
    };
  }
  return { ok: false, error: 'unsupported_form_type' };
}

export function ConnectivityProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id ?? 'guest';

  const [status, setStatus] = useState<ConnectionQuality>(detectConnectionQuality);
  const [justRestored, setJustRestored] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [queuedItems, setQueuedItems] = useState<QueuedSubmission[]>([]);
  const [isSyncing, setIsSyncing] = useState(false);
  const syncLockRef = useRef(false);

  const refreshQueue = useCallback(async () => {
    const items = await listQueuedSubmissions(userId);
    setQueuedItems(items);
  }, [userId]);

  const syncNow = useCallback(
    async (targetId?: string) => {
      if (syncLockRef.current) return;
      if (typeof navigator !== 'undefined' && !navigator.onLine) return;

      syncLockRef.current = true;
      setIsSyncing(true);
      try {
        const current = await listQueuedSubmissions(userId);
        // Recover any items left in SYNCING due to an interrupted upload or browser refresh
        for (const row of current) {
          if (normalizeQueueStatus(row.status) === 'SYNCING') {
            await enqueueSubmission({ ...row, status: 'PENDING_SYNC' });
            row.status = 'PENDING_SYNC';
          }
        }
        const pending = current.filter((item) => {
          if (targetId && item.id !== targetId) return false;
          const norm = normalizeQueueStatus(item.status);
          return norm === 'PENDING_SYNC' || norm === 'SYNC_FAILED';
        });

        for (const item of pending) {
          if (typeof navigator !== 'undefined' && !navigator.onLine) break;

          await enqueueSubmission({
            ...item,
            status: 'SYNCING',
            lastError: undefined,
            attempts: item.attempts + 1,
          });
          await refreshQueue();

          let result: { ok: boolean; referenceId?: string; error?: string } = {
            ok: false,
            error: 'network_error',
          };
          try {
            result = await dispatchQueuedItem(item);
          } catch (err) {
            result = {
              ok: false,
              error: err instanceof Error ? err.message : 'network_error',
            };
          }

          const latestList = await listQueuedSubmissions(userId);
          const latestItem = latestList.find((x) => x.id === item.id) || item;

          if (result.ok) {
            await enqueueSubmission({
              ...latestItem,
              status: 'SYNCED',
              serverReferenceId: result.referenceId,
              syncedAt: new Date().toISOString(),
              attempts: latestItem.attempts + 1,
              photoCount: latestItem.photoCount ?? latestItem.attachments?.length ?? 0,
              attachments: undefined,
              lastError: undefined,
            });
          } else {
            await enqueueSubmission({
              ...latestItem,
              status: 'SYNC_FAILED',
              attempts: latestItem.attempts + 1,
              lastError: result.error || 'Sync failed — server unreachable',
            });
          }
          await refreshQueue();
        }
      } finally {
        syncLockRef.current = false;
        setIsSyncing(false);
      }
    },
    [userId, refreshQueue]
  );

  // Hydrate queue on mount and auto-sync if already online with pending items
  useEffect(() => {
    void (async () => {
      await refreshQueue();
      if (typeof navigator === 'undefined' || navigator.onLine) {
        const current = await listQueuedSubmissions(userId);
        const hasPending = current.some((i) => {
          const norm = normalizeQueueStatus(i.status);
          return norm === 'PENDING_SYNC' || norm === 'SYNCING';
        });
        if (hasPending) {
          void syncNow();
        }
      }
    })();
  }, [userId, refreshQueue, syncNow]);

  useEffect(() => {
    let reconnectTimer: number | undefined;
    let restoredTimer: number | undefined;

    const handleOffline = () => {
      setStatus('offline');
      setJustRestored(false);
      setBannerDismissed(false);
    };

    const handleOnline = () => {
      setStatus('reconnecting');
      setBannerDismissed(false);
      reconnectTimer = window.setTimeout(() => {
        setStatus(detectConnectionQuality());
        setJustRestored(true);
        void syncNow();
        restoredTimer = window.setTimeout(() => {
          setJustRestored(false);
        }, 6000);
      }, 600);
    };

    const handleConnectionChange = () => {
      if (navigator.onLine) {
        const next = detectConnectionQuality();
        setStatus(next);
        if (next === 'online' || next === 'poor') {
          void syncNow();
        }
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        void syncNow();
      }
    };

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    document.addEventListener('visibilitychange', handleVisibility);

    const conn = (navigator as unknown as { connection?: NetworkInfoLike }).connection;
    conn?.addEventListener?.('change', handleConnectionChange);

    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
      document.removeEventListener('visibilitychange', handleVisibility);
      conn?.removeEventListener?.('change', handleConnectionChange);
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      if (restoredTimer) window.clearTimeout(restoredTimer);
    };
  }, [syncNow]);

  const addToQueue = useCallback(
    async (item: QueuedSubmission) => {
      const res = await enqueueSubmission(item);
      await refreshQueue();
      return res;
    },
    [refreshQueue]
  );

  const removeFromQueue = useCallback(
    async (id: string) => {
      await removeQueuedSubmission(id, userId);
      await refreshQueue();
    },
    [userId, refreshQueue]
  );

  const value = useMemo<ConnectivityContextValue>(
    () => ({
      status,
      justRestored,
      bannerDismissed,
      dismissBanner: () => setBannerDismissed(true),
      queuedItems,
      isSyncing,
      refreshQueue,
      addToQueue,
      removeFromQueue,
      syncNow,
    }),
    [
      status,
      justRestored,
      bannerDismissed,
      queuedItems,
      isSyncing,
      refreshQueue,
      addToQueue,
      removeFromQueue,
      syncNow,
    ]
  );

  return (
    <ConnectivityContext.Provider value={value}>{children}</ConnectivityContext.Provider>
  );
}

export function useConnectivity() {
  const ctx = useContext(ConnectivityContext);
  if (!ctx) {
    throw new Error('useConnectivity must be used inside ConnectivityProvider');
  }
  return ctx;
}
