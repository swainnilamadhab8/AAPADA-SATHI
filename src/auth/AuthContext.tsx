import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { getApiBaseUrl } from '../services/alertsService';
import { checkCurrentSession, logoutCitizenServer } from '../services/authService';
import { clearUserQueue } from '../services/offlineQueueService';

export interface AuthUser {
  id: string;
  name?: string;
}

interface AuthContextValue {
  isAuthenticated: boolean;
  user: AuthUser | null;
  setAuthenticatedUser: (user: AuthUser) => void;
  signOut: () => void;
}

const AUTH_STORAGE_KEY = 'odc_auth_session';

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function readStoredSession(): AuthUser | null {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthUser;
    if (parsed && typeof parsed.id === 'string') return parsed;
  } catch {
    // Ignore invalid stored session
  }
  return null;
}

function clearPrivateCitizenCaches(): void {
  try {
    localStorage.removeItem(AUTH_STORAGE_KEY);
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (k && k.startsWith('odc_my_reports_cache_')) {
        keysToRemove.push(k);
      }
    }
    for (const k of keysToRemove) {
      localStorage.removeItem(k);
    }
    sessionStorage.removeItem('odc_damage_report_draft');
    sessionStorage.removeItem('odc_emergency_report_draft');
    sessionStorage.removeItem('odc_missing_person_draft');
    localStorage.removeItem('odc_volunteer_draft');
    localStorage.removeItem('odc_relief_draft');
    localStorage.removeItem('odc_citizen_profile');
  } catch {
    // Ignore storage cleanup errors
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(readStoredSession);

  useEffect(() => {
    if (!user || !getApiBaseUrl()) return;
    let active = true;
    void checkCurrentSession().then((verifiedUser) => {
      if (!active) return;
      if (!verifiedUser) {
        setUser(null);
        clearPrivateCitizenCaches();
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const setAuthenticatedUser = (nextUser: AuthUser) => {
    setUser(nextUser);
    try {
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(nextUser));
    } catch {
      // Ignore storage errors
    }
  };

  const signOut = () => {
    const prevId = user?.id;
    setUser(null);
    // Preserves language (odc_language) and accessibility (odc_accessibility_v1)
    clearPrivateCitizenCaches();
    if (prevId) {
      void clearUserQueue(prevId);
    }
    void logoutCitizenServer();
  };

  const value = useMemo<AuthContextValue>(
    () => ({
      isAuthenticated: Boolean(user),
      user,
      setAuthenticatedUser,
      signOut,
    }),
    [user]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
