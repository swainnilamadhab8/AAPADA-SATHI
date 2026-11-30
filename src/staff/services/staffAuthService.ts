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
    displayName: 'Guest Report Officer',
    displayRole: 'Guest Report Officer',
    role: 'Operations Officer',
    unit: 'Guest Response & Field Triage Desk',
    initials: 'GR',
    permissionsSummary: [
      'Guest Damage Reports & Emergency Reports',
      'Guest Shelter Complaints',
      'Guest Missing-Person Reports (contact masked)',
      'AI Priority Queue & Incident Clusters',
      'Controlled handover to Personal Case Officer',
    ],
    allowedRoutes: [
      '/demo-staff',
      '/demo-staff/priority-queue',
      '/demo-staff/reports',
      '/demo-staff/evidence',
      '/demo-staff/damage',
      '/demo-staff/missing-persons',
      '/demo-staff/shelter-complaints',
      '/demo-staff/map',
      '/demo-staff/clusters',
      '/demo-staff/history',
      '/demo-staff/analytics',
      '/demo-staff/field-verification',
    ],
  },
  {
    staffId: 'ADMIN001',
    displayName: 'Citizen Personal Case Officer',
    displayRole: 'Citizen Personal Case Officer',
    role: 'Administrator',
    unit: 'Authenticated Citizen Cases & Relief Desk',
    initials: 'PC',
    permissionsSummary: [
      'Personal Damage Reports & Relief Applications',
      'Personal Shelter Complaints & Citizen Follow-ups',
      'Personal Missing-Person Cases (authorized access)',
      'AI Priority Queue, Map & Incident Clusters',
      'Controlled handover with Guest Report Officer',
    ],
    allowedRoutes: [
      '/demo-staff',
      '/demo-staff/priority-queue',
      '/demo-staff/reports',
      '/demo-staff/evidence',
      '/demo-staff/damage',
      '/demo-staff/missing-persons',
      '/demo-staff/shelter-complaints',
      '/demo-staff/map',
      '/demo-staff/clusters',
      '/demo-staff/history',
      '/demo-staff/analytics',
      '/demo-staff/field-verification',
      '/demo-staff/analytics',
    ],
  },
];

export const DEMO_STAFF_LOGIN_ACCOUNTS = DEMO_STAFF_ACCOUNTS;

export function getStaffRoleLabel(role?: StaffRole | null): string {
  if (role === 'Administrator') return 'Citizen Personal Case Officer';
  if (role === 'Operations Officer') return 'Guest Report Officer';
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
  if (path === '/demo-staff/clusters/:id') {
    return getAllowedRoutesForRole(role).includes('/demo-staff/clusters');
  }
  if (path === '/demo-staff/evidence/:id') {
    return getAllowedRoutesForRole(role).includes('/demo-staff/evidence');
  }
  if (path === '/demo-staff/damage/:id') {
    return getAllowedRoutesForRole(role).includes('/demo-staff/damage');
  }
  if (path === '/demo-staff/missing-persons/:id') {
    return getAllowedRoutesForRole(role).includes('/demo-staff/missing-persons');
  }
  if (path === '/demo-staff/field-verification/:id') {
    return getAllowedRoutesForRole(role).includes('/demo-staff/field-verification');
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
    const raw = localStorage.getItem(STAFF_SESSION_KEY);
    if (!raw) return { session: null, expired: false };
    const parsed = JSON.parse(raw) as StaffSession;
    if (
      !parsed ||
      typeof parsed.staffId !== 'string' ||
      typeof parsed.role !== 'string' ||
      typeof parsed.expiresAt !== 'number'
    ) {
      localStorage.removeItem(STAFF_SESSION_KEY);
      return { session: null, expired: false };
    }
    if (Date.now() > parsed.expiresAt) {
      localStorage.removeItem(STAFF_SESSION_KEY);
      return { session: null, expired: true };
    }
    return { session: parsed, expired: false };
  } catch {
    return { session: null, expired: false };
  }
}

export function persistStaffSession(session: StaffSession): void {
  try {
    localStorage.setItem(STAFF_SESSION_KEY, JSON.stringify(session));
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
