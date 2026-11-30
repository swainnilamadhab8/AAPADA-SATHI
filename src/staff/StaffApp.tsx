import React, { Suspense, lazy } from 'react';
import { ShieldAlert } from 'lucide-react';
import { Navigate, Route, Routes, useNavigate } from 'react-router-dom';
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
const ShelterComplaintsPage = lazy(() =>
  import('./pages/ShelterComplaintsPage').then((m) => ({ default: m.ShelterComplaintsPage }))
);
const IncidentMapPage = lazy(() =>
  import('./pages/IncidentMapPage').then((m) => ({ default: m.IncidentMapPage }))
);
const IncidentClustersPage = lazy(() =>
  import('./pages/IncidentClustersPage').then((m) => ({ default: m.IncidentClustersPage }))
);
const IncidentClusterDetailPage = lazy(() =>
  import('./pages/IncidentClusterDetailPage').then((m) => ({
    default: m.IncidentClusterDetailPage,
  }))
);
const HistoryPage = lazy(() =>
  import('./pages/HistoryPage').then((m) => ({ default: m.HistoryPage }))
);
const EvidenceQueue = lazy(() =>
  import('./pages/EvidenceQueue').then((m) => ({ default: m.EvidenceQueue }))
);
const EvidenceDetailPage = lazy(() =>
  import('./pages/EvidenceDetailPage').then((m) => ({
    default: m.EvidenceDetailPage,
  }))
);
const DamageVerification = lazy(() =>
  import('./pages/DamageVerification').then((m) => ({ default: m.DamageVerification }))
);
const DamageAssessmentDetailPage = lazy(() =>
  import('./pages/DamageAssessmentDetailPage').then((m) => ({
    default: m.DamageAssessmentDetailPage,
  }))
);
const MissingPersons = lazy(() =>
  import('./pages/MissingPersons').then((m) => ({ default: m.MissingPersons }))
);
const MissingPersonDetailPage = lazy(() =>
  import('./pages/MissingPersonDetailPage').then((m) => ({
    default: m.MissingPersonDetailPage,
  }))
);
const FieldVerification = lazy(() =>
  import('./pages/FieldVerification').then((m) => ({ default: m.FieldVerification }))
);
const FieldVerificationCasePage = lazy(() =>
  import('./pages/FieldVerificationCasePage').then((m) => ({
    default: m.FieldVerificationCasePage,
  }))
);
const Analytics = lazy(() =>
  import('./pages/Analytics').then((m) => ({ default: m.Analytics }))
);

function StaffLoadingFallback() {
  return (
    <div className="min-h-dvh bg-slate-100 flex items-center justify-center p-6">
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
          Your current demo role (<strong>{session?.staffId}</strong>) does not have
          permission to access <strong>{moduleName}</strong>.
        </p>
        <div className="pt-2">
          <button
            type="button"
            onClick={() => navigate('/demo-staff', { replace: true })}
            className="px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold transition-colors"
          >
            Return to Overview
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

  if (checkingSession) {
    return <StaffLoadingFallback />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/demo-staff/login" replace />;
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
            path="/demo-staff/reports"
            element={
              <RequireStaffRoute
                route="/demo-staff/reports"
                moduleName="Reports Queue"
              >
                <ReportsMonitoring />
              </RequireStaffRoute>
            }
          />
          <Route
            path="/demo-staff/reports/:id"
            element={
              <RequireStaffRoute
                route="/demo-staff/reports/:id"
                moduleName="Report Details"
              >
                <ReportDetailPage />
              </RequireStaffRoute>
            }
          />
          <Route
            path="/demo-staff/shelter-complaints"
            element={
              <RequireStaffRoute
                route="/demo-staff/shelter-complaints"
                moduleName="Shelter Complaints"
              >
                <ShelterComplaintsPage />
              </RequireStaffRoute>
            }
          />
          <Route
            path="/demo-staff/map"
            element={
              <RequireStaffRoute route="/demo-staff/map" moduleName="Incident Map">
                <IncidentMapPage />
              </RequireStaffRoute>
            }
          />
          <Route
            path="/demo-staff/clusters"
            element={
              <RequireStaffRoute
                route="/demo-staff/clusters"
                moduleName="Incident Clusters"
              >
                <IncidentClustersPage />
              </RequireStaffRoute>
            }
          />
          <Route
            path="/demo-staff/clusters/:id"
            element={
              <RequireStaffRoute
                route="/demo-staff/clusters/:id"
                moduleName="Incident Cluster Details"
              >
                <IncidentClusterDetailPage />
              </RequireStaffRoute>
            }
          />
          <Route
            path="/demo-staff/history"
            element={
              <RequireStaffRoute route="/demo-staff/history" moduleName="History">
                <HistoryPage />
              </RequireStaffRoute>
            }
          />
          <Route
            path="/demo-staff/evidence"
            element={
              <RequireStaffRoute
                route="/demo-staff/evidence"
                moduleName="Evidence Queue"
              >
                <EvidenceQueue />
              </RequireStaffRoute>
            }
          />
          <Route
            path="/demo-staff/evidence/:id"
            element={
              <RequireStaffRoute
                route="/demo-staff/evidence/:id"
                moduleName="Evidence Details"
              >
                <EvidenceDetailPage />
              </RequireStaffRoute>
            }
          />
          <Route
            path="/demo-staff/damage"
            element={
              <RequireStaffRoute
                route="/demo-staff/damage"
                moduleName="Damage Verification"
              >
                <DamageVerification />
              </RequireStaffRoute>
            }
          />
          <Route
            path="/demo-staff/damage/:id"
            element={
              <RequireStaffRoute
                route="/demo-staff/damage/:id"
                moduleName="Damage Assessment Details"
              >
                <DamageAssessmentDetailPage />
              </RequireStaffRoute>
            }
          />
          <Route
            path="/demo-staff/missing-persons"
            element={
              <RequireStaffRoute
                route="/demo-staff/missing-persons"
                moduleName="Missing Persons"
              >
                <MissingPersons />
              </RequireStaffRoute>
            }
          />
          <Route
            path="/demo-staff/missing-persons/:id"
            element={
              <RequireStaffRoute
                route="/demo-staff/missing-persons/:id"
                moduleName="Missing Person Case Details"
              >
                <MissingPersonDetailPage />
              </RequireStaffRoute>
            }
          />
          <Route
            path="/demo-staff/field-verification"
            element={
              <RequireStaffRoute
                route="/demo-staff/field-verification"
                moduleName="Field Verification"
              >
                <FieldVerification />
              </RequireStaffRoute>
            }
          />
          <Route
            path="/demo-staff/field-verification/:id"
            element={
              <RequireStaffRoute
                route="/demo-staff/field-verification/:id"
                moduleName="Field Case Details"
              >
                <FieldVerificationCasePage />
              </RequireStaffRoute>
            }
          />
          <Route
            path="/demo-staff/analytics"
            element={
              <RequireStaffRoute route="/demo-staff/analytics" moduleName="Analytics">
                <Analytics />
              </RequireStaffRoute>
            }
          />
          <Route path="*" element={<Navigate to="/demo-staff" replace />} />
        </Routes>
      </Suspense>
    </StaffAuthProvider>
  );
}
