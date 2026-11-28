import { getApiBaseUrl } from './alertsService';
import { readIdbCache, writeIdbCache } from './offlineCacheService';

const MAP_LAYERS_CACHE_KEY = 'odc_cache_map_layers_v1';

export type MapLayerId =
  | 'roads'
  | 'rivers'
  | 'bridges'
  | 'shelters'
  | 'hospitals'
  | 'flood'
  | 'warnings'
  | 'hazards'
  | 'recovery'
  | 'villages';

export type FeatureLayerType = 'flood' | 'warnings' | 'hazards' | 'recovery';

export interface MapLayerInfo {
  id: MapLayerId;
  available: boolean;
  sourceName?: string;
  lastUpdated?: string;
}

export interface MapOverlayFeature {
  id: string;
  layer: FeatureLayerType;
  title: string;
  titleOr?: string;
  description: string;
  descriptionOr?: string;
  locality: string;
  latitude: number;
  longitude: number;
  radiusPx?: number;
  severity?: 'high' | 'medium' | 'low';
  categoryLabel?: string;
  categoryLabelOr?: string;
  isDemoData: boolean;
  sourceName: string;
  lastUpdated: string;
}

export const ILLUSTRATIVE_DEMO_MAP_FEATURES: MapOverlayFeature[] = [
  {
    id: 'demo-flood-1',
    layer: 'flood',
    title: 'Mahanadi Delta Low-Lying Waterlogging (Illustrative)',
    titleOr: 'ମହାନଦୀ ଡେଲ୍ଟା ନିଚ୍ଚା ଅଞ୍ଚଳ ଜଳବନ୍ଦୀ (ନମୁନା)',
    description:
      'Illustrative flood-prone pocket along deltaic canal embankments. Always follow official OSDMA advisories.',
    descriptionOr:
      'ଡେଲ୍ଟା କେନାଲ କୂଳର ନମୁନା ଜଳମଗ୍ନ ଅଞ୍ଚଳ। ସର୍ବଦା ସରକାରୀ OSDMA ସୂଚନା ଅନୁସରଣ କରନ୍ତୁ।',
    locality: 'Kendrapara Delta',
    latitude: 20.52,
    longitude: 86.65,
    radiusPx: 74,
    severity: 'high',
    categoryLabel: 'Flood Zone',
    categoryLabelOr: 'ବନ୍ୟା ଅଞ୍ଚଳ',
    isDemoData: true,
    sourceName: 'Illustrative Demo Data',
    lastUpdated: '2026-11-26T09:00:00Z',
  },
  {
    id: 'demo-flood-2',
    layer: 'flood',
    title: 'Puri Coastal Backwater Inundation Zone (Illustrative)',
    titleOr: 'ପୁରୀ ଉପକୂଳ ଜଳବନ୍ଦୀ ଅଞ୍ଚଳ (ନମୁନା)',
    description:
      'Illustrative tidal surge & drainage waterlogging area near low-lying coastal wards.',
    descriptionOr: 'ଉପକୂଳ ନିଚ୍ଚା ୱାର୍ଡ ନିକଟରେ ନମୁନା ଜଳବନ୍ଦୀ ଅଞ୍ଚଳ।',
    locality: 'Konark – Gop Belt, Puri',
    latitude: 19.93,
    longitude: 86.08,
    radiusPx: 64,
    severity: 'medium',
    categoryLabel: 'Flood Zone',
    categoryLabelOr: 'ବନ୍ୟା ଅଞ୍ଚଳ',
    isDemoData: true,
    sourceName: 'Illustrative Demo Data',
    lastUpdated: '2026-11-26T09:00:00Z',
  },
  {
    id: 'demo-warn-1',
    layer: 'warnings',
    title: 'Coastal Wind & Squall Advisory Zone (Illustrative)',
    titleOr: 'ଉପକୂଳ ପବନ ସତର୍କତା ଅଞ୍ଚଳ (ନମୁନା)',
    description:
      'Illustrative coastal warning boundary for demonstration. Official warnings appear in the Alerts tab.',
    descriptionOr: 'ପ୍ରଦର୍ଶନ ପାଇଁ ନମୁନା ଉପକୂଳ ସତର୍କତା ସୀମା। ସରକାରୀ ସତର୍କତା Alerts ରେ ଦେଖନ୍ତୁ।',
    locality: 'Puri – Jagatsinghpur Coast',
    latitude: 20.12,
    longitude: 86.25,
    radiusPx: 88,
    severity: 'high',
    categoryLabel: 'Warning Zone',
    categoryLabelOr: 'ସତର୍କତା ଅଞ୍ଚଳ',
    isDemoData: true,
    sourceName: 'Illustrative Demo Data',
    lastUpdated: '2026-11-26T09:00:00Z',
  },
  {
    id: 'demo-warn-2',
    layer: 'warnings',
    title: 'Bhubaneswar – Cuttack Urban Storm Watch (Illustrative)',
    titleOr: 'ଭୁବନେଶ୍ୱର – କଟକ ଝଡ଼ ସତର୍କତା (ନମୁନା)',
    description:
      'Illustrative urban thunderstorm & waterlogging watch perimeter.',
    descriptionOr: 'ସହରାଞ୍ଚଳ ବଜ୍ରପାତ ଓ ଜଳବନ୍ଦୀ ନମୁନା ସତର୍କତା ଅଞ୍ଚଳ।',
    locality: 'Khordha – Cuttack',
    latitude: 20.36,
    longitude: 85.85,
    radiusPx: 72,
    severity: 'medium',
    categoryLabel: 'Warning Zone',
    categoryLabelOr: 'ସତର୍କତା ଅଞ୍ଚଳ',
    isDemoData: true,
    sourceName: 'Illustrative Demo Data',
    lastUpdated: '2026-11-26T09:00:00Z',
  },
  {
    id: 'demo-hazard-1',
    layer: 'hazards',
    title: 'Fallen Tree Across Approach Road (Illustrative)',
    titleOr: 'ରାସ୍ତାରେ ପଡ଼ିଥିବା ଗଛ (ନମୁନା)',
    description: 'Illustrative road blockage hazard waiting for ODRAF/Forest clearance.',
    descriptionOr: 'ODRAF/ବନ ବିଭାଗ ସଫା ପାଇଁ ଅପେକ୍ଷାରତ ନମୁନା ରାସ୍ତା ଅବରୋଧ।',
    locality: 'Nimapada, Puri',
    latitude: 20.06,
    longitude: 86.01,
    severity: 'high',
    categoryLabel: 'Fallen Tree',
    categoryLabelOr: 'ପଡ଼ିଥିବା ଗଛ',
    isDemoData: true,
    sourceName: 'Illustrative Demo Data',
    lastUpdated: '2026-11-26T09:00:00Z',
  },
  {
    id: 'demo-hazard-2',
    layer: 'hazards',
    title: 'Leaning 11kV Electric Pole (Illustrative)',
    titleOr: 'ଝୁଲି ରହିଥିବା ୧୧କେଭି ବିଦ୍ୟୁତ୍ ଖୁଣ୍ଟ (ନମୁନା)',
    description: 'Illustrative live-wire/pole hazard near market junction.',
    descriptionOr: 'ବଜାର ଛକ ନିକଟରେ ନମୁନା ବିଦ୍ୟୁତ୍ ଖୁଣ୍ଟ ବିପଦ।',
    locality: 'Konark, Puri',
    latitude: 19.89,
    longitude: 86.1,
    severity: 'high',
    categoryLabel: 'Electric Hazard',
    categoryLabelOr: 'ବିଦ୍ୟୁତ୍ ବିପଦ',
    isDemoData: true,
    sourceName: 'Illustrative Demo Data',
    lastUpdated: '2026-11-26T09:00:00Z',
  },
  {
    id: 'demo-recovery-1',
    layer: 'recovery',
    title: 'Feeder Line Restoration Camp (Illustrative)',
    titleOr: 'ବିଦ୍ୟୁତ୍ ପୁନରୁଦ୍ଧାର ଶିବିର (ନମୁନା)',
    description: 'Illustrative post-cyclone utility restoration staging point.',
    descriptionOr: 'ବାତ୍ୟା ପରବର୍ତ୍ତୀ ବିଦ୍ୟୁତ୍ ପୁନରୁଦ୍ଧାର ନମୁନା କେନ୍ଦ୍ର।',
    locality: 'Bhubaneswar, Khordha',
    latitude: 20.26,
    longitude: 85.84,
    severity: 'low',
    categoryLabel: 'Recovery',
    categoryLabelOr: 'ପୁନରୁଦ୍ଧାର',
    isDemoData: true,
    sourceName: 'Illustrative Demo Data',
    lastUpdated: '2026-11-26T09:00:00Z',
  },
];

