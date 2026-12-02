import type { StaffRole, StaffRoutePath, StaffSession } from '../types/staff';
import { getStaffApiBaseUrl } from './staffBackendService';

export interface StaffRoleMeta {
  staffId: string;
  displayName: string;
  displayRole: string;
  role: StaffRole;
  unit: string;
  initials: string;
  permissionsSummary: string[];
  allowedRoutes: StaffRoutePath[];
}

export const DEMO_STAFF_ACCOUNTS: StaffRoleMeta[] = [
  {
    staffId: 'OPS001',
    displayName: 'Guest & Emergency Report Officer',
    displayRole: 'Guest & Emergency Report Officer',
    role: 'Operations Officer',
    unit: 'Guest Mode & Public Hazard Desk',
    initials: 'GE',
    permissionsSummary: [
      'Guest Emergency & Public Hazard Reports',
      'Emergency Priority Queue & AI Triage',
      'Hazard Map & Local Hazard Notifications',
    ],
    allowedRoutes: [
      '/demo-staff',
      '/demo-staff/reports',
      '/demo-staff/priority-queue',
      '/demo-staff/hazard-map',
      '/demo-staff/notifications',
      '/demo-staff/history',
    ],
  },
  {
    staffId: 'ADMIN001',
    displayName: 'Personal Citizen Case Officer',
    displayRole: 'Personal Citizen Case Officer',
    role: 'Administrator',
    unit: 'Authenticated Citizen Cases Desk',
    initials: 'PC',
    permissionsSummary: [
      'Authenticated Personal Loss Reports (House, Crop, Livestock)',
      'Missing People Cases & Private Verification',
      'Case Status Updates & Activity History',
    ],
    allowedRoutes: [
      '/demo-staff',
      '/demo-staff/reports',
      '/demo-staff/missing-persons',
      '/demo-staff/history',
      '/demo-staff/relief-applications',
    ],
  },
];

export const DEMO_STAFF_LOGIN_ACCOUNTS = DEMO_STAFF_ACCOUNTS;

export function getStaffRoleLabel(role?: StaffRole | null): string {
  if (role === 'Administrator') return 'Personal Citizen Case Officer';
  if (role === 'Operations Officer') return 'Guest & Emergency Report Officer';
  return 'Staff';
}

const STAFF_SESSION_KEY = 'odc_demo_staff_session';
const STAFF_REMEMBER_ID_KEY = 'odc_demo_staff_remember_id';
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

export function getAllowedRoutesForRole(role: StaffRole): StaffRoutePath[] {
  const match = DEMO_STAFF_ACCOUNTS.find((acc) => acc.role === role);
  return match ? match.allowedRoutes : ['/demo-staff'];
}

export function isRouteAllowedForRole(role: StaffRole, path: StaffRoutePath): boolean {
  if (path === '/demo-staff/login') {
    return true;
  }
  if (path === '/demo-staff/reports/:id') {
    return getAllowedRoutesForRole(role).includes('/demo-staff/reports');
  }
  return getAllowedRoutesForRole(role).includes(path);
}

export function readRememberedStaffId(): string {
  try {
    return localStorage.getItem(STAFF_REMEMBER_ID_KEY) || '';
  } catch {
    return '';
  }
}

