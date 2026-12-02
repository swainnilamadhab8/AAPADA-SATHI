import { AlertCircle, Database, RefreshCw } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useStaffAuth } from '../auth/StaffAuthContext';

export function LiveBackendBanner({
  onRefresh,
  refreshing,
  subtitle,
}: {
  onRefresh?: () => void;
  refreshing?: boolean;
  subtitle?: string;
}) {
  return (
    <div
      role="status"
      className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-2.5 flex items-center justify-between gap-3 flex-wrap"
    >
      <div className="flex items-center gap-2 text-xs text-emerald-900">
        <Database className="h-4 w-4 text-emerald-700 shrink-0" aria-hidden="true" />
        <span className="font-bold">LIVE BACKEND DATA</span>
        {subtitle && <span className="text-emerald-800">• {subtitle}</span>}
      </div>
      {onRefresh && (
        <button
          type="button"
          onClick={onRefresh}
          disabled={refreshing}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-emerald-300 bg-white hover:bg-emerald-50 text-xs font-semibold text-emerald-900 disabled:opacity-50"
        >
          <RefreshCw
            className={`h-3 w-3 ${refreshing ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>Refresh</span>
        </button>
      )}
    </div>
  );
}

export function BackendLoadingCard({ message = 'Loading live backend records...' }: { message?: string }) {
  return (
    <div className="staff-card p-10 text-center text-sm font-medium text-slate-500">
      {message}
    </div>
  );
}

export function BackendErrorCard({
  error,
  status,
  onRetry,
}: {
  error: string;
  status?: number;
  onRetry: () => void;
}) {
  const navigate = useNavigate();
  const { logoutStaff } = useStaffAuth();

  return (
    <div
      role="alert"
      className="staff-card p-6 border-red-200 bg-red-50/50 space-y-3"
    >
      <div className="flex items-start gap-2.5 text-red-900">
        <AlertCircle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
        <div className="space-y-1">
          <p className="text-sm font-bold">Unable to load records</p>
          <p className="text-xs text-red-800">{error}</p>
        </div>
      </div>
      <div className="flex items-center gap-2 flex-wrap">
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-red-700 hover:bg-red-800 text-white text-xs font-semibold"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Retry</span>
        </button>
        {status === 401 && (
          <button
            type="button"
            onClick={async () => {
              await logoutStaff();
              navigate('/demo-staff/login', { replace: true });
            }}
            className="px-3.5 py-2 rounded-lg border border-red-300 bg-white hover:bg-red-50 text-xs font-semibold text-red-800"
          >
            Sign In Again
          </button>
        )}
      </div>
    </div>
  );
}
