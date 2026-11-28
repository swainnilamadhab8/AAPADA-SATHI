import {
  DEMO_NOTIFICATIONS,
  DEMO_REPORTS,
  DEMO_STAFF_PROFILE,
} from '../data/demoData';
import type {
  DamageObservedCondition,
  EvidenceReviewStatus,
  FieldVerificationOutcome,
  StaffCategoryBreakdownItem,
  StaffDailyActivityPoint,
  StaffDemoCaseTimelineEntry,
  StaffDemoCaseUpdateState,
  StaffDemoDamageAssessmentRecord,
  StaffDemoEvidenceReviewRecord,
  StaffDemoReport,
  StaffNotificationItem,
  StaffOperationalSummaryItem,
  StaffProfile,
  StaffReportCategory,
  StaffReportPriority,
  StaffReportStatus,
  StaffRole,
  StaffSession,
  StaffStatMetric,
  StaffStatusTone,
} from '../types/staff';

export interface StaffOverviewPayload {
  isDemoData: true;
  roleScopeLabel: string;
  scopedReports: StaffDemoReport[];
  stats: StaffStatMetric[];
  priorityReports: StaffDemoReport[];
  categories: StaffCategoryBreakdownItem[];
  dailyActivity: StaffDailyActivityPoint[];
  operationalSummary: StaffOperationalSummaryItem[];
}

export function getDemoStaffProfile(): StaffProfile {
  return DEMO_STAFF_PROFILE;
}

export function getDemoNotifications(): StaffNotificationItem[] {
  return DEMO_NOTIFICATIONS;
}

const DEMO_CASE_UPDATES_KEY = 'odc_demo_staff_case_updates';

export function statusToTone(status: StaffReportStatus): StaffStatusTone {
  switch (status) {
    case 'Resolved':
      return 'resolved';
    case 'Verified':
      return 'verified';
    case 'Field Verification Required':
      return 'priority';
    case 'Pending Review':
    case 'Under Review':
    case 'Action Taken':
      return 'pending';
    default:
      return 'neutral';
  }
}

