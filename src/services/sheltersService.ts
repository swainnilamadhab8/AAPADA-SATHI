import { getApiBaseUrl } from './alertsService';

export type ShelterStatus = 'available' | 'limited' | 'full' | 'unknown';

export interface ShelterRecord {
  id: string;
  name: string;
  odiaName?: string;
  address: string;
  odiaAddress?: string;
  locality: string;
  shelterType?: string;
  odiaShelterType?: string;
  latitude?: number;
  longitude?: number;
  capacity?: number;
  occupancy?: number;
  status?: ShelterStatus;
  statusVerified?: boolean;
  facilities?: string[];
  odiaFacilities?: string[];
  accessibilityFeatures?: string[];
  odiaAccessibilityFeatures?: string[];
  contactPhone?: string;
  contactVerified?: boolean;
  lastUpdated?: string;
  hasVerifiedSafeRoute?: boolean;
}

export interface UserCoordinates {
  latitude: number;
  longitude: number;
}

export async function fetchShelters(): Promise<ShelterRecord[]> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) {
    // No backend configured yet: return empty array without fabricating shelters.
    return [];
  }

  const response = await fetch(`${baseUrl}/api/citizen/shelters`, {
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    throw new Error(`Failed to fetch shelters (${response.status})`);
  }
  const data = (await response.json()) as unknown;
  return Array.isArray(data) ? (data as ShelterRecord[]) : [];
}

export function calculateDistanceKm(
  from: UserCoordinates,
  toLat?: number,
  toLon?: number
): number | null {
  if (typeof toLat !== 'number' || typeof toLon !== 'number') {
    return null;
  }
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(toLat - from.latitude);
  const dLon = toRad(toLon - from.longitude);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(from.latitude)) *
      Math.cos(toRad(toLat)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export function buildDirectionsUrl(lat?: number, lon?: number): string | null {
  if (typeof lat !== 'number' || typeof lon !== 'number') {
    return null;
  }
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
    `${lat},${lon}`
  )}`;
}
