export function getStaffApiBaseUrl(): string {
  if (
    typeof window !== 'undefined' &&
    import.meta.env.DEV &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
  ) {
    // Keep staff session cookies same-origin; Vite proxies /api to the local backend.
    return window.location.origin;
  }

  // Production API requests go through Vercel's same-origin /api rewrite.
  // This keeps staff session cookies same-site and needs no deployment env var.
  if (typeof window !== 'undefined' && import.meta.env.PROD) {
    return window.location.origin;
  }

  const configured = import.meta.env.VITE_API_BASE_URL?.trim();
  if (configured) {
    const normalized = configured.replace(/\/+$/, '');
    return normalized;
  }
  if (typeof window !== 'undefined') {
    const { hostname, protocol } = window.location;
    if (hostname === 'localhost' || hostname === '127.0.0.1') {
      return `${protocol}//${hostname}:4000`;
    }
  }
  return '';
}

export interface BackendStaffReportSummary {
  id: string;
  referenceId: string;
  category: string;
  damageCategory?: string;
  title: string;
  description?: string;
  status: string;
  severity?: string | null;
  locationLabel?: string;
  latitude?: number | null;
  longitude?: number | null;
  assignedDepartment?: string;
  departmentCode?: string;
  submittedAt: string;
  lastUpdatedAt?: string;
  photoCount: number;
  assessmentResult: string | null;
  gpsStatus: string | null;
  possibleDuplicate: boolean;
  aiSignalAvailable?: boolean;
  staffDecision: {
    decision: string;
    note?: string;
    reviewerName: string;
    timestamp: string;
  } | null;
  workflowUpdate?: {
    workflowType?: string;
    outcome?: string;
    damageCategory?: string;
    observedCondition?: string;
    fieldVerificationNeeded?: boolean;
    visitDateTime?: string;
    followUpRecommendation?: string;
    note?: string;
    previousStatus?: string;
    newStatus?: string;
    reviewerName?: string;
    reviewerRole?: string;
    timestamp?: string;
  } | null;
  damageAssessment?: {
    damageCategory?: string;
    observedCondition?: string;
    fieldVerificationNeeded?: boolean;
    followUpRecommendation?: string;
    note?: string;
    newStatus?: string;
    reviewerName?: string;
    reviewerRole?: string;
    timestamp?: string;
  } | null;
  missingPersonMasked?: string | null;
}

export interface BackendStaffReportDetail {
  id: string;
  referenceId: string;
  category: string;
  damageCategory?: string;
  title: string;
  description: string;
  status: string;
  severity?: string;
  locationLabel?: string;
  latitude?: number;
  longitude?: number;
  submittedAt: string;
  assignedDepartment?: string;
  departmentCode?: string;
  fullName?: string;
  missingPersonDetails?: {
    fullName?: string;
    age?: string;
    approximateAge?: string;
    gender?: string;
    lastSeenDate?: string;
    lastSeenTime?: string;
    lastKnownDateTime?: string;
    clothingDescription?: string;
    identifyingMarks?: string;
    identifyingDescription?: string;
    circumstances?: string;
    reporterName?: string;
    reporterContact?: string;
    relationToPerson?: string;
    relationship?: string;
  };
  evidence?: Array<{
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    uploadedAt: string;
    storageDir?: string;
  }>;
  evidenceVerification?: {
    exif?: {
      gpsDetected: boolean;
      latitude: number | null;
      longitude: number | null;
      capturedAt: string | null;
      metadataStatus: string;
    };
    reportLocation?: {
      locality: string;
      latitude: number | null;
      longitude: number | null;
    };
    locationComparison?: {
      status: string;
      distanceMeters: number | null;
      distanceLabel: string | null;
      matchThresholdMeters?: number;
      reviewThresholdMeters?: number;
    };
    aiAnalysis?: {
      available: boolean;
      relevant: boolean | null;
      clarityOk: boolean;
      detectedCategory?: string;
      severity?: string;
      confidence?: number;
      visibleObjects?: string | null;
      uncertainty?: string;
      verificationSource?: string;
      message?: string;
    };
    aiAuthenticity?: {
      status: string;
      provider: string;
      probability?: number | null;
      indicators?: string[];
      message?: string;
    };
    checksSummary?: {
      gpsVerification: string;
      locationMatch: string;
      imageQuality: string;
      duplicateDetection: string;
      aiGeneratedAnalysis: string;
    };
    duplicateInfo?: {
      isDuplicate: boolean;
      matchType: 'exact' | 'similar' | null;
      matchedReferenceId: string | null;
      matchedAt: string | null;
    };
    assessment?: {
      result: string;
      advisoryOnly: boolean;
      summary: string;
    };
    verificationHistory?: Array<{
      actor: string;
      action: string;
      result?: string;
      note?: string;
      timestamp: string;
    }>;
    staffDecision?: {
      decision: string;
      note?: string;
      reviewerId: string;
      reviewerName: string;
      timestamp: string;
    } | null;
    workflowUpdate?: BackendStaffReportSummary['workflowUpdate'];
    damageAssessment?: BackendStaffReportSummary['damageAssessment'];
  } | null;
}

