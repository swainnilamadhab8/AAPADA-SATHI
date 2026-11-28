import type { AuthUser } from '../auth/AuthContext';
import type { Language } from '../i18n/types';
import { getApiBaseUrl } from './alertsService';

/**
 * Computes a one-way SHA-256 prototype reference hash from 12-digit Aadhaar input
 * so raw Aadhaar numbers are never transmitted, stored, or logged.
 */
export async function computeAadhaarPrototypeRef(digits: string): Promise<{
  aadhaarRef: string;
  last4: string;
}> {
  const clean = digits.replace(/\D/g, '');
  const last4 = clean.slice(-4);
  const input = new TextEncoder().encode(`odc-aadhaar-proto:${clean}`);
  const digest = await window.crypto.subtle.digest('SHA-256', input);
  const aadhaarRef = Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return { aadhaarRef, last4 };
}

export interface LoginPayload {
  aadhaarRef: string;
  password: string;
  rememberMe: boolean;
}

export type LoginResult =
  | { ok: true; user: AuthUser }
  | {
      ok: false;
      reason: 'backend_unavailable' | 'invalid_credentials' | 'rate_limited' | 'network_error';
    };

export async function loginCitizen(payload: LoginPayload): Promise<LoginResult> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) return { ok: false, reason: 'backend_unavailable' };

  try {
    const response = await fetch(`${baseUrl}/api/citizen/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify(payload),
    });
    if (response.status === 429) return { ok: false, reason: 'rate_limited' };
    if (response.status === 401 || response.status === 400) {
      return { ok: false, reason: 'invalid_credentials' };
    }
    if (!response.ok) return { ok: false, reason: 'network_error' };
    const user = (await response.json()) as AuthUser;
    if (!user || typeof user.id !== 'string') {
      return { ok: false, reason: 'invalid_credentials' };
    }
    return { ok: true, user };
  } catch {
    return { ok: false, reason: 'network_error' };
  }
}

export async function requestLoginOtp(
  aadhaarRef: string,
  last4: string
): Promise<{
  ok: boolean;
  reason?: 'backend_unavailable' | 'not_found' | 'rate_limited' | 'network_error';
  testOtpHint?: string;
}> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) return { ok: false, reason: 'backend_unavailable' };
  try {
    const response = await fetch(`${baseUrl}/api/citizen/auth/login-otp/request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ aadhaarRef, last4 }),
    });
    if (response.status === 404) return { ok: false, reason: 'not_found' };
    if (response.status === 429) return { ok: false, reason: 'rate_limited' };
    if (!response.ok) return { ok: false, reason: 'network_error' };
    const data = (await response.json()) as { testOtpHint?: string };
    return { ok: true, testOtpHint: data.testOtpHint };
  } catch {
    return { ok: false, reason: 'network_error' };
  }
}

export async function verifyLoginOtp(
  aadhaarRef: string,
  otp: string,
  rememberMe: boolean
): Promise<LoginResult> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) return { ok: false, reason: 'backend_unavailable' };
  try {
    const response = await fetch(`${baseUrl}/api/citizen/auth/login-otp/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ aadhaarRef, otp, rememberMe }),
    });
    if (response.status === 429) return { ok: false, reason: 'rate_limited' };
    if (response.status === 401 || response.status === 400) {
      return { ok: false, reason: 'invalid_credentials' };
    }
    if (!response.ok) return { ok: false, reason: 'network_error' };
    const user = (await response.json()) as AuthUser;
    if (!user || typeof user.id !== 'string') {
      return { ok: false, reason: 'invalid_credentials' };
    }
    return { ok: true, user };
  } catch {
    return { ok: false, reason: 'network_error' };
  }
}

export async function logoutCitizenServer(): Promise<void> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) return;
  try {
    await fetch(`${baseUrl}/api/citizen/auth/logout`, {
      method: 'POST',
      credentials: 'include',
    });
  } catch {
    // Ignore network failure during logout cleanup
  }
}

export async function checkCurrentSession(): Promise<AuthUser | null> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) return null;
  try {
    const response = await fetch(`${baseUrl}/api/citizen/auth/me`, {
      headers: { Accept: 'application/json' },
      credentials: 'include',
    });
    if (!response.ok) return null;
    const user = (await response.json()) as AuthUser;
    return user && typeof user.id === 'string' ? user : null;
  } catch {
    return null;
  }
}

export async function requestRegisterOtp(
  aadhaarRef: string,
  last4: string
): Promise<{
  ok: boolean;
  reason?: 'backend_unavailable' | 'duplicate_aadhaar' | 'rate_limited' | 'network_error';
  testOtpHint?: string;
}> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) return { ok: false, reason: 'backend_unavailable' };
  try {
    const response = await fetch(`${baseUrl}/api/citizen/auth/register/request-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ aadhaarRef, last4 }),
    });
    if (response.status === 409) return { ok: false, reason: 'duplicate_aadhaar' };
    if (response.status === 429) return { ok: false, reason: 'rate_limited' };
    if (!response.ok) return { ok: false, reason: 'network_error' };
    const data = (await response.json()) as { testOtpHint?: string };
    return { ok: true, testOtpHint: data.testOtpHint };
  } catch {
    return { ok: false, reason: 'network_error' };
  }
}

