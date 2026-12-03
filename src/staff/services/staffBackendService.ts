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

export type OwnershipStatus =
  | 'unassigned'
  | 'assigned'
  | 'in_progress'
  | 'waiting_for_info'
  | 'escalated'
  | 'resolved'
  | 'referred'
  | 'closed';

export interface ReportAssignment {
  reportId: string;
  assignedStaffId: string;
  assignedStaffName: string;
  assignedStaffRole: string;
  assignedAt: string;
  assigningStaffId: string;
  assigningStaffName: string;
  reason?: string;
}

export interface EligibleStaffMember {
  id: string;
  staffId: string;
  name: string;
  role: 'Operations Officer' | 'Administrator';
  department: string;
  badgeId: string;
}

export interface StaffOperationsSummary {
  myAssignedCases: number;
  unassignedCriticalReports: number;
  inProgress: number;
  waitingForInformation: number;
  escalatedCases: number;
  resolvedToday: number;
}

export interface EvidenceVerificationSummary {
  legacyMisclassified?: boolean;
  evidenceStates: string[];
  imageRelevance: 'relevant' | 'mismatch' | 'uncertain' | 'not_analyzed';
  aiImageSummary?: string | null;
  visibleObjects?: string | null;
  extractedGps: {
    gpsStatus: string;
    gpsDetected: boolean;
    metadataAvailability?: string;
    metadataAvailabilityLabel?: string;
    latitude: number | null;
    longitude: number | null;
    altitude?: number | null;
    dateTimeOriginal?: string | null;
    dateTimeDigitized?: string | null;
    capturedAt: string | null;
    make?: string | null;
    model?: string | null;
    deviceGpsFallback?: {
      latitude: number;
      longitude: number;
      accuracyMeters?: number | null;
      source?: string;
    } | null;
  };
  submittedCoordinates?: {
    latitude: number;
    longitude: number;
    source: string;
  } | null;
  ocrGpsText?: string | null;
  uploadedAt?: string | null;
  locationComparison: {
    status: string;
    distanceMeters: number | null;
    distanceLabel: string | null;
  };
  duplicateCheck: {
    isDuplicate: boolean;
    matchedReferenceId?: string | null;
  };
  supportingDocumentStatus: string;
}

export interface StaffAiAssistant {
  available: boolean;
  source: 'gemini' | 'rules' | 'unavailable';
  statusLabel: string;
  summary: string;
  englishTranslation?: string | null;
  suggestedCategory: string;
  extractedLocation: string;
  missingInformation: string[];
  suggestedPriority: 'critical' | 'high' | 'medium' | 'normal';
  priorityReason: string;
  recommendedRole: 'Operations Officer' | 'Administrator' | 'Manual Review';
  routingReason: string;
  evidenceObservations: string[];
  evidenceVerificationSummary?: EvidenceVerificationSummary | null;
  recommendedNextAction: string;
  confidence?: number | null;
  analyzedAt?: string;
}

export interface StaffNotificationRecord {
  id: string;
  createdAt: string;
  kind: 'submission_ack' | 'status_update' | 'local_hazard_alert';
  channel: 'guest' | 'personal';
  reportId?: string;
  referenceId?: string;
  area: string;
  titleEn: string;
  titleOr?: string;
  messageEn: string;
  messageOr?: string;
  approvedBy?: string;
  approvedRole?: string;
  deliveryStatus?: string;
  gatewayNote?: string;
}

export interface StaffPriorityInfo {
  level: 'critical' | 'high' | 'medium' | 'normal';
  priority?: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'NORMAL';
  reason?: string;
  explanation: string;
  urgencyIndicators?: string[];
  requiresHumanReview?: boolean;
  insufficientInformation?: boolean;
  summary?: string;
  confidence?: number | null;
  factors?: string[];
  source?: 'gemini' | 'rules';
  sourceLabel?: 'AI assessment' | 'Rule-based assessment';
  evaluatedAt?: string;
}

export interface StaffPriorityOverride {
  priority: 'critical' | 'high' | 'medium' | 'normal';
  reason: string;
  previousPriority: string;
  aiRecommendedPriority: string;
  actorId: string;
  actorName: string;
  actorRole: string;
  timestamp: string;
}

export type ClusterStatus =
  | 'potential_cluster'
  | 'under_staff_review'
  | 'confirmed_incident'
  | 'monitoring'
  | 'resolved';

