import { openOfflineDb, STORE_CACHE } from './offlineQueueService';

const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

interface CachedEnvelope<T> {
  key?: string;
  data: T;
  updatedAt: string;
  expiresAt: number;
}

export function writeOfflineCache<T>(key: string, data: T, ttlMs = CACHE_TTL_MS): string {
  const now = new Date();
  const updatedAt = now.toLocaleString();
  const envelope: CachedEnvelope<T> = {
    key,
    data,
    updatedAt,
    expiresAt: Date.now() + ttlMs,
  };
  try {
    localStorage.setItem(key, JSON.stringify(envelope));
  } catch {
    // Ignore quota errors
  }
  return updatedAt;
}

export function readOfflineCache<T>(
  key: string
): { data: T; updatedAt: string } | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedEnvelope<T>;
    if (!parsed || typeof parsed.expiresAt !== 'number') return null;
    if (Date.now() > parsed.expiresAt) {
      localStorage.removeItem(key);
      return null;
    }
    return { data: parsed.data, updatedAt: parsed.updatedAt };
  } catch {
    return null;
  }
}

export async function writeIdbCache<T>(
  key: string,
  data: T,
  ttlMs = CACHE_TTL_MS
): Promise<string> {
  const updatedAt = new Date().toLocaleString();
  const envelope: CachedEnvelope<T> = {
    key,
    data,
    updatedAt,
    expiresAt: Date.now() + ttlMs,
  };

  const db = await openOfflineDb();
  if (!db) {
    return writeOfflineCache(key, data, ttlMs);
  }

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_CACHE, 'readwrite');
      tx.objectStore(STORE_CACHE).put(envelope);
      tx.oncomplete = () => resolve();
      tx.onerror = () => {
        writeOfflineCache(key, data, ttlMs);
        resolve();
      };
    } catch {
      writeOfflineCache(key, data, ttlMs);
      resolve();
    }
  });
  return updatedAt;
}

export async function readIdbCache<T>(
  key: string
): Promise<{ data: T; updatedAt: string } | null> {
  const db = await openOfflineDb();
  if (!db) {
    return readOfflineCache<T>(key);
  }

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_CACHE, 'readonly');
      const req = tx.objectStore(STORE_CACHE).get(key);
      req.onsuccess = () => {
        const row = req.result as CachedEnvelope<T> | undefined;
        if (!row || typeof row.expiresAt !== 'number') {
          resolve(readOfflineCache<T>(key));
          return;
        }
        if (Date.now() > row.expiresAt) {
          try {
            const delTx = db.transaction(STORE_CACHE, 'readwrite');
            delTx.objectStore(STORE_CACHE).delete(key);
          } catch {
            // Ignore
          }
          resolve(null);
          return;
        }
        resolve({ data: row.data, updatedAt: row.updatedAt });
      };
      req.onerror = () => resolve(readOfflineCache<T>(key));
    } catch {
      resolve(readOfflineCache<T>(key));
    }
  });
}
