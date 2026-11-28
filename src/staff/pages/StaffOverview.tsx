import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight, ClipboardList, MapPin, ShieldCheck, Sparkles } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useStaffAuth } from '../auth/StaffAuthContext';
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
  fetchLiveStaffReports,
  fetchStaffAIStatus,
  formatBackendCategory,
  formatBackendStatus,
  type BackendStaffReportSummary,
  type StaffAIStatus,
} from '../services/staffBackendService';
import { getStaffRoleLabel } from '../services/staffAuthService';

export function StaffOverview() {
  const { session } = useStaffAuth();
  const navigate = useNavigate();
  const [reports, setReports] = useState<BackendStaffReportSummary[]>([]);
  const [aiStatus, setAIStatus] = useState<StaffAIStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorState, setErrorState] = useState<{ status: number; error: string } | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorState(null);
    const [reportResult, aiResult] = await Promise.all([
      fetchLiveStaffReports(),
      fetchStaffAIStatus(),
    ]);
    setLoading(false);
    setAIStatus(aiResult);
    if (!reportResult.ok) {
      setErrorState({ status: reportResult.status, error: reportResult.error });
      return;
    }
    setReports(reportResult.reports);
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const sortedReports = useMemo(
    () =>
      [...reports].sort((a, b) => {
        const aPriority = a.category === 'emergency' || a.status === 'field_verification_required' ? 1 : 0;
        const bPriority = b.category === 'emergency' || b.status === 'field_verification_required' ? 1 : 0;
        return (
          bPriority - aPriority ||
          new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()
        );
      }),
    [reports]
  );

  const openReports = sortedReports.filter((report) => report.status !== 'resolved');
  const awaitingReview = reports.filter((report) =>
    ['submitted', 'received', 'under_review', 'info_required'].includes(report.status)
  ).length;
  const needsFieldVisit = reports.filter(
    (report) => report.status === 'field_verification_required'
  ).length;
  const closedReports = reports.filter((report) => report.status === 'resolved').length;

  const getReportDetailPath = (report: BackendStaffReportSummary): string => {
    if (report.status === 'field_verification_required') {
      return `/demo-staff/field-verification/${encodeURIComponent(report.id)}`;
    }
    if (report.category === 'missing_person') {
      return `/demo-staff/missing-persons/${encodeURIComponent(report.id)}`;
    }
    if (report.category === 'damage') {
      return `/demo-staff/damage/${encodeURIComponent(report.id)}`;
    }
    return `/demo-staff/evidence/${encodeURIComponent(report.id)}`;
  };

  return (
    <StaffLayout pageTitle="Dashboard" breadcrumb="Dashboard">
      <StaffPageHeader
        title="Staff Response Desk"
        subtitle="Review reports, record follow-up, and keep the citizen updated."
        badgeLabel={getStaffRoleLabel(session?.role)}
        actions={
          <button
            type="button"
            onClick={() => navigate('/demo-staff/reports')}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
          >
            <ClipboardList className="h-4 w-4" aria-hidden="true" />
            Open My Work Queue
          </button>
        }
      />

      <LiveBackendBanner
        onRefresh={() => void loadData()}
        refreshing={loading}
        subtitle={`Connected reports: ${reports.length}`}
      />

      {loading && reports.length === 0 ? (
        <BackendLoadingCard />
      ) : errorState ? (
        <BackendErrorCard
          error={errorState.error}
          status={errorState.status}
          onRetry={() => void loadData()}
        />
      ) : (
        <div className="space-y-5">
          <section className="staff-card p-5 sm:p-6 space-y-4" aria-labelledby="staff-job-title">
            <div>
              <h2 id="staff-job-title" className="text-base font-bold text-slate-900">
                What staff do
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Response Officers follow the same simple process; supervisors can also review restricted cases.
              </p>
            </div>
            <ol className="grid gap-3 md:grid-cols-3">
              {[
                ['1', 'Open a report', 'Start with emergencies and reports that need a field visit.'],
                ['2', 'Check the evidence', 'Review the photo, location details, and any AI note.'],
                ['3', 'Record the next step', 'Add a short note and mark what should happen next.'],
              ].map(([number, title, description]) => (
                <li key={number} className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                  <span className="mb-2 inline-flex h-7 w-7 items-center justify-center rounded-full bg-blue-700 text-xs font-bold text-white">
                    {number}
                  </span>
                  <h3 className="text-sm font-bold text-slate-900">{title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">{description}</p>
                </li>
              ))}
            </ol>
            <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-950">
              AI only gives a clue about a photo when it is connected. A staff member makes every review and follow-up decision; AI never approves or rejects aid.
            </p>
          </section>

          <section className="staff-card p-5 sm:p-6 space-y-3" aria-labelledby="ai-status-title">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-blue-700" aria-hidden="true" />
              <h2 id="ai-status-title" className="text-base font-bold text-slate-900">
                How AI is used in this project
              </h2>
            </div>
            {aiStatus?.aiVisionConfigured ? (
              <p className="text-sm leading-relaxed text-slate-700">
                <strong>Gemini AI is connected.</strong> It can help answer citizen safety questions and, for new damage photos, describe visible damage, suggest a category, and flag poor image clarity. Staff must verify the result.
              </p>
            ) : aiStatus ? (
              <p className="text-sm leading-relaxed text-slate-700">
                <strong>Gemini AI is currently off.</strong> This project copy has no Gemini API key configured, so it is not generating AI answers or analyzing damage photos. The citizen assistant uses prepared safety guidance. Photo GPS/date metadata and duplicate-image checks still run, but those are programmed checks, not AI.
              </p>
            ) : (
              <p className="text-sm leading-relaxed text-slate-700">
                AI connection status is unavailable. Open an individual report to see whether an AI result was recorded for its photo.
              </p>
            )}
            <p className="text-xs leading-relaxed text-slate-500">
              {aiStatus?.aiImageDetectorConfigured
                ? 'An AI-image detector is also configured; its result is only a warning for staff review.'
                : 'AI-generated-image detection is not configured. The project can still check whether a photo contains creator metadata, but that alone cannot prove a photo is real.'}
            </p>
          </section>

          <section className="grid gap-3 sm:grid-cols-3" aria-label="Work counts">
            {[
              ['Awaiting review', awaitingReview, 'Start with these'],
              ['Needs a field visit', needsFieldVisit, 'Check the location'],
              ['Resolved', closedReports, 'Work completed'],
            ].map(([label, value, description]) => (
              <div key={String(label)} className="staff-card p-4">
                <p className="text-xs font-semibold text-slate-500">{label}</p>
                <p className="mt-1 text-2xl font-bold text-slate-900">{value}</p>
                <p className="mt-1 text-xs text-slate-500">{description}</p>
              </div>
            ))}
          </section>

          <section className="staff-card overflow-hidden" aria-labelledby="work-list-title">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
              <div>
                <h2 id="work-list-title" className="text-sm font-bold text-slate-900">
                  Reports needing attention
                </h2>
                <p className="mt-1 text-xs text-slate-500">Urgent and open reports appear first.</p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/demo-staff/reports')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:text-blue-800"
              >
                See all reports <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
            {openReports.length === 0 ? (
              <p className="p-6 text-sm text-slate-600">There are no open reports right now.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {openReports.slice(0, 6).map((report) => (
                  <li key={report.id}>
                    <button
                      type="button"
                      onClick={() => navigate(getReportDetailPath(report))}
                      className="flex w-full flex-wrap items-center justify-between gap-3 px-5 py-4 text-left hover:bg-slate-50"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-slate-900">
                          {report.title}
                        </span>
                        <span className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span>{report.referenceId}</span>
                          <span>•</span>
                          <span>{formatBackendCategory(report.category)}</span>
                          <span>•</span>
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3 w-3" aria-hidden="true" />
                            {report.locationLabel || 'Location not provided'}
                          </span>
                        </span>
                      </span>
                      <StatusBadge
                        label={formatBackendStatus(report.status)}
                        tone={backendStatusTone(report.status)}
                      />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <div className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed text-slate-600">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" aria-hidden="true" />
            <p>
              Response Officers can review all report types. Missing-person reporter contact details remain restricted to supervisors.
            </p>
          </div>
        </div>
      )}
    </StaffLayout>
  );
}
