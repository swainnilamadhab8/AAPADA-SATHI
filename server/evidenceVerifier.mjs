import crypto from 'node:crypto';
import exifr from 'exifr';

const DEFAULT_MATCH_THRESHOLD_METERS = Number(process.env.GPS_MATCH_THRESHOLD_METERS || 500);
const DEFAULT_REVIEW_THRESHOLD_METERS = Number(process.env.GPS_REVIEW_THRESHOLD_METERS || 2000);

function hasCorruptedExifBuffer(buffer) {
  if (!buffer || buffer.length < 12) return true;
  if (buffer[0] === 0xff && buffer[1] === 0xd8) {
    let offset = 2;
    while (offset + 4 < buffer.length) {
      if (buffer[offset] !== 0xff) break;
      const marker = buffer[offset + 1];
      if (marker === 0xda || marker === 0xd9) break;
      const segLen = buffer.readUInt16BE(offset + 2);
      if (segLen < 2) return true;
      if (offset + 2 + segLen > buffer.length) break;
      if (marker === 0xe1 && offset + 18 <= buffer.length) {
        const hdr = buffer.slice(offset + 4, offset + 10).toString('ascii');
        if (hdr === 'Exif\0\0') {
          const byteOrder = buffer.slice(offset + 10, offset + 12).toString('ascii');
          if (byteOrder !== 'II' && byteOrder !== 'MM') return true;
          const magic =
            byteOrder === 'II'
              ? buffer.readUInt16LE(offset + 12)
              : buffer.readUInt16BE(offset + 12);
          if (magic !== 42) return true;
        }
      }
      offset += 2 + segLen;
    }
  }
  return false;
}

/**
 * Extracts EXIF GPS coordinates and capture timestamp using exifr.
 * Never fabricates coordinates; distinguishes GPS_NOT_FOUND from GPS_READ_ERROR.
 */
export async function extractPhotoExifMetadata(buffer) {
  if (!buffer || buffer.length < 12) {
    return {
      gpsStatus: 'GPS_READ_ERROR',
      gpsDetected: false,
      latitude: null,
      longitude: null,
      capturedAt: null,
      metadataStatus: 'parse_error',
    };
  }

  try {
    if (hasCorruptedExifBuffer(buffer)) {
      return {
        gpsStatus: 'GPS_READ_ERROR',
        gpsDetected: false,
        latitude: null,
        longitude: null,
        capturedAt: null,
        metadataStatus: 'parse_error',
      };
    }

    const parsed = await exifr.parse(buffer, {
      gps: true,
      tiff: true,
      exif: true,
    });

    if (!parsed) {
      return {
        gpsStatus: 'GPS_NOT_FOUND',
        gpsDetected: false,
        latitude: null,
        longitude: null,
        capturedAt: null,
        metadataStatus: 'missing',
      };
    }

    const lat = parsed.latitude;
    const lon = parsed.longitude;
    const validCoords =
      typeof lat === 'number' &&
      typeof lon === 'number' &&
      Number.isFinite(lat) &&
      Number.isFinite(lon) &&
      lat >= -90 &&
      lat <= 90 &&
      lon >= -180 &&
      lon <= 180 &&
      !(lat === 0 && lon === 0);

    const rawDate = parsed.DateTimeOriginal ?? parsed.CreateDate ?? parsed.ModifyDate ?? null;
    const capturedAt =
      rawDate instanceof Date
        ? rawDate.toISOString()
        : typeof rawDate === 'string'
          ? rawDate
          : null;

    if (validCoords) {
      return {
        gpsStatus: 'GPS_FOUND',
        gpsDetected: true,
        latitude: Math.round(lat * 1_000_000) / 1_000_000,
        longitude: Math.round(lon * 1_000_000) / 1_000_000,
        capturedAt,
        metadataStatus: 'extracted',
      };
    }

    return {
      gpsStatus: 'GPS_NOT_FOUND',
      gpsDetected: false,
      latitude: null,
      longitude: null,
      capturedAt,
      metadataStatus: capturedAt ? 'extracted' : 'missing',
    };
  } catch {
    return {
      gpsStatus: 'GPS_READ_ERROR',
      gpsDetected: false,
      latitude: null,
      longitude: null,
      capturedAt: null,
      metadataStatus: 'parse_error',
    };
  }
}

