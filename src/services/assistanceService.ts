import { getApiBaseUrl } from './alertsService';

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
}

export interface FetchContactsResult {
  backendConnected: boolean;
  contacts: VerifiedAssistanceContact[];
}

/**
 * Fetches verified, configurable emergency/assistance contact numbers from the backend.
 * Never fabricates fallback phone numbers when the backend or directory is unconfigured.
 */
export async function fetchVerifiedAssistanceContacts(): Promise<FetchContactsResult> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) {
    return { backendConnected: false, contacts: [] };
  }

  try {
    const response = await fetch(`${baseUrl}/api/citizen/assistance-contacts`, {
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) {
      return { backendConnected: false, contacts: [] };
    }
    const data = (await response.json()) as unknown;
    return {
      backendConnected: true,
      contacts: Array.isArray(data) ? (data as VerifiedAssistanceContact[]) : [],
    };
  } catch {
    return { backendConnected: false, contacts: [] };
  }
}
