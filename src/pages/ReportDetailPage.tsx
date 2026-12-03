import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Clock,
  Hash,
  Lock,
  LogIn,
  MapPin,
  Share2,
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { AppShell } from '../components/layout';
import {
  getCitizenCategoryMeta,
  getCitizenStatusMeta,
} from '../components/reports/reportTrackingHelpers';
import {
  AlertBanner,
  Button,
  Card,
  EmptyState,
  ErrorState,
  ListenButton,
  LoadingState,
  StatusBadge,
  TextArea,
} from '../components/ui';
import { useLanguage } from '../i18n/LanguageContext';
import { ROUTES } from '../routes/routes';
import {
  fetchMyReportDetail,
  submitAdditionalInfo,
  type CitizenReportRecord,
} from '../services/myReportsService';

export function ReportDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { t } = useLanguage();
  const { isAuthenticated } = useAuth();

  const [report, setReport] = useState<CitizenReportRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorReason, setErrorReason] = useState<
    'unauthorized' | 'not_found' | 'network_error' | null
  >(null);

  const [showInfoForm, setShowInfoForm] = useState(false);
  const [infoText, setInfoText] = useState('');
  const [infoFiles, setInfoFiles] = useState<File[]>([]);
  const [infoError, setInfoError] = useState<string | undefined>();
  const [submittingInfo, setSubmittingInfo] = useState(false);
  const [infoSubmitMsg, setInfoSubmitMsg] = useState<string | null>(null);

  const loadDetail = useCallback(async () => {
    if (!isAuthenticated || !id) return;
    setLoading(true);
    setErrorReason(null);
    const res = await fetchMyReportDetail(decodeURIComponent(id));
    setLoading(false);
    if (res.ok) {
      setReport(res.report);
    } else {
      setErrorReason(res.reason);
    }
  }, [isAuthenticated, id]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  if (!isAuthenticated) {
    return (
      <AppShell title={t.myReports.pageTitle} showBack>
        <Card className="text-center py-8 px-5 space-y-4">
          <div className="mx-auto h-14 w-14 rounded-2xl bg-navy-900 text-white flex items-center justify-center">
            <Lock className="h-7 w-7" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-navy-900">
              {t.home.recentReportsGuestTitle}
            </h2>
            <p className="text-sm text-slate-600 max-w-xs mx-auto">
              {t.home.recentReportsGuestDesc}
            </p>
          </div>
          <Button
            variant="primary"
            fullWidth
            leftIcon={<LogIn className="h-5 w-5" aria-hidden="true" />}
            onClick={() => navigate(ROUTES.login)}
          >
            {t.home.recentReportsLoginBtn}
          </Button>
        </Card>
      </AppShell>
    );
  }

  const handleSubmitAdditionalInfo = async () => {
    if (!report) return;
    if (!infoText.trim()) {
      setInfoError(t.myReports.additionalTextError);
      return;
    }
    setInfoError(undefined);
    setSubmittingInfo(true);
    const res = await submitAdditionalInfo(report.id, infoText.trim(), infoFiles);
    setSubmittingInfo(false);
    if (res.ok) {
      setInfoSubmitMsg(t.myReports.infoSubmittedNotice);
      setShowInfoForm(false);
      setInfoText('');
      setInfoFiles([]);
      void loadDetail();
    } else if (res.reason === 'locked') {
      setInfoSubmitMsg(t.myReports.lockedNotice);
    } else if (res.reason === 'backend_unavailable') {
      setInfoSubmitMsg(t.damageReport.backendUnavailableDesc);
    } else {
      setInfoSubmitMsg(t.damageReport.submitErrorDesc);
    }
  };

  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleShareAck = async () => {
    if (!report || !canShare) return;
    try {
      await navigator.share({
        title: report.title,
        text: `${report.title}${report.referenceId ? `\n${report.referenceId}` : ''}\n${report.submittedAt}`,
      });
    } catch {
      // Cancelled
    }
  };

  return (
    <AppShell title={t.myReports.pageTitle} showBack>
      {loading ? (
        <LoadingState />
      ) : errorReason === 'unauthorized' ? (
        <Card className="text-center py-8 px-5 space-y-4 border-red-200 bg-red-50/40">
          <div className="mx-auto h-14 w-14 rounded-2xl bg-red-100 text-red-600 flex items-center justify-center">
            <AlertTriangle className="h-7 w-7" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-navy-900">{t.myReports.unauthorizedTitle}</h2>
            <p className="text-sm text-slate-700">{t.myReports.unauthorizedDesc}</p>
          </div>
          <Button variant="outline" onClick={() => navigate(ROUTES.myReports)}>
            {t.myReports.backToMyReports}
          </Button>
        </Card>
      ) : errorReason === 'network_error' ? (
        <ErrorState onRetry={() => void loadDetail()} />
      ) : !report ? (
        <EmptyState
          title={t.myReports.notFoundTitle}
          description={t.myReports.notFoundDesc}
          actionLabel={t.myReports.backToMyReports}
          onAction={() => navigate(ROUTES.myReports)}
        />
      ) : (
        (() => {
          const catMeta = getCitizenCategoryMeta(report.category, t);
          const statusMeta = getCitizenStatusMeta(report.status, t);
          const isLocked = Boolean(report.locked || report.status === 'closed');

          return (
            <div className="space-y-4">
              {/* A. Report Overview */}
              <Card className="space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs font-bold text-royal-600">{catMeta.label}</span>
                  <StatusBadge label={statusMeta.label} tone={statusMeta.tone} />
                </div>

                <h2 className="text-xl font-bold text-navy-900 leading-snug">{report.title}</h2>
                <p className="text-xs text-slate-600">{statusMeta.meaning}</p>
                <p className="text-base text-slate-800 leading-relaxed pt-1">
                  {report.description}
                </p>

                <ListenButton
                  text={`${report.title}. ${statusMeta.label}. ${statusMeta.meaning}. ${report.description}`}
                />

                <div className="space-y-1.5 text-xs text-slate-600 pt-2 border-t border-slate-100">
                  {report.referenceId && (
                    <p className="flex items-center gap-1.5">
                      <Hash className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                      <span className="font-mono">{report.referenceId}</span>
                    </p>
                  )}
                  <p className="flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    <span>{report.submittedAt}</span>
                  </p>
                  {report.updatedAt && (
                    <p className="flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                      <span>
                        {t.myReports.lastUpdatedLabel}: {report.updatedAt}
                      </span>
                    </p>
                  )}
                  {(report.assignedDepartment || report.assignedQueueRole) && (
                    <p className="pt-1 text-slate-700">
                      <strong>Assigned Desk:</strong>{' '}
                      {report.assignedDepartment || report.assignedQueueRole}
                      {report.assignedDepartment && report.assignedQueueRole
                        ? ` (${report.assignedQueueRole})`
                        : ''}
                    </p>
                  )}
                  {report.latestUpdate && (
                    <p className="text-slate-700">
                      <strong>{t.myReports.latestUpdateLabel}:</strong> {report.latestUpdate}
                    </p>
                  )}
                  {report.staffReviewNote && (
                    <p className="text-slate-800 bg-slate-50 border border-slate-200 rounded-lg p-2 mt-1">
                      <strong>{t.myReports.detailStaffNoteLabel}:</strong> {report.staffReviewNote}
                    </p>
                  )}
                </div>
              </Card>

              {/* E. Additional Information Request */}
              {report.infoRequest && (
                <div className="space-y-3">
                  <AlertBanner
                    severity="warning"
                    title={t.myReports.infoRequestTitle}
                    message={report.infoRequest.message}
                    action={
                      !isLocked && !showInfoForm ? (
                        <Button variant="primary" onClick={() => setShowInfoForm(true)}>
                          {t.myReports.provideInfoBtn}
                        </Button>
                      ) : undefined
                    }
                  />

                  {report.infoRequest.requiredDetails && (
                    <p className="text-xs text-slate-700 px-1">
                      <strong>{t.myReports.infoRequestRequiredLabel}:</strong>{' '}
                      {report.infoRequest.requiredDetails}
                    </p>
                  )}
                  {report.infoRequest.deadline && (
                    <p className="text-xs text-slate-700 px-1">
                      <strong>{t.myReports.infoRequestDeadlineLabel}:</strong>{' '}
                      {report.infoRequest.deadline}
                    </p>
                  )}

                  {showInfoForm && !isLocked && (
                    <Card className="space-y-3">
                      <TextArea
                        label={t.myReports.additionalTextLabel}
                        placeholder={t.myReports.additionalTextPlaceholder}
                        required
                        error={infoError}
                        value={infoText}
                        onChange={(e) => setInfoText(e.target.value)}
                      />
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        multiple
                        onChange={(e) =>
                          setInfoFiles(e.target.files ? Array.from(e.target.files) : [])
                        }
                        className="text-xs text-slate-600"
                      />
                      <div className="grid grid-cols-2 gap-2.5">
                        <Button variant="outline" onClick={() => setShowInfoForm(false)}>
                          {t.common.cancel}
                        </Button>
                        <Button
                          variant="primary"
                          loading={submittingInfo}
                          onClick={() => void handleSubmitAdditionalInfo()}
                        >
                          {t.myReports.submitInfoBtn}
                        </Button>
                      </div>
                    </Card>
                  )}
                </div>
              )}

              {infoSubmitMsg && (
                <p className="text-sm font-semibold text-teal-700 bg-teal-50 border border-teal-200 rounded-xl p-3">
                  {infoSubmitMsg}
                </p>
              )}

              {/* B. Location */}
              {report.locationLabel && (
                <Card className="space-y-2">
                  <h3 className="text-base font-bold text-navy-900">
                    {t.myReports.detailLocationTitle}
                  </h3>
                  <p className="text-sm text-slate-700 flex items-start gap-2">
                    <MapPin className="h-4 w-4 text-royal-600 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{report.locationLabel}</span>
                  </p>
                  {typeof report.latitude === 'number' && typeof report.longitude === 'number' && (
                    <p className="text-xs font-mono text-slate-500 pl-6">
                      {report.latitude.toFixed(4)}, {report.longitude.toFixed(4)}
                      {report.locationAccuracy ? ` (${report.locationAccuracy})` : ''}
                    </p>
                  )}
                </Card>
              )}

              {/* C. Evidence */}
              {report.evidence && report.evidence.length > 0 && (
                <Card className="space-y-3">
                  <h3 className="text-base font-bold text-navy-900">
                    {t.myReports.detailEvidenceTitle}
                  </h3>
                  <div className="space-y-3">
                    {report.evidence.map((ev, idx) => (
                      <div key={idx} className="space-y-1.5">
                        <img
                          src={ev.url}
                          alt={`${report.title} ${idx + 1}`}
                          className="w-full h-44 object-cover rounded-xl border border-slate-200"
                        />
                        {ev.uploadedAt && (
                          <p className="text-xs text-slate-500">{ev.uploadedAt}</p>
                        )}
                        {ev.aiAssessment && (
                          <p className="text-xs text-slate-700 bg-royal-50 rounded-lg p-2">
                            <strong>{t.myReports.detailAiAssessmentLabel}:</strong>{' '}
                            {ev.aiAssessment}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </Card>
              )}

              {/* D. Status Timeline */}
              {report.timeline && report.timeline.length > 0 && (
                <Card className="space-y-3">
                  <h3 className="text-base font-bold text-navy-900">
                    {t.myReports.detailTimelineTitle}
                  </h3>
                  <ul className="space-y-3">
                    {report.timeline.map((evt, idx) => {
                      const evtMeta = getCitizenStatusMeta(evt.status, t);
                      return (
                        <li
                          key={idx}
                          className="border-l-2 border-royal-200 pl-3 space-y-1 text-sm"
                        >
                          <div className="flex items-center gap-2 flex-wrap">
                            <StatusBadge label={evtMeta.label} tone={evtMeta.tone} />
                            <span className="text-xs text-slate-500">{evt.timestamp}</span>
                          </div>
                          {evt.explanation && (
                            <p className="text-xs text-slate-700">{evt.explanation}</p>
                          )}
                          {evt.staffNote && (
                            <p className="text-xs text-slate-700 bg-slate-50 rounded-lg p-2 border border-slate-200">
                              <strong>{t.myReports.detailStaffNoteLabel}:</strong> {evt.staffNote}
                            </p>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </Card>
              )}

              {canShare && (
                <Button
                  variant="outline"
                  fullWidth
                  leftIcon={<Share2 className="h-5 w-5" aria-hidden="true" />}
                  onClick={() => void handleShareAck()}
                >
                  {t.myReports.shareAcknowledgementBtn}
                </Button>
              )}
            </div>
          );
        })()
      )}
    </AppShell>
  );
}
