import React from 'react';

export type StatusTone = 'info' | 'success' | 'warning' | 'critical' | 'neutral';

export interface StatusBadgeProps {
  label: string;
  tone?: StatusTone;
  icon?: React.ReactNode;
}

const toneClasses: Record<StatusTone, string> = {
  info: 'bg-royal-50 text-royal-700 border-royal-200',
  success: 'bg-teal-50 text-teal-700 border-teal-200',
  warning: 'bg-amber-50 text-amber-800 border-amber-200',
  critical: 'bg-red-50 text-red-700 border-red-200',
  neutral: 'bg-slate-100 text-slate-700 border-slate-200',
};

export function StatusBadge({ label, tone = 'neutral', icon }: StatusBadgeProps) {
  return (
    <span
      className={[
        'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border leading-none',
        toneClasses[tone],
      ].join(' ')}
    >
      {icon && <span className="shrink-0">{icon}</span>}
      <span>{label}</span>
    </span>
  );
}
