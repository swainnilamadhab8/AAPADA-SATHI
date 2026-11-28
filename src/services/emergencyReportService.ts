import { getApiBaseUrl } from './alertsService';
import type { DamageLocation } from './damageReportService';

export type EmergencyCategory =
  | 'trapped_rescue'
  | 'flood_water'
  | 'electric_hazard'
  | 'road_blocked'
  | 'medical_emergency'
  | 'fire_hazard'
  | 'other_urgent';

import type { ClientExifResult } from '../utils/exifClient';
import type { PhotoValidationSummary } from './photoValidationService';

export interface EmergencyPhotoItem {
  id: string;
  file: File;
  fileName: string;
  sizeBytes: number;
  previewUrl: string;
  exif?: ClientExifResult;
  validation?: PhotoValidationSummary;
}

export interface EmergencyReportSubmission {
  category: EmergencyCategory;
  location: DamageLocation;
  description: string;
  contactPhone?: string;
  photos?: EmergencyPhotoItem[];
}

export type SubmitEmergencyResult =
  | {
      ok: true;
      referenceId?: string;
      submittedAt?: string;
      status?: string;
      assignedDepartment?: string;
      departmentCode?: string;
      photoCount?: number;
      evidenceSummary?: {
        gpsDetected: boolean;
        gpsStatus: string;
        distanceLabel: string | null;
        aiAvailable: boolean;
        assessmentResult: string;
      } | null;
    }
  | { ok: false; reason: 'backend_unavailable' | 'network_error'; message?: string };

export const MAX_EMERGENCY_PHOTOS = 3;
export const MAX_EMERGENCY_PHOTO_BYTES = 5 * 1024 * 1024; // 5 MB
export const ALLOWED_EMERGENCY_PHOTO_TYPES = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
];

export function validateEmergencyPhoto(
  file: File
): 'invalid_type' | 'too_large' | null {
  if (!ALLOWED_EMERGENCY_PHOTO_TYPES.includes(file.type.toLowerCase())) {
    return 'invalid_type';
  }
  if (file.size > MAX_EMERGENCY_PHOTO_BYTES) {
    return 'too_large';
  }
  return null;
}

export function submitEmergencyReport(
  payload: EmergencyReportSubmission,
  onProgress?: (percent: number) => void
): Promise<SubmitEmergencyResult> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) {
    return Promise.resolve({ ok: false, reason: 'backend_unavailable' });
  }

  const photos = payload.photos || [];
  if (photos.length === 0 || typeof XMLHttpRequest === 'undefined') {
    return (async () => {
      try {
        const response = await fetch(`${baseUrl}/api/citizen/emergency-reports`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          credentials: 'include',
          body: JSON.stringify({
            category: payload.category,
            location: payload.location,
            description: payload.description,
            contactPhone: payload.contactPhone,
            clientRequestId: (payload as { clientRequestId?: string }).clientRequestId,
          }),
        });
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
          photoCount?: number;
        };
        return { ok: true, ...data };
      } catch {
        return { ok: false, reason: 'network_error' };
      }
    })();
  }

  return new Promise((resolve) => {
    const formData = new FormData();
    formData.append('category', payload.category);
    formData.append('location', JSON.stringify(payload.location));
    formData.append('description', payload.description);
    if (payload.contactPhone) {
      formData.append('contactPhone', payload.contactPhone);
    }
    const clientRequestId = (payload as { clientRequestId?: string }).clientRequestId;
    if (clientRequestId) {
      formData.append('clientRequestId', clientRequestId);
    }
    for (const item of photos) {
      formData.append('photos', item.file, item.fileName);
    }

    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${baseUrl}/api/citizen/emergency-reports`);
    xhr.withCredentials = true;

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && onProgress) {
        onProgress(Math.min(99, Math.round((evt.loaded / evt.total) * 100)));
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(100);
        try {
          const data = JSON.parse(xhr.responseText) as {
            referenceId?: string;
            submittedAt?: string;
            status?: string;
            assignedDepartment?: string;
            departmentCode?: string;
            photoCount?: number;
          };
          resolve({ ok: true, ...data });
        } catch {
          resolve({ ok: true });
        }
      } else {
        let errMsg = `Server error (${xhr.status})`;
        try {
          const errBody = JSON.parse(xhr.responseText) as { error?: string };
          if (errBody?.error) errMsg = errBody.error;
        } catch {
          // Ignore
        }
        resolve({ ok: false, reason: 'network_error', message: errMsg });
      }
    };

    xhr.onerror = () =>
      resolve({
        ok: false,
        reason: 'network_error',
        message: 'Network error — backend unreachable',
      });
    xhr.send(formData);
  });
}