export interface StaffIncidentCluster {
  id?: string;
  clusterId: string;
  title: string;
  manualTitle?: string | null;
  category: string;
  damageCategory?: string | null;
  locationLabel: string;
  district?: string | null;
  latitude: number | null;
  longitude: number | null;
  reportCount: number;
  criticalCount?: number;
  highCount?: number;
  mediumCount?: number;
  normalCount?: number;
  pendingCount?: number;
  verifiedCount?: number;
  resolvedCount?: number;
  firstReportedAt?: string;
  reportIds: string[];
  highestPriority: 'critical' | 'high' | 'medium' | 'normal';
  status?: ClusterStatus;
  latestSubmittedAt: string;
  summary: string;
  notes?: Array<{ actor: string; note: string; timestamp: string }>;
  history?: Array<{ actor: string; action: string; note?: string; timestamp: string }>;
  reports?: BackendStaffReportSummary[];
  memberReports?: BackendStaffReportSummary[];
  availableToAdd?: BackendStaffReportSummary[];
}

export interface StaffHotspotData {
  areas: Array<{
    area: string;
    totalReports: number;
    unresolvedCount: number;
    recent24hCount: number;
    criticalOrHighCount: number;
  }>;
  topCategories: Array<{ category: string; count: number }>;
  increasingClusters: Array<{
    clusterId: string;
    title: string;
    locationLabel: string;
    reportCount: number;
    pendingCount: number;
    highestPriority: 'critical' | 'high' | 'medium' | 'normal';
  }>;
  totalReportsAnalyzed: number;
  unresolvedTotal: number;
  clusters: StaffIncidentCluster[];
  mappableReports: BackendStaffReportSummary[];
}

