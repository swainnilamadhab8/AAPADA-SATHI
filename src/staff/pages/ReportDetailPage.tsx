import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  CheckCircle2,
  Clock,
  MapPin,
  RefreshCw,
  ShieldAlert,
  Sparkles,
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
  fetchLiveStaffReportById,
  formatBackendCategory,
  formatBackendStatus,
  getLiveStaffEvidenceImageUrl,
  submitLiveWorkflowUpdate,
  submitStaffCaseAction,
  type BackendStaffReportDetail,
} from '../services/staffBackendService';

export function ReportDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { session } = useStaffAuth();
  const isGuestOfficer = session?.role === 'Operations Officer';

  const [report, setReport] = useState<BackendStaffReportDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorState, setErrorState] = useState<{ status: number; error: string } | null>(null);

  const [actionBusy, setActionBusy] = useState(false);
  const [actionMsg, setActionMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [modalMode, setModalMode] = useState<'info' | 'reject' | 'resolve' | 'escalate' | null>(null);
  const [priorityModalOpen, setPriorityModalOpen] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [reasonInput, setReasonInput] = useState('');
  const [actionTakenInput, setActionTakenInput] = useState('');
  const [escStatusInput, setEscStatusInput] = useState<'Pending' | 'Escalated' | 'Acknowledged' | 'Failed'>('Escalated');
  const [escRefInput, setEscRefInput] = useState('');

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

  const handleVerify = async () => {
    if (!report || actionBusy) return;
    setActionBusy(true);
    setActionMsg(null);
    const res = await submitLiveWorkflowUpdate(report.id, {
      workflowType: 'status_update',
      status: 'verified',
      note: isGuestOfficer
        ? 'Verified by Guest Report Officer.'
        : 'Verified by Citizen Personal Case Officer.',
    });
    setActionBusy(false);
    if (!res.ok) {
      setActionMsg({ type: 'err', text: res.error });
      return;
    }
    setActionMsg({
      type: 'ok',
      text: isGuestOfficer ? 'Report marked Verified.' : 'Case marked Verified.',
    });
    await loadDetail();
  };

  const handleModalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!report || !modalMode || actionBusy) return;

    const cleanReason = reasonInput.trim();
    if (!cleanReason) {
      setActionMsg({ type: 'err', text: 'Please enter a clear reason or summary.' });
      return;
    }

    setActionBusy(true);
    setActionMsg(null);

    if (modalMode === 'info') {
      const res = await submitStaffCaseAction(report.id, {
        action: 'request_info',
        note: cleanReason,
      });
      setActionBusy(false);
      if (!res.ok) {
        setActionMsg({ type: 'err', text: res.error });
        return;
      }
      setActionMsg({ type: 'ok', text: 'Requested more information and saved reason.' });
    } else if (modalMode === 'reject') {
      const res = await submitLiveWorkflowUpdate(report.id, {
        workflowType: 'status_update',
        status: 'rejected',
        note: cleanReason,
      });
      setActionBusy(false);
      if (!res.ok) {
        setActionMsg({ type: 'err', text: res.error });
        return;
      }
      setActionMsg({
        type: 'ok',
        text: isGuestOfficer ? 'Report rejected.' : 'Case rejected.',
      });
    } else if (modalMode === 'resolve') {
      const cleanAction = actionTakenInput.trim() || 'Reviewed and resolved by staff';
      const res = await submitStaffCaseAction(report.id, {
        action: 'resolve',
        actionTaken: cleanAction,
        resolutionDescription: cleanReason,
      });
      setActionBusy(false);
      if (!res.ok) {
        setActionMsg({ type: 'err', text: res.error });
        return;
      }
      setActionMsg({ type: 'ok', text: 'Marked Resolved.' });
    } else if (modalMode === 'escalate') {
      const res = await submitStaffCaseAction(report.id, {
        action: 'escalate',
        reason: cleanReason,
        destination: report.assignedDepartment || 'District Emergency Operations Centre (DEOC)',
        departmentCode: report.departmentCode || 'DEPT-DEOC',
        escalationStatus: escStatusInput,
        escalationReference: escRefInput.trim() || undefined,
      });
      setActionBusy(false);
      if (!res.ok) {
        setActionMsg({ type: 'err', text: res.error });
        return;
      }
      setActionMsg({
        type: 'ok',
        text: `Escalation recorded (${escStatusInput}).`,
      });
    }

    setModalMode(null);
    setReasonInput('');
    setActionTakenInput('');
    setEscRefInput('');
    await loadDetail();
  };

  return (
    <StaffLayout
      pageTitle={isGuestOfficer ? 'Review Guest Report' : 'Review Personal Case'}
      breadcrumb="Report Review"
    >
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back
        </button>
      </div>

      {loading && <BackendLoadingCard message="Loading report..." />}

      {!loading && errorState && (
        <BackendErrorCard
          status={errorState.status}
          error={errorState.error}
          onRetry={() => void loadDetail()}
        />
      )}

      {!loading && !errorState && report && (
        <div className="space-y-5">
          {/* Top Header: Title, Report ID, Priority & Status */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <PriorityBadge priority={report.effectivePriority} />
                <span className="rounded-full bg-blue-50 border border-blue-200 px-2.5 py-0.5 text-xs font-semibold text-blue-900">
                  {formatBackendCategory(
                    report.emergencyType || report.damageCategory || report.category
                  )}
                </span>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-800">
                  {formatBackendStatus(report.status)}
                </span>
              </div>
              <span className="text-xs font-mono font-bold text-slate-600">
                ID: {report.referenceId || report.id}
              </span>
            </div>

            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
              {report.title}
            </h1>

            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1 font-medium text-slate-800">
                <MapPin className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
                {report.locationLabel || 'Odisha'}
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                Submitted: {new Date(report.submittedAt).toLocaleString('en-IN')}
              </span>
            </div>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Main Section: Description, Location, Citizen Details, Photo & AI Assessment */}
            <div className="lg:col-span-8 space-y-5">
              <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
                <div className="space-y-1">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Original Citizen Description
                  </h2>
                  <p className="text-base text-slate-900 leading-relaxed whitespace-pre-wrap">
                    {report.description || 'No description provided.'}
                  </p>
                </div>

                {(typeof report.latitude === 'number' ||
                  report.evidenceVerification?.exif?.capturedAt) && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 flex flex-wrap gap-4">
                    {typeof report.latitude === 'number' && typeof report.longitude === 'number' && (
                      <span>
                        <strong>GPS Coordinates:</strong> {report.latitude.toFixed(5)},{' '}
                        {report.longitude.toFixed(5)}
                      </span>
                    )}
                    {report.evidenceVerification?.exif?.capturedAt && (
                      <span>
                        <strong>Capture Timestamp:</strong>{' '}
                        {report.evidenceVerification.exif.capturedAt}
                      </span>
                    )}
                  </div>
                )}

                {!isGuestOfficer && (report.fullName || report.personalLossDetails || report.district) && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-800 space-y-1">
                    <p className="font-bold text-slate-900">Citizen Submitted Details</p>
                    {report.fullName && (
                      <p>
                        <strong>Name:</strong> {report.fullName}
                      </p>
                    )}
                    {(report.district || report.personalLossDetails?.district) && (
                      <p>
                        <strong>Address:</strong>{' '}
                        {[
                          report.village || report.personalLossDetails?.village,
                          report.gramPanchayat || report.personalLossDetails?.gramPanchayat,
                          report.block || report.personalLossDetails?.block,
                          report.district || report.personalLossDetails?.district,
                        ]
                          .filter(Boolean)
                          .join(', ')}
                      </p>
                    )}
                    {report.personalLossDetails?.subType && (
                      <p>
                        <strong>Loss Sub-Type:</strong> {report.personalLossDetails.subType}
                      </p>
                    )}
                    {report.personalLossDetails?.estimatedArea && (
                      <p>
                        <strong>Estimated Affected Area:</strong>{' '}
                        {report.personalLossDetails.estimatedArea}
                      </p>
                    )}
                    {report.personalLossDetails?.animalCount && (
                      <p>
                        <strong>Animals Affected:</strong> {report.personalLossDetails.animalCount}
                      </p>
                    )}
                  </div>
                )}

                {report.legacyMisclassified && (
                  <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950 space-y-1">
                    <p className="font-bold">Legacy Record — Flagged for Manual Review</p>
                    <p>
                      This authenticated record uses a legacy category (
                      {formatBackendCategory(report.damageCategory || report.category)}). Original
                      citizen details and evidence are preserved unchanged for manual officer review.
                    </p>
                  </div>
                )}

                {report.missingPersonDetails && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4 space-y-1 text-xs text-rose-950">
                    <p className="font-bold flex items-center gap-1.5">
                      <ShieldAlert className="h-4 w-4 text-rose-700" aria-hidden="true" />
                      Missing-Person Details
                    </p>
                    <p>
                      <strong>Name:</strong> {report.missingPersonDetails.fullName || report.fullName}
                    </p>
                    {report.missingPersonDetails.approximateAge && (
                      <p>
                        <strong>Approx. Age:</strong> {report.missingPersonDetails.approximateAge}
                      </p>
                    )}
                    <p>
                      <strong>Reporter Contact:</strong>{' '}
                      {report.missingPersonDetails.reporterContact || 'Not provided'}
                    </p>
                  </div>
                )}

                {report.aiPriority && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm text-slate-800 flex items-start gap-2.5">
                    <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
                    <div className="space-y-0.5">
                      <p className="text-xs font-bold text-slate-900">
                        AI Priority Reason ({report.aiPriority.sourceLabel || 'Assessment'})
                      </p>
                      <p>{report.aiPriority.reason || report.aiPriority.explanation}</p>
                    </div>
                  </div>
                )}
              </section>

              {/* AI Report Assistant Structured Analysis */}
              <section className="rounded-2xl border border-blue-200 bg-blue-50/30 p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-blue-700" aria-hidden="true" />
                    <h2 className="text-base font-extrabold text-slate-900">
                      AI Report Assistant
                    </h2>
                    <span className="rounded-full bg-white border border-blue-200 px-2.5 py-0.5 text-[11px] font-bold text-blue-900">
                      {report.aiAssistant?.statusLabel || 'AI Assistant'}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={aiBusy}
                    onClick={async () => {
                      if (!report || aiBusy) return;
                      setAiBusy(true);
                      await analyzeStaffReportPriority(report.id);
                      await loadDetail();
                      setAiBusy(false);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-blue-300 bg-white px-2.5 py-1 text-xs font-semibold text-blue-800 hover:bg-blue-50 disabled:opacity-60"
                  >
                    <RefreshCw className={`h-3 w-3 ${aiBusy ? 'animate-spin' : ''}`} aria-hidden="true" />
                    Re-analyze
                  </button>
                </div>

                {report.aiAssistant ? (
                  <div className="space-y-3 text-xs text-slate-800">
                    <div className="rounded-xl bg-white border border-slate-200 p-3 space-y-1">
                      <p className="font-bold text-slate-900">AI Summary</p>
                      <p className="text-sm text-slate-800">{report.aiAssistant.summary}</p>
                      {report.aiAssistant.englishTranslation && (
                        <p className="text-xs text-blue-900 pt-1">
                          <strong>Odia-to-English Translation:</strong>{' '}
                          {report.aiAssistant.englishTranslation}
                        </p>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div className="rounded-xl bg-white border border-slate-200 p-3 space-y-1">
                        <p className="font-bold text-slate-900">Suggested Category &amp; Location</p>
                        <p>
                          <strong>Category:</strong> {formatBackendCategory(report.aiAssistant.suggestedCategory)}
                        </p>
                        <p>
                          <strong>Extracted Location:</strong> {report.aiAssistant.extractedLocation}
                        </p>
                        <p>
                          <strong>Suggested Priority:</strong>{' '}
                          {report.aiAssistant.suggestedPriority.toUpperCase()} —{' '}
                          {report.aiAssistant.priorityReason}
                        </p>
                      </div>

                      <div className="rounded-xl bg-white border border-slate-200 p-3 space-y-1">
                        <p className="font-bold text-slate-900">Staff Routing Recommendation</p>
                        <p>
                          <strong>Recommended:</strong>{' '}
                          {report.aiAssistant.recommendedRole === 'Operations Officer'
                            ? 'Staff 1 (Guest & Emergency Officer)'
                            : report.aiAssistant.recommendedRole === 'Administrator'
                              ? 'Staff 2 (Personal Case Officer)'
                              : 'Manual Review'}
                        </p>
                        <p className="text-slate-600">{report.aiAssistant.routingReason}</p>
                      </div>
                    </div>

                    {report.aiAssistant.missingInformation.length > 0 && (
                      <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 space-y-1">
                        <p className="font-bold text-amber-950">Missing Information</p>
                        <ul className="list-disc pl-4 space-y-0.5 text-amber-900">
                          {report.aiAssistant.missingInformation.map((item) => (
                            <li key={item}>{item}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    <div className="rounded-xl bg-white border border-slate-200 p-3 space-y-2">
                      <p className="font-bold text-slate-900">
                        AI Evidence Verification Assistant (Advisory Only)
                      </p>

                      {report.aiAssistant.evidenceVerificationSummary && (
                        <>
                          {report.aiAssistant.evidenceVerificationSummary.evidenceStates.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {report.aiAssistant.evidenceVerificationSummary.evidenceStates.map((st) => {
                                const isWarn =
                                  st.includes('mismatch') ||
                                  st.includes('unavailable') ||
                                  st.includes('missing') ||
                                  st.includes('Manual');
                                return (
                                  <span
                                    key={st}
                                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold border ${
                                      st === 'Evidence appears relevant'
                                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                                        : isWarn
                                          ? 'bg-amber-50 border-amber-200 text-amber-950'
                                          : 'bg-slate-100 border-slate-200 text-slate-800'
                                    }`}
                                  >
                                    {st}
                                  </span>
                                );
                              })}
                            </div>
                          )}

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-slate-700">
                            <div>
                              <strong>Image Relevance:</strong>{' '}
                              {report.aiAssistant.evidenceVerificationSummary.imageRelevance === 'relevant'
                                ? 'Evidence appears relevant'
                                : report.aiAssistant.evidenceVerificationSummary.imageRelevance === 'mismatch'
                                  ? 'Possible category mismatch'
                                  : report.aiAssistant.evidenceVerificationSummary.imageRelevance === 'uncertain'
                                    ? 'Manual verification required'
                                    : 'Not analyzed by vision model'}
                            </div>
                            <div>
                              <strong>Supporting Evidence:</strong>{' '}
                              {report.aiAssistant.evidenceVerificationSummary.supportingDocumentStatus}
                            </div>
                            <div>
                              <strong>EXIF GPS Coordinates:</strong>{' '}
                              {report.aiAssistant.evidenceVerificationSummary.extractedGps.gpsDetected
                                ? `${report.aiAssistant.evidenceVerificationSummary.extractedGps.latitude?.toFixed(5)}, ${report.aiAssistant.evidenceVerificationSummary.extractedGps.longitude?.toFixed(5)}${
                                    typeof report.aiAssistant.evidenceVerificationSummary.extractedGps.altitude === 'number'
                                      ? ` (Alt: ${report.aiAssistant.evidenceVerificationSummary.extractedGps.altitude}m)`
                                      : ''
                                  }`
                                : 'GPS metadata unavailable'}
                              {report.aiAssistant.evidenceVerificationSummary.extractedGps.metadataAvailabilityLabel && (
                                <span className="ml-1.5 text-[11px] text-slate-500">
                                  ({report.aiAssistant.evidenceVerificationSummary.extractedGps.metadataAvailabilityLabel})
                                </span>
                              )}
                            </div>
                            <div>
                              <strong>Citizen-Submitted Coordinates:</strong>{' '}
                              {report.aiAssistant.evidenceVerificationSummary.submittedCoordinates
                                ? `${report.aiAssistant.evidenceVerificationSummary.submittedCoordinates.latitude.toFixed(5)}, ${report.aiAssistant.evidenceVerificationSummary.submittedCoordinates.longitude.toFixed(5)} (${report.aiAssistant.evidenceVerificationSummary.submittedCoordinates.source})`
                                : typeof report.latitude === 'number' && typeof report.longitude === 'number'
                                  ? `${report.latitude.toFixed(5)}, ${report.longitude.toFixed(5)}`
                                  : 'Not provided'}
                            </div>
                            <div>
                              <strong>GPS Text Detected (OCR):</strong>{' '}
                              {report.aiAssistant.evidenceVerificationSummary.ocrGpsText
                                ? `${report.aiAssistant.evidenceVerificationSummary.ocrGpsText} (OCR overlay text — not EXIF)`
                                : 'None detected'}
                            </div>
                            <div>
                              <strong>Location Comparison:</strong>{' '}
                              {report.aiAssistant.evidenceVerificationSummary.locationComparison.distanceLabel
                                ? `${report.aiAssistant.evidenceVerificationSummary.locationComparison.status} (${report.aiAssistant.evidenceVerificationSummary.locationComparison.distanceLabel})`
                                : report.aiAssistant.evidenceVerificationSummary.locationComparison.status}
                            </div>
                            <div>
                              <strong>Capture Timestamp (DateTimeOriginal):</strong>{' '}
                              {report.aiAssistant.evidenceVerificationSummary.extractedGps.dateTimeOriginal ||
                                report.aiAssistant.evidenceVerificationSummary.extractedGps.capturedAt ||
                                'Original capture time unavailable'}
                            </div>
                            <div>
                              <strong>Upload Time:</strong>{' '}
                              {report.aiAssistant.evidenceVerificationSummary.uploadedAt ||
                                report.submittedAt}
                            </div>
                            {(report.aiAssistant.evidenceVerificationSummary.extractedGps.make ||
                              report.aiAssistant.evidenceVerificationSummary.extractedGps.model) && (
                              <div>
                                <strong>Camera Make / Model:</strong>{' '}
                                {[
                                  report.aiAssistant.evidenceVerificationSummary.extractedGps.make,
                                  report.aiAssistant.evidenceVerificationSummary.extractedGps.model,
                                ]
                                  .filter(Boolean)
                                  .join(' ')}
                              </div>
                            )}
                            {report.aiAssistant.evidenceVerificationSummary.extractedGps.dateTimeDigitized && (
                              <div>
                                <strong>DateTimeDigitized:</strong>{' '}
                                {report.aiAssistant.evidenceVerificationSummary.extractedGps.dateTimeDigitized}
                              </div>
                            )}
                            {report.aiAssistant.evidenceVerificationSummary.duplicateCheck.isDuplicate && (
                              <div className="text-amber-900 font-semibold">
                                <strong>Duplicate Image Alert:</strong> Matches{' '}
                                {report.aiAssistant.evidenceVerificationSummary.duplicateCheck.matchedReferenceId ||
                                  'recent submission'}
                              </div>
                            )}
                          </div>
                        </>
                      )}

                      <ul className="list-disc pl-4 space-y-0.5 text-slate-700 pt-1">
                        {report.aiAssistant.evidenceObservations.map((obs) => (
                          <li key={obs}>{obs}</li>
                        ))}
                      </ul>
                      <p className="pt-1 text-blue-900">
                        <strong>AI Recommendation:</strong>{' '}
                        {report.aiAssistant.recommendedNextAction}
                      </p>
                      {typeof report.aiAssistant.confidence === 'number' && (
                        <p className="text-slate-500">
                          Model confidence: {Math.round(report.aiAssistant.confidence * 100)}%
                        </p>
                      )}
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-slate-600">
                    AI analysis is currently unavailable. Staff can process this report manually.
                  </p>
                )}
              </section>

              {/* Large Uploaded Photo / Evidence + AI Photo Assessment */}
              <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
                <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                  <Camera className="h-4 w-4 text-blue-700" aria-hidden="true" />
                  Uploaded Photo &amp; AI Assessment
                </h2>

                {!report.evidence || report.evidence.length === 0 ? (
                  <p className="text-sm text-slate-600">No photo uploaded with this report.</p>
                ) : (
                  <div className="space-y-4">
                    {report.evidence.map((ev) => (
                      <div
                        key={ev.fileName}
                        className="rounded-xl border border-slate-200 overflow-hidden bg-slate-100"
                      >
                        <StaffEvidenceImage
                          src={getLiveStaffEvidenceImageUrl(report.id, ev.fileName)}
                          alt={`Evidence ${ev.fileName}`}
                          fileName={ev.fileName}
                        />
                      </div>
                    ))}

                    {report.evidenceVerification?.aiAnalysis && (
                      <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-3.5 text-xs text-slate-800 space-y-1">
                        <p className="font-bold text-slate-900 flex items-center gap-1.5">
                          <CheckCircle2 className="h-4 w-4 text-blue-600" aria-hidden="true" />
                          AI Photo Assessment (Advisory)
                        </p>
                        <p>
                          <strong>Relevance:</strong>{' '}
                          {report.evidenceVerification.aiAnalysis.relevant === true
                            ? 'Matches reported category'
                            : report.evidenceVerification.aiAnalysis.relevant === false
                              ? 'May not match reported category'
                              : 'Uncertain — manual inspection needed'}
                        </p>
                        {report.evidenceVerification.aiAnalysis.visibleObjects && (
                          <p>
                            <strong>Observed:</strong>{' '}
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

            {/* Right Panel: Simple Actions & Case History */}
            <div className="lg:col-span-4 space-y-5">
              <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
                <h2 className="text-base font-extrabold text-slate-900">Actions</h2>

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

                <div className="space-y-2.5">
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => {
                      setReasonInput(
                        report.escalation?.reason ||
                          `Escalating ${formatBackendCategory(report.emergencyType || report.damageCategory || report.category)} at ${report.locationLabel || 'Odisha'} for urgent response.`
                      );
                      setEscStatusInput(report.escalation?.escalationStatus || 'Escalated');
                      setEscRefInput(report.escalation?.escalationReference || '');
                      setModalMode('escalate');
                    }}
                    className={`w-full rounded-xl px-4 py-2.5 text-sm font-bold transition-colors disabled:opacity-60 ${
                      report.effectivePriority === 'critical'
                        ? 'bg-red-600 text-white hover:bg-red-700 shadow-sm'
                        : 'border border-red-300 bg-red-50 text-red-900 hover:bg-red-100'
                    }`}
                  >
                    Escalate Emergency
                  </button>
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => void handleVerify()}
                    className="w-full rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-blue-800 disabled:opacity-60"
                  >
                    {isGuestOfficer ? 'Verify Report' : 'Verify Case'}
                  </button>
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => {
                      setReasonInput('');
                      setModalMode('info');
                    }}
                    className="w-full rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-sm font-bold text-amber-900 hover:bg-amber-100 disabled:opacity-60"
                  >
                    Request More Information
                  </button>
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => {
                      setReasonInput('');
                      setModalMode('reject');
                    }}
                    className="w-full rounded-xl border border-red-300 bg-red-50 px-4 py-2.5 text-sm font-bold text-red-900 hover:bg-red-100 disabled:opacity-60"
                  >
                    {isGuestOfficer ? 'Reject Report' : 'Reject Case'}
                  </button>
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => {
                      setReasonInput('');
                      setActionTakenInput('');
                      setModalMode('resolve');
                    }}
                    className="w-full rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-800 disabled:opacity-60"
                  >
                    Mark Resolved
                  </button>
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => setPriorityModalOpen(true)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-slate-800 hover:bg-slate-50 disabled:opacity-60"
                  >
                    Change Priority
                  </button>
                </div>
              </section>

              {/* Escalation Tracking Card */}
              {report.escalation && (
                <section className="rounded-2xl border border-red-200 bg-red-50/40 p-5 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-sm font-extrabold text-red-950">Emergency Escalation</h2>
                    <span className="rounded-full bg-white border border-red-200 px-2.5 py-0.5 text-[11px] font-bold text-red-900">
                      {report.escalation.escalationStatus || 'Escalated'}
                    </span>
                  </div>
                  <p className="text-slate-800">
                    <strong>Destination:</strong>{' '}
                    {report.escalation.destination ||
                      report.assignedDepartment ||
                      'District Emergency Operations Centre (DEOC)'}
                  </p>
                  <p className="text-slate-700">
                    <strong>Reason:</strong> {report.escalation.reason}
                  </p>
                  {report.escalation.escalationReference && (
                    <p className="text-slate-700">
                      <strong>Reference / Response:</strong>{' '}
                      {report.escalation.escalationReference}
                    </p>
                  )}
                  <p className="text-slate-500">
                    Recorded by {report.escalation.escalatedByName} •{' '}
                    {new Date(report.escalation.escalatedAt).toLocaleString('en-IN')}
                  </p>
                </section>
              )}

              {/* Case History */}
              <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
                <h2 className="text-base font-extrabold text-slate-900">Case History</h2>
                {!report.timeline || report.timeline.length === 0 ? (
                  <p className="text-xs text-slate-600">No updates recorded yet.</p>
                ) : (
                  <ul className="space-y-2.5">
                    {report.timeline
                      .slice()
                      .reverse()
                      .map((item, idx) => (
                        <li
                          key={`${item.timestamp}-${idx}`}
                          className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs space-y-0.5"
                        >
                          <div className="flex items-center justify-between gap-2 font-bold text-slate-900">
                            <span>{formatBackendStatus(item.status)}</span>
                            <span className="font-normal text-slate-500">
                              {new Date(item.timestamp).toLocaleString('en-IN')}
                            </span>
                          </div>
                          <p className="text-slate-700">{item.explanation}</p>
                        </li>
                      ))}
                  </ul>
                )}
              </section>
            </div>
          </div>
        </div>
      )}

      {priorityModalOpen && report && (
        <PriorityOverrideModal
          report={report}
          onClose={() => setPriorityModalOpen(false)}
          onSaved={() => void loadDetail()}
        />
      )}

      {/* Reason / Resolution Modal */}
      {modalMode && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleModalSubmit}
            className="w-full max-w-md rounded-2xl bg-white border border-slate-200 p-5 space-y-4 shadow-xl"
          >
            <h2 className="text-base font-bold text-slate-900">
              {modalMode === 'info'
                ? 'Request More Information'
                : modalMode === 'reject'
                  ? isGuestOfficer
                    ? 'Reject Report'
                    : 'Reject Case'
                  : modalMode === 'escalate'
                    ? 'Escalate Emergency'
                    : 'Mark Resolved'}
            </h2>

            {modalMode === 'escalate' && (
              <div className="space-y-3 text-xs">
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1 text-slate-700">
                  <p>
                    <strong>Report ID:</strong> {report?.referenceId || report?.id}
                  </p>
                  <p>
                    <strong>Emergency Type:</strong>{' '}
                    {formatBackendCategory(
                      report?.emergencyType || report?.damageCategory || report?.category || ''
                    )}
                  </p>
                  <p>
                    <strong>Location:</strong> {report?.locationLabel || 'Odisha'}
                  </p>
                  <p>
                    <strong>Evidence:</strong> {report?.evidence?.length || 0} attachment(s)
                  </p>
                  <p>
                    <strong>Authority Destination:</strong>{' '}
                    {report?.assignedDepartment ||
                      'District Emergency Operations Centre (DEOC)'}{' '}
                    {report?.departmentCode ? `(${report.departmentCode})` : ''}
                  </p>
                </div>

                <p className="text-[11px] text-amber-900 bg-amber-50 border border-amber-200 rounded-lg p-2">
                  No automated external authority gateway is connected. Use configured contact
                  channels manually and record the escalation status and reference below.
                </p>

                <label className="block font-bold text-slate-700 space-y-1">
                  <span>Escalation Status</span>
                  <select
                    value={escStatusInput}
                    onChange={(e) =>
                      setEscStatusInput(
                        e.target.value as 'Pending' | 'Escalated' | 'Acknowledged' | 'Failed'
                      )
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900"
                  >
                    <option value="Pending">Pending (Prepared)</option>
                    <option value="Escalated">Escalated (Forwarded Manually)</option>
                    <option value="Acknowledged">Acknowledged by Authority</option>
                    <option value="Failed">Failed (Unable to Reach)</option>
                  </select>
                </label>

                <input
                  type="text"
                  value={escRefInput}
                  onChange={(e) => setEscRefInput(e.target.value)}
                  placeholder="Escalation reference or authority response (optional)..."
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
            )}

            {modalMode === 'resolve' && (
              <input
                type="text"
                required
                value={actionTakenInput}
                onChange={(e) => setActionTakenInput(e.target.value)}
                placeholder="Action taken (required)..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            )}

            <textarea
              rows={3}
              required
              value={reasonInput}
              onChange={(e) => setReasonInput(e.target.value)}
              placeholder={
                modalMode === 'info'
                  ? 'Enter what additional information is needed (required)...'
                  : modalMode === 'reject'
                    ? 'Enter rejection reason (required)...'
                    : 'Enter resolution summary (required)...'
              }
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalMode(null)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={actionBusy}
                className={`rounded-xl px-4 py-2 text-xs font-bold text-white ${
                  modalMode === 'reject'
                    ? 'bg-red-700 hover:bg-red-800'
                    : modalMode === 'info'
                      ? 'bg-amber-700 hover:bg-amber-800'
                      : 'bg-emerald-700 hover:bg-emerald-800'
                }`}
              >
                {actionBusy ? 'Saving...' : 'Confirm'}
              </button>
            </div>
          </form>
        </div>
      )}
    </StaffLayout>
  );
}
