import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, ArrowLeft, Camera, CheckCircle2, FileWarning } from 'lucide-react';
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
  formatBackendStatus,
  getLiveStaffEvidenceImageUrl,
  submitLiveWorkflowUpdate,
  type BackendStaffReportDetail,
} from '../services/staffBackendService';

export function DamageAssessmentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [report, setReport] = useState<BackendStaffReportDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorState, setErrorState] = useState<{ status: number; error: string } | null>(
    null
  );

  const [damageCategory, setDamageCategory] = useState('House Damage');
  const [observedCondition, setObservedCondition] = useState('Moderate');
  const [fieldVerificationNeeded, setFieldVerificationNeeded] = useState(false);
  const [updatedStatus, setUpdatedStatus] = useState('under_review');
  const [followUpRecommendation, setFollowUpRecommendation] = useState('');
  const [assessmentNote, setAssessmentNote] = useState('');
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
    const existing = res.report.evidenceVerification?.damageAssessment;
    if (existing?.damageCategory) setDamageCategory(existing.damageCategory);
    else if (res.report.damageCategory) setDamageCategory(res.report.damageCategory);
    if (existing?.observedCondition) setObservedCondition(existing.observedCondition);
    if (typeof existing?.fieldVerificationNeeded === 'boolean') {
      setFieldVerificationNeeded(existing.fieldVerificationNeeded);
    }
    setUpdatedStatus(res.report.status || 'under_review');
  }, [id]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!report || saving) return;
    setSaveError(null);
    setSaveSuccess(null);
    if (!assessmentNote.trim()) {
      setSaveError('An assessment note is required before saving.');
      return;
    }
    const finalStatus = fieldVerificationNeeded
      ? 'field_verification_required'
      : updatedStatus;

    setSaving(true);
    const res = await submitLiveWorkflowUpdate(report.id, {
      workflowType: 'damage_assessment',
      status: finalStatus,
      damageCategory,
      observedCondition,
      fieldVerificationNeeded,
      followUpRecommendation: followUpRecommendation.trim() || undefined,
      note: assessmentNote.trim(),
    });
    setSaving(false);
    if (!res.ok) {
      setSaveError(res.error);
      return;
    }
    setReport(res.report);
    setAssessmentNote('');
    setSaveSuccess(`Saved to backend: ${observedCondition} (${formatBackendStatus(res.report.status)})`);
  };

  const existingAssessment = report?.evidenceVerification?.damageAssessment;

  return (
    <StaffLayout
      pageTitle={report ? `Damage Case: ${report.referenceId}` : 'Damage Assessment'}
      breadcrumb="Damage Assessment"
    >
      <div>
        <button
          type="button"
          onClick={() => navigate('/demo-staff/damage')}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:text-blue-800"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Damage Assessment Queue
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
          Damage report not found.
        </div>
      ) : (
        <div className="space-y-5">
          <StaffPageHeader
            title={report.title}
            subtitle={`${report.referenceId} • Submitted ${new Date(
              report.submittedAt
            ).toLocaleString()}`}
            badgeLabel="LIVE BACKEND"
          />
          <LiveBackendBanner subtitle="Internal assessment only — does not approve aid or relief payments" />

          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            <div className="xl:col-span-2 space-y-5">
              <section className="staff-card p-5 space-y-3">
                <StatusBadge
                  label={`Status: ${formatBackendStatus(report.status)}`}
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
                  <Camera className="h-4 w-4 text-blue-700" aria-hidden="true" />
                  <span>Submitted Photos ({report.evidence?.length || 0})</span>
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
                        <div className="p-2.5 text-[11px] text-slate-600 flex justify-between">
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
            </div>

            <div>
              <form
                onSubmit={handleSubmit}
                noValidate
                className="staff-card p-5 space-y-4 border-blue-200"
              >
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <FileWarning className="h-4 w-4 text-blue-700" aria-hidden="true" />
                  <span>Staff Damage Assessment</span>
                </h3>

                {existingAssessment && (
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900 space-y-0.5">
                    <p className="font-bold">
                      Saved: {existingAssessment.observedCondition} •{' '}
                      {existingAssessment.damageCategory}
                    </p>
                    <p>{existingAssessment.note}</p>
                  </div>
                )}

                <div className="space-y-1.5">
                  <label htmlFor="live-dmg-cat" className="block text-xs font-semibold text-slate-700">
                    Damage Category
                  </label>
                  <select
                    id="live-dmg-cat"
                    value={damageCategory}
                    onChange={(e) => setDamageCategory(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800"
                  >
                    <option value="House Damage">House Damage</option>
                    <option value="Damaged Electric Pole">Damaged Electric Pole</option>
                    <option value="Blocked Road / Tree Fall">Blocked Road / Tree Fall</option>
                    <option value="Flood Damage">Flood Damage</option>
                    <option value="Water Infrastructure">Water Infrastructure</option>
                    <option value="Other Damage">Other Damage</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="live-dmg-cond" className="block text-xs font-semibold text-slate-700">
                    Observed Condition
                  </label>
                  <select
                    id="live-dmg-cond"
                    value={observedCondition}
                    onChange={(e) => setObservedCondition(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800"
                  >
                    <option value="Minor">Minor</option>
                    <option value="Moderate">Moderate</option>
                    <option value="Severe">Severe</option>
                    <option value="Unable to assess">Unable to assess</option>
                  </select>
                </div>

                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={fieldVerificationNeeded}
                    onChange={(e) => setFieldVerificationNeeded(e.target.checked)}
                    className="rounded border-slate-300 text-blue-600"
                  />
                  <span>Field verification needed</span>
                </label>

                {!fieldVerificationNeeded && (
                  <div className="space-y-1.5">
                    <label htmlFor="live-dmg-st" className="block text-xs font-semibold text-slate-700">
                      Case Status
                    </label>
                    <select
                      id="live-dmg-st"
                      value={updatedStatus}
                      onChange={(e) => setUpdatedStatus(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800"
                    >
                      <option value="under_review">Under Review</option>
                      <option value="verified">Verified</option>
                      <option value="info_required">More Info Required</option>
                      <option value="action_taken">Action Taken</option>
                      <option value="resolved">Resolved</option>
                    </select>
                  </div>
                )}

                <div className="space-y-1.5">
                  <label htmlFor="live-dmg-rec" className="block text-xs font-semibold text-slate-700">
                    Follow-up Recommendation (Optional)
                  </label>
                  <input
                    id="live-dmg-rec"
                    type="text"
                    value={followUpRecommendation}
                    onChange={(e) => setFollowUpRecommendation(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs text-slate-800"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="live-dmg-note" className="block text-xs font-semibold text-slate-700">
                    Assessment Note (Required)
                  </label>
                  <textarea
                    id="live-dmg-note"
                    rows={3}
                    value={assessmentNote}
                    onChange={(e) => {
                      setAssessmentNote(e.target.value);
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
                  {saving ? 'Saving to Backend...' : 'Save Staff Assessment'}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </StaffLayout>
  );
}
