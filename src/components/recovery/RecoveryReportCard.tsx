import { Calendar, ChevronRight, MapPin } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import type { RecoveryReport } from '../../services/recoveryService';
import { Button, Card, StatusBadge } from '../ui';
import {
  getRecoveryCategoryIcon,
  getRecoveryCategoryLabel,
  getRecoveryStatusMeta,
  getVerificationTierMeta,
  resolveRecoveryReportText,
} from './recoveryHelpers';

export interface RecoveryReportCardProps {
  report: RecoveryReport;
  onViewDetails: (report: RecoveryReport) => void;
}

export function RecoveryReportCard({ report, onViewDetails }: RecoveryReportCardProps) {
  const { language, t } = useLanguage();
  const Icon = getRecoveryCategoryIcon(report.category);
  const text = resolveRecoveryReportText(report, language);
  const statusMeta = getRecoveryStatusMeta(report.status, t);
  const tierMeta = getVerificationTierMeta(report.verificationTier, t);

  return (
    <Card className="space-y-3" padding="md">
      <div className="flex items-start gap-3">
        <div className="h-11 w-11 rounded-xl bg-royal-50 text-royal-600 flex items-center justify-center shrink-0">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="flex-1 min-w-0 space-y-1">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-xs font-semibold text-royal-600">
              {getRecoveryCategoryLabel(report.category, t)}
            </span>
            <StatusBadge label={statusMeta.label} tone={statusMeta.tone} />
          </div>
          <h3 className="text-base font-bold text-navy-900 leading-snug">{text.title}</h3>
        </div>
      </div>

      <div className="space-y-1.5 text-xs text-slate-600">
        <p className="flex items-center gap-1.5">
          <MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
          <span className="truncate">{report.locality}</span>
        </p>
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="inline-flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
            <span>{report.submittedAt}</span>
          </span>
          <StatusBadge label={tierMeta.label} tone={tierMeta.tone} />
        </div>
      </div>

      <Button
        variant="outline"
        fullWidth
        rightIcon={<ChevronRight className="h-4 w-4" aria-hidden="true" />}
        onClick={() => onViewDetails(report)}
      >
        {t.recovery.viewDetailsBtn}
      </Button>
    </Card>
  );
}