export interface BackendStaffReportSummary {
  id: string;
  referenceId: string;
  ownerId?: string;
  isDemoData?: boolean;
  submissionChannel?: 'guest' | 'personal';
  assignedQueueRole?: string | null;
  handedOverFrom?: string | null;
  escalatedToBoth?: boolean;
  ownershipStatus?: OwnershipStatus;
  assignment?: ReportAssignment | null;
  escalation?: {
    reason: string;
    note?: string;
    destination?: string;
    departmentCode?: string;
    escalationStatus?: 'Pending' | 'Escalated' | 'Acknowledged' | 'Failed';
    escalationReference?: string;
    escalatedByStaffId: string;
    escalatedByName: string;
    escalatedAt: string;
  } | null;
  resolution?: {
    resolutionDescription: string;
    actionTaken: string;
    resolvedAt: string;
    resolvedByStaffId: string;
    resolvedByName: string;
  } | null;
  referral?: {
    authority: string;
    description: string;
    referredAt: string;
    referredByStaffId: string;
    referredByName: string;
  } | null;
  nextRequiredAction?: string;
  guestContactAvailable?: boolean;
  legacyMisclassified?: boolean;
  personalLossDetails?: {
    lossDomain?: string;
    subType?: string;
    district?: string;
    block?: string;
    gramPanchayat?: string;
    village?: string;
    estimatedArea?: string;
    animalCount?: string;
  } | null;
  category: string;
  emergencyType?: string | null;
  damageCategory?: string;
  title: string;
  description?: string;
  status: string;
  severity?: string | null;
  locationLabel?: string;
  district?: string | null;
  block?: string | null;
  gramPanchayat?: string | null;
  village?: string | null;
  locality?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  assignedDepartment?: string;
  departmentCode?: string;
  submittedAt: string;
  lastUpdatedAt?: string;
  photoCount: number;
  photoVerifiedStatus?: 'Verified' | 'Needs Review' | 'No Photo';
  assessmentResult: string | null;
  gpsStatus: string | null;
  possibleDuplicate: boolean;
  aiSignalAvailable?: boolean;
  aiPriority?: StaffPriorityInfo;
  aiAssistant?: StaffAiAssistant | null;
  effectivePriority?: 'critical' | 'high' | 'medium' | 'normal';
  staffPriorityOverride?: StaffPriorityOverride | null;
  clusterId?: string | null;
  clusterSize?: number;
  clusterTitle?: string | null;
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
  ownerId?: string;
  isDemoData?: boolean;
  submissionChannel?: 'guest' | 'personal';
  legacyMisclassified?: boolean;
  personalLossDetails?: {
    lossDomain?: string;
    subType?: string;
    district?: string;
    block?: string;
    gramPanchayat?: string;
    village?: string;
    estimatedArea?: string;
    animalCount?: string;
  } | null;
  assignedQueueRole?: string | null;
  handedOverFrom?: string | null;
  escalatedToBoth?: boolean;
  ownershipStatus?: OwnershipStatus;
  assignment?: ReportAssignment | null;
  escalation?: {
    reason: string;
    note?: string;
    destination?: string;
    departmentCode?: string;
    escalationStatus?: 'Pending' | 'Escalated' | 'Acknowledged' | 'Failed';
    escalationReference?: string;
    escalatedByStaffId: string;
    escalatedByName: string;
    escalatedAt: string;
  } | null;
  resolution?: {
    resolutionDescription: string;
    actionTaken: string;
    resolvedAt: string;
    resolvedByStaffId: string;
    resolvedByName: string;
  } | null;
  referral?: {
    authority: string;
    description: string;
    referredAt: string;
    referredByStaffId: string;
    referredByName: string;
  } | null;
  nextRequiredAction?: string;
  guestContactAvailable?: boolean;
  aiAssistant?: StaffAiAssistant | null;
  category: string;
  emergencyType?: string | null;
  damageCategory?: string;
  title: string;
  description: string;
  status: string;
  severity?: string;
  locationLabel?: string;
  district?: string | null;
  block?: string | null;
  gramPanchayat?: string | null;
  village?: string | null;
  locality?: string | null;
  latitude?: number;
  longitude?: number;
  submittedAt: string;
  assignedDepartment?: string;
  departmentCode?: string;
  fullName?: string;
  aiPriority?: StaffPriorityInfo;
  effectivePriority?: 'critical' | 'high' | 'medium' | 'normal';
  staffPriorityOverride?: StaffPriorityOverride | null;
  relatedCluster?: StaffIncidentCluster | null;
  timeline?: Array<{
    status: string;
    timestamp: string;
    explanation: string;
  }>;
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
    const res = await fetch(url, { ...init, signal: controller.signal });
    if (
      res.status === 401 &&
      typeof window !== 'undefined' &&
      !url.includes('/api/staff/auth/login')
    ) {
      window.dispatchEvent(new Event('odc:staff-session-expired'));
    }
    return res;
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

export async function fetchStaffClusters(): Promise<
  | { ok: true; clusters: StaffIncidentCluster[] }
  | { ok: false; status: number; error: string }
> {
  const baseUrl = getStaffApiBaseUrl();
  if (!baseUrl) return { ok: false, status: 0, error: 'Backend URL is not configured.' };
  try {
    const res = await fetchWithTimeout(`${baseUrl}/api/staff/clusters`, {
      credentials: 'include',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      return { ok: false, status: res.status, error: `Failed to load clusters (HTTP ${res.status}).` };
    }
    const clusters = (await res.json()) as StaffIncidentCluster[];
    return { ok: true, clusters };
  } catch (err) {
    return mapFetchError(err);
  }
}

export interface SituationOverviewFilters {
  dateRange?: 'today' | '7d' | '30d' | 'all';
  category?: string;
  priority?: string;
  status?: string;
  area?: string;
}

export interface SituationOverviewData {
  scope: {
    role: string;
    queueLabel: string;
    dateRange: string;
    generatedAt: string;
  };
  summaryCards: {
    totalReports: number;
    criticalReports: number;
    unresolvedReports: number;
    resolvedReports: number;
  };
  currentSituationStatements: string[];
  categoryBreakdown: Array<{
    category: string;
    total: number;
    pending: number;
    criticalOrHigh: number;
  }>;
  areaOverview: Array<{
    area: string;
    total: number;
    pending: number;
    highestPriority: 'critical' | 'high' | 'medium' | 'normal';
    topCategory: string;
  }>;
  urgentCases: Array<{
    id: string;
    referenceId: string;
    title: string;
    category: string;
    locationLabel: string;
    priority: 'critical' | 'high' | 'medium' | 'normal';
    status: string;
    assigned: boolean;
    escalated: boolean;
    submittedAt: string;
    reason: string;
  }>;
  progressCounts: {
    submitted: number;
    under_review: number;
    verified: number;
    in_progress: number;
    waiting_for_info: number;
    escalated: number;
    resolved: number;
    referred: number;
  };
  timeSeries: Array<{ label: string; count: number }>;
  clusterOverview: {
    totalClusters: number;
    confirmedClusters: number;
    unresolvedClusters: number;
    criticalClusters: number;
    topClusters: Array<{
      clusterId: string;
      title: string;
      locationLabel: string;
      reportCount: number;
      pendingCount: number;
      highestPriority: 'critical' | 'high' | 'medium' | 'normal';
      status: string;
    }>;
  };
  shelterOverview: {
    totalShelterReports: number;
    foodComplaints: number;
    waterComplaints: number;
    sanitationComplaints: number;
    medicalComplaints: number;
    unresolvedShelterComplaints: number;
  };
  availableAreas: string[];
  availableCategories: string[];
}

export interface AiSituationBrief {
  available: boolean;
  bullets: string[];
  generatedAt: string;
  label?: string;
}

export async function seedStaffDemoData(): Promise<{ ok: boolean; seededCount?: number; error?: string }> {
  const baseUrl = getStaffApiBaseUrl();
  if (!baseUrl) return { ok: false, error: 'Backend URL is not configured.' };
  try {
    const res = await fetchWithTimeout(`${baseUrl}/api/staff/demo/seed`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: '{}',
    });
    const body = (await res.json().catch(() => ({}))) as { seededCount?: number; error?: string };
    if (!res.ok) return { ok: false, error: body.error || `HTTP ${res.status}` };
    return { ok: true, seededCount: body.seededCount ?? 0 };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Request failed' };
  }
}

export async function resetStaffDemoData(): Promise<{ ok: boolean; removedCount?: number; error?: string }> {
  const baseUrl = getStaffApiBaseUrl();
  if (!baseUrl) return { ok: false, error: 'Backend URL is not configured.' };
  try {
    const res = await fetchWithTimeout(`${baseUrl}/api/staff/demo/reset`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ confirm: true }),
    });
    const body = (await res.json().catch(() => ({}))) as { removedCount?: number; error?: string };
    if (!res.ok) return { ok: false, error: body.error || `HTTP ${res.status}` };
    return { ok: true, removedCount: body.removedCount ?? 0 };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Request failed' };
  }
}

