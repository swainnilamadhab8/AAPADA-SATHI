import { Calendar, Clock, Hash, MapPin, ShieldCheck } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { AppShell } from '../components/layout';
import {
  getRecoveryCategoryIcon,
  getRecoveryCategoryLabel,
  getRecoveryStatusMeta,
  getVerificationTierMeta,
  resolveRecoveryReportText,
} from '../components/recovery';
import { Card, EmptyState, StatusBadge } from '../components/ui';
import { useRecovery } from '../context/RecoveryContext';
import { useLanguage } from '../i18n/LanguageContext';
import { ROUTES, recoveryDetailPath } from '../routes/routes';

export function RecoveryReportDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { language, t } = useLanguage();
  const { reports, getReportById } = useRecovery();

  const report = id ? getReportById(decodeURIComponent(id)) : undefined;

  if (!report) {
    return (
      <AppShell title={t.recovery.pageTitle} showBack>
        <EmptyState
          title={t.recovery.notFoundTitle}
          description={t.recovery.notFoundDesc}
          actionLabel={t.recovery.backToRecoveryMap}
          onAction={() => navigate(ROUTES.recoveryMap)}
        />
      </AppShell>
    );
  }

  const Icon = getRecoveryCategoryIcon(report.category);
  const text = resolveRecoveryReportText(report, language);
  const statusMeta = getRecoveryStatusMeta(report.status, t);
  const tierMeta = getVerificationTierMeta(report.verificationTier, t);

  const relatedReports =
    report.relatedReportIds
      ?.map((rid) => reports.find((r) => r.id === rid))
      .filter((r): r is NonNullable<typeof r> => Boolean(r)) ?? [];

  return (
    <AppShell title={t.recovery.pageTitle} showBack>
      <Card className="space-y-3">
        <div className="flex items-start gap-3">
          <div className="h-12 w-12 rounded-xl bg-royal-50 text-royal-600 flex items-center justify-center shrink-0">
            <Icon className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="flex-1 min-w-0 space-y-1">
            <span className="text-xs font-bold text-royal-600">
              {getRecoveryCategoryLabel(report.category, t)}
            </span>
            <h2 className="text-xl font-bold text-navy-900 leading-snug">{text.title}</h2>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <StatusBadge label={statusMeta.label} tone={statusMeta.tone} />
          <StatusBadge label={tierMeta.label} tone={tierMeta.tone} />
        </div>

        <p className="text-base text-slate-800 leading-relaxed">{text.shortDescription}</p>
      </Card>

      <Card className="space-y-2.5 text-sm text-slate-700">
        <div className="flex items-center gap-2">
          <Hash className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
          <span>
            <strong className="text-slate-900">{t.recovery.referenceIdLabel}:</strong>{' '}
            <span className="font-mono">{report.referenceId}</span>
          </span>
        </div>
        <div className="flex items-center gap-2">
          <MapPin className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
          <span>
            <strong className="text-slate-900">{t.recovery.localityLabel}:</strong>{' '}
            {report.locality}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Calendar className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
          <span>
            <strong className="text-slate-900">{t.recovery.submittedAtLabel}:</strong>{' '}
            {report.submittedAt}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
          <span>
            <strong className="text-slate-900">{t.recovery.verificationLabel}:</strong>{' '}
            {tierMeta.label}
          </span>
        </div>
      </Card>

      {/* Public Evidence (only when permitted and provided) */}
      {report.publicEvidenceAllowed &&
        report.evidenceImages &&
        report.evidenceImages.length > 0 && (
          <Card className="space-y-3">
            <h3 className="text-base font-bold text-navy-900">{t.recovery.evidenceTitle}</h3>
            <div className="grid grid-cols-2 gap-2.5">
              {report.evidenceImages.map((src, idx) => (
                <img
                  key={idx}
                  src={src}
                  alt={`${text.title} ${idx + 1}`}
                  className="w-full h-32 object-cover rounded-xl border border-slate-200"
                />
              ))}
            </div>
          </Card>
        )}

      {/* Status Timeline (only when actual events exist) */}
      {report.timeline && report.timeline.length > 0 && (
        <Card className="space-y-3">
          <h3 className="text-base font-bold text-navy-900">{t.recovery.timelineTitle}</h3>
          <ul className="space-y-3">
            {report.timeline.map((evt, idx) => {
              const meta = getRecoveryStatusMeta(evt.status, t);
              return (
                <li key={idx} className="flex items-start gap-3 text-sm">
                  <Clock className="h-4 w-4 text-royal-600 shrink-0 mt-1" aria-hidden="true" />
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <StatusBadge label={meta.label} tone={meta.tone} />
                      <span className="text-xs text-slate-500">{evt.timestamp}</span>
                    </div>
                    {evt.note && <p className="text-xs text-slate-700">{evt.note}</p>}
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      {/* Related Reports (only when backend supports) */}
      {relatedReports.length > 0 && (
        <Card className="space-y-3">
          <div className="space-y-0.5">
            <h3 className="text-base font-bold text-navy-900">
              {t.recovery.relatedReportsTitle}
            </h3>
            <p className="text-xs text-slate-600">{t.recovery.relatedReportsHint}</p>
          </div>
          <div className="space-y-2">
            {relatedReports.map((rel) => (
              <button
                key={rel.id}
                type="button"
                onClick={() => navigate(recoveryDetailPath(rel.id))}
                className="w-full text-left p-3 rounded-xl border border-slate-200 hover:border-royal-600 flex items-center justify-between gap-2"
              >
                <span className="text-sm font-semibold text-navy-900 truncate">
                  {resolveRecoveryReportText(rel, language).title}
                </span>
                <span className="font-mono text-xs text-slate-500 shrink-0">
                  {rel.referenceId}
                </span>
              </button>
            ))}
          </div>
        </Card>
      )}

      <p className="text-xs text-center text-slate-500 px-2">{t.recovery.privacyNotice}</p>
    </AppShell>
  );
}
