import { getApiBaseUrl } from './alertsService';

export interface VillageNode {
  id: string;
  name: string;
  nameOr?: string;
}

export interface GramPanchayatNode {
  id: string;
  name: string;
  nameOr?: string;
  villages: VillageNode[];
}

export interface BlockNode {
  id: string;
  name: string;
  nameOr?: string;
  gramPanchayats: GramPanchayatNode[];
}

export interface DistrictNode {
  id: string;
  name: string;
  nameOr?: string;
  blocks: BlockNode[];
}

export interface LocationDirectoryResponse {
  available: boolean;
  isPrototypeData: boolean;
  sourceLabel?: string;
  districts: DistrictNode[];
}

export async function fetchOdishaLocationDirectory(): Promise<LocationDirectoryResponse> {
  const override = import.meta.env.VITE_LOCATION_DIRECTORY_URL as string | undefined;
  const baseUrl = getApiBaseUrl();
  const endpoint =
    override && override.trim().length > 0
      ? override.trim()
      : baseUrl
        ? `${baseUrl}/api/citizen/locations/odisha`
        : null;

  if (!endpoint) {
    return { available: false, isPrototypeData: true, districts: [] };
  }

  try {
    const response = await fetch(endpoint, { headers: { Accept: 'application/json' } });
    if (!response.ok) {
      return { available: false, isPrototypeData: true, districts: [] };
    }
    const data = (await response.json()) as {
      isPrototypeData?: boolean;
      sourceLabel?: string;
      districts?: DistrictNode[];
    };
    return {
      available: true,
      isPrototypeData: Boolean(data.isPrototypeData),
      sourceLabel: data.sourceLabel,
      districts: Array.isArray(data.districts) ? data.districts : [],
    };
  } catch {
    return { available: false, isPrototypeData: true, districts: [] };
  }
}

export interface ReverseGeocodeResult {
  ok: boolean;
  placeName: string;
  village?: string;
  gp?: string;
  block?: string;
  district?: string;
  state?: string;
}

function formatNominatimAddress(addr: Record<string, string | undefined>): string {
  const parts = [
    addr.village || addr.hamlet || addr.suburb || addr.neighbourhood || addr.locality,
    addr.town || addr.city_district || addr.municipality,
    addr.county || addr.subdistrict,
    addr.state_district || addr.city,
    addr.state || 'Odisha',
  ]
    .map((p) => String(p || '').trim())
    .filter(Boolean);
  return [...new Set(parts)].join(', ') || 'Odisha';
}

export async function reverseGeocodeCoordinates(
  latitude: number,
  longitude: number
): Promise<ReverseGeocodeResult> {
  const baseUrl = getApiBaseUrl();
  if (baseUrl) {
    try {
      const res = await fetch(
        `${baseUrl}/api/citizen/reverse-geocode?lat=${encodeURIComponent(latitude)}&lon=${encodeURIComponent(longitude)}`,
        { headers: { Accept: 'application/json' } }
      );
      if (res.ok) {
        const data = (await res.json()) as ReverseGeocodeResult;
        if (data?.placeName) return data;
      }
    } catch {
      // Fall back to direct Nominatim below
    }
  }

  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 7000);
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(latitude)}&lon=${encodeURIComponent(longitude)}&zoom=16&addressdetails=1`,
      { headers: { Accept: 'application/json' }, signal: controller.signal }
    );
    window.clearTimeout(timer);
    if (res.ok) {
      const data = (await res.json()) as { address?: Record<string, string | undefined>; display_name?: string };
      const placeName = data.address
        ? formatNominatimAddress(data.address)
        : data.display_name || 'Odisha';
      return { ok: true, placeName, state: data.address?.state || 'Odisha' };
    }
  } catch {
    // Offline or Nominatim unavailable
  }

  return { ok: false, placeName: 'Odisha (Detected Area)', state: 'Odisha' };
}
