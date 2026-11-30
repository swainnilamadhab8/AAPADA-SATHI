import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowLeftRight,
  Camera,
  CheckCircle2,
  Clock,
  Layers,
  MapPin,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useStaffAuth } from '../auth/StaffAuthContext';
import { BackendErrorCard, BackendLoadingCard } from '../components/BackendStateView';
import { PriorityBadge } from '../components/PriorityBadge';
import { PriorityOverrideModal } from '../components/PriorityOverrideModal';
import { StaffEvidenceImage } from '../components/StaffEvidenceImage';
import { StaffLayout } from '../layouts/StaffLayout';
import {
  analyzeStaffReportPriority,
  assignStaffReport,
  confirmStaffReportPriority,
  fetchEligibleStaff,
  fetchLiveStaffReportById,
  formatBackendCategory,
  formatBackendStatus,
  formatOwnershipStatus,
  getLiveStaffEvidenceImageUrl,
  submitLiveWorkflowUpdate,
  submitStaffCaseAction,
  type BackendStaffReportDetail,
  type EligibleStaffMember,
} from '../services/staffBackendService';

const WORKFLOW_STEPS = [
  { key: 'submitted', label: 'Submitted' },
  { key: 'under_review', label: 'Under Review' },
  { key: 'verified', label: 'Verified' },
  { key: 'in_progress', label: 'In Progress' },
  { key: 'resolved', label: 'Resolved' },
];

function getStepIndex(status: string): number {
  const s = String(status || '').toLowerCase();
  if (s === 'resolved' || s === 'closed') return 4;
  if (s === 'in_progress' || s === 'action_taken') return 3;
  if (s === 'verified') return 2;
  if (s === 'under_review' || s === 'field_verification_required' || s === 'info_required') return 1;
  return 0;
}

