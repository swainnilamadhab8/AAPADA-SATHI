import { getApiBaseUrl } from './alertsService';
import { readOfflineCache, writeOfflineCache } from './offlineCacheService';

export type AssistanceCategory =
  | 'rescue'
  | 'medical'
  | 'food_water'
  | 'shelter'
  | 'other';

export interface VerifiedAssistanceContact {
  category: AssistanceCategory;
  phone: string | null;
  departmentName?: string;
  departmentNameOr?: string;
  sourceName?: string;
  verifiedAt?: string;
  sourceStatus?: 'live' | 'saved' | 'fallback';
}

export interface FetchContactsResult {
  backendConnected: boolean;
  contacts: VerifiedAssistanceContact[];
}

const CONTACTS_CACHE_KEY = 'odc_verified_assistance_contacts';
const CONTACTS_CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

// These official public helplines are bundled so the core emergency calls are
// still visible when a previously unseen device has no cached directory.
const OFFLINE_CONTACTS: VerifiedAssistanceContact[] = [
  {
    category: 'rescue',
    phone: '112',
    departmentName: 'All-in-one emergency response',
    departmentNameOr: 'ଏକକ ଜରୁରୀକାଳୀନ ସହାୟତା',
    sourceName: 'Odisha Police / Government of Odisha',
    sourceStatus: 'fallback',
  },
  {
    category: 'medical',
    phone: '108',
    departmentName: 'Emergency ambulance service',
    departmentNameOr: 'ଜରୁରୀ ଆମ୍ବୁଲାନ୍ସ ସେବା',
    sourceName: 'Government of Odisha',
    sourceStatus: 'fallback',
  },
  {
    category: 'food_water',
    phone: '1070',
    departmentName: 'Odisha State Emergency Operations Centre',
    departmentNameOr: 'ଓଡ଼ିଶା ରାଜ୍ୟ ଜରୁରୀକାଳୀନ ପରିଚାଳନା କେନ୍ଦ୍ର',
    sourceName: 'Government of Odisha',
    sourceStatus: 'fallback',
  },
  {
    category: 'shelter',
    phone: '1070',
    departmentName: 'Odisha State Emergency Operations Centre',
    departmentNameOr: 'ଓଡ଼ିଶା ରାଜ୍ୟ ଜରୁରୀକାଳୀନ ପରିଚାଳନା କେନ୍ଦ୍ର',
    sourceName: 'Government of Odisha',
    sourceStatus: 'fallback',
  },
  {
    category: 'other',
    phone: '1070',
    departmentName: 'Odisha State Emergency Operations Centre',
    departmentNameOr: 'ଓଡ଼ିଶା ରାଜ୍ୟ ଜରୁରୀକାଳୀନ ପରିଚାଳନା କେନ୍ଦ୍ର',
    sourceName: 'Government of Odisha',
    sourceStatus: 'fallback',
  },
];

function completeDirectory(contacts: VerifiedAssistanceContact[], sourceStatus: 'live' | 'saved') {
  const byCategory = new Map<AssistanceCategory, VerifiedAssistanceContact>();
  for (const contact of contacts) {
    if (contact?.category && typeof contact.phone === 'string' && contact.phone.trim()) {
      byCategory.set(contact.category, { ...contact, sourceStatus });
    }
  }
  for (const contact of OFFLINE_CONTACTS) {
    if (!byCategory.has(contact.category)) byCategory.set(contact.category, contact);
  }
  return Array.from(byCategory.values());
}

/**
 * Fetches verified, configurable emergency/assistance contact numbers from the backend.
 * Never fabricates fallback phone numbers when the backend or directory is unconfigured.
 */
export async function fetchVerifiedAssistanceContacts(): Promise<FetchContactsResult> {
  const baseUrl = getApiBaseUrl();
  const cached = readOfflineCache<VerifiedAssistanceContact[]>(CONTACTS_CACHE_KEY)?.data;
  const hasNetwork = typeof navigator === 'undefined' || navigator.onLine;
  if (!baseUrl || !hasNetwork) {
    return {
      backendConnected: false,
      contacts: completeDirectory(cached || [], cached?.length ? 'saved' : 'live'),
    };
  }

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 5000);
  try {
    const response = await fetch(`${baseUrl}/api/citizen/assistance-contacts`, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!response.ok) {
      return {
        backendConnected: false,
        contacts: completeDirectory(cached || [], cached?.length ? 'saved' : 'live'),
      };
    }
    const data = (await response.json()) as unknown;
    const contacts = Array.isArray(data) ? (data as VerifiedAssistanceContact[]) : [];
    writeOfflineCache(CONTACTS_CACHE_KEY, contacts, CONTACTS_CACHE_TTL_MS);
    return {
      backendConnected: true,
      contacts: completeDirectory(contacts, 'live'),
    };
  } catch {
    return {
      backendConnected: false,
      contacts: completeDirectory(cached || [], cached?.length ? 'saved' : 'live'),
    };
  } finally {
    window.clearTimeout(timeoutId);
  }
}
