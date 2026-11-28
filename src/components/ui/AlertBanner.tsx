import React from 'react';
import { AlertTriangle, CheckCircle2, Info, ShieldAlert } from 'lucide-react';

export type AlertSeverity = 'info' | 'safe' | 'warning' | 'critical';

export interface AlertBannerProps {
  severity?: AlertSeverity;
  title: string;
  message: string;
  action?: React.ReactNode;
}

const severityStyles: Record<
  AlertSeverity,
  { container: string; iconBg: string; icon: React.ReactNode }
> = {
  info: {
    container: 'bg-royal-50 border-royal-200 text-navy-900',
    iconBg: 'bg-royal-600 text-white',
    icon: <Info className="h-5 w-5" aria-hidden="true" />,
  },
  safe: {
    container: 'bg-teal-50 border-teal-200 text-navy-900',
    iconBg: 'bg-teal-600 text-white',
    icon: <CheckCircle2 className="h-5 w-5" aria-hidden="true" />,
  },
  warning: {
    container: 'bg-amber-50 border-amber-300 text-amber-950',
    iconBg: 'bg-amber-600 text-white',
    icon: <AlertTriangle className="h-5 w-5" aria-hidden="true" />,
  },
  critical: {
    container: 'bg-red-50 border-red-300 text-red-950',
    iconBg: 'bg-red-600 text-white',
    icon: <ShieldAlert className="h-5 w-5" aria-hidden="true" />,
  },
};

export function AlertBanner({
  severity = 'info',
  title,
  message,
  action,
}: AlertBannerProps) {
  const styles = severityStyles[severity];
  return (
    <div
      role={severity === 'critical' || severity === 'warning' ? 'alert' : 'status'}
      className={`rounded-2xl border p-4 flex items-start gap-3 shadow-card ${styles.container}`}
    >
      <div className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${styles.iconBg}`}>
        {styles.icon}
      </div>
      <div className="flex-1 min-w-0 space-y-1">
        <p className="text-base font-bold leading-snug">{title}</p>
        <p className="text-sm leading-relaxed opacity-90">{message}</p>
        {action && <div className="pt-1.5">{action}</div>}
      </div>
    </div>
  );
}
