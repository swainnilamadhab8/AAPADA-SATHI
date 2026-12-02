import { getApiBaseUrl } from './alertsService';

export type RecoveryCategory =
  | 'tree'
  | 'electric_pole'
  | 'road'
  | 'building'
  | 'house_shelter'
  | 'crop_agriculture'
  | 'livestock_poultry'
  | 'flooding'
  | 'infrastructure'
  | 'shelter'
  | 'other'
  | 'trapped_rescue'
  | 'road_blocked'
  | 'electric_hazard'
  | 'fire_hazard'
  | 'medical_emergency'
  | 'flood_water'
  | 'lightning_storm'
  | 'other_urgent';

export type RecoveryStatus =
  | 'submitted'
  | 'under_review'
  | 'verified'
  | 'forwarded'
  | 'resolved'
  | 'unable_to_verify';

export type VerificationTier =
  | 'citizen_submitted'
  | 'under_verification'
  | 'platform_verified'
  | 'forwarded_authority'
  | 'resolved_confirmed';

export interface RecoveryTimelineEvent {
  status: RecoveryStatus;
  timestamp: string;
  note?: string;
}

export interface RecoveryReport {
  id: string;
  referenceId: string;
  category: RecoveryCategory;
  title: string;
  odiaTitle?: string;
  shortDescription: string;
  odiaDescription?: string;
  locality: string;
  latitude?: number;
  longitude?: number;
  submittedAt: string;
  status: RecoveryStatus;
  verificationTier: VerificationTier;
  publicEvidenceAllowed?: boolean;
  evidenceImages?: string[];
  timeline?: RecoveryTimelineEvent[];
  relatedReportIds?: string[];
}

export async function fetchRecoveryReports(): Promise<RecoveryReport[]> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) {
    // No backend configured yet: return empty array without fabricating reports.
    return [];
  }

  const response = await fetch(`${baseUrl}/api/citizen/recovery-reports`, {
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    throw new Error(`Failed to fetch recovery reports (${response.status})`);
  }
  const data = (await response.json()) as unknown;
  return Array.isArray(data) ? (data as RecoveryReport[]) : [];
}
