import { getApiBaseUrl } from './alertsService';

export type ReliefApplicationStatus =
  | 'draft'
  | 'submitted'
  | 'received'
  | 'under_review'
  | 'info_required'
  | 'verification_pending'
  | 'approved'
  | 'rejected'
  | 'processing'
  | 'disbursed'
  | 'closed';

export interface ReliefDocumentRequirement {
  id: string;
  label: string;
  required: boolean;
}

export interface ReliefProgram {
  id: string;
  name: string;
  odiaName?: string;
  department: string;
  description: string;
  odiaDescription?: string;
  assistanceType: string;
  eligibilityCriteria: string[];
  requiredInfo: string[];
  requiredDocuments: ReliefDocumentRequirement[];
  commonMistakes?: string[];
  applicationProcess?: string[];
  deadline?: string;
  officialChannel?: string;
  sourceName?: string;
  lastUpdated?: string;
  requiresIdentityVerification?: boolean;
  verified: boolean;
}

export interface ReliefDocumentUpload {
  docTypeId: string;
  docLabel: string;
  file: File;
}

export interface ReliefApplicationPayload {
  clientRequestId: string;
  programId: string;
  programName: string;
  applicantName: string;
  applicantContact: string;
  district: string;
  locality: string;
  incidentType: string;
  incidentDate?: string;
  damageReportRef?: string;
  lossDescription: string;
  documents: ReliefDocumentUpload[];
}

export type SubmitReliefResult =
  | {
      ok: true;
      applicationId?: string;
      submittedAt?: string;
      status?: ReliefApplicationStatus;
    }
  | { ok: false; reason: 'offline_draft' | 'backend_unavailable' | 'network_error' };

export interface ReliefApplicationRecord {
  id: string;
  applicationId?: string;
  programName: string;
  submittedAt: string;
  updatedAt?: string;
  status: ReliefApplicationStatus;
  applicantName: string;
  district: string;
  locality: string;
  incidentType: string;
  lossDescription: string;
  documentChecklist?: Array<{ label: string; uploaded: boolean }>;
  timeline?: Array<{
    status: ReliefApplicationStatus;
    timestamp: string;
    note?: string;
  }>;
  infoRequest?: {
    message: string;
    requiredInfo?: string;
    requiredDocuments?: string[];
    requestedAt: string;
    deadline?: string;
  };
  officialContact?: string;
}

export const ALLOWED_RELIEF_DOC_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
];
export const MAX_RELIEF_DOC_SIZE_BYTES = 8 * 1024 * 1024;

export function validateReliefDocument(file: File): 'invalid_type' | 'too_large' | null {
  if (!ALLOWED_RELIEF_DOC_TYPES.includes(file.type)) {
    return 'invalid_type';
  }
  if (file.size > MAX_RELIEF_DOC_SIZE_BYTES) {
    return 'too_large';
  }
  return null;
}

export async function fetchReliefPrograms(): Promise<ReliefProgram[]> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) return [];

  const response = await fetch(`${baseUrl}/api/citizen/relief/programs`, {
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    throw new Error(`Failed to fetch relief programs (${response.status})`);
  }
  const data = (await response.json()) as unknown;
  return Array.isArray(data)
    ? (data as ReliefProgram[]).filter((p) => p.verified)
    : [];
}

export async function submitReliefApplication(
  payload: ReliefApplicationPayload
): Promise<SubmitReliefResult> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { ok: false, reason: 'offline_draft' };
  }
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) {
    return { ok: false, reason: 'backend_unavailable' };
  }

  try {
    const formData = new FormData();
    formData.append('clientRequestId', payload.clientRequestId);
    formData.append('programId', payload.programId);
    formData.append('applicantName', payload.applicantName);
    formData.append('applicantContact', payload.applicantContact);
    formData.append('district', payload.district);
    formData.append('locality', payload.locality);
    formData.append('incidentType', payload.incidentType);
    if (payload.incidentDate) formData.append('incidentDate', payload.incidentDate);
    if (payload.damageReportRef) {
      formData.append('damageReportRef', payload.damageReportRef);
    }
    formData.append('lossDescription', payload.lossDescription);
    for (const doc of payload.documents) {
      formData.append(`doc_${doc.docTypeId}`, doc.file);
    }

    const response = await fetch(`${baseUrl}/api/citizen/relief/applications`, {
      method: 'POST',
      credentials: 'include',
      body: formData,
    });

    if (!response.ok) {
      return { ok: false, reason: 'network_error' };
    }
    const data = (await response.json()) as {
      applicationId?: string;
      submittedAt?: string;
      status?: ReliefApplicationStatus;
    };
    return {
      ok: true,
      applicationId: data.applicationId,
      submittedAt: data.submittedAt,
      status: data.status,
    };
  } catch {
    return { ok: false, reason: 'network_error' };
  }
}

export async function fetchMyReliefApplications(): Promise<ReliefApplicationRecord[]> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) return [];

  const response = await fetch(`${baseUrl}/api/citizen/relief/applications/my`, {
    headers: { Accept: 'application/json' },
    credentials: 'include',
  });
  if (!response.ok) {
    throw new Error(`Failed to fetch relief applications (${response.status})`);
  }
  const data = (await response.json()) as unknown;
  return Array.isArray(data) ? (data as ReliefApplicationRecord[]) : [];
}

export async function fetchReliefApplicationDetail(
  id: string
): Promise<
  | { ok: true; application: ReliefApplicationRecord }
  | { ok: false; reason: 'unauthorized' | 'not_found' | 'network_error' }
> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) return { ok: false, reason: 'not_found' };

  try {
    const response = await fetch(
      `${baseUrl}/api/citizen/relief/applications/${encodeURIComponent(id)}`,
      {
        headers: { Accept: 'application/json' },
        credentials: 'include',
      }
    );
    if (response.status === 401 || response.status === 403) {
      return { ok: false, reason: 'unauthorized' };
    }
    if (response.status === 404) {
      return { ok: false, reason: 'not_found' };
    }
    if (!response.ok) {
      return { ok: false, reason: 'network_error' };
    }
    return { ok: true, application: (await response.json()) as ReliefApplicationRecord };
  } catch {
    return { ok: false, reason: 'network_error' };
  }
}

export async function submitReliefAdditionalInfo(
  id: string,
  text: string,
  files: File[]
): Promise<{ ok: boolean; reason?: 'backend_unavailable' | 'network_error' }> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) return { ok: false, reason: 'backend_unavailable' };
  try {
    const formData = new FormData();
    formData.append('details', text);
    for (const f of files) formData.append('files', f);
    const response = await fetch(
      `${baseUrl}/api/citizen/relief/applications/${encodeURIComponent(id)}/additional-info`,
      {
        method: 'POST',
        credentials: 'include',
        body: formData,
      }
    );
    return response.ok ? { ok: true } : { ok: false, reason: 'network_error' };
  } catch {
    return { ok: false, reason: 'network_error' };
  }
}
