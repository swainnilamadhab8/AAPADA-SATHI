import {
  Bell,
  Calendar,
  Check,
  ChevronDown,
  LogOut,
  Menu,
  Search,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStaffAuth } from '../auth/StaffAuthContext';
import { getStaffRoleLabel } from '../services/staffAuthService';
import {
  formatBackendCategory,
  type BackendStaffReportSummary,
  type StaffNotificationRecord,
} from '../services/staffBackendService';

export interface StaffHeaderProps {
  pageTitle: string;
  breadcrumb: string;
  onOpenMobileMenu: () => void;
  searchQuery?: string;
  onSearchChange?: (value: string) => void;
  soundMuted?: boolean;
  onToggleMute?: () => void;
  audioNeedsGesture?: boolean;
  onEnableSound?: () => void;
  unacknowledgedAlerts?: BackendStaffReportSummary[];
  onAcknowledgeAlerts?: () => void;
  notifications?: StaffNotificationRecord[];
}

export function StaffHeader({
  pageTitle,
  breadcrumb,
  onOpenMobileMenu,
  searchQuery,
  onSearchChange,
  soundMuted = false,
  onToggleMute,
  audioNeedsGesture = false,
  onEnableSound,
  unacknowledgedAlerts = [],
  onAcknowledgeAlerts,
  notifications = [],
}: StaffHeaderProps) {
  const { session, logoutStaff } = useStaffAuth();
  const navigate = useNavigate();
  const [localSearch, setLocalSearch] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  useEffect(() => {
    if (!menuOpen && !notifOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        setNotifOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen, notifOpen]);

  const effectiveSearch = searchQuery !== undefined ? searchQuery : localSearch;
  const handleSearch = (val: string) => {
    if (onSearchChange) {
      onSearchChange(val);
    } else {
      setLocalSearch(val);
    }
  };

  const formattedDate = new Date().toLocaleDateString('en-IN', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  const handleLogout = async () => {
    setMenuOpen(false);
    await logoutStaff();
    navigate('/demo-staff/login', { replace: true });
  };

  return (
    <header className="staff-header sticky top-0 z-30 px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open staff menu"
          className="md:hidden h-9 w-9 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 flex items-center justify-center text-slate-700 shrink-0"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>

        <div className="min-w-0">
          <div className="flex items-center gap-2 text-[11px] font-medium text-slate-500">
            <span className="truncate">
              Staff Portal / <span className="text-slate-700">{breadcrumb}</span>
            </span>
            <span className="hidden xl:inline-flex items-center gap-1 text-slate-400">
              • <Calendar className="h-3 w-3" aria-hidden="true" /> {formattedDate}
            </span>
          </div>
          <h1 className="text-base sm:text-lg font-bold text-slate-900 truncate">{pageTitle}</h1>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <div className="hidden lg:flex items-center relative w-56">
          <Search
            className="h-4 w-4 text-slate-400 absolute left-3 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Search reports"
            value={effectiveSearch}
            onChange={(e) => handleSearch(e.target.value)}
            placeholder="Search report ID, location..."
            className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:bg-white"
          />
        </div>

        {audioNeedsGesture && onEnableSound && (
          <button
            type="button"
            onClick={onEnableSound}
            className="h-9 px-2.5 rounded-lg bg-amber-100 border border-amber-300 text-amber-950 text-xs font-bold inline-flex items-center gap-1.5 hover:bg-amber-200"
          >
            <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Enable Sound</span>
          </button>
        )}

        {onToggleMute && (
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={soundMuted ? 'Unmute alert sounds' : 'Mute alert sounds'}
            title={soundMuted ? 'Unmute alert sounds' : 'Mute alert sounds'}
            className={`h-9 px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
              soundMuted
                ? 'border-slate-200 bg-slate-100 text-slate-600'
                : 'border-blue-200 bg-blue-50 text-blue-800 hover:bg-blue-100'
            }`}
          >
            {soundMuted ? (
              <VolumeX className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Volume2 className="h-4 w-4" aria-hidden="true" />
            )}
            <span className="hidden md:inline">{soundMuted ? 'Muted' : 'Sound On'}</span>
          </button>
        )}

        {/* Notifications Popover */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setNotifOpen((prev) => !prev);
              setMenuOpen(false);
            }}
            aria-label="Alerts and notifications"
            aria-expanded={notifOpen}
            className="relative h-9 w-9 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center text-slate-600"
          >
            <Bell className="h-4 w-4" aria-hidden="true" />
            {unacknowledgedAlerts.length > 0 && (
              <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center">
                {unacknowledgedAlerts.length}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 rounded-xl border border-slate-200 bg-white shadow-lg p-3 space-y-2.5 z-40">
              <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                <p className="text-xs font-bold text-slate-900">
                  Recent Alerts ({unacknowledgedAlerts.length} new)
                </p>
                {unacknowledgedAlerts.length > 0 && onAcknowledgeAlerts && (
                  <button
                    type="button"
                    onClick={onAcknowledgeAlerts}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-700 hover:underline"
                  >
                    <Check className="h-3 w-3" aria-hidden="true" />
                    Acknowledge
                  </button>
                )}
              </div>

              {unacknowledgedAlerts.length > 0 && (
                <div className="space-y-1.5">
                  {unacknowledgedAlerts.slice(0, 3).map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        navigate(`/demo-staff/reports/${encodeURIComponent(r.id)}`);
                      }}
                      className="w-full text-left rounded-lg bg-red-50 border border-red-200 p-2 space-y-0.5 hover:bg-red-100"
                    >
                      <p className="text-xs font-bold text-red-900">
                        New {formatBackendCategory(r.emergencyType || r.damageCategory || r.category)}
                      </p>
                      <p className="text-[11px] text-red-800 truncate">
                        {r.referenceId} • {r.locationLabel || 'Odisha'}
                      </p>
                    </button>
                  ))}
                </div>
              )}

              <div className="space-y-1.5 max-h-56 overflow-y-auto">
                {notifications.length === 0 ? (
                  <p className="text-xs text-slate-500 py-2">No recent notifications.</p>
                ) : (
                  notifications.slice(0, 5).map((n) => (
                    <div
                      key={n.id}
                      className="rounded-lg bg-slate-50 border border-slate-100 p-2 space-y-0.5"
                    >
                      <p className="text-xs font-semibold text-slate-800">{n.titleEn}</p>
                      <p className="text-[10px] text-slate-500">
                        {n.area} • {new Date(n.createdAt).toLocaleTimeString('en-IN')}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Staff Profile Menu */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setMenuOpen((prev) => !prev);
              setNotifOpen(false);
            }}
            aria-label="Staff profile menu"
            aria-expanded={menuOpen}
            className="flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 transition-colors"
          >
            <span className="h-7 w-7 rounded-md bg-slate-900 text-white text-[11px] font-bold flex items-center justify-center">
              {session?.initials || 'ST'}
            </span>
            <span className="hidden md:block text-left">
              <span className="block text-xs font-semibold text-slate-800 leading-tight">
                {session?.displayName || 'Staff Officer'}
              </span>
              <span className="block text-[10px] text-slate-500 leading-tight">
                {getStaffRoleLabel(session?.role)}
              </span>
            </span>
            <ChevronDown className="h-3.5 w-3.5 text-slate-400 hidden sm:block" aria-hidden="true" />
          </button>

          {menuOpen && (
            <div className="absolute right-0 mt-2 w-60 rounded-xl border border-slate-200 bg-white shadow-lg p-3 space-y-2.5 z-40">
              <div className="border-b border-slate-100 pb-2 space-y-0.5">
                <p className="text-xs font-bold text-slate-900">{session?.displayName}</p>
                <p className="text-[11px] text-blue-700 font-semibold">
                  {getStaffRoleLabel(session?.role)}
                </p>
                <p className="text-[10px] text-slate-500">ID: {session?.staffId}</p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full inline-flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                Sign Out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