export async function fetchStaffSituationOverview(
  filters: SituationOverviewFilters = {}
): Promise<
  | { ok: true; data: SituationOverviewData }
  | { ok: false; status: number; error: string }
> {
  const baseUrl = getStaffApiBaseUrl();
  if (!baseUrl) return { ok: false, status: 0, error: 'Backend URL is not configured.' };
  const params = new URLSearchParams();
  if (filters.dateRange) params.set('dateRange', filters.dateRange);
  if (filters.category) params.set('category', filters.category);
  if (filters.priority) params.set('priority', filters.priority);
  if (filters.status) params.set('status', filters.status);
  if (filters.area) params.set('area', filters.area);
  try {
    const res = await fetchWithTimeout(
      `${baseUrl}/api/staff/situation-overview?${params.toString()}`,
      { credentials: 'include', headers: { Accept: 'application/json' } }
    );
    if (!res.ok) {
      return { ok: false, status: res.status, error: `Failed to load situation overview (HTTP ${res.status}).` };
    }
    const data = (await res.json()) as SituationOverviewData;
    return { ok: true, data };
  } catch (err) {
    return mapFetchError(err);
  }
}

export async function fetchAiSituationBrief(
  filters: SituationOverviewFilters = {}
): Promise<AiSituationBrief> {
  const baseUrl = getStaffApiBaseUrl();
  if (!baseUrl) {
    return { available: false, bullets: [], generatedAt: new Date().toISOString() };
  }
  try {
    const res = await fetchWithTimeout(`${baseUrl}/api/staff/situation-overview/ai-brief`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(filters),
    });
    if (!res.ok) {
      return { available: false, bullets: [], generatedAt: new Date().toISOString() };
    }
    return (await res.json()) as AiSituationBrief;
  } catch {
    return { available: false, bullets: [], generatedAt: new Date().toISOString() };
  }
}

export async function fetchEligibleStaff(): Promise<
  | { ok: true; staff: EligibleStaffMember[] }
  | { ok: false; status: number; error: string }
