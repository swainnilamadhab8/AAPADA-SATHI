import { getApiBaseUrl } from './alertsService';

export type VolunteerCategory =
  | 'awareness'
  | 'preparedness'
  | 'food_supplies'
  | 'elderly_support'
  | 'disability_support'
  | 'relief_center'
  | 'recovery'
  | 'coordination'
  | 'other';

export type VolunteerRegistrationStatus =
  | 'submitted'
  | 'under_review'
  | 'approved'
  | 'info_required'
  | 'inactive';

export interface VolunteerRegistrationPayload {
  clientRequestId: string;
  fullName: string;
  contact: string;
  district: string;
  preferredArea: string;
  categories: VolunteerCategory[];
  skills?: string;
  availability: 'weekends' | 'weekdays' | 'flexible';
  languages: string[];
  additionalInfo?: string;
}

export interface VolunteerProfile {
  id: string;
  status: VolunteerRegistrationStatus;
  registeredAt: string;
  verifiedTrained?: boolean;
  fullName: string;
  district: string;
  preferredArea: string;
  categories: VolunteerCategory[];
  skills?: string;
  availability: 'weekends' | 'weekdays' | 'flexible';
  languages: string[];
  additionalInfo?: string;
}

export interface VolunteerOpportunity {
  id: string;
  title: string;
  description: string;
  organizer: string;
  category: VolunteerCategory;
  location: string;
  datePeriod: string;
  requirements?: string;
  instructions?: string;
  deadline?: string;
  verifiedPublished: boolean;
}

export interface VolunteerInterestItem {
  id: string;
  opportunityId: string;
  opportunityTitle: string;
  submittedAt: string;
  status: 'submitted' | 'under_review' | 'accepted' | 'withdrawn';
}

export type SubmitVolunteerResult =
  | { ok: true; status?: VolunteerRegistrationStatus }
  | { ok: false; reason: 'offline_draft' | 'backend_unavailable' | 'network_error' };

export async function fetchVolunteerProfile(): Promise<VolunteerProfile | null> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) return null;

  const response = await fetch(`${baseUrl}/api/citizen/volunteer/profile`, {
    headers: { Accept: 'application/json' },
    credentials: 'include',
  });
  if (response.status === 404) return null;
  if (!response.ok) {
    throw new Error(`Failed to fetch volunteer profile (${response.status})`);
  }
  return (await response.json()) as VolunteerProfile;
}

export async function submitVolunteerRegistration(
  payload: VolunteerRegistrationPayload
): Promise<SubmitVolunteerResult> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { ok: false, reason: 'offline_draft' };
  }
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) {
    return { ok: false, reason: 'backend_unavailable' };
  }

  try {
    const response = await fetch(`${baseUrl}/api/citizen/volunteer/register`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify(payload),
    });
    if (!response.ok) {
      return { ok: false, reason: 'network_error' };
    }
    const data = (await response.json()) as { status?: VolunteerRegistrationStatus };
    return { ok: true, status: data.status };
  } catch {
    return { ok: false, reason: 'network_error' };
  }
}

export async function fetchVerifiedOpportunities(): Promise<VolunteerOpportunity[]> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) return [];

  const response = await fetch(`${baseUrl}/api/citizen/volunteer/opportunities`, {
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    throw new Error(`Failed to fetch opportunities (${response.status})`);
  }
  const data = (await response.json()) as unknown;
  return Array.isArray(data)
    ? (data as VolunteerOpportunity[]).filter((o) => o.verifiedPublished)
    : [];
}

export async function fetchMyVolunteerInterests(): Promise<VolunteerInterestItem[]> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) return [];

  const response = await fetch(`${baseUrl}/api/citizen/volunteer/interests/my`, {
    headers: { Accept: 'application/json' },
    credentials: 'include',
  });
  if (!response.ok) {
    throw new Error(`Failed to fetch interests (${response.status})`);
  }
  const data = (await response.json()) as unknown;
  return Array.isArray(data) ? (data as VolunteerInterestItem[]) : [];
}

export async function submitOpportunityInterest(
  opportunityId: string
): Promise<{ ok: boolean; reason?: 'offline' | 'backend_unavailable' | 'network_error' }> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { ok: false, reason: 'offline' };
  }
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) {
    return { ok: false, reason: 'backend_unavailable' };
  }
  try {
    const response = await fetch(
      `${baseUrl}/api/citizen/volunteer/opportunities/${encodeURIComponent(opportunityId)}/interest`,
      {
        method: 'POST',
        credentials: 'include',
      }
    );
    return response.ok ? { ok: true } : { ok: false, reason: 'network_error' };
  } catch {
    return { ok: false, reason: 'network_error' };
  }
}

export async function withdrawOpportunityInterest(interestId: string): Promise<boolean> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) return false;
  try {
    const response = await fetch(
      `${baseUrl}/api/citizen/volunteer/interests/${encodeURIComponent(interestId)}`,
      {
        method: 'DELETE',
        credentials: 'include',
      }
    );
    return response.ok;
  } catch {
    return false;
  }
}
