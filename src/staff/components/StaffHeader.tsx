import { Bell, Calendar, ChevronDown, LogOut, Menu, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStaffAuth } from '../auth/StaffAuthContext';
import { getStaffRoleLabel } from '../services/staffAuthService';
import { getDemoNotifications } from '../services/staffService';
import { StatusBadge } from './StatusBadge';

export interface StaffHeaderProps {
  pageTitle: string;
  breadcrumb: string;
  onOpenMobileMenu: () => void;
  searchQuery?: string;
  onSearchChange?: (value: string) => void;
}

export function StaffHeader({
  pageTitle,
  breadcrumb,
  onOpenMobileMenu,
  searchQuery,
  onSearchChange,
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

  const notifications = getDemoNotifications();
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

  const handleLogout = () => {
    setMenuOpen(false);
    logoutStaff();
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
          <h1 className="text-base sm:text-lg font-bold text-slate-900 truncate">
            {pageTitle}
          </h1>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <div className="hidden lg:flex items-center relative w-60">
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

        <div className="hidden sm:block">
          <StatusBadge label="LIVE BACKEND" tone="verified" />
        </div>

        {/* Notifications Popover */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setNotifOpen((prev) => !prev);
              setMenuOpen(false);
            }}
            aria-label="Operations notifications"
            aria-expanded={notifOpen}
            className="relative h-9 w-9 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center text-slate-600"
          >
            <Bell className="h-4 w-4" aria-hidden="true" />
            <span
              className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-red-600"
              aria-hidden="true"
            />
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-72 rounded-xl border border-slate-200 bg-white shadow-lg p-3 space-y-2 z-40">
              <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                <p className="text-xs font-bold text-slate-900">
                  Sample Alerts ({notifications.length})
                </p>
                <StatusBadge label="Demo" tone="neutral" />
              </div>
              <div className="space-y-2">
                {notifications.map((n) => (
                  <div
                    key={n.id}
                    className="rounded-lg bg-slate-50 border border-slate-100 p-2 space-y-0.5"
                  >
                    <p className="text-xs font-medium text-slate-800">{n.title}</p>
                    <p className="text-[10px] text-slate-500">{n.time}</p>
                  </div>
                ))}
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
            <ChevronDown
              className="h-3.5 w-3.5 text-slate-400 hidden sm:block"
              aria-hidden="true"
            />
          </button>

          {menuOpen && (
            <div className="absolute right-0 mt-2 w-60 rounded-xl border border-slate-200 bg-white shadow-lg p-3 space-y-2.5 z-40">
              <div className="border-b border-slate-100 pb-2 space-y-0.5">
                <p className="text-xs font-bold text-slate-900">
                  {session?.displayName}
                </p>
                <p className="text-[11px] font-semibold text-blue-700">
                  {getStaffRoleLabel(session?.role)}
                </p>
                <p className="text-[11px] text-slate-500">
                  ID: {session?.staffId} • {session?.unit}
                </p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold transition-colors"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Logout</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
