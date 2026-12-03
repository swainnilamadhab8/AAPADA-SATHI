import { getApiBaseUrl } from './alertsService';

export type CitizenReportCategory =
  | 'emergency'
  | 'damage'
  | 'missing_person'
  | 'community'
  | 'relief';

export type CitizenReportStatus =
  | 'submitted'
  | 'received'
  | 'under_review'
  | 'info_required'
  | 'field_verification_required'
  | 'verified'
  | 'forwarded'
  | 'in_progress'
  | 'action_taken'
  | 'referred_to_authority'
  | 'resolved'
  | 'unable_to_verify'
  | 'rejected'
  | 'closed';

export interface ReportEvidenceItem {
  url: string;
  uploadedAt?: string;
  aiAssessment?: string;
}

export interface ReportTimelineItem {
  status: CitizenReportStatus;
  timestamp: string;
  explanation?: string;
  staffNote?: string;
}

export interface AdditionalInfoRequest {
  message: string;
  requestedAt: string;
  requiredDetails?: string;
  deadline?: string;
}

export interface CitizenReportRecord {
  id: string;
  referenceId?: string;
  category: CitizenReportCategory;
  title: string;
  description: string;
  submittedAt: string;
  updatedAt?: string;
  status: CitizenReportStatus;
  assignedDepartment?: string;
  assignedQueueRole?: string;
  latestUpdate?: string;
  staffReviewNote?: string;
  locationLabel?: string;
  latitude?: number;
  longitude?: number;
  locationAccuracy?: string;
  thumbnailUrl?: string;
  evidence?: ReportEvidenceItem[];
  timeline?: ReportTimelineItem[];
  infoRequest?: AdditionalInfoRequest;
  rejectionReason?: string;
  evidenceVerification?: {
    staffDecision?: {
      decision?: string;
      reason?: string;
      note?: string;
      timestamp?: string;
    } | null;
  } | null;
  locked?: boolean;
}

export interface FetchMyReportsResult {
  reports: CitizenReportRecord[];
  fromCache: boolean;
  cachedAt?: string;
}

export type FetchReportDetailResult =
  | { ok: true; report: CitizenReportRecord }
  | { ok: false; reason: 'unauthorized' | 'not_found' | 'network_error' };

export type SubmitAdditionalInfoResult =
  | { ok: true }
  | { ok: false; reason: 'backend_unavailable' | 'locked' | 'network_error' };

function getCacheKey(userId: string): string {
  return `odc_my_reports_cache_${userId}`;
}

export async function fetchAllMyReports(userId: string): Promise<FetchMyReportsResult> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) {
    return { reports: [], fromCache: false };
  }

  try {
    const response = await fetch(`${baseUrl}/api/citizen/reports`, {
      headers: { Accept: 'application/json' },
      credentials: 'include',
    });
    if (!response.ok) {
      throw new Error(`Failed to fetch reports (${response.status})`);
    }
    const data = (await response.json()) as unknown;
    const reports = Array.isArray(data) ? (data as CitizenReportRecord[]) : [];
    try {
      localStorage.setItem(
        getCacheKey(userId),
        JSON.stringify({ reports, cachedAt: new Date().toISOString() })
      );
    } catch {
      // Ignore cache write errors
    }
    return { reports, fromCache: false };
  } catch (err) {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      try {
        const raw = localStorage.getItem(getCacheKey(userId));
        if (raw) {
          const parsed = JSON.parse(raw) as {
            reports?: CitizenReportRecord[];
            cachedAt?: string;
          };
          if (Array.isArray(parsed.reports)) {
            return {
              reports: parsed.reports,
              fromCache: true,
              cachedAt: parsed.cachedAt,
            };
          }
        }
      } catch {
        // Ignore cache read errors
      }
    }
    throw err;
  }
}

export async function fetchMyReportDetail(id: string): Promise<FetchReportDetailResult> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) {
    return { ok: false, reason: 'not_found' };
  }

  try {
    const response = await fetch(
      `${baseUrl}/api/citizen/reports/${encodeURIComponent(id)}`,
      {
        headers: { Accept: 'application/json' },
        credentials: 'include',
      }
    );
    if (response.status === 401 || response.status === 403) {
      return { ok: false, reason: 'unauthorized' };
    }
    if (response.status === 404) {
      return { ok: false, reason: 'not_found' };
    }
    if (!response.ok) {
      return { ok: false, reason: 'network_error' };
    }
    const report = (await response.json()) as CitizenReportRecord;
    return { ok: true, report };
  } catch {
    return { ok: false, reason: 'network_error' };
  }
}

export async function submitAdditionalInfo(
  reportId: string,
  detailsText: string,
  files: File[]
): Promise<SubmitAdditionalInfoResult> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) {
    return { ok: false, reason: 'backend_unavailable' };
  }

  try {
    const formData = new FormData();
    formData.append('details', detailsText);
    for (const file of files) {
      formData.append('files', file);
    }

    const response = await fetch(
      `${baseUrl}/api/citizen/reports/${encodeURIComponent(reportId)}/additional-info`,
      {
        method: 'POST',
        credentials: 'include',
        body: formData,
      }
    );
    if (response.status === 409 || response.status === 423) {
      return { ok: false, reason: 'locked' };
    }
    if (!response.ok) {
      return { ok: false, reason: 'network_error' };
    }
    return { ok: true };
  } catch {
    return { ok: false, reason: 'network_error' };
  }
}
