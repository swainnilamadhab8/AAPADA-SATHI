import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  readIdbCache,
  readOfflineCache,
  writeIdbCache,
  writeOfflineCache,
} from '../services/offlineCacheService';
import { fetchRecoveryReports, type RecoveryReport } from '../services/recoveryService';

const RECOVERY_CACHE_KEY = 'odc_cache_recovery_v1';

interface RecoveryContextValue {
  reports: RecoveryReport[];
  fromCache: boolean;
  lastUpdated: string | null;
  loading: boolean;
  error: boolean;
  refreshReports: () => Promise<void>;
  getReportById: (id: string) => RecoveryReport | undefined;
}

const RecoveryContext = createContext<RecoveryContextValue | undefined>(undefined);

export function RecoveryProvider({ children }: { children: React.ReactNode }) {
  const [reports, setReports] = useState<RecoveryReport[]>([]);
  const [fromCache, setFromCache] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  const refreshReports = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const data = await fetchRecoveryReports();
      setReports(data);
      setFromCache(false);
      if (data.length > 0) {
        setLastUpdated(writeOfflineCache(RECOVERY_CACHE_KEY, data));
        void writeIdbCache(RECOVERY_CACHE_KEY, data);
      }
    } catch {
      const cached =
        readOfflineCache<RecoveryReport[]>(RECOVERY_CACHE_KEY) ??
        (await readIdbCache<RecoveryReport[]>(RECOVERY_CACHE_KEY));
      if (cached) {
        setReports(cached.data);
        setFromCache(true);
        setLastUpdated(cached.updatedAt);
      } else {
        setError(true);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshReports();
  }, [refreshReports]);

  const getReportById = useCallback(
    (id: string) => reports.find((r) => r.id === id),
    [reports]
  );

  const value = useMemo<RecoveryContextValue>(
    () => ({
      reports,
      fromCache,
      lastUpdated,
      loading,
      error,
      refreshReports,
      getReportById,
    }),
    [reports, fromCache, lastUpdated, loading, error, refreshReports, getReportById]
  );

  return <RecoveryContext.Provider value={value}>{children}</RecoveryContext.Provider>;
}

export function useRecovery(): RecoveryContextValue {
  const ctx = useContext(RecoveryContext);
  if (!ctx) {
    throw new Error('useRecovery must be used within a RecoveryProvider');
  }
  return ctx;
}
