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
