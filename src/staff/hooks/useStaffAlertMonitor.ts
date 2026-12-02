import { useCallback, useEffect, useRef, useState } from 'react';
import {
  fetchLiveStaffReports,
  fetchStaffNotifications,
  type BackendStaffReportSummary,
  type StaffNotificationRecord,
} from '../services/staffBackendService';
import type { StaffRole } from '../types/staff';

const MUTED_KEY = 'odc_staff_sound_muted';

function playToneSequence(isCritical: boolean, ctx: AudioContext): void {
  const now = ctx.currentTime;
  const tones = isCritical
    ? [
        { freq: 880, start: 0, dur: 0.16 },
        { freq: 660, start: 0.2, dur: 0.16 },
        { freq: 880, start: 0.4, dur: 0.22 },
      ]
    : [
        { freq: 587.33, start: 0, dur: 0.14 },
        { freq: 783.99, start: 0.18, dur: 0.18 },
      ];

  for (const t of tones) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = isCritical ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(t.freq, now + t.start);
    gain.gain.setValueAtTime(0.001, now + t.start);
    gain.gain.exponentialRampToValueAtTime(isCritical ? 0.22 : 0.14, now + t.start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + t.start + t.dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + t.start);
    osc.stop(now + t.start + t.dur + 0.02);
  }
}

export function useStaffAlertMonitor(role?: StaffRole | null) {
  const [muted, setMuted] = useState<boolean>(() => {
    try {
      return localStorage.getItem(MUTED_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [audioNeedsGesture, setAudioNeedsGesture] = useState(false);
  const [unacknowledged, setUnacknowledged] = useState<BackendStaffReportSummary[]>([]);
  const [notifications, setNotifications] = useState<StaffNotificationRecord[]>([]);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const seenKey = role ? `odc_staff_seen_reports_${role}` : null;
  const ackKey = role ? `odc_staff_ack_reports_${role}` : null;

  const getAudioCtx = useCallback((): AudioContext | null => {
    if (typeof window === 'undefined') return null;
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    if (!audioCtxRef.current) {
      audioCtxRef.current = new Ctx();
    }
    return audioCtxRef.current;
  }, []);

  const triggerSound = useCallback(
    async (isCritical: boolean) => {
      if (muted) return;
      const ctx = getAudioCtx();
      if (!ctx) return;
      try {
        if (ctx.state === 'suspended') {
          await ctx.resume();
        }
        if (ctx.state !== 'running') {
          setAudioNeedsGesture(true);
          return;
        }
        setAudioNeedsGesture(false);
        playToneSequence(isCritical, ctx);
      } catch {
        setAudioNeedsGesture(true);
      }
    },
    [getAudioCtx, muted]
  );

  const enableSound = useCallback(async () => {
    const ctx = getAudioCtx();
    if (!ctx) return;
    try {
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
      setAudioNeedsGesture(ctx.state !== 'running');
      if (ctx.state === 'running' && !muted) {
        playToneSequence(false, ctx);
      }
    } catch {
      setAudioNeedsGesture(true);
    }
  }, [getAudioCtx, muted]);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(MUTED_KEY, String(next));
      } catch {
        // Ignore
      }
      return next;
    });
  }, []);

  const checkUpdates = useCallback(async () => {
    if (!role || !seenKey || !ackKey) return;
    const [repRes, notifRes] = await Promise.all([
      fetchLiveStaffReports(),
      fetchStaffNotifications(),
    ]);

    if (notifRes.ok) {
      setNotifications(notifRes.notifications.slice(0, 8));
    }

    if (!repRes.ok) return;
    const reports = repRes.reports;

    let seenMap: Record<string, string> = {};
    let hasInitializedSeen = false;
    try {
      const raw = localStorage.getItem(seenKey);
      if (raw) {
        seenMap = JSON.parse(raw) as Record<string, string>;
        hasInitializedSeen = true;
      }
    } catch {
      seenMap = {};
    }

    let ackSet = new Set<string>();
    try {
      const rawAck = localStorage.getItem(ackKey);
      if (rawAck) ackSet = new Set(JSON.parse(rawAck) as string[]);
    } catch {
      ackSet = new Set();
    }

    const newlyArrived: BackendStaffReportSummary[] = [];
    const nextSeen: Record<string, string> = { ...seenMap };

    for (const r of reports) {
      const pri = r.effectivePriority || 'normal';
      const prevPri = seenMap[r.id];
      if (!prevPri) {
        nextSeen[r.id] = pri;
        if (hasInitializedSeen) {
          newlyArrived.push(r);
        } else {
          // Existing reports on first load/refresh do not trigger sound or unread alert
          ackSet.add(r.id);
        }
      } else if (prevPri !== 'critical' && pri === 'critical' && !ackSet.has(r.id)) {
        nextSeen[r.id] = pri;
        newlyArrived.push(r);
      }
    }

    try {
      localStorage.setItem(seenKey, JSON.stringify(nextSeen));
      if (!hasInitializedSeen) {
        localStorage.setItem(ackKey, JSON.stringify(Array.from(ackSet)));
      }
    } catch {
      // Ignore storage errors
    }

    const pendingUnack = reports.filter(
      (r) => !ackSet.has(r.id) && (hasInitializedSeen || newlyArrived.some((n) => n.id === r.id))
    );
    setUnacknowledged(pendingUnack);

    if (newlyArrived.length > 0 && role === 'Operations Officer') {
      const hasCritical = newlyArrived.some((r) => r.effectivePriority === 'critical');
      void triggerSound(hasCritical);
    }
  }, [ackKey, role, seenKey, triggerSound]);

  const acknowledgeAll = useCallback(() => {
    if (!ackKey) return;
    let ackSet = new Set<string>();
    try {
      const raw = localStorage.getItem(ackKey);
      if (raw) ackSet = new Set(JSON.parse(raw) as string[]);
    } catch {
      ackSet = new Set();
    }
    for (const r of unacknowledged) {
      ackSet.add(r.id);
    }
    try {
      localStorage.setItem(ackKey, JSON.stringify(Array.from(ackSet)));
    } catch {
      // Ignore
    }
    setUnacknowledged([]);
  }, [ackKey, unacknowledged]);

  useEffect(() => {
    void checkUpdates();
    const timer = window.setInterval(() => {
      if (typeof navigator === 'undefined' || navigator.onLine) {
        void checkUpdates();
      }
    }, 15000);
    return () => window.clearInterval(timer);
  }, [checkUpdates]);

  return {
    muted,
    toggleMute,
    audioNeedsGesture,
    enableSound,
    unacknowledged,
    acknowledgeAll,
    notifications,
    refreshAlerts: checkUpdates,
  };
}
