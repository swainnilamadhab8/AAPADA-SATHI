import type { LucideIcon } from 'lucide-react';
import type { StaffStatusTone } from '../types/staff';

export interface StatCardProps {
  label: string;
  value: number | string;
  delta?: string;
  icon: LucideIcon;
  tone?: StaffStatusTone;
}

const ICON_BG: Record<StaffStatusTone, string> = {
  urgent: 'bg-red-50 text-red-700 border-red-200',
  priority: 'bg-orange-50 text-orange-700 border-orange-200',
  pending: 'bg-blue-50 text-blue-700 border-blue-200',
  verified: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  resolved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  neutral: 'bg-slate-100 text-slate-700 border-slate-200',
};

export function StatCard({
  label,
  value,
  delta,
  icon: Icon,
  tone = 'neutral',
}: StatCardProps) {
  return (
    <div className="staff-card p-4 flex flex-col justify-between gap-3">
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          {label}
        </span>
        <span
          className={`h-8 w-8 rounded-lg border flex items-center justify-center shrink-0 ${ICON_BG[tone]}`}
        >
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
      </div>
      <div>
        <p className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
          {value}
        </p>
        {delta && <p className="mt-1 text-xs text-slate-500">{delta}</p>}
      </div>
    </div>
  );
}