export function saveRememberedStaffId(staffId: string, remember: boolean): void {
  try {
    if (remember && staffId.trim()) {
      localStorage.setItem(STAFF_REMEMBER_ID_KEY, staffId.trim().toUpperCase());
    } else {
      localStorage.removeItem(STAFF_REMEMBER_ID_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function readStoredStaffSession(): {
  session: StaffSession | null;
  expired: boolean;
} {
  try {
    // Clean up any legacy localStorage session key so stale sessions never auto-login.
    localStorage.removeItem(STAFF_SESSION_KEY);
  } catch {
    // Ignore storage errors
  }
  try {
    const raw = sessionStorage.getItem(STAFF_SESSION_KEY);
    if (!raw) return { session: null, expired: false };
    const parsed = JSON.parse(raw) as StaffSession;
    if (
      !parsed ||
      typeof parsed.staffId !== 'string' ||
      typeof parsed.role !== 'string' ||
      typeof parsed.expiresAt !== 'number'
    ) {
      sessionStorage.removeItem(STAFF_SESSION_KEY);
      return { session: null, expired: false };
    }
    if (Date.now() > parsed.expiresAt) {
      sessionStorage.removeItem(STAFF_SESSION_KEY);
      return { session: null, expired: true };
    }
    return { session: parsed, expired: false };
  } catch {
    return { session: null, expired: false };
  }
}

export function persistStaffSession(session: StaffSession): void {
  try {
    localStorage.removeItem(STAFF_SESSION_KEY);
  } catch {
    // Ignore storage errors
  }
  try {
    sessionStorage.setItem(STAFF_SESSION_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage errors
  }
}

export function clearStaffSessionStorage(): void {
  try {
    localStorage.removeItem(STAFF_SESSION_KEY);
  } catch {
    // Ignore storage errors
  }
  try {
    sessionStorage.removeItem(STAFF_SESSION_KEY);
  } catch {
    // Ignore storage errors
  }
}

function mapServerUserToSession(data: {
  staffId: string;
  name: string;
  role: string;
  department?: string;
}): StaffSession {
  const role: StaffRole =
    data.role === 'Administrator' ? 'Administrator' : 'Operations Officer';
  const initials = data.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'ST';
  const now = Date.now();
  return {
    staffId: data.staffId,
    displayName: data.name,
    role,
    unit: data.department || 'OSDMA Control Room',
    initials,
    loginTimestamp: new Date(now).toISOString(),
    expiresAt: now + SESSION_TTL_MS,
  };
}

export type StaffLoginResult =
  | { ok: true; session: StaffSession }
  | { ok: false; error: string };

export async function loginStaffBackend(
  staffIdInput: string,
  passwordInput: string
): Promise<StaffLoginResult> {
  const cleanId = staffIdInput.trim().toUpperCase();
  if (!cleanId && !passwordInput) {
    return { ok: false, error: 'Please enter both Staff ID and Password.' };
  }
  if (!cleanId) return { ok: false, error: 'Staff ID is required.' };
  if (!passwordInput) return { ok: false, error: 'Password is required.' };

  const baseUrl = getStaffApiBaseUrl();
  if (!baseUrl) {
    return { ok: false, error: 'Backend API URL is not configured.' };
  }

  try {
    const res = await fetch(`${baseUrl}/api/staff/auth/login`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ staffId: cleanId, password: passwordInput }),
    });
    const body = (await res.json().catch(() => ({}))) as {
      staffId?: string;
      name?: string;
      role?: string;
      department?: string;
      error?: string;
    };
    if (!res.ok || !body.staffId || !body.name || !body.role) {
      return { ok: false, error: body.error || 'Invalid Staff ID or Password.' };
    }
    return {
      ok: true,
      session: mapServerUserToSession({
        staffId: body.staffId,
        name: body.name,
        role: body.role,
        department: body.department,
      }),
    };
  } catch {
    return {
      ok: false,
      error: 'Unable to reach staff authentication server. Ensure backend is running.',
    };
  }
}

export async function loginStaffRolePrototype(role: StaffRole): Promise<StaffLoginResult> {
  const baseUrl = getStaffApiBaseUrl();
  if (!baseUrl) {
    return { ok: false, error: 'Backend API URL is not configured.' };
  }
  try {
    const res = await fetch(`${baseUrl}/api/staff/auth/login`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ demo: true, demoRole: role }),
    });
    const body = (await res.json().catch(() => ({}))) as {
      staffId?: string;
      name?: string;
      role?: string;
      department?: string;
      error?: string;
    };
    if (!res.ok || !body.staffId || !body.name || !body.role) {
      return { ok: false, error: body.error || 'Prototype staff sign-in failed.' };
    }
    return {
      ok: true,
      session: mapServerUserToSession({
        staffId: body.staffId,
        name: body.name,
        role: body.role,
        department: body.department,
      }),
    };
  } catch {
    return {
      ok: false,
      error: 'Unable to reach staff authentication server. Ensure backend is running.',
    };
  }
}

export async function verifyStaffBackendSession(): Promise<StaffSession | null> {
  const baseUrl = getStaffApiBaseUrl();
  if (!baseUrl) return null;
  try {
    const res = await fetch(`${baseUrl}/api/staff/auth/me`, {
      credentials: 'include',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    const body = (await res.json()) as {
      staffId?: string;
      name?: string;
      role?: string;
      department?: string;
    };
    if (!body.staffId || !body.name || !body.role) return null;
    return mapServerUserToSession({
      staffId: body.staffId,
      name: body.name,
      role: body.role,
      department: body.department,
    });
  } catch {
    return null;
  }
}

export async function logoutStaffBackend(): Promise<void> {
  const baseUrl = getStaffApiBaseUrl();
  if (!baseUrl) return;
  try {
    await fetch(`${baseUrl}/api/staff/auth/logout`, {
      method: 'POST',
      credentials: 'include',
    });
  } catch {
    // Ignore network errors on logout
  }
}