export function getGeocodingApiUrl(): string | null {
  const url = import.meta.env.VITE_GEOCODING_API_URL as string | undefined;
  return url && url.trim().length > 0 ? url.trim() : null;
}

export function getMapLayersStatus(): MapLayerInfo[] {
  return [
    { id: 'roads', available: true },
    { id: 'rivers', available: true },
    { id: 'bridges', available: true },
    { id: 'shelters', available: true },
    { id: 'hospitals', available: true },
    { id: 'flood', available: true },
    { id: 'warnings', available: true },
    { id: 'hazards', available: true },
    { id: 'recovery', available: true },
    { id: 'villages', available: true },
  ];
}

export async function fetchMapLayerFeatures(): Promise<MapOverlayFeature[]> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl || (typeof navigator !== 'undefined' && !navigator.onLine)) {
    const cached = await readIdbCache<MapOverlayFeature[]>(MAP_LAYERS_CACHE_KEY);
    return cached?.data ?? ILLUSTRATIVE_DEMO_MAP_FEATURES;
  }

  try {
    const response = await fetch(`${baseUrl}/api/citizen/map-layers`, {
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) {
      const cached = await readIdbCache<MapOverlayFeature[]>(MAP_LAYERS_CACHE_KEY);
      return cached?.data ?? ILLUSTRATIVE_DEMO_MAP_FEATURES;
    }
    const data = (await response.json()) as unknown;
    const features =
      Array.isArray(data) && data.length > 0
        ? (data as MapOverlayFeature[])
        : ILLUSTRATIVE_DEMO_MAP_FEATURES;
    void writeIdbCache(MAP_LAYERS_CACHE_KEY, features);
    return features;
  } catch {
    const cached = await readIdbCache<MapOverlayFeature[]>(MAP_LAYERS_CACHE_KEY);
    return cached?.data ?? ILLUSTRATIVE_DEMO_MAP_FEATURES;
  }
}
