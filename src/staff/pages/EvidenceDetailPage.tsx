import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Flag,
  HelpCircle,
  MapPin,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  BackendErrorCard,
  BackendLoadingCard,
  LiveBackendBanner,
} from '../components/BackendStateView';
import { StaffEvidenceImage } from '../components/StaffEvidenceImage';
import { StaffPageHeader } from '../components/StaffPageHeader';
import { StatusBadge } from '../components/StatusBadge';
import { StaffLayout } from '../layouts/StaffLayout';
import {
  backendStatusTone,
  fetchLiveStaffReportById,
  formatBackendCategory,
  formatBackendStatus,
  getLiveStaffEvidenceImageUrl,
  submitLiveStaffDecision,
  type BackendStaffReportDetail,
} from '../services/staffBackendService';

export function EvidenceDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [report, setReport] = useState<BackendStaffReportDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorState, setErrorState] = useState<{ status: number; error: string } | null>(
    null
  );

  const [staffNote, setStaffNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);

  const loadDetail = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setErrorState(null);
    const res = await fetchLiveStaffReportById(decodeURIComponent(id));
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

  const handleDecision = async (
    decision:
      | 'mark_reviewed'
      | 'evidence_consistent'
      | 'request_more_info'
      | 'flag_further_review'
  ) => {
    if (!report || saving) return;
    setSaveError(null);
    setSaveSuccess(null);
    if (!staffNote.trim()) {
      setSaveError('A staff review note is required before recording a decision.');
      return;
    }
    setSaving(true);
    const res = await submitLiveStaffDecision(report.id, decision, staffNote.trim());
    setSaving(false);
    if (!res.ok) {
      setSaveError(res.error);
      return;
    }
    setReport(res.report);
    setStaffNote('');
    setSaveSuccess(`Saved to backend: ${decision.replace(/_/g, ' ')}`);
  };

  const ev = report?.evidenceVerification;
  const exif = ev?.exif;
  const locComp = ev?.locationComparison;
  const ai = ev?.aiAnalysis;
  const dup = ev?.duplicateInfo;

  return (
    <StaffLayout
      pageTitle={report ? `Evidence: ${report.referenceId}` : 'Evidence Details'}
      breadcrumb="Evidence Details"
    >
      <div>
        <button
          type="button"
          onClick={() => navigate('/demo-staff/evidence')}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:text-blue-800"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Evidence Review Queue
        </button>
      </div>

      {loading ? (
        <BackendLoadingCard />
      ) : errorState ? (
        <BackendErrorCard
          error={errorState.error}
          status={errorState.status}
          onRetry={() => void loadDetail()}
        />
      ) : !report ? (
        <div className="staff-card p-8 text-center text-sm text-slate-600">
          Report not found.
        </div>
      ) : (
        <div className="space-y-5">
          <StaffPageHeader
            title={report.title}
            subtitle={`${report.referenceId} • ${formatBackendCategory(report.category)} • Submitted ${new Date(
              report.submittedAt
            ).toLocaleString()}`}
            badgeLabel="LIVE BACKEND"
          />

          <LiveBackendBanner subtitle={`Record ID: ${report.id}`} />

          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            <div className="xl:col-span-2 space-y-5">
              <section className="staff-card p-5 space-y-3">
                <div className="flex items-center gap-2 flex-wrap">
                  <StatusBadge
                    label={`Status: ${formatBackendStatus(report.status)}`}
                    tone={backendStatusTone(report.status)}
                  />
                  {ev?.assessment && (
                    <StatusBadge label={ev.assessment.result} tone="pending" />
                  )}
                </div>
                <p className="text-sm text-slate-800">{report.description || 'Not provided'}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-slate-700 bg-slate-50 rounded-lg border border-slate-200 p-3.5">
                  <p>
                    <strong>Location:</strong> {report.locationLabel || 'Not provided'}
                  </p>
                  <p>
                    <strong>Report Coordinates:</strong>{' '}
                    {typeof report.latitude === 'number' && typeof report.longitude === 'number'
                      ? `${report.latitude}, ${report.longitude}`
                      : 'Not provided'}
                  </p>
                </div>
              </section>

              <section className="staff-card p-5 space-y-3">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Camera className="h-4 w-4 text-blue-700" aria-hidden="true" />
                  <span>Submitted Photos ({report.evidence?.length || 0})</span>
                </h3>
                {report.evidence && report.evidence.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {report.evidence.map((file) => (
                      <div
                        key={file.fileName}
                        className="rounded-xl border border-slate-200 overflow-hidden bg-slate-50"
                      >
                        <StaffEvidenceImage
                          src={getLiveStaffEvidenceImageUrl(report.id, file.fileName)}
                          alt={file.fileName}
                          fileName={file.fileName}
                        />
                        <div className="p-3 text-xs text-slate-700 space-y-0.5">
                          <p className="font-mono font-bold truncate">{file.fileName}</p>
                          <p>
                            {file.mimeType} • {Math.round(file.sizeBytes / 1024)} KB
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-600 bg-slate-50 rounded-lg border border-slate-200 p-3.5">
                    Not provided
                  </p>
                )}
              </section>

              <section className="staff-card p-5 space-y-3">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-blue-700" aria-hidden="true" />
                  <span>EXIF GPS & Location Comparison</span>
                </h3>
                <div className="space-y-1.5 text-xs text-slate-700 bg-slate-50 rounded-lg border border-slate-200 p-4">
                  <p>
                    <strong>Photo GPS:</strong>{' '}
                    {exif?.gpsDetected && exif.latitude !== null && exif.longitude !== null
                      ? `${exif.latitude}, ${exif.longitude}`
                      : 'Not provided'}
                  </p>
                  <p>
                    <strong>Capture Date/Time:</strong> {exif?.capturedAt || 'Not provided'}
                  </p>
                  <p>
                    <strong>Comparison Status:</strong> {locComp?.status || 'Not provided'}
                  </p>
                  <p>
                    <strong>Distance:</strong> {locComp?.distanceLabel || 'Not provided'}
                  </p>
                </div>
              </section>

              <section className="staff-card p-5 space-y-3">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-blue-700" aria-hidden="true" />
                  <span>Photo Checks for Staff Review</span>
                </h3>
                {dup?.isDuplicate && (
                  <div className="rounded-lg border border-red-300 bg-red-50 p-3 text-xs text-red-900 flex items-start gap-2">
                    <Copy className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <p className="font-bold">Possible Duplicate ({dup.matchType})</p>
                      {dup.matchedReferenceId && (
                        <p>Matches previous submission: {dup.matchedReferenceId}</p>
                      )}
                    </div>
                  </div>
                )}
                <div className="space-y-1.5 text-xs text-slate-700 bg-slate-50 rounded-lg border border-slate-200 p-4">
                  <p>
                    <strong>AI damage-photo review:</strong>{' '}
                    {ai?.available
                      ? `Completed${ai.verificationSource === 'gemini-vision' ? ' by Gemini' : ''}. ${ai.message || ''}`
                      : `No AI model result is available for this photo. ${ai?.message || ''}`}
                  </p>
                  <p>
                    <strong>What the AI reported:</strong>{' '}
                    {ai?.available
                      ? ai.visibleObjects || ai.detectedCategory || 'No description returned.'
                      : 'Unavailable for this report.'}
                  </p>
                  <p>
                    <strong>AI image-source check:</strong>{' '}
                    {ev?.aiAuthenticity?.provider === 'none'
                      ? 'No AI detector model is connected. Available creator metadata may still be checked.'
                      : ev?.aiAuthenticity
                        ? `${ev.aiAuthenticity.status} — ${ev.aiAuthenticity.message || ''}`
                        : 'No result recorded.'}
                  </p>
                  <p>
                    <strong>Staff decision:</strong> GPS, duplicate, and metadata checks are separate programmed checks. Treat every AI result as a clue and make the final review yourself.
                  </p>
                </div>
              </section>
            </div>

            <div className="space-y-5">
              <section className="staff-card p-5 space-y-4 border-blue-200">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <ClipboardCheck className="h-4 w-4 text-blue-700" aria-hidden="true" />
                  <span>Staff Evidence Decision</span>
                </h3>

                {ev?.staffDecision && (
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900 space-y-1">
                    <p className="font-bold capitalize">
                      Recorded: {ev.staffDecision.decision.replace(/_/g, ' ')}
                    </p>
                    <p>By {ev.staffDecision.reviewerName}</p>
                    {ev.staffDecision.note && <p>Note: {ev.staffDecision.note}</p>}
                  </div>
                )}

                <div className="space-y-1.5">
                  <label
                    htmlFor="live-ev-note"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Staff Review Note (Required)
                  </label>
                  <textarea
                    id="live-ev-note"
                    rows={3}
                    value={staffNote}
                    onChange={(e) => {
                      setStaffNote(e.target.value);
                      if (saveError) setSaveError(null);
                    }}
                    placeholder="Enter verification observations..."
                    className="w-full rounded-lg border border-slate-300 bg-white p-2.5 text-xs text-slate-900"
                  />
                </div>

                {saveError && (
                  <div
                    role="alert"
                    className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800 flex items-start gap-2"
                  >
                    <AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{saveError}</span>
                  </div>
                )}

                {saveSuccess && (
                  <div
                    role="status"
                    className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800"
                  >
                    {saveSuccess}
                  </div>
                )}

                <div className="space-y-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleDecision('mark_reviewed')}
                    className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Mark Reviewed</span>
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleDecision('evidence_consistent')}
                    className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-xs font-semibold text-white disabled:opacity-50"
                  >
                    <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Evidence Consistent</span>
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleDecision('request_more_info')}
                    className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-xs font-semibold text-amber-900 disabled:opacity-50"
                  >
                    <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Request More Information</span>
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleDecision('flag_further_review')}
                    className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-xs font-semibold text-white disabled:opacity-50"
                  >
                    <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Flag for Further Review</span>
                  </button>
                </div>
              </section>
            </div>
          </div>
        </div>
      )}
    </StaffLayout>
  );
}
