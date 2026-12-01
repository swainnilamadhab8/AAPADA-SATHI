import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './auth/AuthContext';
import { AppShell } from './components/layout';
import { LoadingState } from './components/ui';
import { AccessibilityProvider } from './context/AccessibilityContext';
import { AlertsProvider } from './context/AlertsContext';
import { ConnectivityProvider } from './context/ConnectivityContext';
import { RecoveryProvider } from './context/RecoveryContext';
import { SheltersProvider } from './context/SheltersContext';
import { LanguageProvider } from './i18n/LanguageContext';
import { HomePage } from './pages/HomePage';
import { WelcomePage } from './pages/WelcomePage';
import { ROUTES } from './routes/routes';

const AiSahayataPage = lazy(() =>
  import('./pages/AiSahayataPage').then((m) => ({ default: m.AiSahayataPage }))
);
const AlertDetailPage = lazy(() =>
  import('./pages/AlertDetailPage').then((m) => ({ default: m.AlertDetailPage }))
);
const AlertsPage = lazy(() =>
  import('./pages/AlertsPage').then((m) => ({ default: m.AlertsPage }))
);
const CitizenDashboardPage = lazy(() =>
  import('./pages/CitizenDashboardPage').then((m) => ({ default: m.CitizenDashboardPage }))
);
const ComponentShowcasePage = lazy(() =>
  import('./pages/ComponentShowcasePage').then((m) => ({ default: m.ComponentShowcasePage }))
);
const PersonalLossReportPage = lazy(() =>
  import('./pages/PersonalLossReportPage').then((m) => ({ default: m.PersonalLossReportPage }))
);
const DamageReportPage = lazy(() =>
  import('./pages/DamageReportPage').then((m) => ({ default: m.DamageReportPage }))
);
const EditProfilePage = lazy(() =>
  import('./pages/EditProfilePage').then((m) => ({ default: m.EditProfilePage }))
);
const EmergencyMapPage = lazy(() =>
  import('./pages/EmergencyMapPage').then((m) => ({ default: m.EmergencyMapPage }))
);
const EmergencyReportPage = lazy(() =>
  import('./pages/EmergencyReportPage').then((m) => ({ default: m.EmergencyReportPage }))
);
const ForgotPasswordPage = lazy(() =>
  import('./pages/ForgotPasswordPage').then((m) => ({ default: m.ForgotPasswordPage }))
);
const LoginPage = lazy(() =>
  import('./pages/LoginPage').then((m) => ({ default: m.LoginPage }))
);
const MissingPersonPage = lazy(() =>
  import('./pages/MissingPersonPage').then((m) => ({ default: m.MissingPersonPage }))
);
const MyReportsPage = lazy(() =>
  import('./pages/MyReportsPage').then((m) => ({ default: m.MyReportsPage }))
);
const NeedAssistancePage = lazy(() =>
  import('./pages/NeedAssistancePage').then((m) => ({ default: m.NeedAssistancePage }))
);
const ProfilePage = lazy(() =>
  import('./pages/ProfilePage').then((m) => ({ default: m.ProfilePage }))
);
const RecoveryMapPage = lazy(() =>
  import('./pages/RecoveryMapPage').then((m) => ({ default: m.RecoveryMapPage }))
);
const RecoveryReportDetailPage = lazy(() =>
  import('./pages/RecoveryReportDetailPage').then((m) => ({
    default: m.RecoveryReportDetailPage,
  }))
);
const RegisterPage = lazy(() =>
  import('./pages/RegisterPage').then((m) => ({ default: m.RegisterPage }))
);
const ReliefCenterPage = lazy(() =>
  import('./pages/ReliefCenterPage').then((m) => ({ default: m.ReliefCenterPage }))
);
const ReliefDetailPage = lazy(() =>
  import('./pages/ReliefDetailPage').then((m) => ({ default: m.ReliefDetailPage }))
);
const ReportDetailPage = lazy(() =>
  import('./pages/ReportDetailPage').then((m) => ({ default: m.ReportDetailPage }))
);
const SafetyGuideDetailPage = lazy(() =>
  import('./pages/SafetyGuideDetailPage').then((m) => ({ default: m.SafetyGuideDetailPage }))
);
const SafetyGuidesPage = lazy(() =>
  import('./pages/SafetyGuidesPage').then((m) => ({ default: m.SafetyGuidesPage }))
);
const SettingsPage = lazy(() =>
  import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);
const StaffApp = lazy(() =>
  import('./staff/StaffApp').then((m) => ({ default: m.StaffApp }))
);
const VolunteerApp = lazy(() =>
  import('./volunteer/VolunteerApp').then((m) => ({ default: m.VolunteerApp }))
);
const ShelterDetailPage = lazy(() =>
  import('./pages/ShelterDetailPage').then((m) => ({ default: m.ShelterDetailPage }))
);
const SheltersPage = lazy(() =>
  import('./pages/SheltersPage').then((m) => ({ default: m.SheltersPage }))
);

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuth();
  const location = useLocation();
  if (!isAuthenticated) {
    const target = `${location.pathname}${location.search}`;
    return <Navigate to={`${ROUTES.login}?returnTo=${encodeURIComponent(target)}`} replace />;
  }
  return <>{children}</>;
}

function RouteFallback() {
  return (
    <AppShell>
      <LoadingState />
    </AppShell>
  );
}

