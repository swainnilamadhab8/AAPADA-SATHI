import { getApiBaseUrl } from '../../services/alertsService';

export interface VolunteerUser {
  id: string;
  fullName: string;
  mobile: string;
  email: string;
  district: string;
  block: string;
  area: string;
  skills: string[];
  availability: string;
  emergencyContact: string;
  createdAt: string;
}

export interface VolunteerTaskAssignment {
  id: string;
  taskId: string;
  taskTitle: string;
  taskTitleOr?: string;
  district: string;
  block: string;
  location: string;
  category: string;
  volunteerId: string;
  volunteerName: string;
  status: 'accepted' | 'in_progress' | 'completed' | 'withdrawn';
  hoursLogged: number;
  completionNote: string;
  proofFileName: string | null;
  acceptedAt: string;
  updatedAt: string;
  completedAt: string | null;
  history: Array<{ status: string; timestamp: string; note?: string }>;
}

export interface VolunteerTaskItem {
  id: string;
  title: string;
  titleOr?: string;
  category: string;
  description: string;
  descriptionOr?: string;
  district: string;
  block: string;
  location: string;
  requiredVolunteers: number;
  currentVolunteers: number;
  priority: 'critical' | 'high' | 'medium' | 'low';
  status: string;
  instructions: string;
  instructionsOr?: string;
  coordinatorName: string;
  coordinatorPhone: string;
  shiftDetails?: string;
  createdAt: string;
  isDemoData?: boolean;
  myAssignment: VolunteerTaskAssignment | null;
}

export interface VolunteerDashboardData {
  volunteer: VolunteerUser;
  stats: {
    availableTasks: number;
    activeTasks: number;
    completedTasks: number;
    hoursLogged: number;
  };
  notices: Array<{
    id: string;
    title: string;
    odiaTitle?: string;
    shortDescription: string;
    odiaShortDescription?: string;
    severity: string;
  }>;
  areasNeedingHelp: Array<{ district: string; taskCount: number }>;
}

export interface CmReliefFundInfo {
  title: string;
  titleOr: string;
  purpose: string;
  purposeOr: string;
  portalUrl: string;
  bankConfigured: boolean;
  accountName: string | null;
  bankName: string | null;
  accountNumber: string | null;
  ifscCode: string | null;
  upiId: string | null;
  qrConfigured: boolean;
}

function apiUrl(path: string): string {
  const base = getApiBaseUrl();
  if (!base) throw new Error('Backend API URL is not configured.');
  return `${base}${path}`;
}

export async function fetchCurrentVolunteer(): Promise<VolunteerUser | null> {
  const base = getApiBaseUrl();
  if (!base) return null;
  try {
    const res = await fetch(`${base}/api/volunteer/auth/me`, {
      credentials: 'include',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    return (await res.json()) as VolunteerUser;
  } catch {
    return null;
  }
}

export async function loginVolunteerApi(
  identifier: string,
  password: string
): Promise<{ ok: true; user: VolunteerUser } | { ok: false; error: string }> {
  try {
    const res = await fetch(apiUrl('/api/volunteer/auth/login'), {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ identifier, password }),
    });
    const body = (await res.json().catch(() => ({}))) as VolunteerUser & { error?: string };
    if (!res.ok) {
      return { ok: false, error: body.error || 'Invalid volunteer credentials.' };
    }
    return { ok: true, user: body };
  } catch {
    return { ok: false, error: 'Unable to reach volunteer authentication server.' };
  }
}

export async function registerVolunteerApi(payload: {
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
}): Promise<{ ok: true; user: VolunteerUser } | { ok: false; error: string }> {
  try {
    const res = await fetch(apiUrl('/api/volunteer/auth/register'), {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
    });
    const body = (await res.json().catch(() => ({}))) as VolunteerUser & { error?: string };
    if (!res.ok) {
      return { ok: false, error: body.error || 'Registration failed.' };
    }
    return { ok: true, user: body };
  } catch {
    return { ok: false, error: 'Unable to reach volunteer registration server.' };
  }
}

export async function logoutVolunteerApi(): Promise<void> {
  const base = getApiBaseUrl();
  if (!base) return;
  try {
    await fetch(`${base}/api/volunteer/auth/logout`, {
      method: 'POST',
      credentials: 'include',
    });
  } catch {
    // Ignore logout errors
  }
}

export async function updateVolunteerProfileApi(
  payload: Partial<VolunteerUser>
): Promise<{ ok: true; user: VolunteerUser } | { ok: false; error: string }> {
  try {
    const res = await fetch(apiUrl('/api/volunteer/profile'), {
      method: 'PUT',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
    });
    const body = (await res.json().catch(() => ({}))) as VolunteerUser & { error?: string };
    if (!res.ok) return { ok: false, error: body.error || 'Failed to update profile.' };
    return { ok: true, user: body };
  } catch {
    return { ok: false, error: 'Network error while updating profile.' };
  }
}

export async function fetchVolunteerDashboard(): Promise<VolunteerDashboardData> {
  const res = await fetch(apiUrl('/api/volunteer/dashboard'), {
    credentials: 'include',
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as VolunteerDashboardData;
}

export async function fetchVolunteerTasks(): Promise<VolunteerTaskItem[]> {
  const res = await fetch(apiUrl('/api/volunteer/tasks'), {
    credentials: 'include',
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as VolunteerTaskItem[];
}

export async function acceptVolunteerTask(taskId: string): Promise<VolunteerTaskAssignment> {
  const res = await fetch(apiUrl(`/api/volunteer/tasks/${encodeURIComponent(taskId)}/accept`), {
    method: 'POST',
    credentials: 'include',
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    const b = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(b.error || `HTTP ${res.status}`);
  }
  return (await res.json()) as VolunteerTaskAssignment;
}

export async function updateVolunteerTaskProgress(
  taskId: string,
  payload: {
    status: 'in_progress' | 'completed' | 'withdrawn';
    note?: string;
    hoursLogged?: number;
    proofBase64?: string;
  }
): Promise<VolunteerTaskAssignment> {
  const res = await fetch(apiUrl(`/api/volunteer/tasks/${encodeURIComponent(taskId)}/progress`), {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const b = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(b.error || `HTTP ${res.status}`);
  }
  return (await res.json()) as VolunteerTaskAssignment;
}

export async function fetchVolunteerActivities(): Promise<{
  assignments: VolunteerTaskAssignment[];
  totalHours: number;
  completedCount: number;
}> {
  const res = await fetch(apiUrl('/api/volunteer/activities'), {
    credentials: 'include',
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as {
    assignments: VolunteerTaskAssignment[];
    totalHours: number;
    completedCount: number;
  };
}

export async function fetchCmReliefFundInfo(): Promise<CmReliefFundInfo> {
  const res = await fetch(apiUrl('/api/volunteer/relief-fund'), {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as CmReliefFundInfo;
}