export function ReportDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { session } = useStaffAuth();
  const isGuestOfficer = session?.role === 'Operations Officer';

  const [report, setReport] = useState<BackendStaffReportDetail | null>(null);
  const [eligibleStaff, setEligibleStaff] = useState<EligibleStaffMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorState, setErrorState] = useState<{ status: number; error: string } | null>(null);

  const [note, setNote] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [actionMsg, setActionMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [showPriorityModal, setShowPriorityModal] = useState(false);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [assignTargetId, setAssignTargetId] = useState('');
  const [assignReason, setAssignReason] = useState('');

  const [showInfoModal, setShowInfoModal] = useState(false);
  const [infoRequestText, setInfoRequestText] = useState('');

  const [showEscalateModal, setShowEscalateModal] = useState(false);
  const [escalateReason, setEscalateReason] = useState('');
  const [escalateNote, setEscalateNote] = useState('');

  const [showResolveModal, setShowResolveModal] = useState(false);
  const [resolveOutcome, setResolveOutcome] = useState<'resolve' | 'refer'>('resolve');
  const [resolutionDesc, setResolutionDesc] = useState('');
  const [actionTaken, setActionTaken] = useState('');
  const [referredAuthority, setReferredAuthority] = useState('');

  const [showTransferModal, setShowTransferModal] = useState(false);
  const [transferTargetId, setTransferTargetId] = useState('');
  const [transferReason, setTransferReason] = useState('');

  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  const loadDetail = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setErrorState(null);
    const [res, staffRes] = await Promise.all([
      fetchLiveStaffReportById(id),
      fetchEligibleStaff(),
    ]);
    setLoading(false);
    if (!res.ok) {
      setErrorState({ status: res.status, error: res.error });
      return;
    }
    setReport(res.report);
    if (staffRes.ok) {
      setEligibleStaff(staffRes.staff);
      const defaultAssign =
        staffRes.staff.find((s) => s.staffId === session?.staffId) || staffRes.staff[0];
      if (defaultAssign) setAssignTargetId(defaultAssign.staffId);
      const otherStaff = staffRes.staff.find((s) => s.staffId !== session?.staffId);
      if (otherStaff) setTransferTargetId(otherStaff.staffId);
    }
  }, [id, session?.staffId]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  const runCaseAction = async (
    payload: Parameters<typeof submitStaffCaseAction>[1],
    successText: string
  ) => {
    if (!report || actionBusy) return;
    setActionBusy(true);
    setActionMsg(null);
    const res = await submitStaffCaseAction(report.id, payload);
    setActionBusy(false);
    if (!res.ok) {
      setActionMsg({ type: 'err', text: res.error });
      return false;
    }
    setActionMsg({ type: 'ok', text: successText });
    setNote('');
    await loadDetail();
    return true;
  };

  const handleAssignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!report || !assignTargetId || actionBusy) return;
    setActionBusy(true);
    setActionMsg(null);
    const res = await assignStaffReport(report.id, assignTargetId, assignReason.trim());
    setActionBusy(false);
    if (!res.ok) {
      setActionMsg({ type: 'err', text: res.error });
      return;
    }
    setShowAssignModal(false);
    setAssignReason('');
    setActionMsg({ type: 'ok', text: `Case assigned to ${assignTargetId}.` });
    await loadDetail();
  };

  const handleRequestInfoSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!infoRequestText.trim()) return;
    const ok = await runCaseAction(
      { action: 'request_info', note: infoRequestText.trim() },
      'Additional information request recorded.'
    );
    if (ok) {
      setShowInfoModal(false);
      setInfoRequestText('');
    }
  };

  const handleEscalateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!escalateReason.trim()) return;
    const ok = await runCaseAction(
      {
        action: 'escalate',
        reason: escalateReason.trim(),
        note: escalateNote.trim(),
      },
      'Case escalated and logged in audit history.'
    );
    if (ok) {
      setShowEscalateModal(false);
      setEscalateReason('');
      setEscalateNote('');
    }
  };

  const handleResolveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (resolveOutcome === 'resolve') {
      const ok = await runCaseAction(
        {
          action: 'resolve',
          resolutionDescription: resolutionDesc.trim(),
          actionTaken: actionTaken.trim(),
        },
        'Case marked Resolved.'
      );
      if (ok) {
        setShowResolveModal(false);
        setResolutionDesc('');
        setActionTaken('');
      }
    } else {
      const ok = await runCaseAction(
        {
          action: 'refer',
          referredAuthority: referredAuthority.trim(),
          resolutionDescription: resolutionDesc.trim(),
        },
        'Case marked Referred to Another Authority.'
      );
      if (ok) {
        setShowResolveModal(false);
        setResolutionDesc('');
        setReferredAuthority('');
      }
    }
  };

  const handleTransferSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transferTargetId || !transferReason.trim()) return;
    const ok = await runCaseAction(
      {
        action: 'transfer',
        targetStaffId: transferTargetId,
        reason: transferReason.trim(),
      },
      `Case transferred to ${transferTargetId}.`
    );
    if (ok) {
      setShowTransferModal(false);
      setTransferReason('');
    }
  };

  const handleRejectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!report || !rejectReason.trim() || actionBusy) return;
    setActionBusy(true);
    setActionMsg(null);
    const res = await submitLiveWorkflowUpdate(report.id, {
      workflowType: 'status_update',
      status: 'rejected',
      note: rejectReason.trim(),
    });
    setActionBusy(false);
    if (!res.ok) {
      setActionMsg({ type: 'err', text: res.error });
      return;
    }
    setShowRejectModal(false);
    setRejectReason('');
    setActionMsg({ type: 'ok', text: 'Report marked Rejected.' });
    await loadDetail();
  };

  const activeStep = report ? getStepIndex(report.status) : 0;
  const isSpecialStatus =
    report?.status === 'info_required' ||
    report?.status === 'rejected' ||
    report?.status === 'referred_to_authority';

  const visibleEligibleForAssign = eligibleStaff.filter((s) => {
    if (!report) return true;
    const isUrgentEscalated = Boolean(report.escalatedToBoth || report.escalation);
    if (isGuestOfficer && !isUrgentEscalated) {
      return s.role === 'Operations Officer';
    }
    return true;
  });

  return (
    <StaffLayout pageTitle="Review Report" breadcrumb="Report Details">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back
        </button>
        {report && (
          <span className="text-xs font-mono font-bold text-slate-600">
            {report.referenceId || report.id}
          </span>
        )}
      </div>

      {loading && <BackendLoadingCard message="Loading report details..." />}

      {!loading && errorState && (
        <BackendErrorCard
          status={errorState.status}
          error={errorState.error}
          onRetry={() => void loadDetail()}
        />
      )}

      {!loading && !errorState && report && (
        <div className="space-y-5">
          {/* Header, Ownership & Workflow Progress */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <PriorityBadge priority={report.effectivePriority} />
                  <span className="rounded-full bg-blue-50 border border-blue-200 px-2.5 py-0.5 text-xs font-semibold text-blue-900">
                    {formatBackendCategory(report.category)}
                  </span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-800">
                    {formatBackendStatus(report.status)}
                  </span>
                  <span className="rounded-full bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 text-xs font-bold text-indigo-900">
                    Ownership: {formatOwnershipStatus(report.ownershipStatus)}
                  </span>
                </div>
                <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                  {report.title}
                </h1>
                <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
                    {report.locationLabel || 'Odisha'}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                    {new Date(report.submittedAt).toLocaleString('en-IN')}
                  </span>
                  {report.assignment && (
                    <span className="inline-flex items-center gap-1 font-semibold text-blue-900">
                      <UserCheck className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
                      Assigned to {report.assignment.assignedStaffName} (
                      {report.assignment.assignedStaffId})
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setShowAssignModal(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-800"
                >
                  <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  Assign Case
                </button>
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={async () => {
                    if (!report || actionBusy) return;
                    setActionBusy(true);
                    setActionMsg(null);
                    const res = await confirmStaffReportPriority(report.id);
                    setActionBusy(false);
                    if (!res.ok) {
                      setActionMsg({ type: 'err', text: res.error });
                      return;
                    }
                    setActionMsg({ type: 'ok', text: 'Priority confirmed in audit history.' });
                    void loadDetail();
                  }}
                  className="rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-900 hover:bg-emerald-100 disabled:opacity-60"
                >
                  Confirm Priority
                </button>
                <button
                  type="button"
                  onClick={() => setShowPriorityModal(true)}
                  className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50"
                >
                  Change Priority
                </button>
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={async () => {
                    if (!report || actionBusy) return;
                    setActionBusy(true);
                    setActionMsg(null);
                    const res = await analyzeStaffReportPriority(report.id);
                    setActionBusy(false);
                    if (!res.ok) {
                      setActionMsg({ type: 'err', text: res.error });
                      return;
                    }
                    setReport(res.report);
                    setActionMsg({ type: 'ok', text: 'Priority re-analyzed.' });
                  }}
                  className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                >
                  Re-analyze
                </button>
              </div>
            </div>

            <div className="pt-2">
              <div className="grid grid-cols-5 gap-2">
                {WORKFLOW_STEPS.map((step, idx) => {
                  const reached = !isSpecialStatus && idx <= activeStep;
                  return (
                    <div key={step.key} className="space-y-1.5">
                      <div
                        className={`h-2 rounded-full ${reached ? 'bg-blue-600' : 'bg-slate-200'}`}
                      />
                      <p
                        className={`text-[11px] font-semibold text-center ${
                          reached ? 'text-blue-900' : 'text-slate-500'
                        }`}
                      >
                        {step.label}
                      </p>
                    </div>
                  );
                })}
              </div>
              {isSpecialStatus && (
                <div className="mt-2 rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs font-bold text-amber-900">
                  Current Status: {formatBackendStatus(report.status)}
                </div>
              )}
            </div>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Left Column: AI Explanation, Details, Evidence */}
            <div className="lg:col-span-7 space-y-5">
              <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
                <h2 className="text-base font-extrabold text-slate-900">
                  AI Priority Explanation
                </h2>
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-sm text-slate-800 flex items-start gap-2.5">
                  <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-slate-900">
                        Recommendation: {(report.aiPriority?.level || 'normal').toUpperCase()}
                      </p>
                      <span className="rounded-md bg-white border border-slate-200 px-2 py-0.5 text-[11px] font-bold text-slate-700">
                        {report.aiPriority?.sourceLabel ||
                          (report.aiPriority?.source === 'gemini'
                            ? 'AI assessment'
                            : 'Rule-based assessment')}
                      </span>
                      {typeof report.aiPriority?.confidence === 'number' && (
                        <span className="text-[11px] font-semibold text-slate-600">
                          Confidence: {Math.round(report.aiPriority.confidence * 100)}%
                        </span>
                      )}
                    </div>
                    <p>{report.aiPriority?.reason || report.aiPriority?.explanation}</p>
                    {report.staffPriorityOverride && (
                      <p className="text-xs font-semibold text-blue-900 pt-1">
                        Staff Override ({report.staffPriorityOverride.priority.toUpperCase()} by{' '}
                        {report.staffPriorityOverride.actorName}):{' '}
                        {report.staffPriorityOverride.reason}
                      </p>
                    )}
                  </div>
                </div>

                <div className="pt-1 space-y-1">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Citizen Description
                  </h3>
                  <p className="text-sm text-slate-800 leading-relaxed whitespace-pre-wrap">
                    {report.description || 'No additional description provided.'}
                  </p>
                </div>

                {report.submissionChannel === 'guest' && !report.guestContactAvailable && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950">
                    <strong>Guest Follow-up Note:</strong> Submitted in Guest Mode without return contact details. Automated citizen notification is not available for this report.
                  </div>
                )}

                {report.resolution && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-950 space-y-1">
                    <p className="font-bold">
                      Resolved by {report.resolution.resolvedByName} (
                      {new Date(report.resolution.resolvedAt).toLocaleString('en-IN')})
                    </p>
                    <p>
                      <strong>Action Taken:</strong> {report.resolution.actionTaken}
                    </p>
                    <p>{report.resolution.resolutionDescription}</p>
                  </div>
                )}

                {report.referral && (
                  <div className="rounded-xl border border-indigo-200 bg-indigo-50 p-3.5 text-xs text-indigo-950 space-y-1">
                    <p className="font-bold">
                      Referred to {report.referral.authority} by {report.referral.referredByName}
                    </p>
                    <p>{report.referral.description}</p>
                  </div>
                )}

                {report.missingPersonDetails && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4 space-y-1.5 text-xs text-rose-950">
                    <p className="font-bold flex items-center gap-1.5">
                      <ShieldAlert className="h-4 w-4 text-rose-700" aria-hidden="true" />
                      Missing-Person Details (Authorized Staff Only)
                    </p>
                    <p>
                      <strong>Name:</strong> {report.missingPersonDetails.fullName || report.fullName}
                    </p>
                    <p>
                      <strong>Reporter Contact:</strong>{' '}
                      {report.missingPersonDetails.reporterContact || 'Not provided'}
                    </p>
                  </div>
                )}

                {report.relatedCluster && (
                  <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-3.5 flex items-center justify-between gap-3">
                    <div className="text-xs text-indigo-950 space-y-0.5">
                      <p className="font-bold flex items-center gap-1.5">
                        <Layers className="h-4 w-4 text-indigo-700" aria-hidden="true" />
                        {report.relatedCluster.title}
                      </p>
                      <p>{report.relatedCluster.summary}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        navigate(
                          `/demo-staff/clusters/${encodeURIComponent(report.relatedCluster!.clusterId)}`
                        )
                      }
                      className="shrink-0 rounded-lg bg-indigo-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-800"
                    >
                      Open Cluster
                    </button>
                  </div>
                )}
              </section>

              {/* Photo Evidence */}
              <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
                <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                  <Camera className="h-4 w-4 text-blue-700" aria-hidden="true" />
                  Photo Evidence &amp; Advisory AI Check
                </h2>
                {!report.evidence || report.evidence.length === 0 ? (
                  <p className="text-sm text-slate-600">No photo uploaded with this report.</p>
                ) : (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {report.evidence.map((ev) => (
                        <div
                          key={ev.fileName}
                          className="rounded-xl border border-slate-200 overflow-hidden bg-slate-50"
                        >
                          <StaffEvidenceImage
                            src={getLiveStaffEvidenceImageUrl(report.id, ev.fileName)}
                            alt={`Evidence ${ev.fileName}`}
                            fileName={ev.fileName}
                          />
                        </div>
                      ))}
                    </div>
                    {report.evidenceVerification?.aiAnalysis && (
                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-800 space-y-1">
                        <p className="font-bold text-slate-900 flex items-center gap-1.5">
                          <CheckCircle2 className="h-4 w-4 text-blue-600" aria-hidden="true" />
                          Advisory AI Photo Check (Staff review required)
                        </p>
                        {report.evidenceVerification.aiAnalysis.visibleObjects && (
                          <p>
                            <strong>AI Observations:</strong>{' '}
                            {report.evidenceVerification.aiAnalysis.visibleObjects}
                          </p>
                        )}
                        {report.evidenceVerification.aiAnalysis.message && (
                          <p>{report.evidenceVerification.aiAnalysis.message}</p>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </section>
            </div>

            {/* Right Column: Case Action Panel + Response Timeline + Audit History */}
            <div className="lg:col-span-5 space-y-5">
              <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
                <h2 className="text-base font-extrabold text-slate-900">Case Action Panel</h2>
                <div>
                  <label htmlFor="staff-action-note" className="block text-xs font-bold text-slate-700 mb-1">
                    Optional Note
                  </label>
                  <textarea
                    id="staff-action-note"
                    rows={2}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Add action note..."
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>

                {actionMsg && (
                  <p
                    role="alert"
                    className={`rounded-xl px-3 py-2 text-xs font-semibold border ${
                      actionMsg.type === 'ok'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        : 'bg-red-50 border-red-200 text-red-900'
                    }`}
                  >
                    {actionMsg.text}
                  </p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() =>
                      void runCaseAction(
                        { action: 'accept', note: note.trim() },
                        'Case accepted and assigned to you.'
                      )
                    }
                    className="rounded-xl border border-blue-300 bg-blue-50 px-3 py-2.5 text-xs font-bold text-blue-900 hover:bg-blue-100 disabled:opacity-60"
                  >
                    Accept Case
                  </button>
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() =>
                      void runCaseAction(
                        { action: 'start_working', note: note.trim() },
                        'Case marked In Progress.'
                      )
                    }
                    className="rounded-xl bg-blue-700 px-3 py-2.5 text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-60"
                  >
                    Start Working
                  </button>
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => setShowInfoModal(true)}
                    className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2.5 text-xs font-bold text-amber-900 hover:bg-amber-100 disabled:opacity-60"
                  >
                    Request More Information
                  </button>
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => setShowEscalateModal(true)}
                    className="rounded-xl border border-red-300 bg-red-50 px-3 py-2.5 text-xs font-bold text-red-900 hover:bg-red-100 disabled:opacity-60"
                  >
                    Escalate
                  </button>
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => setShowResolveModal(true)}
                    className="rounded-xl bg-emerald-700 px-3 py-2.5 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-60"
                  >
                    Mark Resolved
                  </button>
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => setShowTransferModal(true)}
                    className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-bold text-slate-800 hover:bg-slate-50 disabled:opacity-60"
                  >
                    <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
                    Transfer Case
                  </button>
                </div>

                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() => setShowRejectModal(true)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
                >
                  Reject Report (mandatory reason)
                </button>
              </section>

              {/* Response Tracking Timeline */}
              <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
                <h2 className="text-base font-extrabold text-slate-900">
                  Response Tracking Timeline
                </h2>
                {!report.timeline || report.timeline.length === 0 ? (
                  <p className="text-xs text-slate-600">No timeline events recorded yet.</p>
                ) : (
                  <ol className="space-y-3 border-l-2 border-blue-200 pl-4 ml-1.5">
                    {report.timeline.map((item, idx) => (
                      <li key={`${item.timestamp}-${idx}`} className="relative text-xs space-y-0.5">
                        <span
                          className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full bg-blue-600 ring-2 ring-white"
                          aria-hidden="true"
                        />
                        <div className="flex items-center justify-between gap-2 font-bold text-slate-900">
                          <span>{formatBackendStatus(item.status)}</span>
                          <span className="font-normal text-slate-500">
                            {new Date(item.timestamp).toLocaleString('en-IN')}
                          </span>
                        </div>
                        <p className="text-slate-700">{item.explanation}</p>
                      </li>
                    ))}
                  </ol>
                )}
              </section>

              {/* Immutable Audit History */}
              <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
                <h2 className="text-base font-extrabold text-slate-900">Audit History</h2>
                {!report.evidenceVerification?.verificationHistory ||
                report.evidenceVerification.verificationHistory.length === 0 ? (
                  <p className="text-xs text-slate-600">No audit entries yet.</p>
                ) : (
                  <ul className="space-y-2">
                    {report.evidenceVerification.verificationHistory
                      .slice()
                      .reverse()
                      .map((entry, idx) => (
                        <li
                          key={`${entry.timestamp}-${idx}`}
                          className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs space-y-0.5"
                        >
                          <div className="flex items-center justify-between gap-2 font-bold text-slate-900">
                            <span>{entry.action}</span>
                            <span className="font-normal text-slate-500">
                              {new Date(entry.timestamp).toLocaleString('en-IN')}
                            </span>
                          </div>
                          <p className="text-slate-700">{entry.actor}</p>
                          {entry.note && <p className="text-slate-800">{entry.note}</p>}
                        </li>
                      ))}
                  </ul>
                )}
              </section>
            </div>
          </div>
        </div>
      )}

      {showPriorityModal && report && (
        <PriorityOverrideModal
          report={report}
          onClose={() => setShowPriorityModal(false)}
          onSaved={() => void loadDetail()}
        />
      )}

      {/* Assign Case Modal */}
      {showAssignModal && report && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <form onSubmit={handleAssignSubmit} className="w-full max-w-md rounded-2xl bg-white border border-slate-200 p-5 space-y-4 shadow-xl">
            <h2 className="text-base font-bold text-slate-900">Assign Case</h2>
            <div>
              <label htmlFor="assign-staff-select" className="block text-xs font-bold text-slate-700 mb-1">
                Eligible Staff Member
              </label>
              <select
                id="assign-staff-select"
                value={assignTargetId}
                onChange={(e) => setAssignTargetId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                {visibleEligibleForAssign.map((s) => (
                  <option key={s.staffId} value={s.staffId}>
                    {s.name} ({s.staffId})
                  </option>
                ))}
              </select>
            </div>
            <textarea
              rows={2}
              value={assignReason}
              onChange={(e) => setAssignReason(e.target.value)}
              placeholder="Assignment reason (optional)..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowAssignModal(false)} className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold">
                Cancel
              </button>
              <button type="submit" disabled={actionBusy} className="rounded-xl bg-blue-700 px-4 py-2 text-xs font-bold text-white">
                Confirm Assign
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Request More Information Modal */}
      {showInfoModal && report && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <form onSubmit={handleRequestInfoSubmit} className="w-full max-w-md rounded-2xl bg-white border border-slate-200 p-5 space-y-4 shadow-xl">
            <h2 className="text-base font-bold text-slate-900">Request More Information</h2>
            <p className="text-xs text-slate-600">
              {report.submissionChannel === 'personal'
                ? 'This request will appear on the citizen’s report tracking page so they can respond.'
                : 'Guest submission: request is logged for staff follow-up where contact details exist.'}
            </p>
            <textarea
              rows={3}
              required
              value={infoRequestText}
              onChange={(e) => setInfoRequestText(e.target.value)}
              placeholder="Specify what details or clearer photo are needed..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowInfoModal(false)} className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold">
                Cancel
              </button>
              <button type="submit" disabled={actionBusy} className="rounded-xl bg-amber-700 px-4 py-2 text-xs font-bold text-white">
                Send Request
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Escalate Modal */}
      {showEscalateModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <form onSubmit={handleEscalateSubmit} className="w-full max-w-md rounded-2xl bg-white border border-slate-200 p-5 space-y-4 shadow-xl">
            <h2 className="text-base font-bold text-slate-900">Escalate Case</h2>
            <select
              required
              aria-label="Escalation reason"
              value={escalateReason}
              onChange={(e) => setEscalateReason(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="">Select escalation reason...</option>
              <option value="Immediate life-safety risk">Immediate life-safety risk</option>
              <option value="Requires supervisor / inter-department authority">
                Requires supervisor / inter-department authority
              </option>
              <option value="Multiple repeated reports in same area">
                Multiple repeated reports in same area
              </option>
            </select>
            <textarea
              rows={2}
              value={escalateNote}
              onChange={(e) => setEscalateNote(e.target.value)}
              placeholder="Internal escalation note..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowEscalateModal(false)} className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold">
                Cancel
              </button>
              <button type="submit" disabled={actionBusy} className="rounded-xl bg-red-700 px-4 py-2 text-xs font-bold text-white">
                Confirm Escalation
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Mark Resolved / Refer to Another Authority Modal */}
      {showResolveModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <form onSubmit={handleResolveSubmit} className="w-full max-w-md rounded-2xl bg-white border border-slate-200 p-5 space-y-4 shadow-xl">
            <h2 className="text-base font-bold text-slate-900">Complete or Refer Case</h2>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setResolveOutcome('resolve')}
                className={`rounded-xl border px-3 py-2 text-xs font-bold ${
                  resolveOutcome === 'resolve'
                    ? 'bg-emerald-700 text-white border-emerald-700'
                    : 'bg-slate-50 text-slate-700 border-slate-200'
                }`}
              >
                Mark Resolved
              </button>
              <button
                type="button"
                onClick={() => setResolveOutcome('refer')}
                className={`rounded-xl border px-3 py-2 text-xs font-bold ${
                  resolveOutcome === 'refer'
                    ? 'bg-indigo-700 text-white border-indigo-700'
                    : 'bg-slate-50 text-slate-700 border-slate-200'
                }`}
              >
                Refer to Authority
              </button>
            </div>

            {resolveOutcome === 'resolve' ? (
              <input
                type="text"
                required
                value={actionTaken}
                onChange={(e) => setActionTaken(e.target.value)}
                placeholder="Action taken (required)..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            ) : (
              <input
                type="text"
                required
                value={referredAuthority}
                onChange={(e) => setReferredAuthority(e.target.value)}
                placeholder="Authority / Department referred to (required)..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            )}

            <textarea
              rows={3}
              required
              value={resolutionDesc}
              onChange={(e) => setResolutionDesc(e.target.value)}
              placeholder={
                resolveOutcome === 'resolve'
                  ? 'Resolution description (required)...'
                  : 'Explain why this was referred (required)...'
              }
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowResolveModal(false)} className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold">
                Cancel
              </button>
              <button type="submit" disabled={actionBusy} className="rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white">
                {resolveOutcome === 'resolve' ? 'Save Resolution' : 'Save Referral'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Transfer Case Modal */}
      {showTransferModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <form onSubmit={handleTransferSubmit} className="w-full max-w-md rounded-2xl bg-white border border-slate-200 p-5 space-y-4 shadow-xl">
            <h2 className="text-base font-bold text-slate-900">Transfer Case</h2>
            <select
              aria-label="Target staff member"
              value={transferTargetId}
              onChange={(e) => setTransferTargetId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              {eligibleStaff.map((s) => (
                <option key={s.staffId} value={s.staffId}>
                  {s.name} ({s.staffId})
                </option>
              ))}
            </select>
            <textarea
              rows={3}
              required
              value={transferReason}
              onChange={(e) => setTransferReason(e.target.value)}
              placeholder="Mandatory reason for transferring this case..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowTransferModal(false)} className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold">
                Cancel
              </button>
              <button type="submit" disabled={actionBusy} className="rounded-xl bg-blue-700 px-4 py-2 text-xs font-bold text-white">
                Confirm Transfer
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Reject Modal */}
      {showRejectModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <form onSubmit={handleRejectSubmit} className="w-full max-w-md rounded-2xl bg-white border border-slate-200 p-5 space-y-4 shadow-xl">
            <h2 className="text-base font-bold text-slate-900">Reject Report</h2>
            <textarea
              rows={3}
              required
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Mandatory rejection reason..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowRejectModal(false)} className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold">
                Cancel
              </button>
              <button type="submit" disabled={actionBusy} className="rounded-xl bg-red-700 px-4 py-2 text-xs font-bold text-white">
                Confirm Reject
              </button>
            </div>
          </form>
        </div>
      )}
    </StaffLayout>
  );
}
