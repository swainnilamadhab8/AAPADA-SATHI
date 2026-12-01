import { Calendar, ChevronRight, Clock, MapPin } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import type { CitizenReportRecord } from '../../services/myReportsService';
import { Button, Card, StatusBadge } from '../ui';
import { getCitizenCategoryMeta, getCitizenReportProgress, getCitizenStatusMeta } from './reportTrackingHelpers';

export interface CitizenReportListCardProps {
  report: CitizenReportRecord;
  onViewDetails: (report: CitizenReportRecord) => void;
}

export function CitizenReportListCard({ report, onViewDetails }: CitizenReportListCardProps) {
  const { t } = useLanguage();
  const catMeta = getCitizenCategoryMeta(report.category, t);
  const statusMeta = getCitizenStatusMeta(report.status, t);
  const progress = getCitizenReportProgress(report.status);
  const Icon = catMeta.icon;

  const rejectionReason =
    report.status === 'unable_to_verify'
      ? report.rejectionReason ||
        report.evidenceVerification?.staffDecision?.reason ||
        report.evidenceVerification?.staffDecision?.note ||
        null
      : null;

  return (
    <Card className="space-y-3" padding="md">
      <div className="flex items-start gap-3">
        {report.thumbnailUrl ? (
          <img
            src={report.thumbnailUrl}
            alt={report.title}
            className="h-12 w-12 rounded-xl object-cover border border-slate-200 shrink-0"
          />
        ) : (
          <div className="h-11 w-11 rounded-xl bg-royal-50 text-royal-600 flex items-center justify-center shrink-0">
            <Icon className="h-5 w-5" aria-hidden="true" />
          </div>
        )}

        <div className="flex-1 min-w-0 space-y-1">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-xs font-bold text-royal-600">{catMeta.label}</span>
            <StatusBadge label={statusMeta.label} tone={statusMeta.tone} />
          </div>
          <h3 className="text-base font-bold text-navy-900 leading-snug">{report.title}</h3>
          {report.referenceId && (
            <p className="text-xs font-mono text-slate-500">{report.referenceId}</p>
          )}
        </div>
      </div>

      <div className="space-y-1 text-xs text-slate-600">
        {report.locationLabel && (
          <p className="flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
            <span className="truncate">{report.locationLabel}</span>
          </p>
        )}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="inline-flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
            <span>{report.submittedAt}</span>
          </span>
          {report.updatedAt && (
            <span className="inline-flex items-center gap-1 text-slate-500">
              <Clock className="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
              <span>
                {t.myReports.lastUpdatedLabel}: {report.updatedAt}
              </span>
            </span>
          )}
        </div>
      </div>

      <div className="space-y-2">
        <div
          className="h-2 w-full rounded-full bg-slate-100 overflow-hidden"
          role="progressbar"
          aria-valuenow={progress.percent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={statusMeta.label}
        >
          <div
            className={`h-full rounded-full transition-all ${progress.toneClass}`}
            style={{ width: `${progress.percent}%` }}
          />
        </div>

        {report.status === 'info_required' && report.infoRequest?.message && (
          <div className="rounded-xl bg-amber-50 border border-amber-200 p-2.5 text-xs text-amber-950">
            <span className="font-bold">{t.myReports.statusInfoRequired}: </span>
            <span>{report.infoRequest.message}</span>
          </div>
        )}

        {rejectionReason && (
          <div className="rounded-xl bg-red-50 border border-red-200 p-2.5 text-xs text-red-900">
            <span className="font-bold">{t.myReports.statusUnableToVerify}: </span>
            <span>{rejectionReason}</span>
          </div>
        )}
      </div>

      <Button
        variant="outline"
        fullWidth
        rightIcon={<ChevronRight className="h-4 w-4" aria-hidden="true" />}
        onClick={() => onViewDetails(report)}
      >
        {t.myReports.viewDetailsBtn}
      </Button>
    </Card>
  );
}
