import { useCallback, useEffect, useState } from 'react';
import { Calendar, CheckCircle2, Clock, Hash, Lock, Phone, XCircle } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { AppShell } from '../components/layout';
import { getReliefStatusMeta } from '../components/relief/reliefHelpers';
import {
  AlertBanner,
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  StatusBadge,
  TextArea,
} from '../components/ui';
import { useLanguage } from '../i18n/LanguageContext';
import { ROUTES } from '../routes/routes';
import {
  fetchReliefApplicationDetail,
  submitReliefAdditionalInfo,
  type ReliefApplicationRecord,
} from '../services/reliefService';

export function ReliefDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { t } = useLanguage();
  const { isAuthenticated } = useAuth();

  const [app, setApp] = useState<ReliefApplicationRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorReason, setErrorReason] = useState<
    'unauthorized' | 'not_found' | 'network_error' | null
  >(null);

  const [showInfoForm, setShowInfoForm] = useState(false);
  const [infoText, setInfoText] = useState('');
  const [infoFiles, setInfoFiles] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const loadDetail = useCallback(async () => {
    if (!isAuthenticated || !id) return;
    setLoading(true);
    setErrorReason(null);
    const res = await fetchReliefApplicationDetail(decodeURIComponent(id));
    setLoading(false);
    if (res.ok) setApp(res.application);
    else setErrorReason(res.reason);
  }, [isAuthenticated, id]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  if (!isAuthenticated) {
    return (
      <AppShell title={t.relief.pageTitle} showBack>
        <Card className="text-center py-8 px-5 space-y-4">
          <div className="mx-auto h-14 w-14 rounded-2xl bg-navy-900 text-white flex items-center justify-center">
            <Lock className="h-7 w-7" aria-hidden="true" />
          </div>
          <p className="text-sm text-slate-600">{t.home.recentReportsGuestDesc}</p>
          <Button variant="primary" fullWidth onClick={() => navigate(ROUTES.login)}>
            {t.home.recentReportsLoginBtn}
          </Button>
        </Card>
      </AppShell>
    );
  }

  const handleSubmitInfo = async () => {
    if (!app || !infoText.trim()) return;
    setSubmitting(true);
    const res = await submitReliefAdditionalInfo(app.id, infoText.trim(), infoFiles);
    setSubmitting(false);
    if (res.ok) {
      setInfoMsg(t.myReports.infoSubmittedNotice);
      setShowInfoForm(false);
      setInfoText('');
      setInfoFiles([]);
      void loadDetail();
    } else {
      setInfoMsg(
        res.reason === 'backend_unavailable'
          ? t.damageReport.backendUnavailableDesc
          : t.damageReport.submitErrorDesc
      );
    }
  };

  return (
    <AppShell title={t.relief.pageTitle} showBack>
      {loading ? (
        <LoadingState />
      ) : errorReason === 'unauthorized' ? (
        <EmptyState
          title={t.myReports.unauthorizedTitle}
          description={t.myReports.unauthorizedDesc}
          actionLabel={t.relief.backToRelief}
          onAction={() => navigate(ROUTES.relief)}
        />
      ) : errorReason === 'network_error' ? (
        <ErrorState onRetry={() => void loadDetail()} />
      ) : !app ? (
        <EmptyState
          title={t.relief.notFoundTitle}
          description={t.relief.notFoundDesc}
          actionLabel={t.relief.backToRelief}
          onAction={() => navigate(ROUTES.relief)}
        />
      ) : (
        (() => {
          const statusMeta = getReliefStatusMeta(app.status, t);
          return (
            <div className="space-y-4">
              <Card className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-xl font-bold text-navy-900">{app.programName}</h2>
                  <StatusBadge label={statusMeta.label} tone={statusMeta.tone} />
                </div>
                <p className="text-sm text-slate-700">{app.lossDescription}</p>
                <div className="space-y-1 text-xs text-slate-600 pt-2 border-t border-slate-100">
                  {app.applicationId && (
                    <p className="flex items-center gap-1.5">
                      <Hash className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                      <span className="font-mono">{app.applicationId}</span>
                    </p>
                  )}
                  <p className="flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    <span>{app.submittedAt}</span>
                  </p>
                </div>
              </Card>

              {app.infoRequest && (
                <div className="space-y-3">
                  <AlertBanner
                    severity="warning"
                    title={t.myReports.infoRequestTitle}
                    message={app.infoRequest.message}
                    action={
                      !showInfoForm ? (
                        <Button variant="primary" onClick={() => setShowInfoForm(true)}>
                          {t.myReports.provideInfoBtn}
                        </Button>
                      ) : undefined
                    }
                  />
                  {showInfoForm && (
                    <Card className="space-y-3">
                      <TextArea
                        label={t.myReports.additionalTextLabel}
                        placeholder={t.myReports.additionalTextPlaceholder}
                        value={infoText}
                        onChange={(e) => setInfoText(e.target.value)}
                      />
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,application/pdf"
                        multiple
                        onChange={(e) =>
                          setInfoFiles(e.target.files ? Array.from(e.target.files) : [])
                        }
                        className="text-xs text-slate-600"
                      />
                      <Button
                        variant="primary"
                        fullWidth
                        loading={submitting}
                        onClick={() => void handleSubmitInfo()}
                      >
                        {t.myReports.submitInfoBtn}
                      </Button>
                    </Card>
                  )}
                </div>
              )}

              {infoMsg && (
                <p className="text-sm font-semibold text-teal-700 bg-teal-50 border border-teal-200 rounded-xl p-3">
                  {infoMsg}
                </p>
              )}

              {app.documentChecklist && app.documentChecklist.length > 0 && (
                <Card className="space-y-2.5">
                  <h3 className="text-base font-bold text-navy-900">
                    {t.relief.requiredDocsLabel}
                  </h3>
                  <ul className="space-y-1.5 text-sm">
                    {app.documentChecklist.map((doc, idx) => (
                      <li key={idx} className="flex items-center gap-2">
                        {doc.uploaded ? (
                          <CheckCircle2 className="h-4 w-4 text-teal-600 shrink-0" />
                        ) : (
                          <XCircle className="h-4 w-4 text-amber-600 shrink-0" />
                        )}
                        <span>{doc.label}</span>
                      </li>
                    ))}
                  </ul>
                </Card>
              )}

              {app.timeline && app.timeline.length > 0 && (
                <Card className="space-y-3">
                  <h3 className="text-base font-bold text-navy-900">
                    {t.myReports.detailTimelineTitle}
                  </h3>
                  <ul className="space-y-2.5">
                    {app.timeline.map((evt, idx) => {
                      const meta = getReliefStatusMeta(evt.status, t);
                      return (
                        <li key={idx} className="flex items-start gap-2.5 text-sm">
                          <Clock className="h-4 w-4 text-royal-600 shrink-0 mt-1" />
                          <div>
                            <StatusBadge label={meta.label} tone={meta.tone} />
                            <p className="text-xs text-slate-500 mt-0.5">{evt.timestamp}</p>
                            {evt.note && <p className="text-xs text-slate-700 mt-0.5">{evt.note}</p>}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </Card>
              )}

              {app.officialContact && (
                <Card className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-navy-900">
                    {t.relief.officialContactLabel}
                  </span>
                  <a
                    href={`tel:${app.officialContact}`}
                    className="inline-flex items-center gap-1.5 text-sm font-bold text-royal-600"
                  >
                    <Phone className="h-4 w-4" aria-hidden="true" />
                    <span>{app.officialContact}</span>
                  </a>
                </Card>
              )}
            </div>
          );
        })()
      )}
    </AppShell>
  );
}
