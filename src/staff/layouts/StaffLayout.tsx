import React, { useEffect, useState } from 'react';
import { AlertTriangle, Check, WifiOff } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useStaffAuth } from '../auth/StaffAuthContext';
import { StaffHeader } from '../components/StaffHeader';
import { StaffSidebar } from '../components/StaffSidebar';
import { useStaffAlertMonitor } from '../hooks/useStaffAlertMonitor';
import { formatBackendCategory } from '../services/staffBackendService';
import '../styles/staff.css';

export interface StaffLayoutProps {
  pageTitle: string;
  breadcrumb: string;
  searchQuery?: string;
  onSearchChange?: (value: string) => void;
  children: React.ReactNode;
}

export function StaffLayout({
  pageTitle,
  breadcrumb,
  searchQuery,
  onSearchChange,
  children,
}: StaffLayoutProps) {
  const { session } = useStaffAuth();
  const navigate = useNavigate();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  const {
    muted,
    toggleMute,
    audioNeedsGesture,
    enableSound,
    unacknowledged,
    acknowledgeAll,
    notifications,
  } = useStaffAlertMonitor(session?.role);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const hasCriticalAlert = unacknowledged.some((r) => r.effectivePriority === 'critical');

  return (
    <div className="staff-shell">
      <a
        href="#staff-main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-3 focus:py-2 focus:rounded-lg focus:bg-blue-700 focus:text-white focus:text-xs focus:font-bold"
      >
        Skip to main content
      </a>
      <StaffSidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <StaffHeader
          pageTitle={pageTitle}
          breadcrumb={breadcrumb}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          searchQuery={searchQuery}
          onSearchChange={onSearchChange}
          soundMuted={muted}
          onToggleMute={toggleMute}
          audioNeedsGesture={audioNeedsGesture}
          onEnableSound={() => void enableSound()}
          unacknowledgedAlerts={unacknowledged}
          onAcknowledgeAlerts={acknowledgeAll}
          notifications={notifications}
        />

        {unacknowledged.length > 0 && (
          <div
            role="alert"
            className={`px-4 sm:px-6 py-2.5 border-b flex flex-wrap items-center justify-between gap-2 text-xs ${
              hasCriticalAlert
                ? 'bg-red-600 text-white border-red-700'
                : 'bg-amber-50 text-amber-950 border-amber-200'
            }`}
          >
            <div className="flex items-center gap-2 font-bold">
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {unacknowledged.length} new report{unacknowledged.length > 1 ? 's' : ''} arrived:{' '}
                {formatBackendCategory(
                  unacknowledged[0].emergencyType ||
                    unacknowledged[0].damageCategory ||
                    unacknowledged[0].category
                )}{' '}
                ({unacknowledged[0].referenceId || unacknowledged[0].id})
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  navigate(`/demo-staff/reports/${encodeURIComponent(unacknowledged[0].id)}`)
                }
                className={`rounded-lg px-2.5 py-1 font-bold ${
                  hasCriticalAlert
                    ? 'bg-white text-red-700 hover:bg-red-50'
                    : 'bg-blue-700 text-white hover:bg-blue-800'
                }`}
              >
                Open Report
              </button>
              <button
                type="button"
                onClick={acknowledgeAll}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-bold border ${
                  hasCriticalAlert
                    ? 'border-white/50 text-white hover:bg-white/10'
                    : 'border-amber-400 text-amber-950 hover:bg-amber-100'
                }`}
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                Acknowledge
              </button>
            </div>
          </div>
        )}

        {!isOnline && (
          <div
            role="alert"
            className="bg-amber-50 border-b border-amber-200 px-4 sm:px-6 py-2 text-xs font-semibold text-amber-900 flex items-center gap-2"
          >
            <WifiOff className="h-3.5 w-3.5 text-amber-700 shrink-0" aria-hidden="true" />
            <span>
              Offline — Server updates are unavailable until your network connection is restored.
            </span>
          </div>
        )}

        <main
          id="staff-main-content"
          tabIndex={-1}
          className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto space-y-6 focus:outline-none"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
