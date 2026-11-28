import { getApiBaseUrl } from './alertsService';
import type { DamageLocation } from './damageReportService';

export type MissingPersonStatus =
  | 'submitted'
  | 'under_review'
  | 'coordinating'
  | 'update_available'
  | 'closed';

export interface MissingPersonPayload {
  fullName: string;
  approximateAge?: string;
  ageUnknown: boolean;
  gender?: string;
  identifyingDescription?: string;
  photoFile?: File;
  lastKnownUnknown: boolean;
  lastKnownLocation?: DamageLocation;
  lastKnownDateTime?: string;
  circumstances?: string;
  shelterLocation?: string;
  additionalInfo?: string;
  reporterName: string;
  reporterContact: string;
  relationship?: string;
  clientRequestId?: string;
}

export type SubmitMissingPersonResult =
  | {
      ok: true;
      referenceId?: string;
      submittedAt?: string;
      status?: MissingPersonStatus;
    }
  | {
      ok: false;
      reason: 'backend_unavailable' | 'auth_required' | 'network_error';
      message?: string;
    };

export interface MyMissingPersonReportItem {
  id: string;
  referenceId: string;
  fullName: string;
  submittedAt: string;
  status: MissingPersonStatus;
  latestUpdate?: string;
  lastKnownLocality?: string;
}

export async function submitMissingPersonReport(
  payload: MissingPersonPayload
): Promise<SubmitMissingPersonResult> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) {
    return { ok: false, reason: 'backend_unavailable' };
  }

  try {
    const formData = new FormData();
    formData.append('fullName', payload.fullName);
    formData.append('ageUnknown', String(payload.ageUnknown));
    if (payload.approximateAge) formData.append('approximateAge', payload.approximateAge);
    if (payload.gender) formData.append('gender', payload.gender);
    if (payload.identifyingDescription) {
      formData.append('identifyingDescription', payload.identifyingDescription);
    }
    if (payload.photoFile) {
      formData.append('photo', payload.photoFile);
    }
    formData.append('lastKnownUnknown', String(payload.lastKnownUnknown));
    if (payload.lastKnownLocation) {
      formData.append('lastKnownLocation', JSON.stringify(payload.lastKnownLocation));
    }
    if (payload.lastKnownDateTime) {
      formData.append('lastKnownDateTime', payload.lastKnownDateTime);
    }
    if (payload.circumstances) formData.append('circumstances', payload.circumstances);
    if (payload.shelterLocation) formData.append('shelterLocation', payload.shelterLocation);
    if (payload.additionalInfo) formData.append('additionalInfo', payload.additionalInfo);
    formData.append('reporterName', payload.reporterName);
    formData.append('reporterContact', payload.reporterContact);
    if (payload.relationship) formData.append('relationship', payload.relationship);
    if (payload.clientRequestId) formData.append('clientRequestId', payload.clientRequestId);

    const response = await fetch(`${baseUrl}/api/citizen/missing-persons`, {
      method: 'POST',
      credentials: 'include',
      body: formData,
    });

    if (response.status === 401 || response.status === 403) {
      return { ok: false, reason: 'auth_required' };
    }
    if (!response.ok) {
      let errMsg = `Server error (${response.status})`;
      try {
        const errBody = (await response.json()) as { error?: string };
        if (errBody?.error) errMsg = errBody.error;
      } catch {
        // Ignore JSON parse error
      }
      return { ok: false, reason: 'network_error', message: errMsg };
    }

    const data = (await response.json()) as {
      referenceId?: string;
      submittedAt?: string;
      status?: MissingPersonStatus;
    };
    return {
      ok: true,
      referenceId: data.referenceId,
      submittedAt: data.submittedAt,
      status: data.status,
    };
  } catch {
    return { ok: false, reason: 'network_error' };
  }
}

export async function fetchMyMissingPersonReports(): Promise<MyMissingPersonReportItem[]> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) {
    return [];
  }

  const response = await fetch(`${baseUrl}/api/citizen/missing-persons/my`, {
    headers: { Accept: 'application/json' },
    credentials: 'include',
  });
  if (!response.ok) {
    throw new Error(`Failed to fetch missing-person reports (${response.status})`);
  }
  const data = (await response.json()) as unknown;
  return Array.isArray(data) ? (data as MyMissingPersonReportItem[]) : [];
}
