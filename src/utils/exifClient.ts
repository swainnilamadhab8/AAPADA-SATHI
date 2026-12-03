import exifr from 'exifr';

export type ExifGpsStatus = 'GPS_FOUND' | 'GPS_NOT_FOUND' | 'GPS_READ_ERROR';

export interface ClientExifResult {
  gpsStatus: ExifGpsStatus;
  gpsDetected: boolean;
  latitude: number | null;
  longitude: number | null;
  capturedAt: string | null;
  metadataStatus: 'extracted' | 'missing' | 'parse_error';
}

async function hasCorruptedExifHeader(file: File): Promise<boolean> {
  try {
    const slice = file.slice(0, 64 * 1024);
    const buf = await slice.arrayBuffer();
    const view = new DataView(buf);
    if (view.byteLength < 12) return true;
    // Check JPEG APP1 Exif header validity if present
    if (view.getUint8(0) === 0xff && view.getUint8(1) === 0xd8) {
      let offset = 2;
      while (offset + 4 < view.byteLength) {
        if (view.getUint8(offset) !== 0xff) break;
        const marker = view.getUint8(offset + 1);
        if (marker === 0xda || marker === 0xd9) break;
        const segLen = view.getUint16(offset + 2, false);
        if (segLen < 2) return true;
        if (offset + 2 + segLen > view.byteLength) break;
        if (marker === 0xe1 && offset + 18 <= view.byteLength) {
          const hdr = String.fromCharCode(
            view.getUint8(offset + 4),
            view.getUint8(offset + 5),
            view.getUint8(offset + 6),
            view.getUint8(offset + 7)
          );
          if (hdr === 'Exif') {
            const ord = String.fromCharCode(
              view.getUint8(offset + 10),
              view.getUint8(offset + 11)
            );
            if (ord !== 'II' && ord !== 'MM') return true;
            const magic = view.getUint16(offset + 12, ord === 'II');
            if (magic !== 42) return true;
          }
        }
        offset += 2 + segLen;
      }
    }
    return false;
  } catch {
    return true;
  }
}

export async function extractClientPhotoExif(file: File): Promise<ClientExifResult> {
  try {
    const corrupted = await hasCorruptedExifHeader(file);
    if (corrupted) {
      return {
        gpsStatus: 'GPS_READ_ERROR',
        gpsDetected: false,
        latitude: null,
        longitude: null,
        capturedAt: null,
        metadataStatus: 'parse_error',
      };
    }

    const parsed = (await exifr.parse(file, {
      gps: true,
      tiff: true,
      exif: true,
    })) as
      | {
          latitude?: number;
          longitude?: number;
          DateTimeOriginal?: Date | string;
          CreateDate?: Date | string;
          ModifyDate?: Date | string;
        }
      | undefined;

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

    const rawDate = parsed.DateTimeOriginal ?? null;
    const capturedAt =
      rawDate instanceof Date && !Number.isNaN(rawDate.getTime())
        ? rawDate.toISOString()
        : typeof rawDate === 'string' && rawDate.trim()
          ? rawDate.trim()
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

export function haversineDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

export function formatDistanceLabel(meters: number): string {
  if (meters < 1000) return `${meters} m`;
  return `${(meters / 1000).toFixed(2)} km`;
}

export interface ImageQualityCheck {
  readable: boolean;
  isBlurry: boolean;
  width: number;
  height: number;
  blurVariance: number;
}

/**
 * Checks image decode readability and computes a grayscale Laplacian variance
 * to detect blurry or low-resolution photos deterministically on the client.
 */
export async function assessImageReadabilityAndBlur(file: File): Promise<ImageQualityCheck> {
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    return { readable: true, isBlurry: false, width: 0, height: 0, blurVariance: 100 };
  }
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('decode_failed'));
      el.src = url;
    });

    const width = img.naturalWidth;
    const height = img.naturalHeight;
    if (!width || !height) {
      return { readable: false, isBlurry: false, width: 0, height: 0, blurVariance: 0 };
    }

    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return { readable: true, isBlurry: width < 120 || height < 120, width, height, blurVariance: 100 };
    }

    ctx.drawImage(img, 0, 0, size, size);
    const { data } = ctx.getImageData(0, 0, size, size);
    const gray = new Float32Array(size * size);
    for (let i = 0; i < size * size; i += 1) {
      const idx = i * 4;
      gray[i] = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
    }

    let sum = 0;
    let sumSq = 0;
    let count = 0;
    for (let y = 1; y < size - 1; y += 1) {
      for (let x = 1; x < size - 1; x += 1) {
        const c = y * size + x;
        const lap =
          gray[c - size] + gray[c + size] + gray[c - 1] + gray[c + 1] - 4 * gray[c];
        sum += lap;
        sumSq += lap * lap;
        count += 1;
      }
    }
    const mean = sum / Math.max(1, count);
    const variance = sumSq / Math.max(1, count) - mean * mean;
    const blurVariance = Math.round(variance * 10) / 10;
    const isBlurry = width < 120 || height < 120 || blurVariance < 35;

    return { readable: true, isBlurry, width, height, blurVariance };
  } catch {
    return { readable: false, isBlurry: false, width: 0, height: 0, blurVariance: 0 };
  } finally {
    URL.revokeObjectURL(url);
  }
}
