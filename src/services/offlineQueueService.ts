export type QueuedFormType =
  | 'emergency'
  | 'damage'
  | 'volunteer'
  | 'relief';

export type QueueItemStatus =
  | 'PENDING_SYNC'
  | 'SYNCING'
  | 'SYNCED'
  | 'SYNC_FAILED'
  // Legacy aliases normalized on read
  | 'draft'
  | 'waiting_for_internet'
  | 'sending'
  | 'submitted'
  | 'failed';

export function normalizeQueueStatus(
  status: QueueItemStatus
): 'PENDING_SYNC' | 'SYNCING' | 'SYNCED' | 'SYNC_FAILED' {
  switch (status) {
    case 'PENDING_SYNC':
    case 'draft':
    case 'waiting_for_internet':
      return 'PENDING_SYNC';
    case 'SYNCING':
    case 'sending':
      return 'SYNCING';
    case 'SYNCED':
    case 'submitted':
      return 'SYNCED';
    case 'SYNC_FAILED':
    case 'failed':
      return 'SYNC_FAILED';
  }
}

export interface QueuedPhotoBlob {
  id: string;
  name: string;
  type: string;
  sizeBytes: number;
  blob: Blob;
}

export interface QueuedSubmission {
  id: string;
  userId: string;
  formType: QueuedFormType;
  clientRequestId: string;
  tempReportId?: string;
  title: string;
  payload: Record<string, unknown>;
  attachments?: QueuedPhotoBlob[];
  photoCount?: number;
  hasUnattachedFiles?: boolean;
  serverReferenceId?: string;
  syncedAt?: string;
  lastError?: string;
  createdAt: string;
  expiresAt?: number;
  attempts: number;
  status: QueueItemStatus;
}

const DB_NAME = 'odc_offline_db';
const DB_VERSION = 2;
const STORE_QUEUE = 'submission_queue';
export const STORE_CACHE = 'offline_cache';
export const STORE_DRAFTS = 'draft_forms';
const FALLBACK_KEY_PREFIX = 'odc_queue_fallback_';
const DEFAULT_QUEUE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export function openOfflineDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_QUEUE)) {
          db.createObjectStore(STORE_QUEUE, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_CACHE)) {
          db.createObjectStore(STORE_CACHE, { keyPath: 'key' });
        }
        if (!db.objectStoreNames.contains(STORE_DRAFTS)) {
          db.createObjectStore(STORE_DRAFTS, { keyPath: 'key' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function readFallback(userId: string): QueuedSubmission[] {
  try {
    const raw = localStorage.getItem(`${FALLBACK_KEY_PREFIX}${userId}`);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) return parsed as QueuedSubmission[];
    }
  } catch {
    // Ignore storage errors
  }
  return [];
}

function writeFallback(userId: string, items: QueuedSubmission[]): void {
  try {
    // Strip binary Blobs when falling back to localStorage
    const serializable = items.map(({ attachments, ...rest }) => ({
      ...rest,
      hasUnattachedFiles: rest.hasUnattachedFiles || Boolean(attachments && attachments.length > 0),
    }));
    localStorage.setItem(`${FALLBACK_KEY_PREFIX}${userId}`, JSON.stringify(serializable));
  } catch {
    // Ignore quota errors
  }
}

export async function listQueuedSubmissions(userId: string): Promise<QueuedSubmission[]> {
  const now = Date.now();
  const db = await openOfflineDb();
  if (!db) {
    return readFallback(userId)
      .filter((item) => !item.expiresAt || item.expiresAt > now)
      .map((item) => ({ ...item, status: normalizeQueueStatus(item.status) }));
  }
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_QUEUE, 'readonly');
      const req = tx.objectStore(STORE_QUEUE).getAll();
      req.onsuccess = () => {
        const all = (req.result as QueuedSubmission[]) || [];
        const valid = all
          .filter(
            (item) =>
              item.userId === userId && (!item.expiresAt || item.expiresAt > now)
          )
          .map((item) => ({ ...item, status: normalizeQueueStatus(item.status) }));
        // Clean up expired entries in background
        const expired = all.filter((item) => item.expiresAt && item.expiresAt <= now);
        if (expired.length > 0) {
          try {
            const cleanTx = db.transaction(STORE_QUEUE, 'readwrite');
            for (const exp of expired) {
              cleanTx.objectStore(STORE_QUEUE).delete(exp.id);
            }
          } catch {
            // Ignore cleanup errors
          }
        }
        valid.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        resolve(valid);
      };
      req.onerror = () => resolve(readFallback(userId));
    } catch {
      resolve(readFallback(userId));
    }
  });
}

