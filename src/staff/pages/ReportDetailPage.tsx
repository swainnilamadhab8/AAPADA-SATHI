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
  confirmStaffReportPriority,
  fetchLiveStaffReportById,
  formatBackendCategory,
  formatBackendStatus,
  getLiveStaffEvidenceImageUrl,
  handoverStaffReport,
  submitLiveWorkflowUpdate,
  type BackendStaffReportDetail,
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
  if (s === 'resolved') return 4;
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
  const [loading, setLoading] = useState(true);
  const [errorState, setErrorState] = useState<{ status: number; error: string } | null>(null);

  const [note, setNote] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [actionMsg, setActionMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [showPriorityModal, setShowPriorityModal] = useState(false);
  const [showHandoverModal, setShowHandoverModal] = useState(false);
  const [handoverReason, setHandoverReason] = useState('');
  const [handoverEscalate, setHandoverEscalate] = useState(false);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  const loadDetail = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setErrorState(null);
    const res = await fetchLiveStaffReportById(id);
    setLoading(false);
    if (!res.ok) {
      setErrorState({ status: res.status, error: res.error });
      return;
    }
    setReport(res.report);
  }, [id]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  const handleStatusAction = async (
    nextStatus:
      | 'under_review'
      | 'verified'
      | 'info_required'
      | 'in_progress'
      | 'resolved'
      | 'rejected',
    defaultNote: string,
    customNote?: string
  ) => {
    if (!report || actionBusy) return;

    if (nextStatus === 'verified') {
      const hasPhoto = Array.isArray(report.evidence) && report.evidence.length > 0;
      const aiMismatch = report.evidenceVerification?.aiAnalysis?.relevant === false;
      if ((!hasPhoto || aiMismatch) && !note.trim()) {
        setActionMsg({
          type: 'err',
          text: 'Evidence is missing or flagged by AI. Enter a verification note explaining how you confirmed this report before marking Verified.',
        });
        return;
      }
    }

    const finalNote = (customNote ?? note).trim() || defaultNote;
    setActionBusy(true);
    setActionMsg(null);
    const res = await submitLiveWorkflowUpdate(report.id, {
      workflowType: 'status_update',
      status: nextStatus,
      note: finalNote,
    });
    setActionBusy(false);
    if (!res.ok) {
      setActionMsg({ type: 'err', text: res.error });
      return;
    }
    setReport(res.report);
    setNote('');
    setActionMsg({
      type: 'ok',
      text: `Report updated to ${formatBackendStatus(nextStatus)}.`,
    });
  };

  const handleHandoverSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!report || !handoverReason.trim()) return;
    setActionBusy(true);
    setActionMsg(null);
    const targetRole = isGuestOfficer ? 'Administrator' : 'Operations Officer';
    const res = await handoverStaffReport(report.id, {
      targetRole,
      reason: handoverReason.trim(),
      escalateToBoth: handoverEscalate,
    });
    setActionBusy(false);
    if (!res.ok) {
      setActionMsg({ type: 'err', text: res.error });
      return;
    }
    setShowHandoverModal(false);
    setHandoverReason('');
    setActionMsg({
      type: 'ok',
      text: handoverEscalate
        ? 'Case escalated to both desks and logged in audit history.'
        : 'Case handed over to the other officer desk.',
    });
    void loadDetail();
  };

  const handleRejectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectReason.trim()) return;
    setShowRejectModal(false);
    await handleStatusAction('rejected', rejectReason.trim(), rejectReason.trim());
    setRejectReason('');
  };

  const activeStep = report ? getStepIndex(report.status) : 0;
  const isSpecialStatus =
    report?.status === 'info_required' || report?.status === 'rejected';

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
          {/* Header & Workflow Progress */}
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
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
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
                    setActionMsg({ type: 'ok', text: 'Priority confirmed and recorded in audit history.' });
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
                    setActionMsg({ type: 'ok', text: 'Priority re-analyzed using current report details.' });
                  }}
                  className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                >
                  Re-analyze
                </button>
                <button
                  type="button"
                  onClick={() => setShowHandoverModal(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-blue-300 bg-blue-50 px-3.5 py-2 text-xs font-bold text-blue-900 hover:bg-blue-100"
                >
                  <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
                  Transfer / Handover
                </button>
              </div>
            </div>

            {/* Simple Progress Indicator */}
            <div className="pt-2">
              <div className="grid grid-cols-5 gap-2">
                {WORKFLOW_STEPS.map((step, idx) => {
                  const reached = !isSpecialStatus && idx <= activeStep;
                  return (
                    <div key={step.key} className="space-y-1.5">
                      <div
                        className={`h-2 rounded-full ${
                          reached ? 'bg-blue-600' : 'bg-slate-200'
                        }`}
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

          {/* AI Priority Explanation + Citizen Description */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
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
                    <p>{report.aiPriority?.reason || report.aiPriority?.explanation || 'Evaluated from submitted details.'}</p>
                    {report.aiPriority?.urgencyIndicators &&
                      report.aiPriority.urgencyIndicators.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-0.5">
                          {report.aiPriority.urgencyIndicators.map((ind) => (
                            <span
                              key={ind}
                              className="rounded-full bg-white border border-slate-200 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                            >
                              {ind}
                            </span>
                          ))}
                        </div>
                      )}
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

                {report.missingPersonDetails && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4 space-y-1.5 text-xs text-rose-950">
                    <p className="font-bold flex items-center gap-1.5">
                      <ShieldAlert className="h-4 w-4 text-rose-700" aria-hidden="true" />
                      Missing-Person Details (Authorized Staff Only)
                    </p>
                    <p>
                      <strong>Name:</strong> {report.missingPersonDetails.fullName || report.fullName}
                    </p>
                    {report.missingPersonDetails.approximateAge && (
                      <p>
                        <strong>Approx. Age:</strong> {report.missingPersonDetails.approximateAge}
                      </p>
                    )}
                    {report.missingPersonDetails.clothingDescription && (
                      <p>
                        <strong>Clothing:</strong> {report.missingPersonDetails.clothingDescription}
                      </p>
                    )}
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
                      onClick={() => navigate('/demo-staff/clusters')}
                      className="shrink-0 rounded-lg bg-indigo-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-800"
                    >
                      Open Cluster
                    </button>
                  </div>
                )}
              </section>

              {/* Photo Evidence & AI Photo Analysis (Advisory Only) */}
              <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
                <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                  <Camera className="h-4 w-4 text-blue-700" aria-hidden="true" />
                  Photo Evidence &amp; Advisory AI Check
                </h2>
                {!report.evidence || report.evidence.length === 0 ? (
                  <p className="text-sm text-slate-600">
                    No photo was uploaded with this report.
                  </p>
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
                        <p>
                          <strong>Relevance:</strong>{' '}
                          {report.evidenceVerification.aiAnalysis.relevant === true
                            ? 'Matches reported category'
                            : report.evidenceVerification.aiAnalysis.relevant === false
                              ? 'May not match reported category'
                              : 'Uncertain — human review needed'}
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

            {/* Staff Actions & Audit History */}
            <div className="lg:col-span-5 space-y-5">
              <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
                <h2 className="text-base font-extrabold text-slate-900">Staff Actions</h2>
                <div>
                  <label htmlFor="staff-action-note" className="block text-xs font-bold text-slate-700 mb-1">
                    Staff Note (recorded in case history)
                  </label>
                  <textarea
                    id="staff-action-note"
                    rows={3}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Add review notes, field instructions, or verification details..."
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
                      void handleStatusAction('under_review', 'Marked Under Review by staff.')
                    }
                    className="rounded-xl border border-blue-300 bg-blue-50 px-3 py-2.5 text-xs font-bold text-blue-900 hover:bg-blue-100 disabled:opacity-60"
                  >
                    Mark Under Review
                  </button>
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() =>
                      void handleStatusAction('verified', 'Report verified by staff.')
                    }
                    className="rounded-xl bg-emerald-700 px-3 py-2.5 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-60"
                  >
                    Verify
                  </button>
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() =>
                      void handleStatusAction('in_progress', 'Response action is now in progress.')
                    }
                    className="rounded-xl bg-blue-700 px-3 py-2.5 text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-60"
                  >
                    Mark In Progress
                  </button>
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() =>
                      void handleStatusAction('resolved', 'Issue resolved by staff.')
                    }
                    className="rounded-xl bg-slate-900 px-3 py-2.5 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-60"
                  >
                    Resolve
                  </button>
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() =>
                      void handleStatusAction(
                        'info_required',
                        'Additional details or clearer photo requested from citizen.'
                      )
                    }
                    className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2.5 text-xs font-bold text-amber-900 hover:bg-amber-100 disabled:opacity-60"
                  >
                    Request Additional Info
                  </button>
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => setShowRejectModal(true)}
                    className="rounded-xl border border-red-300 bg-red-50 px-3 py-2.5 text-xs font-bold text-red-900 hover:bg-red-100 disabled:opacity-60"
                  >
                    Reject
                  </button>
                </div>
              </section>

              <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
                <h2 className="text-base font-extrabold text-slate-900">
                  Status &amp; Audit History
                </h2>
                {(!report.timeline || report.timeline.length === 0) &&
                (!report.evidenceVerification?.verificationHistory ||
                  report.evidenceVerification.verificationHistory.length === 0) ? (
                  <p className="text-xs text-slate-600">No updates recorded yet.</p>
                ) : (
                  <ul className="space-y-2.5">
                    {(report.evidenceVerification?.verificationHistory || [])
                      .slice()
                      .reverse()
                      .map((entry, idx) => (
                        <li
                          key={`${entry.timestamp}-${idx}`}
                          className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs space-y-0.5"
                        >
                          <div className="flex items-center justify-between gap-2 font-bold text-slate-900">
                            <span>{entry.action}</span>
                            <span className="text-[11px] font-normal text-slate-500">
                              {new Date(entry.timestamp).toLocaleString('en-IN')}
                            </span>
                          </div>
                          <p className="text-slate-700">{entry.actor}</p>
                          {entry.result && <p className="text-slate-600">{entry.result}</p>}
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

      {showHandoverModal && report && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleHandoverSubmit}
            className="w-full max-w-md rounded-2xl bg-white border border-slate-200 p-5 space-y-4 shadow-xl"
          >
            <h2 className="text-base font-bold text-slate-900">
              Transfer / Handover Case
            </h2>
            <p className="text-xs text-slate-600">
              Transfer this case to the{' '}
              <strong>
                {isGuestOfficer ? 'Citizen Personal Case Officer' : 'Guest Report Officer'}
              </strong>{' '}
              desk with an audit reason.
            </p>
            <label className="flex items-center gap-2 text-xs text-slate-700 bg-blue-50 border border-blue-200 rounded-xl p-3">
              <input
                type="checkbox"
                checked={handoverEscalate}
                onChange={(e) => setHandoverEscalate(e.target.checked)}
              />
              <span>Keep visible to both desks (urgent escalation)</span>
            </label>
            <textarea
              rows={3}
              required
              value={handoverReason}
              onChange={(e) => setHandoverReason(e.target.value)}
              placeholder="Reason for handing over this case..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowHandoverModal(false)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={actionBusy}
                className="rounded-xl bg-blue-700 px-4 py-2 text-xs font-bold text-white"
              >
                Confirm Handover
              </button>
            </div>
          </form>
        </div>
      )}

      {showRejectModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleRejectSubmit}
            className="w-full max-w-md rounded-2xl bg-white border border-slate-200 p-5 space-y-4 shadow-xl"
          >
            <h2 className="text-base font-bold text-slate-900">Reject Report</h2>
            <p className="text-xs text-slate-600">
              A clear reason is mandatory before rejecting a citizen report.
            </p>
            <textarea
              rows={3}
              required
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Enter mandatory rejection reason..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowRejectModal(false)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={actionBusy}
                className="rounded-xl bg-red-700 px-4 py-2 text-xs font-bold text-white"
              >
                Confirm Reject
              </button>
            </div>
          </form>
        </div>
      )}
    </StaffLayout>
  );
}
