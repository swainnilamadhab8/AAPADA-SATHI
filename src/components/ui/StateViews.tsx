import React from 'react';
import { AlertTriangle, Inbox, Loader2, RefreshCw, WifiOff } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { Button } from './Button';
import { Card } from './Card';

export function LoadingState({
  title,
  description,
}: {
  title?: string;
  description?: string;
}) {
  const { t } = useLanguage();
  return (
    <Card className="text-center py-8 px-5 space-y-3" aria-busy="true" aria-live="polite">
      <div className="mx-auto h-12 w-12 rounded-full bg-royal-50 text-royal-600 flex items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
      </div>
      <div className="space-y-1">
        <p className="text-base font-semibold text-slate-900">{title ?? t.states.loadingTitle}</p>
        <p className="text-sm text-slate-600">{description ?? t.states.loadingDesc}</p>
      </div>
      <div className="space-y-2 pt-2 max-w-xs mx-auto" aria-hidden="true">
        <div className="h-3 bg-slate-200 rounded-full animate-pulse" />
        <div className="h-3 bg-slate-200 rounded-full w-4/5 mx-auto animate-pulse" />
      </div>
    </Card>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  icon,
}: {
  title?: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  icon?: React.ReactNode;
}) {
  const { t } = useLanguage();
  return (
    <Card className="text-center py-8 px-5 space-y-4">
      <div className="mx-auto h-14 w-14 rounded-2xl bg-slate-100 text-slate-600 flex items-center justify-center">
        {icon ?? <Inbox className="h-7 w-7" aria-hidden="true" />}
      </div>
      <div className="space-y-1">
        <h3 className="text-lg font-bold text-slate-900">{title ?? t.states.emptyTitle}</h3>
        <p className="text-sm text-slate-600 max-w-xs mx-auto">
          {description ?? t.states.emptyDesc}
        </p>
      </div>
      {onAction && (
        <Button variant="outline" onClick={onAction}>
          {actionLabel ?? t.states.emptyAction}
        </Button>
      )}
    </Card>
  );
}

export function ErrorState({
  title,
  description,
  onRetry,
}: {
  title?: string;
  description?: string;
  onRetry?: () => void;
}) {
  const { t } = useLanguage();
  return (
    <Card className="text-center py-8 px-5 space-y-4 border-red-200 bg-red-50/40" role="alert">
      <div className="mx-auto h-14 w-14 rounded-2xl bg-red-100 text-red-600 flex items-center justify-center">
        <AlertTriangle className="h-7 w-7" aria-hidden="true" />
      </div>
      <div className="space-y-1">
        <h3 className="text-lg font-bold text-slate-900">{title ?? t.states.errorTitle}</h3>
        <p className="text-sm text-slate-700 max-w-xs mx-auto">
          {description ?? t.states.errorDesc}
        </p>
      </div>
      {onRetry && (
        <Button
          variant="danger"
          onClick={onRetry}
          leftIcon={<RefreshCw className="h-4 w-4" aria-hidden="true" />}
        >
          {t.states.retryBtn}
        </Button>
      )}
    </Card>
  );
}

export function OfflineBanner() {
  const { t } = useLanguage();
  return (
    <div
      role="status"
      className="bg-amber-50 border-b border-amber-200 px-4 py-2.5 flex items-start gap-2.5 text-amber-950"
    >
      <WifiOff className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
      <div className="text-sm leading-snug">
        <span className="font-semibold">{t.states.offlineTitle}: </span>
        <span>{t.states.offlineDesc}</span>
      </div>
    </div>
  );
}