> {
  const baseUrl = getStaffApiBaseUrl();
  if (!baseUrl) return { ok: false, status: 0, error: 'Backend URL is not configured.' };
  try {
    const res = await fetchWithTimeout(`${baseUrl}/api/staff/eligible-staff`, {
      credentials: 'include',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      return { ok: false, status: res.status, error: `Failed to load staff list (HTTP ${res.status}).` };
    }
    const staff = (await res.json()) as EligibleStaffMember[];
    return { ok: true, staff };
  } catch (err) {
    return mapFetchError(err);
  }
}

export async function fetchStaffOperationsSummary(): Promise<
  | { ok: true; summary: StaffOperationsSummary }
  | { ok: false; status: number; error: string }
> {
  const baseUrl = getStaffApiBaseUrl();
  if (!baseUrl) return { ok: false, status: 0, error: 'Backend URL is not configured.' };
  try {
    const res = await fetchWithTimeout(`${baseUrl}/api/staff/operations-summary`, {
      credentials: 'include',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      return { ok: false, status: res.status, error: `Failed to load summary (HTTP ${res.status}).` };
    }
    const summary = (await res.json()) as StaffOperationsSummary;
    return { ok: true, summary };
  } catch (err) {
    return mapFetchError(err);
  }
}

export async function assignStaffReport(
  reportId: string,
  targetStaffId: string,
  reason?: string
): Promise<
  | { ok: true; report: BackendStaffReportDetail }
  | { ok: false; status: number; error: string }
> {
  const baseUrl = getStaffApiBaseUrl();
  if (!baseUrl) return { ok: false, status: 0, error: 'Backend URL is not configured.' };
  try {
    const res = await fetchWithTimeout(
      `${baseUrl}/api/staff/reports/${encodeURIComponent(reportId)}/assign`,
      {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ targetStaffId, reason: reason || '' }),
      }
    );
    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      return { ok: false, status: res.status, error: body.error || `Assignment failed (HTTP ${res.status}).` };
    }
    const report = (await res.json()) as BackendStaffReportDetail;
    return { ok: true, report };
  } catch (err) {
    return mapFetchError(err);
  }
}

export async function submitStaffCaseAction(
  reportId: string,
  payload: {
    action:
      | 'accept'
      | 'start_working'
      | 'request_info'
      | 'escalate'
      | 'update_escalation'
      | 'resolve'
      | 'refer'
      | 'close'
      | 'transfer';
    note?: string;
    reason?: string;
    destination?: string;
    departmentCode?: string;
    escalationStatus?: 'Pending' | 'Escalated' | 'Acknowledged' | 'Failed';
    escalationReference?: string;
    resolutionDescription?: string;
    actionTaken?: string;
    referredAuthority?: string;
    targetStaffId?: string;
  }
): Promise<
  | { ok: true; report: BackendStaffReportDetail }
  | { ok: false; status: number; error: string }
> {
  const baseUrl = getStaffApiBaseUrl();
  if (!baseUrl) return { ok: false, status: 0, error: 'Backend URL is not configured.' };
  try {
    const res = await fetchWithTimeout(
      `${baseUrl}/api/staff/reports/${encodeURIComponent(reportId)}/case-action`,
      {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload),
      }
    );
    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      return { ok: false, status: res.status, error: body.error || `Case action failed (HTTP ${res.status}).` };
    }
    const report = (await res.json()) as BackendStaffReportDetail;
    return { ok: true, report };
  } catch (err) {
    return mapFetchError(err);
  }
}

export function formatOwnershipStatus(status?: OwnershipStatus): string {
  switch (status) {
    case 'assigned':
      return 'Assigned';
    case 'in_progress':
      return 'In Progress';
    case 'waiting_for_info':
      return 'Waiting for Information';
    case 'escalated':
      return 'Escalated';
    case 'resolved':
      return 'Resolved';
    case 'referred':
      return 'Referred to Another Authority';
    case 'closed':
      return 'Closed';
    default:
      return 'Unassigned';
  }
}

export async function fetchStaffClusterDetail(
  clusterId: string
): Promise<
  | { ok: true; cluster: StaffIncidentCluster }
  | { ok: false; status: number; error: string }
> {
  const baseUrl = getStaffApiBaseUrl();
  if (!baseUrl) return { ok: false, status: 0, error: 'Backend URL is not configured.' };
  try {
    const res = await fetchWithTimeout(
      `${baseUrl}/api/staff/clusters/${encodeURIComponent(clusterId)}`,
      { credentials: 'include', headers: { Accept: 'application/json' } }
    );
    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      return { ok: false, status: res.status, error: body.error || `Failed to load cluster (HTTP ${res.status}).` };
    }
    const cluster = (await res.json()) as StaffIncidentCluster;
    return { ok: true, cluster };
  } catch (err) {
    return mapFetchError(err);
  }
}

export async function fetchStaffHotspots(): Promise<
  | { ok: true; data: StaffHotspotData }
  | { ok: false; status: number; error: string }