export async function enqueueSubmission(
  item: QueuedSubmission
): Promise<{ saved: boolean; quotaExceeded?: boolean }> {
  const enriched: QueuedSubmission = {
    ...item,
    expiresAt: item.expiresAt ?? Date.now() + DEFAULT_QUEUE_TTL_MS,
  };

  const db = await openOfflineDb();
  if (!db) {
    const existing = readFallback(item.userId).filter(
      (x) => x.clientRequestId !== item.clientRequestId && x.id !== item.id
    );
    writeFallback(item.userId, [enriched, ...existing]);
    return { saved: true };
  }

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_QUEUE, 'readwrite');
      const store = tx.objectStore(STORE_QUEUE);
      // Prevent duplicate clientRequestId entries
      const getAllReq = store.getAll();
      getAllReq.onsuccess = () => {
        const existing = (getAllReq.result as QueuedSubmission[]) || [];
        for (const row of existing) {
          if (
            row.clientRequestId === enriched.clientRequestId &&
            row.id !== enriched.id
          ) {
            store.delete(row.id);
          }
        }
        store.put(enriched);
      };
      tx.oncomplete = () => resolve({ saved: true });
      tx.onerror = () => {
        const isQuota = tx.error?.name === 'QuotaExceededError';
        if (isQuota && enriched.attachments && enriched.attachments.length > 0) {
          // Retry saving without attachments if IndexedDB quota is exceeded
          const stripped: QueuedSubmission = {
            ...enriched,
            attachments: undefined,
            hasUnattachedFiles: true,
          };
          try {
            const retryTx = db.transaction(STORE_QUEUE, 'readwrite');
            retryTx.objectStore(STORE_QUEUE).put(stripped);
            retryTx.oncomplete = () => resolve({ saved: true, quotaExceeded: true });
            retryTx.onerror = () => resolve({ saved: false, quotaExceeded: true });
          } catch {
            resolve({ saved: false, quotaExceeded: true });
          }
          return;
        }
        resolve({ saved: false, quotaExceeded: isQuota });
      };
    } catch {
      resolve({ saved: false });
    }
  });
}

export async function removeQueuedSubmission(id: string, userId: string): Promise<void> {
  const db = await openOfflineDb();
  if (!db) {
    writeFallback(
      userId,
      readFallback(userId).filter((x) => x.id !== id)
    );
    return;
  }

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_QUEUE, 'readwrite');
      tx.objectStore(STORE_QUEUE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function clearAllQueuedSubmissions(userId: string): Promise<void> {
  const items = await listQueuedSubmissions(userId);
  for (const item of items) {
    await removeQueuedSubmission(item.id, userId);
  }
}

export const clearUserQueue = clearAllQueuedSubmissions;

export async function saveIdbDraft<T>(key: string, data: T, ttlMs = DEFAULT_QUEUE_TTL_MS): Promise<void> {
  const record = {
    key,
    data,
    updatedAt: new Date().toISOString(),
    expiresAt: Date.now() + ttlMs,
  };
  const db = await openOfflineDb();
  if (!db) {
    try {
      sessionStorage.setItem(key, JSON.stringify(data));
    } catch {
      // Ignore
    }
    return;
  }
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_DRAFTS, 'readwrite');
      tx.objectStore(STORE_DRAFTS).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function loadIdbDraft<T>(key: string): Promise<T | null> {
  const db = await openOfflineDb();
  if (!db) {
    try {
      const raw = sessionStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  }
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_DRAFTS, 'readonly');
      const req = tx.objectStore(STORE_DRAFTS).get(key);
      req.onsuccess = () => {
        const row = req.result as { data: T; expiresAt: number } | undefined;
        if (!row) {
          resolve(null);
          return;
        }
        if (typeof row.expiresAt === 'number' && Date.now() > row.expiresAt) {
          void clearIdbDraft(key);
          resolve(null);
          return;
        }
        resolve(row.data);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function clearIdbDraft(key: string): Promise<void> {
  try {
    sessionStorage.removeItem(key);
  } catch {
    // Ignore
  }
  const db = await openOfflineDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_DRAFTS, 'readwrite');
      tx.objectStore(STORE_DRAFTS).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}
