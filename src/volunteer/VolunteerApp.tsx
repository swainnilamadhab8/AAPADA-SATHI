import React, { Suspense, lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AccessibilityProvider } from '../context/AccessibilityContext';
import { LanguageProvider } from '../i18n/LanguageContext';
import { VolunteerAuthProvider, useVolunteerAuth } from './auth/VolunteerAuthContext';

const VolunteerLandingPage = lazy(() =>
  import('./pages/VolunteerLandingPage').then((m) => ({ default: m.VolunteerLandingPage }))
);
const VolunteerLoginPage = lazy(() =>
  import('./pages/VolunteerLoginPage').then((m) => ({ default: m.VolunteerLoginPage }))
);
const VolunteerRegisterPage = lazy(() =>
  import('./pages/VolunteerRegisterPage').then((m) => ({ default: m.VolunteerRegisterPage }))
);
const VolunteerDashboardPage = lazy(() =>
  import('./pages/VolunteerDashboardPage').then((m) => ({ default: m.VolunteerDashboardPage }))
);
const VolunteerTasksPage = lazy(() =>
  import('./pages/VolunteerTasksPage').then((m) => ({ default: m.VolunteerTasksPage }))
);
const VolunteerActivitiesPage = lazy(() =>
  import('./pages/VolunteerActivitiesPage').then((m) => ({
    default: m.VolunteerActivitiesPage,
  }))
);
const VolunteerDonatePage = lazy(() =>
  import('./pages/VolunteerDonatePage').then((m) => ({ default: m.VolunteerDonatePage }))
);
const VolunteerProfilePage = lazy(() =>
  import('./pages/VolunteerProfilePage').then((m) => ({ default: m.VolunteerProfilePage }))
);

function VolunteerLoadingFallback() {
  return (
    <div className="min-h-dvh bg-[#F3F6FA] flex items-center justify-center p-6">
      <div className="text-sm font-semibold text-slate-600">Loading Volunteer Portal...</div>
    </div>
  );
}

function RequireVolunteer({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, loading } = useVolunteerAuth();
  if (loading) return <VolunteerLoadingFallback />;
  if (!isAuthenticated) return <Navigate to="/volunteer/login" replace />;
  return <>{children}</>;
}

export function VolunteerApp() {
  return (
    <LanguageProvider>
      <AccessibilityProvider>
        <VolunteerAuthProvider>
          <Suspense fallback={<VolunteerLoadingFallback />}>
            <Routes>
              <Route path="/volunteer" element={<VolunteerLandingPage />} />
              <Route path="/volunteer/login" element={<VolunteerLoginPage />} />
              <Route path="/volunteer/register" element={<VolunteerRegisterPage />} />
              <Route path="/volunteer/donate" element={<VolunteerDonatePage />} />
              <Route
                path="/volunteer/dashboard"
                element={
                  <RequireVolunteer>
                    <VolunteerDashboardPage />
                  </RequireVolunteer>
                }
              />
              <Route
                path="/volunteer/tasks"
                element={
                  <RequireVolunteer>
                    <VolunteerTasksPage />
                  </RequireVolunteer>
                }
              />
              <Route
                path="/volunteer/my-activities"
                element={
                  <RequireVolunteer>
                    <VolunteerActivitiesPage />
                  </RequireVolunteer>
                }
              />
              <Route
                path="/volunteer/profile"
                element={
                  <RequireVolunteer>
                    <VolunteerProfilePage />
                  </RequireVolunteer>
                }
              />
              <Route path="*" element={<Navigate to="/volunteer" replace />} />
            </Routes>
          </Suspense>
        </VolunteerAuthProvider>
      </AccessibilityProvider>
    </LanguageProvider>
  );
}