export type BackendListResult =
  | { ok: true; reports: BackendStaffReportSummary[] }
  | { ok: false; status: number; error: string };

export type BackendDetailResult =
  | { ok: true; report: BackendStaffReportDetail }
  | { ok: false; status: number; error: string };

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = 10000
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export interface StaffAIStatus {
  aiVisionConfigured: boolean;
  aiImageDetectorConfigured: boolean;
}

export async function fetchStaffAIStatus(): Promise<StaffAIStatus | null> {
  const baseUrl = getStaffApiBaseUrl();
  if (!baseUrl) return null;
  try {
    const res = await fetchWithTimeout(`${baseUrl}/api/health`, {
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    const status = (await res.json()) as Partial<StaffAIStatus>;
    if (
      typeof status.aiVisionConfigured !== 'boolean' ||
      typeof status.aiImageDetectorConfigured !== 'boolean'
    ) {
      return null;
    }
    return {
      aiVisionConfigured: status.aiVisionConfigured,
      aiImageDetectorConfigured: status.aiImageDetectorConfigured,
    };
  } catch {
    return null;
  }
}

function mapFetchError(err: unknown): { ok: false; status: number; error: string } {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      ok: false,
      status: 0,
      error: 'You appear to be offline. Reconnect to the network and retry.',
    };
  }
  if (err instanceof Error && err.name === 'AbortError') {
    return {
      ok: false,
      status: 0,
      error: 'Request timed out. The backend server may be slow or unavailable.',
    };
  }
  return {
    ok: false,
    status: 0,
    error: 'Unable to reach the backend server. Ensure the API server is running.',
  };
}

export async function fetchLiveStaffReports(): Promise<BackendListResult> {
  const baseUrl = getStaffApiBaseUrl();
  if (!baseUrl) {
    return { ok: false, status: 0, error: 'Backend API URL is not configured.' };
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      ok: false,
      status: 0,
      error: 'You appear to be offline. Reconnect to the network and retry.',
    };
  }
  try {
    const res = await fetchWithTimeout(`${baseUrl}/api/staff/reports`, {
      credentials: 'include',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      return {
        ok: false,
        status: res.status,
        error:
          res.status === 401
            ? 'Staff session required or expired. Please sign in again.'
            : body.error || `Backend returned HTTP ${res.status}.`,
      };
    }
    const reports = (await res.json()) as BackendStaffReportSummary[];
    return { ok: true, reports: Array.isArray(reports) ? reports : [] };
  } catch (err) {
    return mapFetchError(err);
  }
}

export async function fetchLiveStaffReportById(id: string): Promise<BackendDetailResult> {
  const baseUrl = getStaffApiBaseUrl();
  if (!baseUrl) {
    return { ok: false, status: 0, error: 'Backend API URL is not configured.' };
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      ok: false,
      status: 0,
      error: 'You appear to be offline. Reconnect to the network and retry.',
    };
  }
  try {
    const res = await fetchWithTimeout(
      `${baseUrl}/api/staff/reports/${encodeURIComponent(id)}`,
      {
        credentials: 'include',
        headers: { Accept: 'application/json' },
      }
    );
    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      return {
        ok: false,
        status: res.status,
        error:
          res.status === 401
            ? 'Staff session required or expired.'
            : res.status === 403
              ? 'Your current staff role is not authorized to view this report.'
              : res.status === 404
                ? 'Report not found in backend.'
                : body.error || `Backend returned HTTP ${res.status}.`,
      };
    }
    const report = (await res.json()) as BackendStaffReportDetail;
    return { ok: true, report };
  } catch (err) {
    return mapFetchError(err);
  }
}

