import { useEffect } from 'react';
import {
  Activity,
  AlertTriangle,
  Bell,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  HandCoins,
  Home,
  LogOut,
  MapPin,
  ShieldCheck,
  UserSearch,
  X,
} from 'lucide-react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useStaffAuth } from '../auth/StaffAuthContext';
import { getStaffRoleLabel } from '../services/staffAuthService';
import type { StaffRoutePath } from '../types/staff';

interface NavItem {
  to: StaffRoutePath;
  label: string;
  icon: typeof Home;
  end?: boolean;
  roleOnly?: 'Operations Officer' | 'Administrator';
}

export const STAFF_NAV_ITEMS: NavItem[] = [
  { to: '/demo-staff', label: 'Overview', icon: Home, end: true },
  // Staff 1 — Guest & Emergency Report Officer
  {
    to: '/demo-staff/reports',
    label: 'Guest Reports',
    icon: ClipboardList,
    roleOnly: 'Operations Officer',
  },
  {
    to: '/demo-staff/priority-queue',
    label: 'Emergency Priority Queue',
    icon: AlertTriangle,
    roleOnly: 'Operations Officer',
  },
  {
    to: '/demo-staff/hazard-map',
    label: 'Hazard Map',
    icon: MapPin,
    roleOnly: 'Operations Officer',
  },
  {
    to: '/demo-staff/notifications',
    label: 'Notifications',
    icon: Bell,
    roleOnly: 'Operations Officer',
  },
  {
    to: '/demo-staff/history',
    label: 'Activity History',
    icon: Activity,
    roleOnly: 'Operations Officer',
  },
  // Staff 2 — Personal Citizen Case Officer
  {
    to: '/demo-staff/reports',
    label: 'Personal Reports',
    icon: ClipboardList,
    roleOnly: 'Administrator',
  },
  {
    to: '/demo-staff/missing-persons',
    label: 'Missing People Cases',
    icon: UserSearch,
    roleOnly: 'Administrator',
  },
  {
    to: '/demo-staff/relief-applications',
    label: 'Relief Applications',
    icon: HandCoins,
    roleOnly: 'Administrator',
  },
  {
    to: '/demo-staff/history',
    label: 'Activity History',
    icon: Activity,
    roleOnly: 'Administrator',
  },
];

export interface StaffSidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function StaffSidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: StaffSidebarProps) {
  const navigate = useNavigate();
  const { session, canAccessRoute, logoutStaff } = useStaffAuth();

  const visibleNavItems = STAFF_NAV_ITEMS.filter(
    (item) =>
      canAccessRoute(item.to) && (!item.roleOnly || item.roleOnly === session?.role)
  );

  const handleLogout = async () => {
    onCloseMobile();
    await logoutStaff();
    navigate('/demo-staff/login', { replace: true });
  };

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseMobile();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen, onCloseMobile]);

  const renderSidebarBody = (isMobile: boolean) => {
    const isCompact = !isMobile && collapsed;

    return (
      <div className="staff-sidebar flex flex-col h-full w-full select-none">
        {/* Brand Header */}
        <div className="px-4 py-4 border-b border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-9 w-9 rounded-lg bg-blue-600 flex items-center justify-center shrink-0">
              <ShieldCheck className="h-5 w-5 text-white" aria-hidden="true" />
            </div>
            {!isCompact && (
              <div className="min-w-0">
                <p className="text-xs font-bold tracking-wider text-white truncate">
                  ODISHA DISASTER CONNECT
                </p>
                <p className="text-[10px] font-semibold tracking-widest text-blue-300 truncate">
                  STAFF PORTAL
                </p>
              </div>
            )}
          </div>

          {isMobile ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="h-8 w-8 rounded-lg bg-slate-800 text-slate-300 hover:text-white flex items-center justify-center shrink-0"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="h-7 w-7 rounded-md bg-slate-800/80 text-slate-300 hover:text-white hover:bg-slate-700 flex items-center justify-center shrink-0"
            >
              {collapsed ? (
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              ) : (
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          )}
        </div>

        {/* Role-Aware Navigation Items */}
        <nav
          aria-label="Staff Operations Navigation"
          className="flex-1 px-2.5 py-4 space-y-1 overflow-y-auto"
        >
          {!isCompact && (
            <p className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Main Tasks
            </p>
          )}
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                title={isCompact ? item.label : undefined}
                onClick={isMobile ? onCloseMobile : undefined}
                className={({ isActive }) =>
                  [
                    'staff-sidebar-link',
                    isActive ? 'staff-sidebar-link-active' : '',
                    isCompact ? 'justify-center px-2' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')
                }
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                {!isCompact && <span className="truncate">{item.label}</span>}
              </NavLink>
            );
          })}
        </nav>

        {/* Bottom Demo Mode, Staff Session & Logout */}
        <div className="p-3 border-t border-slate-800 space-y-2.5 bg-slate-950/40">
          <div
            className={[
              'flex items-center gap-2 rounded-lg bg-blue-950/70 border border-blue-800/70 px-2.5 py-1.5 text-[11px] font-semibold text-blue-200',
              isCompact ? 'justify-center px-1.5' : '',
            ].join(' ')}
            title="Backend Staff Session Active"
          >
            <Activity className="h-3.5 w-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
            {!isCompact && <span>Staff Account</span>}
          </div>

          {session && (
            <div
              className={[
                'flex items-center gap-2.5 rounded-lg bg-slate-900/80 border border-slate-800 p-2',
                isCompact ? 'justify-center' : '',
              ].join(' ')}
            >
              <div className="h-8 w-8 rounded-lg bg-slate-800 text-blue-300 text-xs font-bold flex items-center justify-center shrink-0 border border-slate-700">
                {session.initials}
              </div>
              {!isCompact && (
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-white truncate">
                    {session.displayName}
                  </p>
                  <p className="text-[11px] text-slate-400 truncate">
                {session.staffId} • {getStaffRoleLabel(session.role)}
                  </p>
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={handleLogout}
            title="Logout"
            className={[
              'w-full flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-red-950/60 hover:border-red-800/70 text-slate-200 hover:text-red-200 px-3 py-2 text-xs font-semibold transition-colors',
              isCompact ? 'justify-center px-2' : 'justify-center',
            ].join(' ')}
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {!isCompact && <span>Logout</span>}
          </button>
        </div>
      </div>
    );
  };

  return (
    <>
      <aside
        className={[
          'hidden md:block shrink-0 sticky top-0 h-dvh transition-[width] duration-200',
          collapsed ? 'w-[72px]' : 'w-64',
        ].join(' ')}
      >
        {renderSidebarBody(false)}
      </aside>

      {mobileOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Staff navigation menu"
          className="fixed inset-0 z-50 md:hidden flex"
        >
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 w-72 max-w-[85vw] h-full shadow-2xl">
            {renderSidebarBody(true)}
          </div>
        </div>
      )}
    </>
  );
}
