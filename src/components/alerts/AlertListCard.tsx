import { ChevronRight, Clock, MapPin, Radio } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import type { DisasterAlert } from '../../services/alertsService';
import { getCategoryLabel, resolveAlertContent } from './alertHelpers';
import { AlertSeverityBadge } from './AlertSeverityBadge';

export interface AlertListCardProps {
  alert: DisasterAlert;
  isRead: boolean;
  onViewDetails: (alert: DisasterAlert) => void;
}

const cardBorderBySeverity = {
  critical: 'border-red-300 bg-red-50/30',
  warning: 'border-amber-300 bg-amber-50/20',
  advisory: 'border-royal-200 bg-white',
  info: 'border-slate-200 bg-white',
} as const;

export function AlertListCard({ alert, isRead, onViewDetails }: AlertListCardProps) {
  const { language, t } = useLanguage();
  const content = resolveAlertContent(alert, language);
  const locationText = alert.affectedAreas.join(', ');

  return (
    <article
      className={[
        'rounded-2xl border-2 p-4 shadow-card space-y-3 transition-colors',
        cardBorderBySeverity[alert.severity],
      ].join(' ')}
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <AlertSeverityBadge severity={alert.severity} />
          <span className="text-xs font-semibold text-slate-600">
            {getCategoryLabel(alert.category, t)}
          </span>
        </div>

        <span
          className={[
            'inline-flex items-center gap-1.5 text-xs font-semibold',
            isRead ? 'text-slate-500' : 'text-royal-600',
          ].join(' ')}
        >
          {!isRead && (
            <span className="h-2 w-2 rounded-full bg-royal-600 shrink-0" aria-hidden="true" />
          )}
          <span>{isRead ? t.alerts.readBadge : t.alerts.unreadBadge}</span>
        </span>
      </div>

      <div className="space-y-1">
        <h3 className="text-base font-bold text-navy-900 leading-snug">{content.title}</h3>
        <p className="text-sm text-slate-700 leading-relaxed">{content.shortDescription}</p>
      </div>

      <div className="space-y-1.5 text-xs text-slate-600">
        {locationText && (
          <p className="flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
            <span className="truncate">{locationText}</span>
          </p>
        )}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="inline-flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
            <span>{alert.issuedAt}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Radio className="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
            <span>{alert.source}</span>
          </span>
        </div>
      </div>

      <button
        type="button"
        onClick={() => onViewDetails(alert)}
        className="w-full min-h-12 px-4 py-2.5 rounded-xl bg-white border border-slate-200 hover:border-royal-600 text-royal-600 font-bold text-sm flex items-center justify-between transition-colors"
      >
        <span>{t.alerts.viewDetails}</span>
        <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
      </button>
    </article>
  );
}