export function getLiveStaffEvidenceImageUrl(reportId: string, fileName: string): string {
  const baseUrl = getStaffApiBaseUrl();
  return `${baseUrl}/api/staff/evidence-image/${encodeURIComponent(reportId)}/${encodeURIComponent(fileName)}`;
}

export async function submitLiveStaffDecision(
  reportId: string,
  decision:
    | 'mark_reviewed'
    | 'evidence_consistent'
    | 'request_more_info'
    | 'flag_further_review',
  note: string
): Promise<BackendDetailResult> {
  const baseUrl = getStaffApiBaseUrl();
  if (!baseUrl) {
    return { ok: false, status: 0, error: 'Backend API URL is not configured.' };
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      ok: false,
      status: 0,
      error: 'Cannot save while offline. Reconnect and retry.',
    };
  }
  try {
    const res = await fetchWithTimeout(
      `${baseUrl}/api/staff/reports/${encodeURIComponent(reportId)}/decision`,
      {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ decision, note }),
      }
    );
    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      return {
        ok: false,
        status: res.status,
        error:
          res.status === 401
            ? 'Staff session expired. Please sign in again.'
            : body.error || `Failed to save decision (HTTP ${res.status}).`,
      };
    }
    const report = (await res.json()) as BackendStaffReportDetail;
    return { ok: true, report };
  } catch (err) {
    return mapFetchError(err);
  }
}

export async function submitLiveWorkflowUpdate(
  reportId: string,
  payload: {
    workflowType: 'field_verification' | 'damage_assessment' | 'missing_person' | 'status_update';
    status: string;
    note: string;
    outcome?: string;
    damageCategory?: string;
    observedCondition?: string;
    fieldVerificationNeeded?: boolean;
    visitDateTime?: string;
    followUpRecommendation?: string;
  }
): Promise<BackendDetailResult> {
  const baseUrl = getStaffApiBaseUrl();
  if (!baseUrl) {
    return { ok: false, status: 0, error: 'Backend API URL is not configured.' };
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      ok: false,
      status: 0,
      error: 'Cannot save while offline. Reconnect and retry.',
    };
  }
  try {
    const res = await fetchWithTimeout(
      `${baseUrl}/api/staff/reports/${encodeURIComponent(reportId)}/workflow-update`,
      {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload),
      }
    );
    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      return {
        ok: false,
        status: res.status,
        error:
          res.status === 401
            ? 'Staff session expired. Please sign in again.'
            : body.error || `Failed to save update (HTTP ${res.status}).`,
      };
    }
    const report = (await res.json()) as BackendStaffReportDetail;
    return { ok: true, report };
  } catch (err) {
    return mapFetchError(err);
  }
}

export function formatBackendCategory(category: string): string {
  if (category === 'emergency') return 'Emergency';
  if (category === 'damage') return 'Personal Damage';
  if (category === 'missing_person') return 'Missing Persons';
  return category;
}

export function formatBackendStatus(status: string): string {
  switch (status) {
    case 'submitted':
    case 'received':
      return 'Submitted';
    case 'under_review':
      return 'Under Review';
    case 'info_required':
      return 'More Info Required';
    case 'field_verification_required':
      return 'Field Verification Required';
    case 'verified':
      return 'Verified';
    case 'action_taken':
      return 'Action Taken';
    case 'resolved':
      return 'Resolved';
    default:
      return status.replace(/_/g, ' ');
  }
}

export function backendStatusTone(
  status: string
): 'urgent' | 'priority' | 'pending' | 'verified' | 'resolved' | 'neutral' {
  switch (status) {
    case 'resolved':
      return 'resolved';
    case 'verified':
      return 'verified';
    case 'field_verification_required':
    case 'info_required':
      return 'priority';
    case 'under_review':
    case 'action_taken':
      return 'pending';
    default:
      return 'neutral';
  }
}
