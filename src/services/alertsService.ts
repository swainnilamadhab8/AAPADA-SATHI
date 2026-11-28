export type AlertSeverity = 'critical' | 'warning' | 'advisory' | 'info';

export type AlertCategory =
  | 'cyclone'
  | 'flood'
  | 'heavy_rain'
  | 'thunderstorm'
  | 'heatwave'
  | 'general';

export interface DisasterAlert {
  id: string;
  title: string;
  shortDescription: string;
  message: string;
  odiaTitle?: string;
  odiaShortDescription?: string;
  odiaMessage?: string;
  isMachineTranslated?: boolean;
  severity: AlertSeverity;
  category: AlertCategory;
  affectedAreas: string[];
  issuedAt: string;
  updatedAt?: string;
  expiresAt?: string;
  issuingAuthority: string;
  source: string;
  recommendedActions: string[];
  odiaRecommendedActions?: string[];
  hasMapInfo?: boolean;
  receivedDate?: string;
}

const READ_ALERTS_KEY = 'odc_read_alerts';
const HISTORY_CACHE_KEY = 'odc_alert_history_cache';

export function getApiBaseUrl(): string | null {
  // Production traffic uses the same-origin /api rewrite configured on Vercel.
  // This avoids requiring a VITE_API_BASE_URL setting and keeps auth cookies same-site.
  if (typeof window !== 'undefined' && import.meta.env.PROD) {
    return window.location.origin;
  }

  const url = import.meta.env.VITE_API_BASE_URL as string | undefined;
  if (!url || !url.trim()) return null;
  const cleaned = url.trim().replace(/\/+$/, '');
  if (typeof window !== 'undefined') {
    const pageHost = window.location.hostname;
    if (
      (pageHost === 'localhost' && cleaned.includes('://127.0.0.1:')) ||
      (pageHost === '127.0.0.1' && cleaned.includes('://localhost:'))
    ) {
      return cleaned.replace(/^(https?:\/\/)(127\.0\.0\.1|localhost)(:\d+)$/, `$1${pageHost}$3`);
    }
  }
  return cleaned;
}

export function getReadAlertIds(): Set<string> {
  try {
    const raw = localStorage.getItem(READ_ALERTS_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed)) {
      return new Set(parsed.filter((item): item is string => typeof item === 'string'));
    }
  } catch {
    // Ignore storage errors
  }
  return new Set();
}

export function saveReadAlertIds(ids: Set<string>): void {
  try {
    localStorage.setItem(READ_ALERTS_KEY, JSON.stringify(Array.from(ids)));
  } catch {
    // Ignore storage errors
  }
}

export async function fetchActiveAlerts(): Promise<DisasterAlert[]> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) {
    // No backend configured yet: return empty array without fabricating alerts.
    return [];
  }

  const response = await fetch(`${baseUrl}/api/citizen/alerts`, {
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    throw new Error(`Failed to fetch alerts (${response.status})`);
  }
  const data = (await response.json()) as unknown;
  return Array.isArray(data) ? (data as DisasterAlert[]) : [];
}

export async function fetchAlertHistory(): Promise<DisasterAlert[]> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) {
    try {
      const cached = localStorage.getItem(HISTORY_CACHE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached) as unknown;
        if (Array.isArray(parsed)) return parsed as DisasterAlert[];
      }
    } catch {
      // Ignore cache errors
    }
    return [];
  }

  const response = await fetch(`${baseUrl}/api/citizen/alerts/history`, {
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    throw new Error(`Failed to fetch alert history (${response.status})`);
  }
  const data = (await response.json()) as unknown;
  const list = Array.isArray(data) ? (data as DisasterAlert[]) : [];
  try {
    localStorage.setItem(HISTORY_CACHE_KEY, JSON.stringify(list));
  } catch {
    // Ignore cache write errors
  }
  return list;
}
