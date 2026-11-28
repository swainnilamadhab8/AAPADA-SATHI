import React from 'react';
import { StatusBadge } from './StatusBadge';

export interface StaffPageHeaderProps {
  title: string;
  subtitle: string;
  badgeLabel?: string;
  actions?: React.ReactNode;
}

export function StaffPageHeader({
  title,
  subtitle,
  badgeLabel,
  actions,
}: StaffPageHeaderProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="space-y-1 min-w-0">
        <div className="flex items-center gap-2.5 flex-wrap">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            {title}
          </h2>
          {badgeLabel && <StatusBadge label={badgeLabel} tone="pending" />}
        </div>
        <p className="text-sm text-slate-600">{subtitle}</p>
      </div>
      {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}
