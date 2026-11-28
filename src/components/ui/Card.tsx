import React from 'react';
import { ChevronRight } from 'lucide-react';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  padding?: 'none' | 'sm' | 'md' | 'lg';
  elevated?: boolean;
}

const paddingMap = {
  none: '',
  sm: 'p-3',
  md: 'p-4',
  lg: 'p-5',
};

export function Card({
  padding = 'md',
  elevated = true,
  className = '',
  children,
  ...props
}: CardProps) {
  return (
    <div
      className={[
        'bg-white rounded-2xl border border-slate-200',
        elevated ? 'shadow-card' : '',
        paddingMap[padding],
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...props}
    >
      {children}
    </div>
  );
}

export interface ActionCardProps {
  title: string;
  description?: string;
  icon: React.ReactNode;
  accent?: 'royal' | 'teal' | 'navy' | 'danger';
  badge?: string;
  onClick?: () => void;
}

const accentStyles = {
  royal: 'bg-royal-50 text-royal-600',
  teal: 'bg-teal-50 text-teal-600',
  navy: 'bg-slate-100 text-navy-900',
  danger: 'bg-red-50 text-red-600',
};

export function ActionCard({
  title,
  description,
  icon,
  accent = 'royal',
  badge,
  onClick,
}: ActionCardProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full text-left bg-white rounded-2xl border border-slate-200 shadow-card p-4 min-h-14 flex items-center gap-3.5 hover:border-royal-600 active:scale-[0.99] transition-all"
    >
      <div
        className={`h-12 w-12 rounded-xl flex items-center justify-center shrink-0 ${accentStyles[accent]}`}
      >
        {icon}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-base font-semibold text-slate-900 leading-snug">{title}</span>
          {badge && (
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-teal-50 text-teal-700">
              {badge}
            </span>
          )}
        </div>
        {description && (
          <p className="text-sm text-slate-600 mt-0.5 leading-snug">{description}</p>
        )}
      </div>
      <ChevronRight className="h-5 w-5 text-slate-400 shrink-0" aria-hidden="true" />
    </button>
  );
}

export interface EmergencyActionCardProps {
  title: string;
  subtitle?: string;
  icon: React.ReactNode;
  tone?: 'critical' | 'royal' | 'teal' | 'navy';
  onClick?: () => void;
}

const emergencyToneClasses = {
  critical: {
    card: 'bg-red-50 border-red-200 hover:border-red-500',
    icon: 'bg-red-600 text-white',
  },
  royal: {
    card: 'bg-white border-slate-200 hover:border-royal-600',
    icon: 'bg-royal-600 text-white',
  },
  teal: {
    card: 'bg-white border-slate-200 hover:border-teal-600',
    icon: 'bg-teal-600 text-white',
  },
  navy: {
    card: 'bg-white border-slate-200 hover:border-navy-900',
    icon: 'bg-navy-900 text-white',
  },
};

export function EmergencyActionCard({
  title,
  subtitle,
  icon,
  tone = 'royal',
  onClick,
}: EmergencyActionCardProps) {
  const styles = emergencyToneClasses[tone];
  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        'w-full min-h-28 p-4 rounded-2xl border-2 shadow-card text-left flex flex-col justify-between gap-3 transition-colors duration-150',
        styles.card,
      ].join(' ')}
    >
      <div className={`h-11 w-11 rounded-xl flex items-center justify-center shrink-0 ${styles.icon}`}>
        {icon}
      </div>
      <div className="space-y-0.5">
        <span className="block text-base font-bold text-slate-900 leading-snug">{title}</span>
        {subtitle && <span className="block text-xs text-slate-600 leading-snug">{subtitle}</span>}
      </div>
    </button>
  );
}

export interface SectionHeaderProps {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function SectionHeader({ title, actionLabel, onAction }: SectionHeaderProps) {
  return (
    <div className="flex items-center justify-between gap-2 px-0.5">
      <h2 className="text-sm font-bold uppercase tracking-wider text-slate-600">{title}</h2>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="text-sm font-semibold text-royal-600 hover:text-royal-700 min-h-10 px-2 rounded-lg"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
