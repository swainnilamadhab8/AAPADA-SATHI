import React, { Suspense, lazy } from 'react';
import { ShieldAlert } from 'lucide-react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { StaffAuthProvider, useStaffAuth } from './auth/StaffAuthContext';
import { StaffLayout } from './layouts/StaffLayout';
import { getStaffRoleLabel } from './services/staffAuthService';
import type { StaffRoutePath } from './types/staff';

const StaffLogin = lazy(() =>
  import('./pages/StaffLogin').then((m) => ({ default: m.StaffLogin }))
);
const StaffOverview = lazy(() =>
  import('./pages/StaffOverview').then((m) => ({ default: m.StaffOverview }))
);
const PriorityQueuePage = lazy(() =>
  import('./pages/PriorityQueuePage').then((m) => ({ default: m.PriorityQueuePage }))
);
const ReportsMonitoring = lazy(() =>
  import('./pages/ReportsMonitoring').then((m) => ({ default: m.ReportsMonitoring }))
);
const ReportDetailPage = lazy(() =>
  import('./pages/ReportDetailPage').then((m) => ({ default: m.ReportDetailPage }))
);
const ReliefApplicationsPage = lazy(() =>
  import('./pages/ReliefApplicationsPage').then((m) => ({ default: m.ReliefApplicationsPage }))
);
const IncidentMapPage = lazy(() =>
  import('./pages/IncidentMapPage').then((m) => ({ default: m.IncidentMapPage }))
);
const NotificationsPage = lazy(() =>
  import('./pages/NotificationsPage').then((m) => ({ default: m.NotificationsPage }))
);
const MissingPersons = lazy(() =>
  import('./pages/MissingPersons').then((m) => ({ default: m.MissingPersons }))
);
const HistoryPage = lazy(() =>
  import('./pages/HistoryPage').then((m) => ({ default: m.HistoryPage }))
);

function StaffLoadingFallback() {
  return (
    <div className="min-h-dvh bg-slate-50 flex items-center justify-center p-6">
      <div className="text-sm font-semibold text-slate-600">
        Loading Staff Operations Portal...
      </div>
    </div>
  );
}

function AccessRestricted({ moduleName }: { moduleName: string }) {
  const { session } = useStaffAuth();
  const navigate = useNavigate();

  return (
    <StaffLayout pageTitle="Access Restricted" breadcrumb={moduleName}>
      <div className="staff-card p-8 text-center space-y-3 max-w-lg mx-auto mt-6">
        <div className="mx-auto h-12 w-12 rounded-xl bg-red-50 border border-red-200 flex items-center justify-center text-red-600">
          <ShieldAlert className="h-6 w-6" aria-hidden="true" />
        </div>
        <h2 className="text-lg font-bold text-slate-900">
          Module Restricted for {getStaffRoleLabel(session?.role)}
        </h2>
        <p className="text-sm text-slate-600">
          Your current staff role (<strong>{session?.staffId}</strong>) does not have
          permission to access <strong>{moduleName}</strong>.
        </p>
        <div className="pt-2">
          <button
            type="button"
            onClick={() => navigate('/demo-staff', { replace: true })}
            className="px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold transition-colors"
          >
            Return to Home
          </button>
        </div>
      </div>
    </StaffLayout>
  );
}

function RequireStaffRoute({
  route,
  moduleName,
  children,
}: {
  route: StaffRoutePath;
  moduleName: string;
  children: React.ReactNode;
}) {
  const { isAuthenticated, checkingSession, canAccessRoute } = useStaffAuth();
  const location = useLocation();

  if (checkingSession) {
    return <StaffLoadingFallback />;
  }

  if (!isAuthenticated) {
    const target = `${location.pathname}${location.search}`;
    const loginPath =
      target && target !== '/demo-staff' && target !== '/demo-staff/'
        ? `/demo-staff/login?returnTo=${encodeURIComponent(target)}`
        : '/demo-staff/login';
    return <Navigate to={loginPath} replace />;
  }

  if (!canAccessRoute(route)) {
    return <AccessRestricted moduleName={moduleName} />;
  }

  return <>{children}</>;
}

export function StaffApp() {
  return (
    <StaffAuthProvider>
      <Suspense fallback={<StaffLoadingFallback />}>
        <Routes>
          <Route path="/demo-staff/login" element={<StaffLogin />} />
          <Route
            path="/demo-staff"
            element={
              <RequireStaffRoute route="/demo-staff" moduleName="Home">
                <StaffOverview />
              </RequireStaffRoute>
            }
          />
          <Route
            path="/demo-staff/reports"
            element={
              <RequireStaffRoute route="/demo-staff/reports" moduleName="Reports Queue">
                <ReportsMonitoring />
              </RequireStaffRoute>
            }
          />
          <Route
            path="/demo-staff/reports/:id"
            element={
              <RequireStaffRoute route="/demo-staff/reports/:id" moduleName="Report Details">
                <ReportDetailPage />
              </RequireStaffRoute>
            }
          />
          <Route
            path="/demo-staff/priority-queue"
            element={
              <RequireStaffRoute
                route="/demo-staff/priority-queue"
                moduleName="Priority Queue"
              >
                <PriorityQueuePage />
              </RequireStaffRoute>
            }
          />
          <Route
            path="/demo-staff/relief-applications"
            element={
              <RequireStaffRoute
                route="/demo-staff/relief-applications"
                moduleName="Relief Applications"
              >
                <ReliefApplicationsPage />
              </RequireStaffRoute>
            }
          />
          <Route
            path="/demo-staff/hazard-map"
            element={
              <RequireStaffRoute route="/demo-staff/hazard-map" moduleName="Hazard Map">
                <IncidentMapPage />
              </RequireStaffRoute>
            }
          />
          <Route
            path="/demo-staff/notifications"
            element={
              <RequireStaffRoute route="/demo-staff/notifications" moduleName="Notifications">
                <NotificationsPage />
              </RequireStaffRoute>
            }
          />
          <Route
            path="/demo-staff/missing-persons"
            element={
              <RequireStaffRoute
                route="/demo-staff/missing-persons"
                moduleName="Missing People Cases"
              >
                <MissingPersons />
              </RequireStaffRoute>
            }
          />
          <Route
            path="/demo-staff/history"
            element={
              <RequireStaffRoute route="/demo-staff/history" moduleName="Activity History">
                <HistoryPage />
              </RequireStaffRoute>
            }
          />
          <Route path="*" element={<Navigate to="/demo-staff" replace />} />
        </Routes>
      </Suspense>
    </StaffAuthProvider>
  );
}
