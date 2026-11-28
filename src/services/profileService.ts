import type { Language } from '../i18n/types';
import { getApiBaseUrl } from './alertsService';

export interface CitizenProfileData {
  fullName: string;
  phone: string;
  email?: string;
  district?: string;
  block?: string;
  gramPanchayat?: string;
  village?: string;
  preferredLanguage: Language;
  verified?: boolean;
  aadhaarVerified?: boolean;
  aadhaarVerificationMode?: 'MOCK_PROTOTYPE' | 'OFFICIAL';
  aadhaarLast4?: string;
  aadhaarVerifiedAt?: string;
  createdAt?: string;
  photoUrl?: string;
}

export interface NotificationPreferences {
  officialAlerts: boolean;
  cycloneFlood: boolean;
  reportUpdates: boolean;
  assistanceUpdates: boolean;
  shelterUpdates: boolean;
  safetyGuides: boolean;
  soundEnabled: boolean;
  language: Language;
}

const PROFILE_STORAGE_KEY = 'odc_citizen_profile';
const NOTIF_PREFS_KEY = 'odc_notification_prefs_v1';

export const DEFAULT_NOTIF_PREFS: NotificationPreferences = {
  officialAlerts: true,
  cycloneFlood: true,
  reportUpdates: true,
  assistanceUpdates: true,
  shelterUpdates: true,
  safetyGuides: true,
  soundEnabled: true,
  language: 'en',
};

export function loadLocalProfile(fallbackLanguage: Language): CitizenProfileData {
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<CitizenProfileData>;
      return {
        fullName: parsed.fullName || '',
        phone: parsed.phone || '',
        email: parsed.email || '',
        district: parsed.district || '',
        block: parsed.block || '',
        gramPanchayat: parsed.gramPanchayat || '',
        village: parsed.village || '',
        preferredLanguage:
          parsed.preferredLanguage === 'or' || parsed.preferredLanguage === 'en'
            ? parsed.preferredLanguage
            : fallbackLanguage,
        verified: parsed.verified,
        aadhaarVerified: parsed.aadhaarVerified,
        aadhaarVerificationMode: parsed.aadhaarVerificationMode,
        aadhaarLast4: parsed.aadhaarLast4,
        aadhaarVerifiedAt: parsed.aadhaarVerifiedAt,
        createdAt: parsed.createdAt,
        photoUrl: parsed.photoUrl,
      };
    }
  } catch {
    // Ignore storage errors
  }
  return {
    fullName: '',
    phone: '',
    email: '',
    district: '',
    preferredLanguage: fallbackLanguage,
  };
}

export async function fetchCitizenProfile(
  fallbackLanguage: Language
): Promise<CitizenProfileData> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) {
    return loadLocalProfile(fallbackLanguage);
  }

  try {
    const response = await fetch(`${baseUrl}/api/citizen/profile`, {
      headers: { Accept: 'application/json' },
      credentials: 'include',
    });
    if (!response.ok) {
      return loadLocalProfile(fallbackLanguage);
    }
    const data = (await response.json()) as CitizenProfileData;
    return data;
  } catch {
    return loadLocalProfile(fallbackLanguage);
  }
}

export async function saveCitizenProfile(
  data: CitizenProfileData
): Promise<{ ok: boolean; savedRemotely: boolean }> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) {
    return { ok: false, savedRemotely: false };
  }

  try {
    const response = await fetch(`${baseUrl}/api/citizen/profile`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify({
        fullName: data.fullName,
        email: data.email,
        district: data.district,
        block: data.block,
        gramPanchayat: data.gramPanchayat,
        village: data.village,
        preferredLanguage: data.preferredLanguage,
      }),
    });
    if (!response.ok) {
      return { ok: false, savedRemotely: false };
    }
    try {
      localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Ignore storage errors
    }
    return { ok: true, savedRemotely: true };
  } catch {
    return { ok: false, savedRemotely: false };
  }
}

export interface MockAadhaarOtpResponse {
  ok: boolean;
  rateLimited?: boolean;
  maskedAadhaar?: string;
  testOtpHint?: string;
}

export async function requestMockAadhaarOtp(
  last4: string
): Promise<MockAadhaarOtpResponse> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) return { ok: false };

  try {
    const response = await fetch(`${baseUrl}/api/citizen/aadhaar/mock-request-otp`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify({ last4 }),
    });
    if (response.status === 429) return { ok: false, rateLimited: true };
    if (!response.ok) return { ok: false };
    const data = (await response.json()) as {
      maskedAadhaar?: string;
      testOtpHint?: string;
    };
    return {
      ok: true,
      maskedAadhaar: data.maskedAadhaar,
      testOtpHint: data.testOtpHint,
    };
  } catch {
    return { ok: false };
  }
}

export interface VerifyMockAadhaarOtpResponse {
  ok: boolean;
  rateLimited?: boolean;
  aadhaarVerified?: boolean;
  aadhaarLast4?: string;
  aadhaarVerifiedAt?: string;
}

export async function verifyMockAadhaarOtp(
  otp: string
): Promise<VerifyMockAadhaarOtpResponse> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) return { ok: false };

  try {
    const response = await fetch(`${baseUrl}/api/citizen/aadhaar/mock-verify-otp`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify({ otp }),
    });
    if (response.status === 429) return { ok: false, rateLimited: true };
    if (!response.ok) return { ok: false };
    const data = (await response.json()) as {
      aadhaarVerified?: boolean;
      aadhaarLast4?: string;
      aadhaarVerifiedAt?: string;
    };
    return {
      ok: Boolean(data.aadhaarVerified),
      aadhaarVerified: data.aadhaarVerified,
      aadhaarLast4: data.aadhaarLast4,
      aadhaarVerifiedAt: data.aadhaarVerifiedAt,
    };
  } catch {
    return { ok: false };
  }
}

export function loadNotificationPrefs(fallbackLanguage: Language): NotificationPreferences {
  try {
    const raw = localStorage.getItem(NOTIF_PREFS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<NotificationPreferences>;
      return { ...DEFAULT_NOTIF_PREFS, ...parsed };
    }
  } catch {
    // Ignore storage errors
  }
  return { ...DEFAULT_NOTIF_PREFS, language: fallbackLanguage };
}

export function saveNotificationPrefs(prefs: NotificationPreferences): void {
  try {
    localStorage.setItem(NOTIF_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage errors
  }
}

export type PermissionCheckState = 'granted' | 'denied' | 'prompt' | 'unavailable';

export async function queryBrowserPermission(
  name: 'geolocation' | 'camera' | 'microphone'
): Promise<PermissionCheckState> {
  if (typeof navigator === 'undefined' || !navigator.permissions) {
    return 'unavailable';
  }
  try {
    const status = await navigator.permissions.query({ name: name as PermissionName });
    if (status.state === 'granted' || status.state === 'denied' || status.state === 'prompt') {
      return status.state;
    }
  } catch {
    // Some browsers throw for camera/microphone in permissions.query
  }
  return 'unavailable';
}
