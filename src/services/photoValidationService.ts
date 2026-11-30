import { getApiBaseUrl } from './alertsService';
import {
  assessImageReadabilityAndBlur,
  extractClientPhotoExif,
  haversineDistanceMeters,
  type ClientExifResult,
} from '../utils/exifClient';

export type PhotoValidationStatus =
  | 'VALIDATING'
  | 'VALID'
  | 'WARNING'
  | 'INCONCLUSIVE'
  | 'ERROR';

export type PhotoWarningReason =
  | 'WRONG_CATEGORY'
  | 'BLURRY_OR_POOR_QUALITY'
  | 'POSSIBLE_AI_GENERATED'
  | 'POSSIBLE_DUPLICATE'
  | 'PHOTO_CHECK_UNAVAILABLE'
  | 'GPS_MISMATCH';

export type AiAuthenticityStatus =
  | 'ANALYSIS_PENDING'
  | 'AI_GENERATION_SUSPECTED'
  | 'NO_SIGNALS_DETECTED'
  | 'INCONCLUSIVE'
  | 'ANALYSIS_UNAVAILABLE'
  | 'ANALYSIS_FAILED';

export interface AiAuthenticityResult {
  status: AiAuthenticityStatus;
  probability?: number | null;
  category?: string;
  provider: string;
  score: number | null;
  indicators: string[];
  message: string;
  error?: string;
}

export type VerificationCheckStatus =
  | 'Verified'
  | 'Warning'
  | 'Inconclusive'
  | 'Unavailable';

export interface VerificationChecksSummary {
  gpsVerification?: VerificationCheckStatus;
  locationMatch?: VerificationCheckStatus;
  imageQuality: VerificationCheckStatus;
  duplicateDetection: VerificationCheckStatus;
  aiGeneratedAnalysis: VerificationCheckStatus;
}

export interface PhotoValidationSummary {
  status: PhotoValidationStatus;
  warnings: PhotoWarningReason[];
  gpsUnavailable: boolean;
  aiUnavailable: boolean;
  aiAuthenticity?: AiAuthenticityResult;
  checksSummary?: VerificationChecksSummary;
  aiObservation?: {
    relevance: 'relevant' | 'not_relevant' | 'uncertain';
    reason: string;
    visibleObjects: string | null;
    recommendation: 'accept' | 'retake_photo' | 'manual_review';
    detectedCategory?: string;
    severity?: string;
    confidence?: number;
  };
  errorReason?: string;
  distanceLabel?: string | null;
  blurVariance?: number;
  imageHash?: string;
  exif?: ClientExifResult;
}