> {
  const baseUrl = getStaffApiBaseUrl();
  if (!baseUrl) return { ok: false, status: 0, error: 'Backend URL is not configured.' };
  try {
    const res = await fetchWithTimeout(`${baseUrl}/api/staff/hotspots`, {
      credentials: 'include',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      return { ok: false, status: res.status, error: `Failed to load hotspots (HTTP ${res.status}).` };
    }
    const data = (await res.json()) as StaffHotspotData;
    return { ok: true, data };
  } catch (err) {
    return mapFetchError(err);
  }
}

export async function confirmStaffCluster(
  clusterId: string,
  note?: string
): Promise<
  | { ok: true; cluster: StaffIncidentCluster }
  | { ok: false; status: number; error: string }
> {
  const baseUrl = getStaffApiBaseUrl();
  if (!baseUrl) return { ok: false, status: 0, error: 'Backend URL is not configured.' };
  try {
    const res = await fetchWithTimeout(
      `${baseUrl}/api/staff/clusters/${encodeURIComponent(clusterId)}/confirm`,
      {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ note: note || '' }),
      }
    );
    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      return { ok: false, status: res.status, error: body.error || `Failed to confirm cluster (HTTP ${res.status}).` };
    }
    const cluster = (await res.json()) as StaffIncidentCluster;
    return { ok: true, cluster };
  } catch (err) {
    return mapFetchError(err);
  }
}

export async function removeReportFromCluster(
  clusterId: string,
  reportId: string,
  reason?: string
): Promise<
  | { ok: true; cluster: StaffIncidentCluster }
  | { ok: false; status: number; error: string }
> {
  const baseUrl = getStaffApiBaseUrl();
  if (!baseUrl) return { ok: false, status: 0, error: 'Backend URL is not configured.' };
  try {
    const res = await fetchWithTimeout(
      `${baseUrl}/api/staff/clusters/${encodeURIComponent(clusterId)}/remove-report`,
      {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ reportId, reason: reason || '' }),
      }
    );
    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      return { ok: false, status: res.status, error: body.error || `Failed to remove report (HTTP ${res.status}).` };
    }
    const cluster = (await res.json()) as StaffIncidentCluster;
    return { ok: true, cluster };
  } catch (err) {
    return mapFetchError(err);
  }
}

export async function addReportToCluster(
  clusterId: string,
  reportId: string,
  reason?: string
): Promise<
  | { ok: true; cluster: StaffIncidentCluster }
  | { ok: false; status: number; error: string }
> {
  const baseUrl = getStaffApiBaseUrl();
  if (!baseUrl) return { ok: false, status: 0, error: 'Backend URL is not configured.' };
  try {
    const res = await fetchWithTimeout(
      `${baseUrl}/api/staff/clusters/${encodeURIComponent(clusterId)}/add-report`,
      {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ reportId, reason: reason || '' }),
      }
    );
    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      return { ok: false, status: res.status, error: body.error || `Failed to add report (HTTP ${res.status}).` };
    }
    const cluster = (await res.json()) as StaffIncidentCluster;
    return { ok: true, cluster };
  } catch (err) {
    return mapFetchError(err);
  }
}

export async function updateStaffCluster(
  clusterId: string,
  payload: { title?: string; category?: string; status?: ClusterStatus; note?: string }
): Promise<
  | { ok: true; cluster: StaffIncidentCluster }
  | { ok: false; status: number; error: string }
> {
  const baseUrl = getStaffApiBaseUrl();
  if (!baseUrl) return { ok: false, status: 0, error: 'Backend URL is not configured.' };
  try {
    const res = await fetchWithTimeout(
      `${baseUrl}/api/staff/clusters/${encodeURIComponent(clusterId)}/update`,
      {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload),
      }
    );
    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      return { ok: false, status: res.status, error: body.error || `Failed to update cluster (HTTP ${res.status}).` };
    }
    const cluster = (await res.json()) as StaffIncidentCluster;
    return { ok: true, cluster };
  } catch (err) {
    return mapFetchError(err);
  }
}

export function formatClusterStatus(status?: string): string {
  switch (status) {
    case 'confirmed_incident':
      return 'Confirmed Incident';
    case 'under_staff_review':
      return 'Under Staff Review';
    case 'monitoring':
      return 'Monitoring';
    case 'resolved':
      return 'Resolved';
    default:
      return 'Potential Cluster';
  }
}

export async function fetchStaffReliefApplications(): Promise<
  | { ok: true; applications: Array<Record<string, unknown>> }
  | { ok: false; status: number; error: string }
