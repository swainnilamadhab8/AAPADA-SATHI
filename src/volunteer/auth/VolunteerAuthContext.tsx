import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  fetchCurrentVolunteer,
  loginVolunteerApi,
  logoutVolunteerApi,
  registerVolunteerApi,
  type VolunteerUser,
} from '../services/volunteerPortalService';

interface VolunteerAuthContextValue {
  volunteer: VolunteerUser | null;
  isAuthenticated: boolean;
  loading: boolean;
  login: (
    identifier: string,
    password: string
  ) => Promise<{ ok: true; user: VolunteerUser } | { ok: false; error: string }>;
  register: (payload: {
    fullName: string;
    mobile: string;
    email?: string;
    district: string;
    block: string;
    area: string;
    skills: string[];
    availability: string;
    emergencyContact?: string;
    password: string;
  }) => Promise<{ ok: true; user: VolunteerUser } | { ok: false; error: string }>;
  logout: () => Promise<void>;
  setVolunteer: (user: VolunteerUser | null) => void;
}

const VolunteerAuthContext = createContext<VolunteerAuthContextValue | undefined>(undefined);

export function VolunteerAuthProvider({ children }: { children: React.ReactNode }) {
  const [volunteer, setVolunteer] = useState<VolunteerUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    void fetchCurrentVolunteer().then((user) => {
      if (active) {
        setVolunteer(user);
        setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (identifier: string, password: string) => {
    const res = await loginVolunteerApi(identifier, password);
    if (res.ok) setVolunteer(res.user);
    return res;
  }, []);

  const register = useCallback(
    async (payload: Parameters<typeof registerVolunteerApi>[0]) => {
      const res = await registerVolunteerApi(payload);
      if (res.ok) setVolunteer(res.user);
      return res;
    },
    []
  );

  const logout = useCallback(async () => {
    await logoutVolunteerApi();
    setVolunteer(null);
  }, []);

  const value = useMemo<VolunteerAuthContextValue>(
    () => ({
      volunteer,
      isAuthenticated: Boolean(volunteer),
      loading,
      login,
      register,
      logout,
      setVolunteer,
    }),
    [volunteer, loading, login, register, logout]
  );

  return (
    <VolunteerAuthContext.Provider value={value}>{children}</VolunteerAuthContext.Provider>
  );
}

export function useVolunteerAuth(): VolunteerAuthContextValue {
  const ctx = useContext(VolunteerAuthContext);
  if (!ctx) throw new Error('useVolunteerAuth must be used within VolunteerAuthProvider');
  return ctx;
}