export async function verifyRegisterOtp(
  aadhaarRef: string,
  otp: string
): Promise<{ ok: boolean; rateLimited?: boolean }> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) return { ok: false };
  try {
    const response = await fetch(`${baseUrl}/api/citizen/auth/register/verify-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ aadhaarRef, otp }),
    });
    if (response.status === 429) return { ok: false, rateLimited: true };
    return { ok: response.ok };
  } catch {
    return { ok: false };
  }
}

export interface RegisterPayload {
  fullName: string;
  aadhaarRef: string;
  last4: string;
  phone: string;
  email?: string;
  password: string;
  confirmPassword: string;
  district: string;
  block: string;
  gramPanchayat: string;
  village: string;
  preferredLanguage: Language;
  acceptedTerms: boolean;
}

export type RegisterResult =
  | { ok: true }
  | {
      ok: false;
      reason:
        | 'backend_unavailable'
        | 'duplicate_aadhaar'
        | 'duplicate_phone'
        | 'duplicate_email'
        | 'validation_error'
        | 'network_error';
    };

export async function registerCitizen(payload: RegisterPayload): Promise<RegisterResult> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) return { ok: false, reason: 'backend_unavailable' };

  try {
    const response = await fetch(`${baseUrl}/api/citizen/auth/register`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
    });
    if (response.status === 409) {
      const data = (await response.json()) as { error?: string };
      if (data.error === 'duplicate_aadhaar') return { ok: false, reason: 'duplicate_aadhaar' };
      if (data.error === 'duplicate_email') return { ok: false, reason: 'duplicate_email' };
      return { ok: false, reason: 'duplicate_phone' };
    }
    if (response.status === 400 || response.status === 403) {
      return { ok: false, reason: 'validation_error' };
    }
    if (!response.ok) return { ok: false, reason: 'network_error' };
    return { ok: true };
  } catch {
    return { ok: false, reason: 'network_error' };
  }
}

export async function requestForgotPasswordOtp(
  identifier: string
): Promise<{
  ok: boolean;
  reason?: 'backend_unavailable' | 'not_found' | 'rate_limited' | 'network_error';
  testOtpHint?: string;
}> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) return { ok: false, reason: 'backend_unavailable' };

  try {
    const response = await fetch(`${baseUrl}/api/citizen/auth/forgot-password/request-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ identifier }),
    });
    if (response.status === 404) return { ok: false, reason: 'not_found' };
    if (response.status === 429) return { ok: false, reason: 'rate_limited' };
    if (!response.ok) return { ok: false, reason: 'network_error' };
    const data = (await response.json()) as { testOtpHint?: string };
    return { ok: true, testOtpHint: data.testOtpHint };
  } catch {
    return { ok: false, reason: 'network_error' };
  }
}

export async function verifyForgotPasswordOtp(
  identifier: string,
  otp: string
): Promise<{ ok: boolean; rateLimited?: boolean }> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) return { ok: false };
  try {
    const response = await fetch(`${baseUrl}/api/citizen/auth/forgot-password/verify-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ identifier, otp }),
    });
    if (response.status === 429) return { ok: false, rateLimited: true };
    return { ok: response.ok };
  } catch {
    return { ok: false };
  }
}

export async function resetCitizenPassword(
  identifier: string,
  newPassword: string,
  confirmPassword: string
): Promise<{ ok: boolean }> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) return { ok: false };
  try {
    const response = await fetch(`${baseUrl}/api/citizen/auth/forgot-password/reset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ identifier, newPassword, confirmPassword }),
    });
    return { ok: response.ok };
  } catch {
    return { ok: false };
  }
}