export function haversineDistanceMeters(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371000; // metres
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

export function formatDistanceLabel(meters) {
  if (typeof meters !== 'number' || Number.isNaN(meters)) return null;
  if (meters < 1000) return `${meters} m`;
  return `${(meters / 1000).toFixed(2)} km`;
}

export function compareReportLocation(photoExif, reportLocation, thresholds = {}) {
  const matchMax = thresholds.matchMeters ?? DEFAULT_MATCH_THRESHOLD_METERS;
  const reviewMax = thresholds.reviewMeters ?? DEFAULT_REVIEW_THRESHOLD_METERS;

  if (!photoExif?.gpsDetected || typeof photoExif.latitude !== 'number' || typeof photoExif.longitude !== 'number') {
    return {
      status: 'GPS_UNAVAILABLE',
      distanceMeters: null,
      distanceLabel: null,
      matchThresholdMeters: matchMax,
      reviewThresholdMeters: reviewMax,
    };
  }

  if (
    !reportLocation ||
    typeof reportLocation.latitude !== 'number' ||
    typeof reportLocation.longitude !== 'number'
  ) {
    return {
      status: 'MANUAL_REVIEW',
      distanceMeters: null,
      distanceLabel: null,
      matchThresholdMeters: matchMax,
      reviewThresholdMeters: reviewMax,
    };
  }

  const distanceMeters = haversineDistanceMeters(
    photoExif.latitude,
    photoExif.longitude,
    reportLocation.latitude,
    reportLocation.longitude
  );

  let status = 'GPS_MISMATCH';
  if (distanceMeters <= matchMax) {
    status = 'GPS_MATCH';
  } else if (distanceMeters <= reviewMax) {
    status = 'MANUAL_REVIEW';
  }

  return {
    status,
    distanceMeters,
    distanceLabel: formatDistanceLabel(distanceMeters),
    matchThresholdMeters: matchMax,
    reviewThresholdMeters: reviewMax,
  };
}

/**
 * Computes exact SHA-256 hash + coarse structural fingerprint for duplicate detection.
 */
export function computeImageHashes(buffer) {
  const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');
  // Sampled 16-bin byte histogram fingerprint for near-duplicate similarity
  const bins = new Array(16).fill(0);
  const step = Math.max(1, Math.floor(buffer.length / 256));
  let samples = 0;
  for (let i = 0; i < buffer.length; i += step) {
    bins[buffer[i] >> 4] += 1;
    samples += 1;
  }
  const normalized = bins.map((c) => Math.round((c / Math.max(1, samples)) * 100));
  return { sha256, structuralBins: normalized };
}

export function detectDuplicateImage(hashes, knownHashes = {}) {
  const exactMatch = knownHashes[hashes.sha256];
  if (exactMatch) {
    return {
      isDuplicate: true,
      matchType: 'exact',
      matchedReferenceId: typeof exactMatch === 'object' ? exactMatch.referenceId : null,
      matchedAt: typeof exactMatch === 'object' ? exactMatch.at : String(exactMatch),
    };
  }

  // Check structural similarity against stored entries that have structuralBins
  for (const [h, meta] of Object.entries(knownHashes)) {
    if (h === hashes.sha256 || !meta || typeof meta !== 'object' || !Array.isArray(meta.structuralBins)) {
      continue;
    }
    let diff = 0;
    for (let i = 0; i < 16; i += 1) {
      diff += Math.abs((hashes.structuralBins[i] || 0) - (meta.structuralBins[i] || 0));
    }
    // Very tight threshold so only near-identical re-encoded images are flagged
    if (diff <= 6 && Math.abs((meta.sizeBytes || 0) - (hashes.sizeBytes || 0)) < 15000) {
      return {
        isDuplicate: true,
        matchType: 'similar',
        matchedReferenceId: meta.referenceId || null,
        matchedAt: meta.at || null,
      };
    }
  }

  return {
    isDuplicate: false,
    matchType: null,
    matchedReferenceId: null,
    matchedAt: null,
  };
}

export function buildVerificationChecksSummary({
  exif,
  locationComparison,
  validFormat,
  clarityOk,
  duplicateInfo,
  aiAuthenticity,
  verifyLocation = true,
}) {
  const gpsVerification =
    exif?.gpsStatus === 'GPS_FOUND'
      ? 'Verified'
      : exif?.gpsStatus === 'GPS_READ_ERROR'
        ? 'Warning'
        : 'Unavailable';

  const locationMatch =
    locationComparison?.status === 'GPS_MATCH'
      ? 'Verified'
      : locationComparison?.status === 'GPS_MISMATCH'
        ? 'Warning'
        : locationComparison?.status === 'MANUAL_REVIEW'
          ? 'Inconclusive'
          : 'Unavailable';

  const imageQuality = validFormat && clarityOk ? 'Verified' : 'Warning';
  const duplicateDetection = duplicateInfo?.isDuplicate ? 'Warning' : 'Verified';

  const aiGeneratedAnalysis =
    aiAuthenticity?.status === 'NO_SIGNALS_DETECTED'
      ? 'Verified'
      : aiAuthenticity?.status === 'AI_GENERATION_SUSPECTED'
        ? 'Warning'
        : aiAuthenticity?.status === 'INCONCLUSIVE'
          ? 'Inconclusive'
          : 'Unavailable';

  return {
    ...(verifyLocation ? { gpsVerification, locationMatch } : {}),
    imageQuality,
    duplicateDetection,
    aiGeneratedAnalysis,
  };
}

/**
 * Combines available photo signals into a staff-facing advisory assessment.
 * It does not approve or reject an emergency report; emergency photo attachments
 * are separately kept only when the required automated checks pass.
 */
export function assessEvidence({
  exif,
  locationComparison,
  aiAnalysis,
  aiAuthenticity,
  duplicateInfo,
  verifyLocation = true,
}) {
  if (duplicateInfo?.isDuplicate) {
    return {
      result: 'Possible Duplicate',
      advisoryOnly: true,
      summary: 'A matching or visually similar image was found in previous submissions. Flagged for staff review.',
    };
  }

  if (
    aiAuthenticity?.status === 'AI_GENERATION_SUSPECTED' ||
    aiAuthenticity?.status === 'INCONCLUSIVE' ||
    (verifyLocation && locationComparison?.status === 'GPS_MISMATCH') ||
    (verifyLocation && locationComparison?.status === 'MANUAL_REVIEW') ||
    aiAnalysis?.relevant === false
  ) {
    return {
      result: 'Needs Review',
      advisoryOnly: true,
      summary: 'Location mismatch, authenticity check, or damage relevance requires staff review.',
    };
  }

  if (!verifyLocation) {
    if (
      aiAnalysis?.available &&
      aiAnalysis?.relevant === true &&
      aiAnalysis?.clarityOk === true &&
      aiAuthenticity?.status === 'NO_SIGNALS_DETECTED'
    ) {
      return {
        result: 'Evidence Checks Passed',
        advisoryOnly: true,
        summary: 'Photo relevance, clarity, duplicate, and AI-authenticity checks passed. Authenticity remains an AI estimate.',
      };
    }
    return {
      result: 'Needs Review',
      advisoryOnly: true,
      summary: 'One or more required photo checks did not pass.',
    };
  }

  if (!exif?.gpsDetected || locationComparison?.status === 'GPS_UNAVAILABLE') {
    return {
      result: 'GPS Unavailable',
      advisoryOnly: true,
      summary: 'Photo does not contain GPS metadata. Report accepted for normal staff review.',
    };
  }

  if (locationComparison?.status === 'GPS_MATCH' && aiAnalysis?.available && aiAnalysis?.relevant === true) {
    return {
      result: 'Evidence Consistent',
      advisoryOnly: true,
      summary: 'Photo GPS matches reported location and AI analysis indicates relevant damage (advisory only).',
    };
  }

  return {
    result: 'Needs Review',
    advisoryOnly: true,
    summary: 'Partial verification signals available; manual staff review recommended.',
  };
}
