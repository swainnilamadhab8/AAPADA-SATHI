import { AlertTriangle, Bell, Info, ShieldAlert } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import type { AlertSeverity } from '../../services/alertsService';
import { getSeverityLabel } from './alertHelpers';

const severityStyles: Record<
  AlertSeverity,
  { badge: string; icon: typeof Info }
> = {
  critical: {
    badge: 'bg-red-50 text-red-700 border-red-200',
    icon: ShieldAlert,
  },
  warning: {
    badge: 'bg-amber-50 text-amber-800 border-amber-300',
    icon: AlertTriangle,
  },
  advisory: {
    badge: 'bg-royal-50 text-royal-700 border-royal-200',
    icon: Info,
  },
  info: {
    badge: 'bg-teal-50 text-teal-700 border-teal-200',
    icon: Bell,
  },
};

export function AlertSeverityBadge({ severity }: { severity: AlertSeverity }) {
  const { t } = useLanguage();
  const cfg = severityStyles[severity];
  const Icon = cfg.icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border leading-none ${cfg.badge}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{getSeverityLabel(severity, t)}</span>
    </span>
  );
}