> {
  const baseUrl = getStaffApiBaseUrl();
  if (!baseUrl) return { ok: false, status: 0, error: 'Backend URL is not configured.' };
  try {
    const res = await fetchWithTimeout(`${baseUrl}/api/staff/relief-applications`, {
      credentials: 'include',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      return { ok: false, status: res.status, error: `Failed to load relief applications (HTTP ${res.status}).` };
    }
    const applications = (await res.json()) as Array<Record<string, unknown>>;
    return { ok: true, applications };
  } catch (err) {
    return mapFetchError(err);
  }
}

export async function updateStaffReliefApplicationStatus(
  id: string,
  status: 'submitted' | 'under_review' | 'info_required' | 'resolved' | 'rejected',
  note?: string
): Promise<{ ok: true; application: Record<string, unknown> } | { ok: false; error: string }> {
  const baseUrl = getStaffApiBaseUrl();
  if (!baseUrl) return { ok: false, error: 'Backend URL is not configured.' };
  try {
    const res = await fetchWithTimeout(
      `${baseUrl}/api/staff/relief-applications/${encodeURIComponent(id)}/status`,
      {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ status, note: note || '' }),
      }
    );
    const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) {
      return { ok: false, error: String(body.error || `HTTP ${res.status}`) };
    }
    return { ok: true, application: body };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Request failed' };
  }
}

export async function overrideStaffReportPriority(
  reportId: string,
  payload: {
    priority: 'critical' | 'high' | 'medium' | 'normal';
    reason: string;
    escalateToBoth?: boolean;
  }
): Promise<
  | { ok: true; report: BackendStaffReportDetail }
  | { ok: false; status: number; error: string }
> {
  const baseUrl = getStaffApiBaseUrl();
  if (!baseUrl) return { ok: false, status: 0, error: 'Backend URL is not configured.' };
  try {
    const res = await fetchWithTimeout(
      `${baseUrl}/api/staff/reports/${encodeURIComponent(reportId)}/priority-override`,
      {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload),
      }
    );
    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      return { ok: false, status: res.status, error: body.error || `Failed to update priority (HTTP ${res.status}).` };
    }
    const report = (await res.json()) as BackendStaffReportDetail;
    return { ok: true, report };
  } catch (err) {
    return mapFetchError(err);
  }
}

export async function confirmStaffReportPriority(
  reportId: string
): Promise<
  | { ok: true; report: BackendStaffReportDetail }
  | { ok: false; status: number; error: string }
> {
  const baseUrl = getStaffApiBaseUrl();
  if (!baseUrl) return { ok: false, status: 0, error: 'Backend URL is not configured.' };
  try {
    const res = await fetchWithTimeout(
      `${baseUrl}/api/staff/reports/${encodeURIComponent(reportId)}/confirm-priority`,
      {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({}),
      }
    );
    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      return { ok: false, status: res.status, error: body.error || `Failed to confirm priority (HTTP ${res.status}).` };
    }
    const report = (await res.json()) as BackendStaffReportDetail;
    return { ok: true, report };
  } catch (err) {
    return mapFetchError(err);
  }
}

export async function analyzeStaffReportPriority(
  reportId: string
): Promise<
  | { ok: true; report: BackendStaffReportDetail }
  | { ok: false; status: number; error: string }
> {
  const baseUrl = getStaffApiBaseUrl();
  if (!baseUrl) return { ok: false, status: 0, error: 'Backend URL is not configured.' };
  try {
    const res = await fetchWithTimeout(
      `${baseUrl}/api/staff/reports/${encodeURIComponent(reportId)}/analyze-priority`,
      {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({}),
      }
    );
    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      return { ok: false, status: res.status, error: body.error || `Failed to analyze priority (HTTP ${res.status}).` };
    }
    const report = (await res.json()) as BackendStaffReportDetail;
    return { ok: true, report };
  } catch (err) {
    return mapFetchError(err);
  }
}

export async function handoverStaffReport(
  reportId: string,
  payload: {
    targetRole: 'Operations Officer' | 'Administrator';
    reason: string;
    escalateToBoth?: boolean;
  }
): Promise<
  | { ok: true; report: BackendStaffReportDetail }
  | { ok: false; status: number; error: string }
> {
  const baseUrl = getStaffApiBaseUrl();
  if (!baseUrl) return { ok: false, status: 0, error: 'Backend URL is not configured.' };
  try {
    const res = await fetchWithTimeout(
      `${baseUrl}/api/staff/reports/${encodeURIComponent(reportId)}/handover`,
      {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload),
      }
    );
    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      return { ok: false, status: res.status, error: body.error || `Failed to hand over case (HTTP ${res.status}).` };
    }
    const report = (await res.json()) as BackendStaffReportDetail;
    return { ok: true, report };
  } catch (err) {
    return mapFetchError(err);
  }
}

export function isReportClosed(status: string): boolean {
  const s = String(status || '').toLowerCase();
  return s === 'resolved' || s === 'rejected' || s === 'closed' || s === 'referred_to_authority';
}

