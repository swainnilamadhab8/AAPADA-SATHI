export type StaffPriorityLevel = 'critical' | 'high' | 'medium' | 'normal';

export type StaffRoutePath =
  | '/demo-staff'
  | '/demo-staff/priority-queue'
  | '/demo-staff/reports'
  | '/demo-staff/reports/:id'
  | '/demo-staff/evidence'
  | '/demo-staff/evidence/:id'
  | '/demo-staff/damage'
  | '/demo-staff/damage/:id'
  | '/demo-staff/missing-persons'
  | '/demo-staff/missing-persons/:id'
  | '/demo-staff/shelter-complaints'
  | '/demo-staff/map'
  | '/demo-staff/clusters'
  | '/demo-staff/clusters/:id'
  | '/demo-staff/history'
  | '/demo-staff/field-verification'
  | '/demo-staff/field-verification/:id'
  | '/demo-staff/analytics'
  | '/demo-staff/login';

export type StaffRole =
  | 'Administrator'
  | 'Operations Officer';

export interface StaffSession {
  staffId: string;
  displayName: string;
  role: StaffRole;
  unit: string;
  initials: string;
  loginTimestamp: string;
  expiresAt: number;
}

export type StaffStatusTone =
  | 'urgent'
  | 'priority'
  | 'pending'
  | 'verified'
  | 'resolved'
  | 'neutral';

export type StaffReportCategory =
  | 'Emergency'
  | 'Personal Damage'
  | 'Missing Persons';

export type StaffReportStatus =
  | 'Submitted'
  | 'Pending Review'
  | 'Under Review'
  | 'Field Verification Required'
  | 'Verified'
  | 'Action Taken'
  | 'Resolved';

export type StaffReportPriority = 'Critical' | 'High' | 'Medium' | 'Low';

export type EvidenceReviewStatus =
  | 'Awaiting Review'
  | 'Needs Field Verification'
  | 'Evidence Appears Relevant'
  | 'More Information Needed';

export interface StaffDemoEvidenceMeta {
  fileName: string;
  fileType: string;
  sizeLabel: string;
  capturedAt?: string;
  gpsMetadata?: string;
  imageQualitySignal?: string;
  locationSignal?: string;
  duplicateSignal?: string;
}

export interface StaffDemoAiSignal {
  label: 'Demo signal — not an actual AI analysis';
  note: string;
}

export interface StaffDemoEvidenceReviewRecord {
  outcome: Exclude<EvidenceReviewStatus, 'Awaiting Review'>;
  note: string;
  reviewerName: string;
  reviewerId: string;
  reviewerRole: StaffRole;
  timestamp: string;
}

export type FieldVerificationOutcome =
  | 'Verified'
  | 'Unable to verify'
  | 'More information needed';

export interface StaffDemoCaseTimelineEntry {
  id: string;
  isDemoRecord: true;
  previousStatus: StaffReportStatus;
  newStatus: StaffReportStatus;
  outcome: FieldVerificationOutcome;
  note: string;
  visitDateTime?: string;
  visitLocationNote?: string;
  followUpRecommendation?: string;
  actorName: string;
  actorId: string;
  actorRole: StaffRole;
  timestamp: string;
}

export interface StaffDemoCaseUpdateState {
  status: StaffReportStatus;
  statusTone: StaffStatusTone;
  assignedStaff?: string;
  lastUpdatedAt: string;
  latestOutcome?: FieldVerificationOutcome;
  timeline: StaffDemoCaseTimelineEntry[];
}

export type DamageObservedCondition =
  | 'Minor'
  | 'Moderate'
  | 'Severe'
  | 'Unable to assess';

export interface StaffDemoDamageAssessmentRecord {
  id: string;
  isDemoStaffEntry: true;
  damageCategory: string;
  observedCondition: DamageObservedCondition;
  assessmentNote: string;
  fieldVerificationNeeded: boolean;
  updatedStatus: StaffReportStatus;
  followUpRecommendation?: string;
  reviewerName: string;
  reviewerId: string;
  reviewerRole: StaffRole;
  timestamp: string;
}

export interface StaffDemoMissingPersonInfo {
  personName?: string;
  personDescription?: string;
  lastKnownLocation?: string;
  lastKnownTime?: string;
}

export interface StaffDemoReport {
  id: string;
  referenceId: string;
  title: string;
  category: StaffReportCategory;
  damageSubCategory?: string;
  missingPersonInfo?: StaffDemoMissingPersonInfo;
  submittedBy?: string;
  reporterContact?: string;
  district?: string;
  locality?: string;
  coordinatesLabel?: string;
  submittedDate: string; // YYYY-MM-DD
  submittedAtDisplay: string;
  submittedTimeLabel: string;
  status: StaffReportStatus;
  statusTone: StaffStatusTone;
  priority: StaffReportPriority;
  assignedUnit?: string;
  hasEvidencePhoto: boolean;
  evidenceMeta?: StaffDemoEvidenceMeta[];
  evidenceReviewStatus?: EvidenceReviewStatus;
  demoAiSignal?: StaffDemoAiSignal;
  summary: string;
}

export interface StaffStatMetric {
  id:
    | 'total'
    | 'pending'
    | 'emergency'
    | 'damage'
    | 'missing'
    | 'resolved';
  label: string;
  value: number;
  description: string;
  tone: StaffStatusTone;
}

export interface StaffCategoryBreakdownItem {
  category: StaffReportCategory;
  count: number;
  percentage: number;
  accentColor: string;
}

export interface StaffDailyActivityPoint {
  date: string;
  label: string;
  total: number;
  emergency: number;
  damage: number;
  missing: number;
}

export interface StaffOperationalSummaryItem {
  id: string;
  label: string;
  count: number;
  tone: StaffStatusTone;
}

export interface StaffNotificationItem {
  id: string;
  title: string;
  time: string;
  tone: StaffStatusTone;
}

export interface StaffProfile {
  name: string;
  badgeId: string;
  role: string;
  unit: string;
  initials: string;
}
