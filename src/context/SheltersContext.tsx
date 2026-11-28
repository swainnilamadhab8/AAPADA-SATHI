import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  readIdbCache,
  readOfflineCache,
  writeIdbCache,
  writeOfflineCache,
} from '../services/offlineCacheService';
import {
  fetchShelters,
  type ShelterRecord,
  type UserCoordinates,
} from '../services/sheltersService';

export type GpsPermissionState = 'idle' | 'requesting' | 'granted' | 'denied' | 'unsupported';

const SHELTERS_CACHE_KEY = 'odc_cache_shelters_v1';

interface SheltersContextValue {
  shelters: ShelterRecord[];
  fromCache: boolean;
  lastUpdated: string | null;
  loading: boolean;
  error: boolean;
  userLocation: UserCoordinates | null;
  locationState: GpsPermissionState;
  requestLocation: () => void;
  refreshShelters: () => Promise<void>;
  getShelterById: (id: string) => ShelterRecord | undefined;
}

const SheltersContext = createContext<SheltersContextValue | undefined>(undefined);

export function SheltersProvider({ children }: { children: React.ReactNode }) {
  const [shelters, setShelters] = useState<ShelterRecord[]>([]);
  const [fromCache, setFromCache] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [userLocation, setUserLocation] = useState<UserCoordinates | null>(null);
  const [locationState, setLocationState] = useState<GpsPermissionState>('idle');

  const refreshShelters = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const data = await fetchShelters();
      setShelters(data);
      setFromCache(false);
      if (data.length > 0) {
        setLastUpdated(writeOfflineCache(SHELTERS_CACHE_KEY, data));
        void writeIdbCache(SHELTERS_CACHE_KEY, data);
      }
    } catch {
      const cached =
        readOfflineCache<ShelterRecord[]>(SHELTERS_CACHE_KEY) ??
        (await readIdbCache<ShelterRecord[]>(SHELTERS_CACHE_KEY));
      if (cached) {
        setShelters(cached.data);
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
    void refreshShelters();
  }, [refreshShelters]);

  const requestLocation = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocationState('unsupported');
      return;
    }
    setLocationState('requesting');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLocation({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        });
        setLocationState('granted');
      },
      () => {
        setLocationState('denied');
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 }
    );
  }, []);

  const getShelterById = useCallback(
    (id: string) => shelters.find((s) => s.id === id),
    [shelters]
  );

  const value = useMemo<SheltersContextValue>(
    () => ({
      shelters,
      fromCache,
      lastUpdated,
      loading,
      error,
      userLocation,
      locationState,
      requestLocation,
      refreshShelters,
      getShelterById,
    }),
    [
      shelters,
      fromCache,
      lastUpdated,
      loading,
      error,
      userLocation,
      locationState,
      requestLocation,
      refreshShelters,
      getShelterById,
    ]
  );

  return <SheltersContext.Provider value={value}>{children}</SheltersContext.Provider>;
}

export function useShelters(): SheltersContextValue {
  const ctx = useContext(SheltersContext);
  if (!ctx) {
    throw new Error('useShelters must be used within a SheltersProvider');
  }
  return ctx;
}