export function formatBackendCategory(category: string): string {
  switch (String(category || '').toLowerCase()) {
    case 'trapped_rescue':
      return 'Trapped Person / Rescue';
    case 'medical_emergency':
      return 'Medical Emergency';
    case 'fire_hazard':
      return 'Fire / Gas Hazard';
    case 'flood_water':
    case 'flooding':
      return 'Flood';
    case 'electric_hazard':
    case 'electric_pole':
      return 'Fallen Electric Pole';
    case 'road_blocked':
    case 'tree':
    case 'road':
      return 'Fallen Tree / Blocked Road';
    case 'lightning_storm':
      return 'Lightning / Storm';
    case 'other_urgent':
      return 'Other Emergency';
    case 'damage':
    case 'building':
    case 'infrastructure':
    case 'other':
      return 'Public Damage Report';
    case 'house_shelter':
      return 'House & Shelter Damage';
    case 'crop_agriculture':
      return 'Crop & Agriculture Damage';
    case 'livestock_poultry':
      return 'Livestock & Poultry Loss';
    case 'emergency':
      return 'Other Emergency';
    case 'missing_person':
      return 'Missing Person';
    case 'shelter_complaint':
      return 'Shelter Complaint';
    default:
      return String(category || 'Report').replace(/_/g, ' ');
  }
}

export function formatBackendStatus(status: string): string {
  switch (status) {
    case 'submitted':
    case 'received':
    case 'forwarded':
      return 'Submitted';
    case 'under_review':
      return 'Under Review';
    case 'info_required':
      return 'Needs More Information';
    case 'field_verification_required':
      return 'Field Verification';
    case 'verified':
      return 'Verified';
    case 'in_progress':
    case 'action_taken':
      return 'In Progress';
    case 'resolved':
      return 'Resolved';
    case 'referred_to_authority':
      return 'Referred to Another Authority';
    case 'closed':
      return 'Closed';
    case 'rejected':
      return 'Rejected';
    default:
      return status.replace(/_/g, ' ');
  }
}

export async function fetchStaffNotifications(): Promise<
  | { ok: true; notifications: StaffNotificationRecord[] }
  | { ok: false; status: number; error: string }
> {
  const baseUrl = getStaffApiBaseUrl();
  if (!baseUrl) return { ok: false, status: 0, error: 'Backend URL is not configured.' };
  try {
    const res = await fetch(`${baseUrl}/api/staff/notifications`, {
      credentials: 'include',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      return { ok: false, status: res.status, error: body.error || `Failed (${res.status})` };
    }
    const data = (await res.json()) as StaffNotificationRecord[];
    return { ok: true, notifications: Array.isArray(data) ? data : [] };
  } catch {
    return { ok: false, status: 0, error: 'Network error while loading notifications.' };
  }
}

export async function publishLocalHazardNotification(payload: {
  area: string;
  titleEn: string;
  titleOr?: string;
  messageEn: string;
  messageOr?: string;
  confirmedByHuman: boolean;
}): Promise<
  | { ok: true; notification: StaffNotificationRecord }
  | { ok: false; status: number; error: string }
> {
  const baseUrl = getStaffApiBaseUrl();
  if (!baseUrl) return { ok: false, status: 0, error: 'Backend URL is not configured.' };
  try {
    const res = await fetch(`${baseUrl}/api/staff/notifications/publish`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const body = (await res.json().catch(() => ({}))) as StaffNotificationRecord & { error?: string };
    if (!res.ok) {
      return { ok: false, status: res.status, error: body.error || `Failed (${res.status})` };
    }
    return { ok: true, notification: body };
  } catch {
    return { ok: false, status: 0, error: 'Network error while publishing local hazard alert.' };
  }
}

export async function updateHazardMapStatus(
  reportId: string,
  status: 'verified' | 'in_progress' | 'resolved' | 'rejected',
  note: string
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  const baseUrl = getStaffApiBaseUrl();
  if (!baseUrl) return { ok: false, status: 0, error: 'Backend URL is not configured.' };
  try {
    const res = await fetch(
      `${baseUrl}/api/staff/hazard-map/${encodeURIComponent(reportId)}/status`,
      {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, note }),
      }
    );
    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      return { ok: false, status: res.status, error: body.error || `Failed (${res.status})` };
    }
    return { ok: true };
  } catch {
    return { ok: false, status: 0, error: 'Network error while updating hazard status.' };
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
    case 'rejected':
      return 'urgent';
    case 'field_verification_required':
    case 'info_required':
      return 'priority';
    case 'under_review':
    case 'in_progress':
    case 'action_taken':
      return 'pending';
    default:
      return 'neutral';
  }
}