export async function validatePhotoWithBackend({
  file,
  category,
  description,
  reportLocation,
  mode,
}: {
  file: File;
  category: string;
  description?: string;
  reportLocation?: { latitude?: number; longitude?: number };
  mode: 'guest_emergency' | 'damage_report';
}): Promise<PhotoValidationSummary> {
  const [quality, clientExif] = await Promise.all([
    assessImageReadabilityAndBlur(file),
    mode === 'guest_emergency' ? Promise.resolve(undefined) : extractClientPhotoExif(file),
  ]);

  if (!quality.readable) {
    return {
      status: 'ERROR',
      warnings: [],
      gpsUnavailable: false,
      aiUnavailable: false,
      errorReason: 'corrupted',
      ...(clientExif ? { exif: clientExif } : {}),
    };
  }

  const warnings = new Set<PhotoWarningReason>();
  if (quality.isBlurry) {
    warnings.add('BLURRY_OR_POOR_QUALITY');
  }

  let gpsUnavailable = Boolean(clientExif && !clientExif.gpsDetected);
  let distanceLabel: string | null = null;
  let localLocationMatch: VerificationCheckStatus = 'Unavailable';
  if (
    mode === 'damage_report' &&
    clientExif?.gpsDetected &&
    typeof clientExif.latitude === 'number' &&
    typeof clientExif.longitude === 'number' &&
    typeof reportLocation?.latitude === 'number' &&
    typeof reportLocation?.longitude === 'number'
  ) {
    const m = haversineDistanceMeters(
      clientExif.latitude,
      clientExif.longitude,
      reportLocation.latitude,
      reportLocation.longitude
    );
    distanceLabel = m < 1000 ? `${m} m` : `${(m / 1000).toFixed(2)} km`;
    if (m <= 500) {
      localLocationMatch = 'Verified';
    } else if (m <= 2000) {
      localLocationMatch = 'Inconclusive';
    } else {
      localLocationMatch = 'Warning';
      warnings.add('GPS_MISMATCH');
    }
  } else if (mode === 'damage_report' && clientExif?.gpsDetected) {
    localLocationMatch = 'Inconclusive';
  }

  const localChecksSummary: VerificationChecksSummary = {
    ...(mode === 'damage_report'
      ? {
          gpsVerification:
            clientExif?.gpsStatus === 'GPS_FOUND'
              ? ('Verified' as const)
              : clientExif?.gpsStatus === 'GPS_READ_ERROR'
                ? ('Warning' as const)
                : ('Unavailable' as const),
          locationMatch: localLocationMatch,
        }
      : {}),
    imageQuality: quality.isBlurry ? 'Warning' : 'Verified',
    duplicateDetection: 'Unavailable',
    aiGeneratedAnalysis: 'Unavailable',
  };

  const baseUrl = getApiBaseUrl();
  if (!baseUrl || (typeof navigator !== 'undefined' && !navigator.onLine)) {
    const arr = Array.from(warnings);
    if (mode === 'guest_emergency') {
      arr.push('PHOTO_CHECK_UNAVAILABLE');
      return {
        status: 'ERROR',
        warnings: arr,
        gpsUnavailable: false,
        aiUnavailable: true,
        checksSummary: localChecksSummary,
        errorReason: 'checks_unavailable',
        blurVariance: quality.blurVariance,
      };
    }
    return {
      status: arr.length > 0 ? 'WARNING' : 'INCONCLUSIVE',
      warnings: arr,
      gpsUnavailable,
      aiUnavailable: true,
      checksSummary: localChecksSummary,
      aiAuthenticity: {
        status: 'ANALYSIS_UNAVAILABLE',
        provider: 'none',
        score: null,
        probability: null,
        indicators: [],
        message: 'AI image detection is unavailable. Other photo verification checks are still active.',
      },
      blurVariance: quality.blurVariance,
      ...(clientExif ? { exif: clientExif } : {}),
    };
  }

  const endpoint =
    mode === 'guest_emergency'
      ? `${baseUrl}/api/citizen/emergency-reports/validate-photo`
      : `${baseUrl}/api/citizen/damage-reports/analyze-photo`;

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 30000);

  try {
    const formData = new FormData();
    formData.append('photo', file);
    formData.append('category', category);
    if (description && description.trim()) {
      formData.append('description', description.trim());
    }
    if (mode === 'damage_report' && reportLocation) {
      formData.append('location', JSON.stringify(reportLocation));
    }

    const res = await fetch(endpoint, {
      method: 'POST',
      credentials: 'include',
      signal: controller.signal,
      body: formData,
    });

    if (res.status === 400) {
      return {
        status: 'ERROR',
        warnings: [],
        gpsUnavailable: false,
        aiUnavailable: false,
        errorReason: 'invalid_format',
        ...(clientExif ? { exif: clientExif } : {}),
      };
    }

    if (!res.ok) {
      const arr = Array.from(warnings);
      if (mode === 'guest_emergency') {
        arr.push('PHOTO_CHECK_UNAVAILABLE');
        return {
          status: 'ERROR',
          warnings: arr,
          gpsUnavailable: false,
          aiUnavailable: true,
          checksSummary: localChecksSummary,
          errorReason: 'checks_unavailable',
          blurVariance: quality.blurVariance,
        };
      }
      return {
        status: arr.length > 0 ? 'WARNING' : 'INCONCLUSIVE',
        warnings: arr,
        gpsUnavailable,
        aiUnavailable: true,
        checksSummary: localChecksSummary,
        blurVariance: quality.blurVariance,
        ...(clientExif ? { exif: clientExif } : {}),
      };
    }

    const data = (await res.json()) as {
      available?: boolean;
      validFormat?: boolean;
      possibleDuplicate?: boolean;
      exif?: { gpsDetected?: boolean };
      acceptedForEmergencyReport?: boolean;
      hash?: string;
      locationComparison?: { status?: string; distanceLabel?: string | null };
      aiAnalysis?: {
        available?: boolean;
        relevant?: boolean | null;
        clarityOk?: boolean;
        isBlurry?: boolean;
        detectedCategory?: string;
        severity?: string;
        confidence?: number;
        visibleObjects?: string | null;
        message?: string;
        structured?: {
          relevance?: 'relevant' | 'not_relevant' | 'uncertain';
          reason?: string;
          recommendation?: 'accept' | 'retake_photo' | 'manual_review';
        } | null;
      };
      aiAuthenticity?: AiAuthenticityResult;
      checksSummary?: VerificationChecksSummary;
    };

    if (data.validFormat === false) {
      return {
        status: 'ERROR',
        warnings: [],
        gpsUnavailable: false,
        aiUnavailable: false,
        errorReason: 'invalid_format',
        ...(clientExif ? { exif: clientExif } : {}),
      };
    }

    if (data.possibleDuplicate) {
      warnings.add('POSSIBLE_DUPLICATE');
    }
    if (data.locationComparison?.status === 'GPS_MISMATCH') {
      warnings.add('GPS_MISMATCH');
      distanceLabel = data.locationComparison.distanceLabel ?? null;
    }
    if (mode === 'damage_report' && data.exif?.gpsDetected === false) {
      gpsUnavailable = true;
    } else if (mode === 'damage_report' && data.exif?.gpsDetected === true) {
      gpsUnavailable = false;
    }

    const aiAvailable = Boolean(data.aiAnalysis?.available ?? data.available);
    let aiObservation: PhotoValidationSummary['aiObservation'];
    if (aiAvailable && data.aiAnalysis) {
      if (data.aiAnalysis.relevant === false) {
        warnings.add('WRONG_CATEGORY');
      }
      if (data.aiAnalysis.isBlurry || data.aiAnalysis.clarityOk === false) {
        warnings.add('BLURRY_OR_POOR_QUALITY');
      }
      const rel =
        data.aiAnalysis.structured?.relevance ||
        (data.aiAnalysis.relevant === true
          ? 'relevant'
          : data.aiAnalysis.relevant === false
            ? 'not_relevant'
            : 'uncertain');
      aiObservation = {
        relevance: rel,
        reason: data.aiAnalysis.structured?.reason || data.aiAnalysis.message || '',
        visibleObjects: data.aiAnalysis.visibleObjects ?? null,
        recommendation:
          data.aiAnalysis.structured?.recommendation ||
          (rel === 'relevant' ? 'accept' : 'manual_review'),
        detectedCategory: data.aiAnalysis.detectedCategory,
        severity: data.aiAnalysis.severity,
        confidence: data.aiAnalysis.confidence,
      };
    }

    const aiAuthenticity: AiAuthenticityResult = data.aiAuthenticity ?? {
      status: 'ANALYSIS_UNAVAILABLE',
      provider: 'none',
      score: null,
      probability: null,
      indicators: [],
      message: 'Image authenticity checking is temporarily unavailable. You can continue with your report.',
    };

    if (aiAuthenticity.status === 'AI_GENERATION_SUSPECTED') {
      warnings.add('POSSIBLE_AI_GENERATED');
    }

    const arr = Array.from(warnings);
    if (mode === 'guest_emergency') {
      const checksSummary: VerificationChecksSummary = {
        imageQuality:
          quality.isBlurry || data.checksSummary?.imageQuality === 'Warning'
            ? 'Warning'
            : 'Verified',
        duplicateDetection: data.possibleDuplicate ? 'Warning' : 'Verified',
        aiGeneratedAnalysis:
          data.checksSummary?.aiGeneratedAnalysis ??
          (aiAuthenticity.status === 'NO_SIGNALS_DETECTED'
            ? 'Verified'
            : aiAuthenticity.status === 'AI_GENERATION_SUSPECTED'
              ? 'Warning'
              : aiAuthenticity.status === 'INCONCLUSIVE'
                ? 'Inconclusive'
                : 'Unavailable'),
      };
      const accepted = data.acceptedForEmergencyReport === true;
      if (!accepted) {
        if (data.acceptedForEmergencyReport === false && arr.length === 0) {
          arr.push('PHOTO_CHECK_UNAVAILABLE');
        }
        return {
          status: 'ERROR',
          warnings: arr,
          gpsUnavailable: false,
          aiUnavailable: !aiAvailable || aiAuthenticity.status === 'ANALYSIS_UNAVAILABLE',
          aiAuthenticity,
          checksSummary,
          ...(aiObservation ? { aiObservation } : {}),
          errorReason: 'photo_checks_failed',
          blurVariance: quality.blurVariance,
          imageHash: data.hash,
        };
      }
      return {
        status: 'VALID',
        warnings: [],
        gpsUnavailable: false,
        aiUnavailable: false,
        aiAuthenticity,
        checksSummary,
        ...(aiObservation ? { aiObservation } : {}),
        blurVariance: quality.blurVariance,
        imageHash: data.hash,
      };
    }

    const status: PhotoValidationStatus =
      arr.length > 0
        ? 'WARNING'
        : aiObservation?.relevance === 'uncertain'
          ? 'INCONCLUSIVE'
          : aiAuthenticity.status === 'NO_SIGNALS_DETECTED'
            ? 'VALID'
            : 'INCONCLUSIVE';

    const mergedChecks: VerificationChecksSummary = {
      gpsVerification: data.checksSummary?.gpsVerification ?? localChecksSummary.gpsVerification,
      locationMatch: data.checksSummary?.locationMatch ?? localChecksSummary.locationMatch,
      imageQuality:
        quality.isBlurry || data.checksSummary?.imageQuality === 'Warning'
          ? 'Warning'
          : 'Verified',
      duplicateDetection: data.possibleDuplicate ? 'Warning' : 'Verified',
      aiGeneratedAnalysis:
        data.checksSummary?.aiGeneratedAnalysis ??
        (aiAuthenticity.status === 'NO_SIGNALS_DETECTED'
          ? 'Verified'
          : aiAuthenticity.status === 'AI_GENERATION_SUSPECTED'
            ? 'Warning'
            : aiAuthenticity.status === 'INCONCLUSIVE'
              ? 'Inconclusive'
              : 'Unavailable'),
    };

    return {
      status,
      warnings: arr,
      gpsUnavailable,
      aiUnavailable:
        !aiAvailable &&
        aiAuthenticity.status !== 'NO_SIGNALS_DETECTED' &&
        aiAuthenticity.status !== 'AI_GENERATION_SUSPECTED',
      aiAuthenticity,
      checksSummary: mergedChecks,
      ...(aiObservation ? { aiObservation } : {}),
      distanceLabel,
      blurVariance: quality.blurVariance,
      imageHash: data.hash,
      exif: clientExif,
    };
  } catch {
    const arr = Array.from(warnings);
    if (mode === 'guest_emergency') {
      arr.push('PHOTO_CHECK_UNAVAILABLE');
      return {
        status: 'ERROR',
        warnings: arr,
        gpsUnavailable: false,
        aiUnavailable: true,
        checksSummary: localChecksSummary,
        errorReason: 'checks_unavailable',
        blurVariance: quality.blurVariance,
      };
    }
    return {
      status: arr.length > 0 ? 'WARNING' : 'INCONCLUSIVE',
      warnings: arr,
      gpsUnavailable,
      aiUnavailable: true,
      checksSummary: localChecksSummary,
      aiAuthenticity: {
        status: 'ANALYSIS_UNAVAILABLE',
        provider: 'none',
        score: null,
        probability: null,
        indicators: [],
        message: 'AI image detection is unavailable. Other photo verification checks are still active.',
      },
      blurVariance: quality.blurVariance,
      ...(clientExif ? { exif: clientExif } : {}),
    };
  } finally {
    window.clearTimeout(timeoutId);
  }
}
