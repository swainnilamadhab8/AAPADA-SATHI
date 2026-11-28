import { AlertTriangle, CheckCircle2, ChevronRight, Info, ShieldAlert } from 'lucide-react';
import { Card } from './Card';
import { StatusBadge } from './StatusBadge';

export type OfficialAlertSeverity = 'critical' | 'warning' | 'advisory' | 'info';

export interface OfficialAlert {
  id: string;
  title: string;
  category: string;
  severity: OfficialAlertSeverity;
  severityLabel: string;
  message: string;
  timestamp: string;
}

export interface OfficialAlertCardProps {
  alert: OfficialAlert | null;
  emptyTitle: string;
  emptySubtitle: string;
  viewDetailsLabel: string;
  onViewDetails?: (alert: OfficialAlert) => void;
  onOpenCenter?: () => void;
}

const severityConfig: Record<
  OfficialAlertSeverity,
  { container: string; iconBg: string; badgeTone: 'critical' | 'warning' | 'info' | 'success'; icon: typeof Info }
> = {
  critical: {
    container: 'bg-red-50 border-red-300 text-red-950',
    iconBg: 'bg-red-600 text-white',
    badgeTone: 'critical',
    icon: ShieldAlert,
  },
  warning: {
    container: 'bg-amber-50 border-amber-300 text-amber-950',
    iconBg: 'bg-amber-600 text-white',
    badgeTone: 'warning',
    icon: AlertTriangle,
  },
  advisory: {
    container: 'bg-royal-50 border-royal-200 text-navy-900',
    iconBg: 'bg-royal-600 text-white',
    badgeTone: 'info',
    icon: Info,
  },
  info: {
    container: 'bg-teal-50 border-teal-200 text-navy-900',
    iconBg: 'bg-teal-600 text-white',
    badgeTone: 'success',
    icon: Info,
  },
};

export function OfficialAlertCard({
  alert,
  emptyTitle,
  emptySubtitle,
  viewDetailsLabel,
  onViewDetails,
  onOpenCenter,
}: OfficialAlertCardProps) {
  if (!alert) {
    const content = (
      <>
        <div className="h-11 w-11 rounded-xl bg-teal-600 text-white flex items-center justify-center shrink-0">
          <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
        </div>
        <div className="flex-1 min-w-0 space-y-0.5">
          <p className="text-base font-bold text-navy-900 leading-snug">{emptyTitle}</p>
          <p className="text-sm text-slate-600 leading-snug">{emptySubtitle}</p>
        </div>
        {onOpenCenter && <ChevronRight className="h-5 w-5 text-slate-400 shrink-0" aria-hidden="true" />}
      </>
    );

    if (onOpenCenter) {
      return (
        <button
          type="button"
          onClick={onOpenCenter}
          className="w-full text-left bg-teal-50/70 rounded-2xl border border-teal-200 shadow-card p-4 min-h-14 flex items-center gap-3.5 hover:border-teal-600 transition-colors"
        >
          {content}
        </button>
      );
    }

    return (
      <Card className="bg-teal-50/70 border-teal-200 flex items-center gap-3.5" padding="md">
        {content}
      </Card>
    );
  }

  const cfg = severityConfig[alert.severity];
  const Icon = cfg.icon;

  return (
    <div
      role="alert"
      className={`rounded-2xl border-2 p-4 shadow-card space-y-3 ${cfg.container}`}
    >
      <div className="flex items-start gap-3">
        <div className={`h-11 w-11 rounded-xl flex items-center justify-center shrink-0 ${cfg.iconBg}`}>
          <Icon className="h-6 w-6" aria-hidden="true" />
        </div>
        <div className="flex-1 min-w-0 space-y-1">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <StatusBadge label={alert.severityLabel} tone={cfg.badgeTone} />
            <span className="text-xs font-medium opacity-80">{alert.category}</span>
          </div>
          <h2 className="text-base font-bold leading-snug">{alert.title}</h2>
        </div>
      </div>

      <p className="text-sm leading-relaxed">{alert.message}</p>

      <div className="flex items-center justify-between gap-2 pt-1 border-t border-black/10">
        <span className="text-xs font-medium opacity-80">{alert.timestamp}</span>
        {onViewDetails && (
          <button
            type="button"
            onClick={() => onViewDetails(alert)}
            className="inline-flex items-center gap-1 text-sm font-bold min-h-10 px-2 rounded-lg hover:bg-black/5"
          >
            <span>{viewDetailsLabel}</span>
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}
