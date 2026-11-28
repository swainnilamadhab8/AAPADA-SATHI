import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useLanguage } from '../i18n/LanguageContext';
import {
  fetchActiveAlerts,
  fetchAlertHistory,
  getReadAlertIds,
  saveReadAlertIds,
  type DisasterAlert,
} from '../services/alertsService';
import { loadNotificationPrefs } from '../services/profileService';

const NOTIFIED_ALERTS_KEY = 'odc_notified_alerts';

function getNotifiedIds(): Set<string> {
  try {
    const raw = localStorage.getItem(NOTIFIED_ALERTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) return new Set(parsed.filter((x): x is string => typeof x === 'string'));
    }
  } catch {
    // Ignore storage errors
  }
  return new Set();
}

function saveNotifiedIds(ids: Set<string>): void {
  try {
    localStorage.setItem(NOTIFIED_ALERTS_KEY, JSON.stringify(Array.from(ids)));
  } catch {
    // Ignore storage errors
  }
}

interface AlertsContextValue {
  activeAlerts: DisasterAlert[];
  historyAlerts: DisasterAlert[];
  readIds: Set<string>;
  unreadCount: number;
  loading: boolean;
  error: boolean;
  refreshAlerts: () => Promise<void>;
  markAsRead: (id: string) => void;
  getAlertById: (id: string) => DisasterAlert | undefined;
}

const AlertsContext = createContext<AlertsContextValue | undefined>(undefined);

export function AlertsProvider({ children }: { children: React.ReactNode }) {
  const { language } = useLanguage();
  const [activeAlerts, setActiveAlerts] = useState<DisasterAlert[]>([]);
  const [historyAlerts, setHistoryAlerts] = useState<DisasterAlert[]>([]);
  const [readIds, setReadIds] = useState<Set<string>>(getReadAlertIds);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  const notifyNewAlerts = useCallback(
    (alerts: DisasterAlert[], currentRead: Set<string>) => {
      if (typeof window === 'undefined' || !('Notification' in window)) return;
      if (Notification.permission !== 'granted') return;

      const prefs = loadNotificationPrefs(language);
      if (!prefs.officialAlerts) return;

      const notified = getNotifiedIds();
      let changed = false;

      for (const alert of alerts) {
        if (currentRead.has(alert.id) || notified.has(alert.id)) continue;
        if (!prefs.cycloneFlood && (alert.category === 'cyclone' || alert.category === 'flood')) {
          continue;
        }
        const title = (language === 'or' ? alert.odiaTitle : alert.title) || alert.title;
        const body =
          (language === 'or' ? alert.odiaShortDescription : alert.shortDescription) ||
          alert.shortDescription ||
          alert.message;
        try {
          new Notification(title, { body, tag: alert.id });
          notified.add(alert.id);
          changed = true;
        } catch {
          // Ignore Notification constructor errors in restricted contexts
        }
      }

      if (changed) {
        saveNotifiedIds(notified);
      }
    },
    [language]
  );

  const refreshAlerts = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const [active, history] = await Promise.all([
        fetchActiveAlerts(),
        fetchAlertHistory(),
      ]);
      setActiveAlerts(active);
      setHistoryAlerts(history);
      notifyNewAlerts(active, getReadAlertIds());
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [notifyNewAlerts]);

  useEffect(() => {
    void refreshAlerts();
    const interval = window.setInterval(() => {
      void refreshAlerts();
    }, 30000);
    return () => window.clearInterval(interval);
  }, [refreshAlerts]);

  const markAsRead = useCallback((id: string) => {
    setReadIds((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      saveReadAlertIds(next);
      return next;
    });
  }, []);

  const getAlertById = useCallback(
    (id: string) =>
      activeAlerts.find((a) => a.id === id) ?? historyAlerts.find((a) => a.id === id),
    [activeAlerts, historyAlerts]
  );

  const unreadCount = useMemo(
    () => activeAlerts.filter((a) => !readIds.has(a.id)).length,
    [activeAlerts, readIds]
  );

  const value = useMemo<AlertsContextValue>(
    () => ({
      activeAlerts,
      historyAlerts,
      readIds,
      unreadCount,
      loading,
      error,
      refreshAlerts,
      markAsRead,
      getAlertById,
    }),
    [
      activeAlerts,
      historyAlerts,
      readIds,
      unreadCount,
      loading,
      error,
      refreshAlerts,
      markAsRead,
      getAlertById,
    ]
  );

  return <AlertsContext.Provider value={value}>{children}</AlertsContext.Provider>;
}

export function useAlerts(): AlertsContextValue {
  const ctx = useContext(AlertsContext);
  if (!ctx) {
    throw new Error('useAlerts must be used within an AlertsProvider');
  }
  return ctx;
}
