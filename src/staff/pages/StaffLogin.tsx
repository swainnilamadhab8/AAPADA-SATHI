import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useStaffAuth } from '../auth/StaffAuthContext';
import {
  DEMO_STAFF_LOGIN_ACCOUNTS,
  getStaffRoleLabel,
  readRememberedStaffId,
} from '../services/staffAuthService';
import type { StaffRole } from '../types/staff';
import '../styles/staff.css';

export function StaffLogin() {
  const {
    isAuthenticated,
    checkingSession,
    sessionExpiredNotice,
    clearSessionExpiredNotice,
    loginWithCredentials,
    loginWithPrototypeRole,
  } = useStaffAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const rawReturnTo = new URLSearchParams(location.search).get('returnTo') || '';
  const safeReturnTo =
    rawReturnTo.startsWith('/demo-staff') && !rawReturnTo.startsWith('/demo-staff/login')
      ? rawReturnTo
      : '/demo-staff';

  const [staffId, setStaffId] = useState(() => readRememberedStaffId());
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberStaffId, setRememberStaffId] = useState(() =>
    Boolean(readRememberedStaffId())
  );
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (sessionExpiredNotice) {
      setErrorMsg('Your staff session expired or could not be verified. Please sign in.');
      clearSessionExpiredNotice();
    }
  }, [sessionExpiredNotice, clearSessionExpiredNotice]);

  if (checkingSession) {
    return (
      <div className="min-h-dvh bg-slate-50 flex items-center justify-center p-6">
        <div className="text-sm font-semibold text-slate-600">Verifying staff session...</div>
      </div>
    );
  }

  if (isAuthenticated && !successMsg) {
    return <Navigate to={safeReturnTo} replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setLoading(true);

    const result = await loginWithCredentials(staffId, password, rememberStaffId);
    setLoading(false);

    if (!result.ok) {
      setErrorMsg(result.error);
      return;
    }

    setSuccessMsg(
      `Signed in as ${result.session.displayName} (${getStaffRoleLabel(result.session.role)}). Opening portal...`
    );
    setTimeout(() => {
      navigate(safeReturnTo, { replace: true });
    }, 200);
  };

  const handlePrototypeSignIn = async (role: StaffRole) => {
    if (loading) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setLoading(true);
    const result = await loginWithPrototypeRole(role);
    setLoading(false);
    if (!result.ok) {
      setErrorMsg(result.error);
      return;
    }
    setSuccessMsg(
      `Signed in as ${result.session.displayName} (${getStaffRoleLabel(result.session.role)}). Opening portal...`
    );
    setTimeout(() => {
      navigate(safeReturnTo, { replace: true });
    }, 200);
  };

  return (
    <div className="min-h-dvh bg-[#081226] text-slate-900 flex items-center justify-center p-4 sm:p-6 lg:p-10 relative overflow-hidden">
      <svg
        aria-hidden="true"
        className="absolute inset-0 w-full h-full opacity-20 pointer-events-none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern
            id="staff-network-grid"
            width="64"
            height="64"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 64 0 L 0 0 0 64"
              fill="none"
              stroke="#3b82f6"
              strokeWidth="0.6"
              strokeOpacity="0.35"
            />
            <circle cx="0" cy="0" r="1.8" fill="#60a5fa" fillOpacity="0.6" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#staff-network-grid)" />
      </svg>

      <div className="relative z-10 w-full max-w-5xl rounded-2xl overflow-hidden shadow-2xl border border-slate-800/80 grid grid-cols-1 lg:grid-cols-12 bg-white">
        <section className="lg:col-span-5 bg-[#0b162c] text-white p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-8">
          <div className="space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full bg-blue-950/90 border border-blue-700/60 px-3 py-1 text-[11px] font-bold tracking-wider text-blue-200">
              <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
              BACKEND-CONNECTED PORTAL
            </div>

            <div className="flex items-start gap-3.5">
              <div className="h-12 w-12 rounded-xl bg-blue-600 flex items-center justify-center shrink-0 shadow-md">
                <ShieldCheck className="h-6 w-6 text-white" aria-hidden="true" />
              </div>
              <div>
                <h1 className="text-lg sm:text-xl font-bold tracking-wide text-white leading-snug">
                  ODISHA DISASTER CONNECT
                </h1>
                <p className="text-xs font-semibold tracking-widest text-blue-300 uppercase mt-0.5">
                  STAFF PORTAL
                </p>
              </div>
            </div>

            <p className="text-sm text-slate-300 leading-relaxed">
              An integrated operations workspace for monitoring citizen reports,
              coordinating verification, and supporting disaster response.
            </p>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 space-y-2 text-[11px] text-slate-300">
            <p className="font-semibold text-blue-300">
              Server-Authenticated Staff Session
            </p>
            <p className="text-slate-400">
              Uses isolated HTTP-only staff session cookies (`odc_staff_session`) and
              server-enforced role permissions.
            </p>
          </div>
        </section>

        <section className="lg:col-span-7 bg-white p-6 sm:p-8 lg:p-10 space-y-6">
          <div className="space-y-1">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">
              Staff Sign In
            </h2>
            <p className="text-sm text-slate-600">
              Sign in to access the disaster response monitoring dashboard.
            </p>
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="staff-id-input"
                className="block text-xs font-semibold text-slate-700"
              >
                Staff ID
              </label>
              <div className="relative">
                <UserCheck
                  className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  id="staff-id-input"
                  type="text"
                  autoComplete="username"
                  value={staffId}
                  onChange={(e) => setStaffId(e.target.value)}
                  placeholder="e.g. ADMIN001 or OPS001"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="staff-password-input"
                className="block text-xs font-semibold text-slate-700"
              >
                Password
              </label>
              <div className="relative">
                <Lock
                  className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  id="staff-password-input"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter staff password"
                  className="w-full pl-10 pr-11 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 h-8 w-8 rounded-md flex items-center justify-center text-slate-500 hover:text-slate-800 hover:bg-slate-100"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={rememberStaffId}
                onChange={(e) => setRememberStaffId(e.target.checked)}
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-600"
              />
              <span>Remember Staff ID</span>
            </label>

            {errorMsg && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800 flex items-start gap-2"
              >
                <AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{errorMsg}</span>
              </div>
            )}

            {successMsg && (
              <div
                role="status"
                className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800 flex items-start gap-2"
              >
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{successMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold transition-colors disabled:opacity-60"
            >
              {loading ? 'Authenticating...' : 'Sign In'}
            </button>
          </form>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <p className="text-xs font-bold uppercase tracking-wide text-slate-700">
                Simple Demo Sign-In
              </p>
              <span className="text-[11px] text-slate-500">Choose your staff job</span>
            </div>

            <p className="text-xs leading-relaxed text-slate-600">
              Response Officers review all reports and record follow-up. Supervisors can also view restricted reporter contact details and the overall summary.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {DEMO_STAFF_LOGIN_ACCOUNTS.map((acc) => (
                <button
                  key={acc.staffId}
                  type="button"
                  disabled={loading}
                  onClick={() => void handlePrototypeSignIn(acc.role)}
                  className="text-left rounded-lg border border-slate-200 bg-white hover:border-blue-500 hover:bg-blue-50/40 p-2.5 transition-colors space-y-1 disabled:opacity-50"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-bold text-slate-900">{acc.displayRole}</span>
                    <KeyRound className="h-3.5 w-3.5 text-blue-600 shrink-0" aria-hidden="true" />
                  </div>
                  <p className="text-[11px] font-mono text-slate-600">{acc.staffId}</p>
                </button>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
