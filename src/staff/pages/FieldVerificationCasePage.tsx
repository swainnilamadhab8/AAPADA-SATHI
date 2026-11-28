import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, ArrowLeft, CheckCircle2, Clock, MapPin } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  BackendErrorCard,
  BackendLoadingCard,
  LiveBackendBanner,
} from '../components/BackendStateView';
import { StaffPageHeader } from '../components/StaffPageHeader';
import { StatusBadge } from '../components/StatusBadge';
import { StaffLayout } from '../layouts/StaffLayout';
import {
  backendStatusTone,
  fetchLiveStaffReportById,
  formatBackendCategory,
  formatBackendStatus,
  submitLiveWorkflowUpdate,
  type BackendStaffReportDetail,
} from '../services/staffBackendService';

export function FieldVerificationCasePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [report, setReport] = useState<BackendStaffReportDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorState, setErrorState] = useState<{ status: number; error: string } | null>(
    null
  );

  const [outcome, setOutcome] = useState('Verified');
  const [newStatus, setNewStatus] = useState('verified');
  const [visitDateTime, setVisitDateTime] = useState('');
  const [followUpRecommendation, setFollowUpRecommendation] = useState('');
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
    setNewStatus(res.report.status || 'verified');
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
      setSaveError('A staff note is required to record a field verification update.');
      return;
    }
    setSaving(true);
    const res = await submitLiveWorkflowUpdate(report.id, {
      workflowType: 'field_verification',
      status: newStatus,
      outcome,
      visitDateTime: visitDateTime || undefined,
      followUpRecommendation: followUpRecommendation.trim() || undefined,
      note: note.trim(),
    });
    setSaving(false);
    if (!res.ok) {
      setSaveError(res.error);
      return;
    }
    setReport(res.report);
    setNote('');
    setVisitDateTime('');
    setFollowUpRecommendation('');
    setSaveSuccess(`Saved to backend: ${formatBackendStatus(res.report.status)}`);
  };

  const history = report?.evidenceVerification?.verificationHistory || [];

  return (
    <StaffLayout
      pageTitle={report ? `Field Case: ${report.referenceId}` : 'Field Case'}
      breadcrumb="Field Case Details"
    >
      <div>
        <button
          type="button"
          onClick={() => navigate('/demo-staff/field-verification')}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:text-blue-800"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Field Verification Queue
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
          Case not found.
        </div>
      ) : (
        <div className="space-y-5">
          <StaffPageHeader
            title={report.title}
            subtitle={`${report.referenceId} • ${formatBackendCategory(report.category)}`}
            badgeLabel="LIVE BACKEND"
          />
          <LiveBackendBanner subtitle={`Record ID: ${report.id}`} />

          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            <div className="xl:col-span-2 space-y-5">
              <section className="staff-card p-5 space-y-3">
                <StatusBadge
                  label={`Current Status: ${formatBackendStatus(report.status)}`}
                  tone={backendStatusTone(report.status)}
                />
                <p className="text-sm text-slate-800">{report.description || 'Not provided'}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-700 bg-slate-50 rounded-lg border border-slate-200 p-3.5">
                  <p>
                    <strong>Location:</strong> {report.locationLabel || 'Not provided'}
                  </p>
                  <p>
                    <strong>Coordinates:</strong>{' '}
                    {typeof report.latitude === 'number' && typeof report.longitude === 'number'
                      ? `${report.latitude}, ${report.longitude}`
                      : 'Not provided'}
                  </p>
                </div>
              </section>

              <section className="staff-card p-5 space-y-3">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Clock className="h-4 w-4 text-blue-700" aria-hidden="true" />
                  <span>Verification Timeline ({history.length})</span>
                </h3>
                {history.length === 0 ? (
                  <p className="text-xs text-slate-500">No verification entries recorded yet.</p>
                ) : (
                  <div className="space-y-2.5">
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
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-blue-700" aria-hidden="true" />
                  <span>Record Field Verification Update</span>
                </h3>

                <div className="space-y-1.5">
                  <label htmlFor="live-fv-out" className="block text-xs font-semibold text-slate-700">
                    Verification Outcome
                  </label>
                  <select
                    id="live-fv-out"
                    value={outcome}
                    onChange={(e) => setOutcome(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800"
                  >
                    <option value="Verified">Verified</option>
                    <option value="Unable to verify">Unable to verify</option>
                    <option value="More information needed">More information needed</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="live-fv-st" className="block text-xs font-semibold text-slate-700">
                    Case Status
                  </label>
                  <select
                    id="live-fv-st"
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
                  <label htmlFor="live-fv-dt" className="block text-xs font-semibold text-slate-700">
                    Visit Date & Time (Optional)
                  </label>
                  <input
                    id="live-fv-dt"
                    type="datetime-local"
                    value={visitDateTime}
                    onChange={(e) => setVisitDateTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs text-slate-800"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="live-fv-rec" className="block text-xs font-semibold text-slate-700">
                    Follow-up Recommendation (Optional)
                  </label>
                  <input
                    id="live-fv-rec"
                    type="text"
                    value={followUpRecommendation}
                    onChange={(e) => setFollowUpRecommendation(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs text-slate-800"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="live-fv-note" className="block text-xs font-semibold text-slate-700">
                    Staff Note (Required)
                  </label>
                  <textarea
                    id="live-fv-note"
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
                  {saving ? 'Saving to Backend...' : 'Save Field Update'}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </StaffLayout>
  );
}