function CitizenApp() {
  return (
    <LanguageProvider>
      <AccessibilityProvider>
        <AuthProvider>
          <ConnectivityProvider>
            <AlertsProvider>
              <SheltersProvider>
                <RecoveryProvider>
                  <Suspense fallback={<RouteFallback />}>
                    <Routes>
                      <Route path={ROUTES.welcome} element={<WelcomePage />} />
                      <Route path={ROUTES.home} element={<HomePage />} />
                      <Route
                        path={ROUTES.dashboard}
                        element={
                          <RequireAuth>
                            <CitizenDashboardPage />
                          </RequireAuth>
                        }
                      />
                      <Route path={ROUTES.map} element={<EmergencyMapPage />} />
                      <Route path={ROUTES.recoveryMap} element={<RecoveryMapPage />} />
                      <Route
                        path={ROUTES.recoveryDetail}
                        element={<RecoveryReportDetailPage />}
                      />
                      <Route
                        path={ROUTES.report}
                        element={
                          <RequireAuth>
                            <DamageReportPage />
                          </RequireAuth>
                        }
                      />
                      <Route
                        path={ROUTES.reportHouse}
                        element={
                          <RequireAuth>
                            <PersonalLossReportPage domain="house_shelter" />
                          </RequireAuth>
                        }
                      />
                      <Route
                        path={ROUTES.reportCrop}
                        element={
                          <RequireAuth>
                            <PersonalLossReportPage domain="crop_agriculture" />
                          </RequireAuth>
                        }
                      />
                      <Route
                        path={ROUTES.reportLivestock}
                        element={
                          <RequireAuth>
                            <PersonalLossReportPage domain="livestock_poultry" />
                          </RequireAuth>
                        }
                      />
                      <Route path={ROUTES.emergencyReport} element={<EmergencyReportPage />} />
                      <Route path={ROUTES.needAssistance} element={<NeedAssistancePage />} />
                      <Route
                        path={ROUTES.missingPerson}
                        element={
                          <RequireAuth>
                            <MissingPersonPage />
                          </RequireAuth>
                        }
                      />
                      <Route
                        path={ROUTES.myReports}
                        element={
                          <RequireAuth>
                            <MyReportsPage />
                          </RequireAuth>
                        }
                      />
                      <Route
                        path={ROUTES.reportDetail}
                        element={
                          <RequireAuth>
                            <ReportDetailPage />
                          </RequireAuth>
                        }
                      />
                      <Route path={ROUTES.aiSahayata} element={<AiSahayataPage />} />
                      <Route path={ROUTES.alerts} element={<AlertsPage />} />
                      <Route path={ROUTES.alertDetail} element={<AlertDetailPage />} />
                      <Route path={ROUTES.shelters} element={<SheltersPage />} />
                      <Route path={ROUTES.shelterDetail} element={<ShelterDetailPage />} />
                      <Route path={ROUTES.guides} element={<SafetyGuidesPage />} />
                      <Route path={ROUTES.guideDetail} element={<SafetyGuideDetailPage />} />
                      <Route
                        path={ROUTES.relief}
                        element={
                          <RequireAuth>
                            <ReliefCenterPage />
                          </RequireAuth>
                        }
                      />
                      <Route
                        path={ROUTES.reliefDetail}
                        element={
                          <RequireAuth>
                            <ReliefDetailPage />
                          </RequireAuth>
                        }
                      />
                      <Route path={ROUTES.login} element={<LoginPage />} />
                      <Route path={ROUTES.register} element={<RegisterPage />} />
                      <Route path={ROUTES.forgotPassword} element={<ForgotPasswordPage />} />
                      <Route
                        path={ROUTES.activity}
                        element={<Navigate to={ROUTES.myReports} replace />}
                      />
                      <Route
                        path={ROUTES.profile}
                        element={
                          <RequireAuth>
                            <ProfilePage />
                          </RequireAuth>
                        }
                      />
                      <Route
                        path={ROUTES.editProfile}
                        element={
                          <RequireAuth>
                            <EditProfilePage />
                          </RequireAuth>
                        }
                      />
                      <Route path={ROUTES.settings} element={<SettingsPage />} />
                      <Route path={ROUTES.designSystem} element={<ComponentShowcasePage />} />
                      <Route path="*" element={<Navigate to={ROUTES.home} replace />} />
                    </Routes>
                  </Suspense>
                </RecoveryProvider>
              </SheltersProvider>
            </AlertsProvider>
          </ConnectivityProvider>
        </AuthProvider>
      </AccessibilityProvider>
    </LanguageProvider>
  );
}

function PortalSwitch() {
  const location = useLocation();
  const isStaffPortal =
    location.pathname === '/demo-staff' || location.pathname.startsWith('/demo-staff/');
  const isVolunteerPortal =
    location.pathname === '/volunteer' || location.pathname.startsWith('/volunteer/');

  if (isStaffPortal) {
    return (
      <Suspense
        fallback={
          <div className="min-h-dvh bg-slate-100 flex items-center justify-center p-6">
            <div className="text-sm font-semibold text-slate-600">
              Loading Staff Operations Portal...
            </div>
          </div>
        }
      >
        <StaffApp />
      </Suspense>
    );
  }

  if (isVolunteerPortal) {
    return (
      <Suspense
        fallback={
          <div className="min-h-dvh bg-[#F3F6FA] flex items-center justify-center p-6">
            <div className="text-sm font-semibold text-slate-600">
              Loading Volunteer Portal...
            </div>
          </div>
        }
      >
        <VolunteerApp />
      </Suspense>
    );
  }

  return <CitizenApp />;
}

export function App() {
  return (
    <BrowserRouter>
      <PortalSwitch />
    </BrowserRouter>
  );
}

export default App;
