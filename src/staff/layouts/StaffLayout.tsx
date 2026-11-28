import React, { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';
import { StaffHeader } from '../components/StaffHeader';
import { StaffSidebar } from '../components/StaffSidebar';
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
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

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
        />

        {!isOnline && (
          <div
            role="alert"
            className="bg-amber-50 border-b border-amber-200 px-4 sm:px-6 py-2 text-xs font-semibold text-amber-900 flex items-center gap-2"
          >
            <WifiOff className="h-3.5 w-3.5 text-amber-700 shrink-0" aria-hidden="true" />
            <span>
              Offline — Live backend reads and updates are unavailable until your network
              connection is restored.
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
