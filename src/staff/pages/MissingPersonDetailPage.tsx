import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Camera,
  CheckCircle2,
  Clock,
  Lock,
  User,
  UserSearch,
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useStaffAuth } from '../auth/StaffAuthContext';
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
  formatBackendStatus,
  getLiveStaffEvidenceImageUrl,
  submitLiveWorkflowUpdate,
  type BackendStaffReportDetail,
} from '../services/staffBackendService';

export function MissingPersonDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { session } = useStaffAuth();

  const [report, setReport] = useState<BackendStaffReportDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorState, setErrorState] = useState<{ status: number; error: string } | null>(
    null
  );

  const [newStatus, setNewStatus] = useState('under_review');
  const [note, setNote] = useState('');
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
    setNewStatus(res.report.status || 'under_review');
  }, [id]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!report || saving) return;
    setSaveError(null);
    setSaveSuccess(null);
    if (!note.trim()) {
      setSaveError('A case note is required before saving a status update.');
      return;
    }
    setSaving(true);
    const res = await submitLiveWorkflowUpdate(report.id, {
      workflowType: 'missing_person',
      status: newStatus,
      note: note.trim(),
    });
    setSaving(false);
    if (!res.ok) {
      setSaveError(res.error);
      return;
    }
    setReport(res.report);
    setNote('');
    setSaveSuccess(`Saved to backend: ${formatBackendStatus(res.report.status)}`);
  };

  const mp = report?.missingPersonDetails;
  const history = report?.evidenceVerification?.verificationHistory || [];
  const isOpsMasked = session?.role === 'Operations Officer';

  return (
    <StaffLayout
      pageTitle={report ? `Missing Case: ${report.referenceId}` : 'Missing Person Case'}
      breadcrumb="Case Details"
    >
      <div>
        <button
          type="button"
          onClick={() => navigate('/demo-staff/missing-persons')}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:text-blue-800"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Missing Persons Queue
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
          Missing person case not found.
        </div>
      ) : (
        <div className="space-y-5">
          <StaffPageHeader
            title={`Case ${report.referenceId}`}
            subtitle={`${report.title} • Submitted ${new Date(
              report.submittedAt
            ).toLocaleString()}`}
            badgeLabel="LIVE BACKEND"
          />
          <LiveBackendBanner subtitle="Live case record from /api/staff/reports" />

          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            <div className="xl:col-span-2 space-y-5">
              <section className="staff-card p-5 space-y-3">
                <StatusBadge
                  label={`Status: ${formatBackendStatus(report.status)}`}
                  tone={backendStatusTone(report.status)}
                />

                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2 pt-1">
                  <UserSearch className="h-4 w-4 text-blue-700" aria-hidden="true" />
                  <span>Missing Person Details</span>
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-slate-700 bg-slate-50 rounded-lg border border-slate-200 p-4">
                  <p>
                    <strong>Full Name:</strong> {mp?.fullName || report.fullName || 'Not provided'}
                  </p>
                  <p>
                    <strong>Age / Gender:</strong>{' '}
                    {mp?.age || mp?.approximateAge || mp?.gender
                      ? `${mp?.age || mp?.approximateAge || 'Not provided'} / ${mp?.gender || 'Not provided'}`
                      : 'Not provided'}
                  </p>
                  <p>
                    <strong>Last Known Location:</strong>{' '}
                    {report.locationLabel || 'Not provided'}
                  </p>
                  <p>
                    <strong>Last Seen Date/Time:</strong>{' '}
                    {mp?.lastSeenDate || mp?.lastSeenTime || mp?.lastKnownDateTime
                      ? `${mp?.lastSeenDate || ''} ${mp?.lastSeenTime || ''}`.trim() ||
                        mp?.lastKnownDateTime
                      : 'Not provided'}
                  </p>
                  <p className="sm:col-span-2">
                    <strong>Clothing / Marks:</strong>{' '}
                    {mp?.clothingDescription ||
                      mp?.identifyingMarks ||
                      mp?.identifyingDescription ||
                      'Not provided'}
                  </p>
                  <p className="sm:col-span-2">
                    <strong>Description:</strong> {report.description || 'Not provided'}
                  </p>
                </div>
              </section>

              <section className="staff-card p-5 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <User className="h-4 w-4 text-blue-700" aria-hidden="true" />
                    <span>Reporter Details</span>
                  </h3>
                  {isOpsMasked && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 bg-slate-100 border border-slate-200 px-2.5 py-0.5 rounded-full">
                      <Lock className="h-3 w-3" aria-hidden="true" />
                      Contact details are restricted for Response Officers
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-slate-700 bg-slate-50 rounded-lg border border-slate-200 p-4">
                  <p>
                    <strong>Reporter Name:</strong> {mp?.reporterName || 'Not provided'}
                  </p>
                  <p>
                    <strong>Reporter Contact:</strong>{' '}
                    {mp?.reporterContact || 'Not provided'}
                  </p>
                </div>
              </section>

              <section className="staff-card p-5 space-y-3">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Camera className="h-4 w-4 text-blue-700" aria-hidden="true" />
                  <span>Uploaded Photo Evidence ({report.evidence?.length || 0})</span>
                </h3>
                {report.evidence && report.evidence.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                        <div className="p-2 text-[11px] text-slate-600 flex justify-between">
                          <span className="truncate font-medium">{file.fileName}</span>
                          <span>{Math.round(file.sizeBytes / 1024)} KB</span>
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
                  <Clock className="h-4 w-4 text-blue-700" aria-hidden="true" />
                  <span>Case History ({history.length})</span>
                </h3>
                {history.length === 0 ? (
                  <p className="text-xs text-slate-500">No case updates recorded yet.</p>
                ) : (
                  <div className="space-y-2">
                    {history.map((entry, idx) => (
                      <div
                        key={idx}
                        className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs space-y-0.5"
                      >
                        <p className="font-bold text-slate-900">
                          {entry.action} — {entry.actor}
                        </p>
                        {entry.note && <p className="text-slate-700">{entry.note}</p>}
                        <p className="text-[11px] text-slate-500">
                          {new Date(entry.timestamp).toLocaleString()}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>

            <div>
              <form
                onSubmit={handleSubmit}
                noValidate
                className="staff-card p-5 space-y-4 border-blue-200"
              >
                <h3 className="text-sm font-bold text-slate-900">Update Case Status</h3>

                <div className="space-y-1.5">
                  <label htmlFor="live-mp-st" className="block text-xs font-semibold text-slate-700">
                    Case Status
                  </label>
                  <select
                    id="live-mp-st"
                    value={newStatus}
                    onChange={(e) => setNewStatus(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800"
                  >
                    <option value="under_review">Under Review</option>
                    <option value="field_verification_required">Field Verification Required</option>
                    <option value="verified">Verified</option>
                    <option value="info_required">More Info Required</option>
                    <option value="action_taken">Action Taken</option>
                    <option value="resolved">Resolved</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="live-mp-note" className="block text-xs font-semibold text-slate-700">
                    Case Note (Required)
                  </label>
                  <textarea
                    id="live-mp-note"
                    rows={3}
                    value={note}
                    onChange={(e) => {
                      setNote(e.target.value);
                      if (saveError) setSaveError(null);
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white p-2.5 text-xs text-slate-900"
                  />
                </div>

                {saveError && (
                  <div
                    role="alert"
                    className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800 flex items-start gap-2"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{saveError}</span>
                  </div>
                )}

                {saveSuccess && (
                  <div
                    role="status"
                    className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800 flex items-start gap-2"
                  >
                    <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{saveSuccess}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={saving}
                  className="w-full py-2.5 px-4 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold disabled:opacity-50"
                >
                  {saving ? 'Saving to Backend...' : 'Save Case Update'}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </StaffLayout>
  );
}
