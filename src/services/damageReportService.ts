import { getApiBaseUrl } from './alertsService';
import type { PhotoValidationSummary } from './photoValidationService';
import type { RecoveryCategory } from './recoveryService';

export type DamageCategory = RecoveryCategory;

export interface DamageLocation {
  mode: 'gps' | 'map' | 'manual';
  locality: string;
  latitude?: number;
  longitude?: number;
}

export interface AiPhotoAdvice {
  available: boolean;
  relevant?: boolean;
  clarityOk?: boolean;
  possibleDuplicate?: boolean;
  message?: string;
  recommendedDepartment?: string;
  recommendedDepartmentOr?: string;
  departmentCode?: string;
  severity?: string;
  confidence?: number;
  suggestedCategory?: DamageCategory;
  verificationSource?: string;
  exif?: {
    gpsDetected: boolean;
    capturedAt: string | null;
    metadataStatus: string;
  };
  locationComparison?: {
    status: string;
    distanceMeters: number | null;
    distanceLabel: string | null;
  };
  assessment?: {
    result: string;
    advisoryOnly: boolean;
    summary: string;
  };
}

export interface UploadedPhoto {
  id: string;
  file: File;
  fileName: string;
  sizeBytes: number;
  mimeType: string;
  previewUrl: string;
  status: 'ready' | 'error';
  errorCode?: 'invalid_type' | 'too_large';
  aiAdvice?: AiPhotoAdvice;
  validation?: PhotoValidationSummary;
}

export interface PhotoEvidenceMetadata {
  latitude: number | null;
  longitude: number | null;
  capturedAt: string | null;
  gpsAccuracyMeters: number | null;
  gpsSource: 'exif' | 'browser_geolocation' | 'none';
}

export interface PersonalLossDetails {
  lossDomain: 'house_shelter' | 'crop_agriculture' | 'livestock_poultry';
  subType: string;
  district: string;
  block: string;
  gramPanchayat: string;
  village: string;
  estimatedArea?: string;
  animalCount?: string;
  photoEvidenceMeta?: PhotoEvidenceMetadata;
}

export interface DamageReportSubmission {
  category: DamageCategory;
  photos: UploadedPhoto[];
  location: DamageLocation;
  whatHappened: string;
  whereHappened: string;
  additionalDetails?: string;
  clientRequestId?: string;
  requireGeotaggedPhoto?: boolean;
  personalLossDetails?: PersonalLossDetails;
}

export type SubmitDamageResult =
  | {
      ok: true;
      referenceId?: string;
      submittedAt?: string;
      status?: string;
      assignedDepartment?: string;
      departmentCode?: string;
      aiVerification?: {
        verified?: boolean;
        confidence?: number;
        severity?: string;
        source?: string;
        summary?: string;
      };
    }
  | {
      ok: false;
      reason: 'backend_unavailable' | 'auth_required' | 'network_error';
      message?: string;
    };

export interface MyDamageReportItem {
  id: string;
  referenceId: string;
  category: DamageCategory;
  submittedAt: string;
  status: import('./recoveryService').RecoveryStatus;
  verificationTier: import('./recoveryService').VerificationTier;
  latestUpdate?: string;
}

export const MAX_PHOTO_SIZE_BYTES = 8 * 1024 * 1024; // 8 MB
export const ALLOWED_PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export function validatePhotoFile(file: File): 'invalid_type' | 'too_large' | null {
  if (!ALLOWED_PHOTO_TYPES.includes(file.type)) {
    return 'invalid_type';
  }
  if (file.size > MAX_PHOTO_SIZE_BYTES) {
    return 'too_large';
  }
  return null;
}

export async function analyzePhotoWithAi(
  file: File,
  category: DamageCategory
): Promise<AiPhotoAdvice> {
  const baseUrl = getApiBaseUrl();
  const aiUrl = import.meta.env.VITE_AI_PHOTO_API_URL as string | undefined;
  const endpoint =
    aiUrl && aiUrl.trim().length > 0
      ? aiUrl.trim()
      : baseUrl
        ? `${baseUrl}/api/citizen/damage-reports/analyze-photo`
        : null;

  if (!endpoint) {
    // AI integration is not connected: never pretend the image was analyzed.
    return { available: false };
  }

  try {
    const formData = new FormData();
    formData.append('photo', file);
    formData.append('category', category);

    const response = await fetch(endpoint, {
      method: 'POST',
      credentials: 'include',
      body: formData,
    });
    if (!response.ok) {
      return { available: false };
    }
    const data = (await response.json()) as Partial<AiPhotoAdvice>;
    return {
      available: true,
      relevant: data.relevant,
      clarityOk: data.clarityOk,
      possibleDuplicate: data.possibleDuplicate,
      message: data.message,
      recommendedDepartment: data.recommendedDepartment,
      recommendedDepartmentOr: data.recommendedDepartmentOr,
      departmentCode: data.departmentCode,
      severity: data.severity,
      confidence: data.confidence,
      suggestedCategory: data.suggestedCategory,
      verificationSource: data.verificationSource,
    };
  } catch {
    return { available: false };
  }
}

export async function submitDamageReport(
  payload: DamageReportSubmission
): Promise<SubmitDamageResult> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) {
    return { ok: false, reason: 'backend_unavailable' };
  }

  try {
    const formData = new FormData();
    formData.append('category', payload.category);
    formData.append('location', JSON.stringify(payload.location));
    formData.append('whatHappened', payload.whatHappened);
    formData.append('whereHappened', payload.whereHappened);
    if (payload.additionalDetails) {
      formData.append('additionalDetails', payload.additionalDetails);
    }
    if (payload.clientRequestId) {
      formData.append('clientRequestId', payload.clientRequestId);
    }
    if (payload.requireGeotaggedPhoto) {
      formData.append('requireGeotaggedPhoto', 'true');
    }
    if (payload.personalLossDetails) {
      formData.append('personalLossDetails', JSON.stringify(payload.personalLossDetails));
    }
    for (const p of payload.photos) {
      if (p.status === 'ready') {
        formData.append('photos', p.file);
      }
    }

    const response = await fetch(`${baseUrl}/api/citizen/damage-reports`, {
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
      status?: string;
      assignedDepartment?: string;
      departmentCode?: string;
      aiVerification?: {
        verified?: boolean;
        confidence?: number;
        severity?: string;
        source?: string;
        summary?: string;
      };
    };
    return {
      ok: true,
      referenceId: data.referenceId,
      submittedAt: data.submittedAt,
      status: data.status,
      assignedDepartment: data.assignedDepartment,
      departmentCode: data.departmentCode,
      aiVerification: data.aiVerification,
    };
  } catch {
    return { ok: false, reason: 'network_error' };
  }
}

export async function fetchMyDamageReports(): Promise<MyDamageReportItem[]> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) {
    return [];
  }

  const response = await fetch(`${baseUrl}/api/citizen/my-reports`, {
    headers: { Accept: 'application/json' },
    credentials: 'include',
  });
  if (!response.ok) {
    throw new Error(`Failed to fetch my reports (${response.status})`);
  }
  const data = (await response.json()) as unknown;
  return Array.isArray(data) ? (data as MyDamageReportItem[]) : [];
}