function readAllDemoCaseUpdates(): Record<string, StaffDemoCaseUpdateState> {
  try {
    const raw = localStorage.getItem(DEMO_CASE_UPDATES_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, StaffDemoCaseUpdateState>;
  } catch {
    return {};
  }
}

export function getDemoCaseUpdateState(
  reportId: string
): StaffDemoCaseUpdateState | null {
  const map = readAllDemoCaseUpdates();
  return map[reportId] || null;
}

function getEffectiveDemoReports(): StaffDemoReport[] {
  const updates = readAllDemoCaseUpdates();
  return DEMO_REPORTS.map((r) => {
    const up = updates[r.id];
    if (!up) return r;
    return {
      ...r,
      status: up.status,
      statusTone: up.statusTone,
    };
  });
}

export function getDemoReportById(id: string): StaffDemoReport | null {
  return (
    getEffectiveDemoReports().find((r) => r.id === id || r.referenceId === id) || null
  );
}

export type ScopedReportLookup =
  | { status: 'found'; report: StaffDemoReport }
  | { status: 'forbidden' }
  | { status: 'not_found' };

export function getScopedReportByIdForRole(
  id: string,
  role: StaffRole
): ScopedReportLookup {
  const raw = getDemoReportById(id);
  if (!raw) return { status: 'not_found' };
  const { reports } = filterReportsForRole(role);
  const allowed = reports.find((r) => r.id === raw.id);
  if (!allowed) return { status: 'forbidden' };
  return { status: 'found', report: allowed };
}

const PRIORITY_RANK: Record<StaffReportPriority, number> = {
  Critical: 0,
  High: 1,
  Medium: 2,
  Low: 3,
};

function filterReportsForRole(role: StaffRole): {
  reports: StaffDemoReport[];
  scopeLabel: string;
} {
  const allReports = getEffectiveDemoReports();
  if (role === 'Operations Officer') {
    return {
      reports: allReports,
      scopeLabel: 'Response Desk: All Report Types (Sample)',
    };
  }
  return {
    reports: allReports,
    scopeLabel: 'Full Command Scope: All Categories (Sample)',
  };
}

function buildDailyActivity(reports: StaffDemoReport[]): StaffDailyActivityPoint[] {
  const dates = Array.from(new Set(DEMO_REPORTS.map((r) => r.submittedDate))).sort();
  return dates.map((date) => {
    const dayReports = reports.filter((r) => r.submittedDate === date);
    const emergency = dayReports.filter((r) => r.category === 'Emergency').length;
    const damage = dayReports.filter((r) => r.category === 'Personal Damage').length;
    const missing = dayReports.filter((r) => r.category === 'Missing Persons').length;
    const [, month, day] = date.split('-');
    return {
      date,
      label: `${day}/${month}`,
      total: dayReports.length,
      emergency,
      damage,
      missing,
    };
  });
}

function buildCategoryBreakdown(
  reports: StaffDemoReport[]
): StaffCategoryBreakdownItem[] {
  const total = reports.length || 1;
  const defs: Array<{ category: StaffReportCategory; accentColor: string }> = [
    { category: 'Emergency', accentColor: '#dc2626' },
    { category: 'Personal Damage', accentColor: '#ea580c' },
    { category: 'Missing Persons', accentColor: '#1d4ed8' },
  ];

  return defs.map((def) => {
    const count = reports.filter((r) => r.category === def.category).length;
    return {
      category: def.category,
      count,
      percentage: Math.round((count / total) * 100),
      accentColor: def.accentColor,
    };
  });
}

/**
 * Computes all overview KPIs, charts, priority lists, and operational blocks
 * strictly from the centralized DEMO_REPORTS array.
 */
export function getOverviewDataForRole(role: StaffRole): StaffOverviewPayload {
  const { reports, scopeLabel } = filterReportsForRole(role);

  const countByStatus = (status: StaffDemoReport['status']) =>
    reports.filter((r) => r.status === status).length;

  const allStats: StaffStatMetric[] = [
    {
      id: 'total',
      label: 'Total Reports',
      value: reports.length,
      description: 'Across visible role scope',
      tone: 'neutral',
    },
    {
      id: 'pending',
      label: 'Pending Review',
      value: countByStatus('Pending Review'),
      description: 'Awaiting staff triage',
      tone: 'pending',
    },
    {
      id: 'emergency',
      label: 'Emergency Reports',
      value: reports.filter((r) => r.category === 'Emergency').length,
      description: 'Urgent response category',
      tone: 'urgent',
    },
    {
      id: 'damage',
      label: 'Damage Reports',
      value: reports.filter((r) => r.category === 'Personal Damage').length,
      description: 'Personal damage intake',
      tone: 'priority',
    },
    {
      id: 'missing',
      label: 'Missing Persons',
      value: reports.filter((r) => r.category === 'Missing Persons').length,
      description: 'Tracing & reunification',
      tone: 'urgent',
    },
    {
      id: 'resolved',
      label: 'Resolved',
      value: countByStatus('Resolved'),
      description: 'Marked resolved in sample',
      tone: 'resolved',
    },
  ];

  const stats = allStats;

  const priorityReports = [...reports]
    .filter((r) => r.status !== 'Resolved')
    .sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority])
    .slice(0, 5);

  const operationalSummary: StaffOperationalSummaryItem[] = [
    {
      id: 'awaiting',
      label: 'Reports awaiting review',
      count: countByStatus('Pending Review') + countByStatus('Submitted'),
      tone: 'pending',
    },
    {
      id: 'field',
      label: 'Field verification required',
      count: countByStatus('Field Verification Required') + countByStatus('Under Review'),
      tone: 'priority',
    },
    {
      id: 'verified',
      label: 'Verified reports',
      count: countByStatus('Verified'),
      tone: 'verified',
    },
    {
      id: 'action',
      label: 'Action taken',
      count: countByStatus('Action Taken'),
      tone: 'urgent',
    },
    {
      id: 'resolved',
      label: 'Resolved reports',
      count: countByStatus('Resolved'),
      tone: 'resolved',
    },
  ];

  return {
    isDemoData: true,
    roleScopeLabel: scopeLabel,
    scopedReports: reports,
    stats,
    priorityReports,
    categories: buildCategoryBreakdown(reports),
    dailyActivity: buildDailyActivity(reports),
    operationalSummary,
  };
}

export interface ReportsMonitoringSummary {
  total: number;
  pendingReview: number;
  criticalPriority: number;
  underReview: number;
  resolved: number;
}

