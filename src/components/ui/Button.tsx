import React from 'react';
import { Loader2 } from 'lucide-react';

export type ButtonVariant = 'primary' | 'secondary' | 'teal' | 'danger' | 'outline' | 'ghost';
export type ButtonSize = 'md' | 'lg';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-royal-600 text-white hover:bg-royal-700 active:bg-royal-700 shadow-sm border border-transparent',
  secondary:
    'bg-navy-900 text-white hover:bg-navy-800 active:bg-navy-800 shadow-sm border border-transparent',
  teal:
    'bg-teal-600 text-white hover:bg-teal-700 active:bg-teal-700 shadow-sm border border-transparent',
  danger:
    'bg-red-600 text-white hover:bg-red-700 active:bg-red-700 shadow-sm border border-transparent',
  outline:
    'bg-white text-navy-900 border-2 border-slate-300 hover:border-royal-600 hover:bg-royal-50 active:bg-royal-50',
  ghost:
    'bg-transparent text-slate-700 hover:bg-slate-100 active:bg-slate-200 border border-transparent',
};

const sizeClasses: Record<ButtonSize, string> = {
  md: 'min-h-12 px-4 py-2.5 text-base font-semibold rounded-xl',
  lg: 'min-h-14 px-5 py-3.5 text-lg font-semibold rounded-2xl',
};

export function Button({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  loading = false,
  leftIcon,
  rightIcon,
  disabled,
  children,
  className = '',
  type = 'button',
  ...props
}: ButtonProps) {
  const isDisabled = disabled || loading;

  return (
    <button
      type={type}
      disabled={isDisabled}
      className={[
        'inline-flex items-center justify-center gap-2.5 transition-colors duration-150 select-none',
        'disabled:opacity-55 disabled:cursor-not-allowed',
        variantClasses[variant],
        sizeClasses[size],
        fullWidth ? 'w-full' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...props}
    >
      {loading ? (
        <Loader2 className="h-5 w-5 animate-spin shrink-0" aria-hidden="true" />
      ) : (
        leftIcon && <span className="shrink-0">{leftIcon}</span>
      )}
      <span className="leading-snug text-center">{children}</span>
      {!loading && rightIcon && <span className="shrink-0">{rightIcon}</span>}
    </button>
  );
}

export interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  variant?: 'default' | 'inverse' | 'danger';
  icon: React.ReactNode;
}

const iconVariantClasses = {
  default: 'bg-white text-navy-900 border border-slate-200 hover:bg-slate-100 active:bg-slate-200',
  inverse: 'bg-white/10 text-white border border-white/15 hover:bg-white/20 active:bg-white/30',
  danger: 'bg-red-50 text-red-600 border border-red-200 hover:bg-red-100 active:bg-red-200',
};

export function IconButton({
  label,
  variant = 'default',
  icon,
  className = '',
  type = 'button',
  ...props
}: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={[
        'h-12 w-12 rounded-xl inline-flex items-center justify-center shrink-0 transition-colors duration-150',
        'disabled:opacity-55 disabled:cursor-not-allowed',
        iconVariantClasses[variant],
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...props}
    >
      {icon}
    </button>
  );
}
