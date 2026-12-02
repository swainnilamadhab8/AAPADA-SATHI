import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  clearStaffSessionStorage,
  isRouteAllowedForRole,
  loginStaffBackend,
  loginStaffRolePrototype,
  logoutStaffBackend,
  persistStaffSession,
  readStoredStaffSession,
  saveRememberedStaffId,
  verifyStaffBackendSession,
  type StaffLoginResult,
} from '../services/staffAuthService';
import type { StaffRole, StaffRoutePath, StaffSession } from '../types/staff';

interface StaffAuthContextValue {
  session: StaffSession | null;
  isAuthenticated: boolean;
  checkingSession: boolean;
  sessionExpiredNotice: boolean;
  clearSessionExpiredNotice: () => void;
  loginWithCredentials: (
    staffId: string,
    password: string,
    rememberStaffId: boolean
  ) => Promise<StaffLoginResult>;
  loginWithPrototypeRole: (role: StaffRole) => Promise<StaffLoginResult>;
  logoutStaff: () => Promise<void>;
  canAccessRoute: (route: StaffRoutePath) => boolean;
}

const StaffAuthContext = createContext<StaffAuthContextValue | undefined>(undefined);

export function StaffAuthProvider({ children }: { children: React.ReactNode }) {
  const initial = useMemo(() => readStoredStaffSession(), []);
  // Never expose an authenticated session before /api/staff/auth/me confirms the cookie.
  const [session, setSession] = useState<StaffSession | null>(null);
  const [checkingSession, setCheckingSession] = useState<boolean>(
    () => Boolean(initial.session)
  );
  const [sessionExpiredNotice, setSessionExpiredNotice] = useState<boolean>(
    initial.expired
  );

  useEffect(() => {
    const onSessionExpired = () => {
      clearStaffSessionStorage();
      setSession(null);
      setSessionExpiredNotice(true);
    };
    window.addEventListener('odc:staff-session-expired', onSessionExpired);
    return () => window.removeEventListener('odc:staff-session-expired', onSessionExpired);
  }, []);

  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      const stored = readStoredStaffSession();
      if (!stored.session) {
        clearStaffSessionStorage();
        setSession(null);
        setCheckingSession(false);
        return;
      }
      setCheckingSession(true);
      void verifyStaffBackendSession()
        .then((verified) => {
          if (verified) {
            persistStaffSession(verified);
            setSession(verified);
          } else {
            clearStaffSessionStorage();
            setSession(null);
            setSessionExpiredNotice(true);
          }
        })
        .finally(() => {
          setCheckingSession(false);
        });
    };
    window.addEventListener('pageshow', onPageShow);
    return () => window.removeEventListener('pageshow', onPageShow);
  }, []);

  useEffect(() => {
    if (!initial.session) {
      setCheckingSession(false);
      return;
    }
    let active = true;
    void verifyStaffBackendSession()
      .then((verified) => {
        if (!active) return;
        if (verified) {
          persistStaffSession(verified);
          setSession(verified);
        } else {
          clearStaffSessionStorage();
          setSession(null);
          setSessionExpiredNotice(true);
        }
      })
      .finally(() => {
        if (active) setCheckingSession(false);
      });
    return () => {
      active = false;
    };
  }, [initial.session]);

  const clearSessionExpiredNotice = () => setSessionExpiredNotice(false);

  const loginWithCredentials = async (
    staffId: string,
    password: string,
    rememberStaffId: boolean
  ): Promise<StaffLoginResult> => {
    const result = await loginStaffBackend(staffId, password);
    if (result.ok) {
      saveRememberedStaffId(result.session.staffId, rememberStaffId);
      persistStaffSession(result.session);
      setSession(result.session);
      setSessionExpiredNotice(false);
    }
    return result;
  };

  const loginWithPrototypeRole = async (role: StaffRole): Promise<StaffLoginResult> => {
    const result = await loginStaffRolePrototype(role);
    if (result.ok) {
      persistStaffSession(result.session);
      setSession(result.session);
      setSessionExpiredNotice(false);
    }
    return result;
  };

  const logoutStaff = async (): Promise<void> => {
    clearStaffSessionStorage();
    setSession(null);
    setSessionExpiredNotice(false);
    await logoutStaffBackend();
  };

  const canAccessRoute = (route: StaffRoutePath): boolean => {
    if (!session) return false;
    return isRouteAllowedForRole(session.role, route);
  };

  const value = useMemo<StaffAuthContextValue>(
    () => ({
      session,
      isAuthenticated: Boolean(session),
      checkingSession,
      sessionExpiredNotice,
      clearSessionExpiredNotice,
      loginWithCredentials,
      loginWithPrototypeRole,
      logoutStaff,
      canAccessRoute,
    }),
    [session, checkingSession, sessionExpiredNotice]
  );

  return (
    <StaffAuthContext.Provider value={value}>{children}</StaffAuthContext.Provider>
  );
}

export function useStaffAuth(): StaffAuthContextValue {
  const ctx = useContext(StaffAuthContext);
  if (!ctx) {
    throw new Error('useStaffAuth must be used within a StaffAuthProvider');
  }
  return ctx;
}