export interface ReportsMonitoringPayload {
  isDemoData: true;
  roleScopeLabel: string;
  reports: StaffDemoReport[];
  summary: ReportsMonitoringSummary;
}

export function getReportsMonitoringDataForRole(
  role: StaffRole
): ReportsMonitoringPayload {
  const { reports, scopeLabel } = filterReportsForRole(role);
  return {
    isDemoData: true,
    roleScopeLabel: scopeLabel,
    reports,
    summary: {
      total: reports.length,
      pendingReview: reports.filter((r) => r.status === 'Pending Review').length,
      criticalPriority: reports.filter((r) => r.priority === 'Critical').length,
      underReview: reports.filter((r) => r.status === 'Under Review').length,
      resolved: reports.filter((r) => r.status === 'Resolved').length,
    },
  };
}

const DEMO_EVIDENCE_REVIEWS_KEY = 'odc_demo_staff_evidence_reviews';

function readAllDemoEvidenceReviews(): Record<string, StaffDemoEvidenceReviewRecord> {
  try {
    const raw = localStorage.getItem(DEMO_EVIDENCE_REVIEWS_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, StaffDemoEvidenceReviewRecord>;
  } catch {
    return {};
  }
}

export function getDemoEvidenceReview(
  reportId: string
): StaffDemoEvidenceReviewRecord | null {
  const map = readAllDemoEvidenceReviews();
  return map[reportId] || null;
}

export function saveDemoEvidenceReview(
  reportId: string,
  outcome: Exclude<EvidenceReviewStatus, 'Awaiting Review'>,
  note: string,
  session: StaffSession
): { ok: true; record: StaffDemoEvidenceReviewRecord } | { ok: false; error: string } {
  const trimmed = note.trim();
  if (!trimmed) {
    return { ok: false, error: 'A staff review note is required before recording an outcome.' };
  }
  const record: StaffDemoEvidenceReviewRecord = {
    outcome,
    note: trimmed,
    reviewerName: session.displayName,
    reviewerId: session.staffId,
    reviewerRole: session.role,
    timestamp: new Date().toISOString(),
  };
  try {
    const existing = readAllDemoEvidenceReviews();
    existing[reportId] = record;
    localStorage.setItem(DEMO_EVIDENCE_REVIEWS_KEY, JSON.stringify(existing));
  } catch {
    // Ignore storage errors in restricted environments
  }
  return { ok: true, record };
}

export interface EvidenceQueueItem {
  report: StaffDemoReport;
  evidenceCount: number;
  evidenceTypes: string[];
  reviewStatus: EvidenceReviewStatus;
  reviewRecord: StaffDemoEvidenceReviewRecord | null;
  hasAiSignal: boolean;
}

export interface EvidenceQueueSummary {
  awaitingReview: number;
  withImageEvidence: number;
  needingFieldVerification: number;
  withAiSignals: number;
}

export interface EvidenceQueuePayload {
  isDemoData: true;
  roleScopeLabel: string;
  items: EvidenceQueueItem[];
  summary: EvidenceQueueSummary;
}

export function getEvidenceQueueDataForRole(role: StaffRole): EvidenceQueuePayload {
  const { reports, scopeLabel } = filterReportsForRole(role);
  const savedReviews = readAllDemoEvidenceReviews();

  const evidenceReports = reports.filter(
    (r) =>
      r.hasEvidencePhoto ||
      (r.evidenceMeta && r.evidenceMeta.length > 0) ||
      r.status === 'Field Verification Required'
  );

  const items: EvidenceQueueItem[] = evidenceReports.map((report) => {
    const metaList = report.evidenceMeta || [];
    const evidenceCount = metaList.length > 0 ? metaList.length : report.hasEvidencePhoto ? 1 : 0;
    const evidenceTypes =
      metaList.length > 0
        ? Array.from(new Set(metaList.map((m) => m.fileType)))
        : report.hasEvidencePhoto
          ? ['image/jpeg']
          : [];
    const reviewRecord = savedReviews[report.id] || null;
    const reviewStatus: EvidenceReviewStatus =
      reviewRecord?.outcome ||
      report.evidenceReviewStatus ||
      (report.status === 'Field Verification Required'
        ? 'Needs Field Verification'
        : report.status === 'Verified'
          ? 'Evidence Appears Relevant'
          : 'Awaiting Review');

    return {
      report,
      evidenceCount,
      evidenceTypes,
      reviewStatus,
      reviewRecord,
      hasAiSignal: Boolean(report.demoAiSignal),
    };
  });

  return {
    isDemoData: true,
    roleScopeLabel: scopeLabel,
    items,
    summary: {
      awaitingReview: items.filter((i) => i.reviewStatus === 'Awaiting Review').length,
      withImageEvidence: items.filter((i) => i.evidenceCount > 0).length,
      needingFieldVerification: items.filter(
        (i) =>
          i.reviewStatus === 'Needs Field Verification' ||
          i.report.status === 'Field Verification Required'
      ).length,
      withAiSignals: items.filter((i) => i.hasAiSignal).length,
    },
  };
}

export interface FieldVerificationQueueItem {
  report: StaffDemoReport;
  assignedStaff: string | null;
  lastUpdatedAt: string;
  latestOutcome: FieldVerificationOutcome | null;
  timelineCount: number;
}

export interface FieldVerificationQueuePayload {
  isDemoData: true;
  roleScopeLabel: string;
  items: FieldVerificationQueueItem[];
  summary: {
    totalCases: number;
    pendingVisit: number;
    verified: number;
    unableOrMoreInfo: number;
  };
}

export function getFieldVerificationQueueForRole(
  role: StaffRole
): FieldVerificationQueuePayload {
  const { reports, scopeLabel } = filterReportsForRole(role);
  const caseUpdates = readAllDemoCaseUpdates();
  const evidenceReviews = readAllDemoEvidenceReviews();

  const queueReports = reports.filter((r) => {
    const hasCaseHistory = Boolean(caseUpdates[r.id]?.timeline?.length);
    const evOutcome = evidenceReviews[r.id]?.outcome || r.evidenceReviewStatus;
    return (
      r.status === 'Field Verification Required' ||
      evOutcome === 'Needs Field Verification' ||
      hasCaseHistory
    );
  });

  const items: FieldVerificationQueueItem[] = queueReports.map((report) => {
    const up = caseUpdates[report.id];
    return {
      report,
      assignedStaff: up?.assignedStaff || null,
      lastUpdatedAt: up?.lastUpdatedAt || report.submittedAtDisplay,
      latestOutcome: up?.latestOutcome || null,
      timelineCount: up?.timeline?.length || 0,
    };
  });

  return {
    isDemoData: true,
    roleScopeLabel: scopeLabel,
    items,
    summary: {
      totalCases: items.length,
      pendingVisit: items.filter(
        (i) => i.report.status === 'Field Verification Required'
      ).length,
      verified: items.filter(
        (i) =>
          i.latestOutcome === 'Verified' || i.report.status === 'Verified'
      ).length,
      unableOrMoreInfo: items.filter(
        (i) =>
          i.latestOutcome === 'Unable to verify' ||
          i.latestOutcome === 'More information needed'
      ).length,
    },
  };
}

export function saveDemoFieldVerificationUpdate(
  reportId: string,
  input: {
    outcome: FieldVerificationOutcome;
    newStatus: StaffReportStatus;
    note: string;
    visitDateTime?: string;
    visitLocationNote?: string;
    followUpRecommendation?: string;
  },
  session: StaffSession
): { ok: true; state: StaffDemoCaseUpdateState } | { ok: false; error: string } {
  const trimmedNote = input.note.trim();
  if (!trimmedNote) {
    return {
      ok: false,
      error: 'A staff note is required to record a field verification update.',
    };
  }

  const currentReport = getDemoReportById(reportId);
  if (!currentReport) {
    return { ok: false, error: 'Report not found.' };
  }

  const allUpdates = readAllDemoCaseUpdates();
  const existing = allUpdates[reportId];
  const previousStatus = existing?.status || currentReport.status;
  const nowIso = new Date().toISOString();

  const entry: StaffDemoCaseTimelineEntry = {
    id: `fv-${Date.now()}`,
    isDemoRecord: true,
    previousStatus,
    newStatus: input.newStatus,
    outcome: input.outcome,
    note: trimmedNote,
    visitDateTime: input.visitDateTime?.trim() || undefined,
    visitLocationNote: input.visitLocationNote?.trim() || undefined,
    followUpRecommendation: input.followUpRecommendation?.trim() || undefined,
    actorName: session.displayName,
    actorId: session.staffId,
    actorRole: session.role,
    timestamp: nowIso,
  };

  const nextState: StaffDemoCaseUpdateState = {
    status: input.newStatus,
    statusTone: statusToTone(input.newStatus),
    assignedStaff: `${session.displayName} (${session.staffId})`,
    lastUpdatedAt: nowIso.slice(0, 16).replace('T', ' '),
    latestOutcome: input.outcome,
    timeline: [entry, ...(existing?.timeline || [])],
  };

  try {
    allUpdates[reportId] = nextState;
    localStorage.setItem(DEMO_CASE_UPDATES_KEY, JSON.stringify(allUpdates));
  } catch {
    // Ignore storage errors
  }

  return { ok: true, state: nextState };
}

const DEMO_DAMAGE_ASSESSMENTS_KEY = 'odc_demo_staff_damage_assessments';

function readAllDemoDamageAssessments(): Record<
  string,
  StaffDemoDamageAssessmentRecord
> {
  try {
    const raw = localStorage.getItem(DEMO_DAMAGE_ASSESSMENTS_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, StaffDemoDamageAssessmentRecord>;
  } catch {
    return {};
  }
}

export function getDemoDamageAssessment(
  reportId: string
): StaffDemoDamageAssessmentRecord | null {
  const map = readAllDemoDamageAssessments();
  return map[reportId] || null;
}

export interface DamageAssessmentQueueItem {
  report: StaffDemoReport;
  damageCategory: string;
  evidenceCount: number;
  fieldVerificationStatus: string;
  assessment: StaffDemoDamageAssessmentRecord | null;
}

export interface DamageAssessmentQueuePayload {
  isDemoData: true;
  roleScopeLabel: string;
  items: DamageAssessmentQueueItem[];
  summary: {
    totalDamageCases: number;
    pendingOrUnderReview: number;
    needsFieldVerification: number;
    assessedDemo: number;
  };
}

export function getDamageAssessmentQueueForRole(
  role: StaffRole
): DamageAssessmentQueuePayload {
  const { reports, scopeLabel } = filterReportsForRole(role);
  const caseUpdates = readAllDemoCaseUpdates();
  const evidenceReviews = readAllDemoEvidenceReviews();
  const assessments = readAllDemoDamageAssessments();

  const damageReports = reports.filter((r) => r.category === 'Personal Damage');

  const items: DamageAssessmentQueueItem[] = damageReports.map((report) => {
    const assessment = assessments[report.id] || null;
    const caseUp = caseUpdates[report.id];
    const evRev = evidenceReviews[report.id];
    const metaCount = report.evidenceMeta?.length || 0;
    const evidenceCount = metaCount > 0 ? metaCount : report.hasEvidencePhoto ? 1 : 0;

    let fieldVerificationStatus = 'Not required';
    if (caseUp?.latestOutcome) {
      fieldVerificationStatus = `${caseUp.latestOutcome} (Demo)`;
    } else if (
      report.status === 'Field Verification Required' ||
      evRev?.outcome === 'Needs Field Verification' ||
      assessment?.fieldVerificationNeeded
    ) {
      fieldVerificationStatus = 'Field Verification Required';
    } else if (report.status === 'Verified') {
      fieldVerificationStatus = 'Verified';
    }

    return {
      report,
      damageCategory:
        assessment?.damageCategory ||
        report.damageSubCategory ||
        'Personal Damage',
      evidenceCount,
      fieldVerificationStatus,
      assessment,
    };
  });

  return {
    isDemoData: true,
    roleScopeLabel: scopeLabel,
    items,
    summary: {
      totalDamageCases: items.length,
      pendingOrUnderReview: items.filter(
        (i) =>
          i.report.status === 'Pending Review' ||
          i.report.status === 'Under Review' ||
          i.report.status === 'Submitted'
      ).length,
      needsFieldVerification: items.filter(
        (i) => i.fieldVerificationStatus === 'Field Verification Required'
      ).length,
      assessedDemo: items.filter((i) => Boolean(i.assessment)).length,
    },
  };
}

export function saveDemoDamageAssessment(
  reportId: string,
  input: {
    damageCategory: string;
    observedCondition: DamageObservedCondition;
    assessmentNote: string;
    fieldVerificationNeeded: boolean;
    updatedStatus: StaffReportStatus;
    followUpRecommendation?: string;
  },
  session: StaffSession
):
  | { ok: true; record: StaffDemoDamageAssessmentRecord }
  | { ok: false; error: string } {
  const trimmedNote = input.assessmentNote.trim();
  if (!trimmedNote) {
    return {
      ok: false,
      error: 'An assessment note is required before saving a demo damage assessment.',
    };
  }

  const currentReport = getDemoReportById(reportId);
  if (!currentReport) {
    return { ok: false, error: 'Damage report not found.' };
  }

  const finalStatus: StaffReportStatus = input.fieldVerificationNeeded
    ? 'Field Verification Required'
    : input.updatedStatus;

  const nowIso = new Date().toISOString();
  const record: StaffDemoDamageAssessmentRecord = {
    id: `dmg-${Date.now()}`,
    isDemoStaffEntry: true,
    damageCategory: input.damageCategory.trim() || 'Personal Damage',
    observedCondition: input.observedCondition,
    assessmentNote: trimmedNote,
    fieldVerificationNeeded: input.fieldVerificationNeeded,
    updatedStatus: finalStatus,
    followUpRecommendation: input.followUpRecommendation?.trim() || undefined,
    reviewerName: session.displayName,
    reviewerId: session.staffId,
    reviewerRole: session.role,
    timestamp: nowIso,
  };

  try {
    const allAssessments = readAllDemoDamageAssessments();
    allAssessments[reportId] = record;
    localStorage.setItem(
      DEMO_DAMAGE_ASSESSMENTS_KEY,
      JSON.stringify(allAssessments)
    );

    // Sync status into shared case updates so Reports Monitoring, Evidence Review & Field Verification stay consistent
    const allUpdates = readAllDemoCaseUpdates();
    const existing = allUpdates[reportId];
    const previousStatus = existing?.status || currentReport.status;
    const timelineEntry: StaffDemoCaseTimelineEntry = {
      id: `dmg-tl-${Date.now()}`,
      isDemoRecord: true,
      previousStatus,
      newStatus: finalStatus,
      outcome: input.fieldVerificationNeeded
        ? 'More information needed'
        : finalStatus === 'Verified'
          ? 'Verified'
          : 'More information needed',
      note: `Damage Assessment (${input.observedCondition}): ${trimmedNote}`,
      followUpRecommendation: record.followUpRecommendation,
      actorName: session.displayName,
      actorId: session.staffId,
      actorRole: session.role,
      timestamp: nowIso,
    };

    allUpdates[reportId] = {
      status: finalStatus,
      statusTone: statusToTone(finalStatus),
      assignedStaff: existing?.assignedStaff || `${session.displayName} (${session.staffId})`,
      lastUpdatedAt: nowIso.slice(0, 16).replace('T', ' '),
      latestOutcome: existing?.latestOutcome,
      timeline: [timelineEntry, ...(existing?.timeline || [])],
    };
    localStorage.setItem(DEMO_CASE_UPDATES_KEY, JSON.stringify(allUpdates));
  } catch {
    // Ignore storage errors
  }

  return { ok: true, record };
}

export function maskPersonName(fullName?: string, fallbackRef?: string): string {
  const clean = (fullName || '').trim();
  if (!clean) {
    return fallbackRef ? `Case ${fallbackRef}` : 'Masked Identifier';
  }
  const parts = clean.split(/\s+/).filter(Boolean);
  return parts
    .map((p) => (p.length <= 1 ? `${p}*` : `${p[0]}${'*'.repeat(Math.min(3, p.length - 1))}`))
    .join(' ');
}

export interface MissingPersonQueueItem {
  report: StaffDemoReport;
  maskedIdentifier: string;
  assignedStaff: string | null;
  lastUpdatedAt: string;
}

export interface MissingPersonQueuePayload {
  isDemoData: true;
  roleScopeLabel: string;
  items: MissingPersonQueueItem[];
  summary: {
    totalCases: number;
    activeCases: number;
    underReviewOrAction: number;
    resolvedCases: number;
  };
}

export function getMissingPersonsQueueForRole(
  role: StaffRole
): MissingPersonQueuePayload {
  const { reports, scopeLabel } = filterReportsForRole(role);
  const caseUpdates = readAllDemoCaseUpdates();
  const mpReports = reports.filter((r) => r.category === 'Missing Persons');

  const items: MissingPersonQueueItem[] = mpReports.map((report) => {
    const up = caseUpdates[report.id];
    return {
      report,
      maskedIdentifier: maskPersonName(
        report.missingPersonInfo?.personName,
        report.referenceId
      ),
      assignedStaff: up?.assignedStaff || null,
      lastUpdatedAt: up?.lastUpdatedAt || report.submittedAtDisplay,
    };
  });

  return {
    isDemoData: true,
    roleScopeLabel: scopeLabel,
    items,
    summary: {
      totalCases: items.length,
      activeCases: items.filter((i) => i.report.status !== 'Resolved').length,
      underReviewOrAction: items.filter(
        (i) =>
          i.report.status === 'Under Review' ||
          i.report.status === 'Action Taken' ||
          i.report.status === 'Pending Review'
      ).length,
      resolvedCases: items.filter((i) => i.report.status === 'Resolved').length,
    },
  };
}

export function saveDemoMissingPersonUpdate(
  reportId: string,
  input: {
    newStatus: StaffReportStatus;
    note: string;
  },
  session: StaffSession
): { ok: true; state: StaffDemoCaseUpdateState } | { ok: false; error: string } {
  const trimmedNote = input.note.trim();
  if (!trimmedNote) {
    return {
      ok: false,
      error: 'A case note is required before saving a status update.',
    };
  }

  const currentReport = getDemoReportById(reportId);
  if (!currentReport || currentReport.category !== 'Missing Persons') {
    return { ok: false, error: 'Missing person case not found.' };
  }

  const allUpdates = readAllDemoCaseUpdates();
  const existing = allUpdates[reportId];
  const previousStatus = existing?.status || currentReport.status;
  const nowIso = new Date().toISOString();

  const timelineEntry: StaffDemoCaseTimelineEntry = {
    id: `mp-${Date.now()}`,
    isDemoRecord: true,
    previousStatus,
    newStatus: input.newStatus,
    outcome: input.newStatus === 'Verified' ? 'Verified' : 'More information needed',
    note: trimmedNote,
    actorName: session.displayName,
    actorId: session.staffId,
    actorRole: session.role,
    timestamp: nowIso,
  };

  const nextState: StaffDemoCaseUpdateState = {
    status: input.newStatus,
    statusTone: statusToTone(input.newStatus),
    assignedStaff: `${session.displayName} (${session.staffId})`,
    lastUpdatedAt: nowIso.slice(0, 16).replace('T', ' '),
    latestOutcome: existing?.latestOutcome,
    timeline: [timelineEntry, ...(existing?.timeline || [])],
  };

  try {
    allUpdates[reportId] = nextState;
    localStorage.setItem(DEMO_CASE_UPDATES_KEY, JSON.stringify(allUpdates));
  } catch {
    // Ignore storage errors
  }

  return { ok: true, state: nextState };
}

export interface StaffAnalyticsFilters {
  dateFrom?: string;
  dateTo?: string;
  category?: string;
  status?: string;
  priority?: string;
  district?: string;
}

export interface StaffAnalyticsBreakdownItem {
  label: string;
  count: number;
  percentage: number;
  tone: StaffStatusTone;
}

export interface StaffAnalyticsPayload {
  isDemoData: true;
  roleScopeLabel: string;
  totalScopedCount: number;
  filteredCount: number;
  availableDistricts: string[];
  availableCategories: StaffReportCategory[];
  summary: {
    totalReports: number;
    needingReview: number;
    fieldVerificationRequired: number;
    resolvedCount: number;
  };
  categories: StaffCategoryBreakdownItem[];
  dailyActivity: StaffDailyActivityPoint[];
  byStatus: StaffAnalyticsBreakdownItem[];
  byPriority: StaffAnalyticsBreakdownItem[];
  byDistrict: Array<{ district: string; count: number; percentage: number }>;
  isLimitedDataset: boolean;
}

export function getAnalyticsDataForRole(
  role: StaffRole,
  filters: StaffAnalyticsFilters = {}
): StaffAnalyticsPayload {
  const { reports: scopedReports, scopeLabel } = filterReportsForRole(role);

  const availableDistricts = Array.from(
    new Set(scopedReports.map((r) => r.district).filter((d): d is string => Boolean(d)))
  ).sort();

  const availableCategories = Array.from(
    new Set(scopedReports.map((r) => r.category))
  );

  const filtered = scopedReports.filter((r) => {
    if (filters.dateFrom && r.submittedDate < filters.dateFrom) return false;
    if (filters.dateTo && r.submittedDate > filters.dateTo) return false;
    if (filters.category && filters.category !== 'all' && r.category !== filters.category) {
      return false;
    }
    if (filters.status && filters.status !== 'all' && r.status !== filters.status) {
      return false;
    }
    if (filters.priority && filters.priority !== 'all' && r.priority !== filters.priority) {
      return false;
    }
    if (filters.district && filters.district !== 'all' && r.district !== filters.district) {
      return false;
    }
    return true;
  });

  const safeTotal = filtered.length || 1;

  const statusDefs: Array<{ label: StaffReportStatus; tone: StaffStatusTone }> = [
    { label: 'Submitted', tone: 'neutral' },
    { label: 'Pending Review', tone: 'pending' },
    { label: 'Under Review', tone: 'pending' },
    { label: 'Field Verification Required', tone: 'priority' },
    { label: 'Verified', tone: 'verified' },
    { label: 'Action Taken', tone: 'urgent' },
    { label: 'Resolved', tone: 'resolved' },
  ];

  const byStatus = statusDefs.map((def) => {
    const count = filtered.filter((r) => r.status === def.label).length;
    return {
      label: def.label,
      count,
      percentage: filtered.length ? Math.round((count / safeTotal) * 100) : 0,
      tone: def.tone,
    };
  });

  const priorityDefs: Array<{ label: StaffReportPriority; tone: StaffStatusTone }> = [
    { label: 'Critical', tone: 'urgent' },
    { label: 'High', tone: 'priority' },
    { label: 'Medium', tone: 'pending' },
    { label: 'Low', tone: 'neutral' },
  ];

  const byPriority = priorityDefs.map((def) => {
    const count = filtered.filter((r) => r.priority === def.label).length;
    return {
      label: def.label,
      count,
      percentage: filtered.length ? Math.round((count / safeTotal) * 100) : 0,
      tone: def.tone,
    };
  });

  const districtMap = new Map<string, number>();
  for (const r of filtered) {
    const d = r.district || 'Not provided';
    districtMap.set(d, (districtMap.get(d) || 0) + 1);
  }
  const byDistrict = Array.from(districtMap.entries())
    .map(([district, count]) => ({
      district,
      count,
      percentage: filtered.length ? Math.round((count / safeTotal) * 100) : 0,
    }))
    .sort((a, b) => b.count - a.count);

  const filteredDates = Array.from(new Set(filtered.map((r) => r.submittedDate))).sort();
  const dailyActivity: StaffDailyActivityPoint[] = filteredDates.map((date) => {
    const dayReports = filtered.filter((r) => r.submittedDate === date);
    const [, month, day] = date.split('-');
    return {
      date,
      label: `${day}/${month}`,
      total: dayReports.length,
      emergency: dayReports.filter((r) => r.category === 'Emergency').length,
      damage: dayReports.filter((r) => r.category === 'Personal Damage').length,
      missing: dayReports.filter((r) => r.category === 'Missing Persons').length,
    };
  });

  return {
    isDemoData: true,
    roleScopeLabel: scopeLabel,
    totalScopedCount: scopedReports.length,
    filteredCount: filtered.length,
    availableDistricts,
    availableCategories,
    summary: {
      totalReports: filtered.length,
      needingReview: filtered.filter(
        (r) =>
          r.status === 'Submitted' ||
          r.status === 'Pending Review' ||
          r.status === 'Under Review'
      ).length,
      fieldVerificationRequired: filtered.filter(
        (r) => r.status === 'Field Verification Required'
      ).length,
      resolvedCount: filtered.filter((r) => r.status === 'Resolved').length,
    },
    categories: buildCategoryBreakdown(filtered),
    dailyActivity,
    byStatus,
    byPriority,
    byDistrict,
    isLimitedDataset: filtered.length < 5 || filteredDates.length < 2,
  };
}
