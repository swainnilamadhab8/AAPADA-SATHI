import React, { useState } from 'react';
import { CheckCircle2, Eye, EyeOff, Info, Lock, LogIn } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { AppShell } from '../components/layout';
import { AlertBanner, Button, Card, StatusBadge, TextInput } from '../components/ui';
import { useLanguage } from '../i18n/LanguageContext';
import { ROUTES } from '../routes/routes';
import { getApiBaseUrl } from '../services/alertsService';
import {
  computeAadhaarPrototypeRef,
  loginCitizen,
  requestLoginOtp,
  verifyLoginOtp,
} from '../services/authService';

type LoginMethod = 'otp' | 'password';

export function LoginPage() {
  const { t } = useLanguage();
  const { setAuthenticatedUser } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const returnToParam = searchParams.get('returnTo');
  const returnTo =
    returnToParam && returnToParam.startsWith('/') ? returnToParam : ROUTES.dashboard;
  const justRegistered = searchParams.get('registered') === '1';
  const justReset = searchParams.get('reset') === '1';
  const hasBackend = Boolean(getApiBaseUrl());

  const [method, setMethod] = useState<LoginMethod>('otp');
  const [aadhaarInput, setAadhaarInput] = useState('');
  const [aadhaarError, setAadhaarError] = useState<string | undefined>();

  // Method A: Mock OTP state
  const [otpSentRef, setOtpSentRef] = useState<string | null>(null);
  const [testOtpHint, setTestOtpHint] = useState<string | undefined>();
  const [otpInput, setOtpInput] = useState('');
  const [otpError, setOtpError] = useState<string | undefined>();

  // Method B: Password state
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | undefined>();

  const [rememberMe, setRememberMe] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const handleSendOtp = async () => {
    if (submitting) return;
    setAuthError(null);
    setOtpError(undefined);

    const digits = aadhaarInput.replace(/\D/g, '');
    if (!/^\d{12}$/.test(digits)) {
      setAadhaarError(t.profile.aadhaarInvalidError);
      return;
    }
    setAadhaarError(undefined);

    setSubmitting(true);
    const { aadhaarRef, last4 } = await computeAadhaarPrototypeRef(digits);
    const res = await requestLoginOtp(aadhaarRef, last4);
    setSubmitting(false);

    if (!res.ok) {
      if (res.reason === 'not_found') setAuthError(t.login.otpAccountNotFoundError);
      else if (res.reason === 'rate_limited') setAuthError(t.login.rateLimitedError);
      else if (res.reason === 'backend_unavailable') setAuthError(t.login.backendUnavailableNote);
      else setAuthError(t.login.invalidCredentialsError);
      return;
    }

    setOtpSentRef(aadhaarRef);
    setTestOtpHint(res.testOtpHint);
  };

  const handleOtpLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || !otpSentRef) return;
    setAuthError(null);

    if (!/^\d{6}$/.test(otpInput.trim())) {
      setOtpError(t.profile.otpInvalidError);
      return;
    }
    setOtpError(undefined);

    setSubmitting(true);
    const res = await verifyLoginOtp(otpSentRef, otpInput.trim(), rememberMe);
    setSubmitting(false);

    if (!res.ok) {
      if (res.reason === 'rate_limited') setAuthError(t.login.rateLimitedError);
      else if (res.reason === 'backend_unavailable') setAuthError(t.login.backendUnavailableNote);
      else setAuthError(t.profile.aadhaarVerifyFailedError);
      return;
    }

    setAuthenticatedUser(res.user);
    navigate(returnTo, { replace: true });
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setAuthError(null);

    const digits = aadhaarInput.replace(/\D/g, '');
    if (!/^\d{12}$/.test(digits)) {
      setAadhaarError(t.profile.aadhaarInvalidError);
      return;
    }
    setAadhaarError(undefined);

    if (!password) {
      setPasswordError(t.login.passcodeError);
      return;
    }
    setPasswordError(undefined);

    setSubmitting(true);
    const { aadhaarRef } = await computeAadhaarPrototypeRef(digits);
    const res = await loginCitizen({
      aadhaarRef,
      password,
      rememberMe,
    });
    setSubmitting(false);

    if (!res.ok) {
      if (res.reason === 'backend_unavailable') setAuthError(t.login.backendUnavailableNote);
      else if (res.reason === 'rate_limited') setAuthError(t.login.rateLimitedError);
      else setAuthError(t.login.invalidCredentialsError);
      return;
    }

    setAuthenticatedUser(res.user);
    navigate(returnTo, { replace: true });
  };

  return (
    <AppShell title={t.login.pageTitle} showBack showBottomNav={false}>
      <div className="text-center space-y-2 pt-2">
        <div className="mx-auto h-14 w-14 rounded-2xl bg-navy-900 text-white flex items-center justify-center">
          <Lock className="h-7 w-7" aria-hidden="true" />
        </div>
        <h2 className="text-xl font-bold text-navy-900">{t.login.pageTitle}</h2>
        <p className="text-sm text-slate-600 max-w-xs mx-auto leading-relaxed">
          {t.login.subtitle}
        </p>
      </div>

      {!hasBackend && (
        <AlertBanner
          severity="info"
          title={t.damageReport.backendUnavailableTitle}
          message={t.login.backendUnavailableNote}
        />
      )}

      {justRegistered && (
        <div
          role="status"
          className="flex items-start gap-2.5 text-sm font-semibold text-teal-800 bg-teal-50 border border-teal-200 rounded-xl p-3.5"
        >
          <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{t.login.registeredSuccessBanner}</span>
        </div>
      )}

      {justReset && (
        <div
          role="status"
          className="flex items-start gap-2.5 text-sm font-semibold text-teal-800 bg-teal-50 border border-teal-200 rounded-xl p-3.5"
        >
          <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{t.login.passwordResetSuccessBanner}</span>
        </div>
      )}

      {/* Method Switcher: Login with OTP vs Login with Password */}
      <div className="grid grid-cols-2 gap-1 bg-slate-200/70 p-1 rounded-xl" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={method === 'otp'}
          onClick={() => {
            setMethod('otp');
            setAuthError(null);
          }}
          className={[
            'min-h-11 px-3 py-2 rounded-lg text-sm font-bold transition-colors',
            method === 'otp' ? 'bg-white text-navy-900 shadow-sm' : 'text-slate-600',
          ].join(' ')}
        >
          {t.login.methodOtpTab}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={method === 'password'}
          onClick={() => {
            setMethod('password');
            setAuthError(null);
          }}
          className={[
            'min-h-11 px-3 py-2 rounded-lg text-sm font-bold transition-colors',
            method === 'password' ? 'bg-white text-navy-900 shadow-sm' : 'text-slate-600',
          ].join(' ')}
        >
          {t.login.methodPasswordTab}
        </button>
      </div>

      <Card className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <StatusBadge label={t.profile.aadhaarMockBadge} tone="warning" />
        </div>
        <p className="text-xs text-slate-600 leading-relaxed">
          {t.register.mockAadhaarPlaceholderNote}
        </p>

        {method === 'otp' ? (
          <form onSubmit={(e) => void handleOtpLoginSubmit(e)} className="space-y-4">
            <TextInput
              label={t.profile.aadhaarLabel}
              placeholder={t.profile.aadhaarPlaceholder}
              inputMode="numeric"
              maxLength={12}
              required
              error={aadhaarError}
              value={aadhaarInput}
              onChange={(e) => {
                setAadhaarInput(e.target.value);
                setAadhaarError(undefined);
                setOtpSentRef(null);
              }}
            />

            <Button
              type="button"
              variant="outline"
              fullWidth
              loading={submitting && !otpSentRef}
              onClick={() => void handleSendOtp()}
            >
              {t.login.sendOtpBtn}
            </Button>

            {otpSentRef && (
              <div className="space-y-3 pt-2 border-t border-slate-100">
                {testOtpHint && (
                  <p className="text-xs font-semibold text-royal-700 bg-royal-50 p-2.5 rounded-lg">
                    {t.forgotPassword.otpHintPrefix} <strong>{testOtpHint}</strong>
                  </p>
                )}

                <TextInput
                  label={t.profile.otpLabel}
                  placeholder={t.profile.otpPlaceholder}
                  inputMode="numeric"
                  maxLength={6}
                  required
                  error={otpError}
                  value={otpInput}
                  onChange={(e) => {
                    setOtpInput(e.target.value);
                    setOtpError(undefined);
                  }}
                />

                <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-royal-600 focus:ring-royal-600"
                  />
                  <span>{t.login.rememberMeLabel}</span>
                </label>

                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  fullWidth
                  loading={submitting}
                  leftIcon={<LogIn className="h-5 w-5" aria-hidden="true" />}
                >
                  {submitting ? t.login.signingInBtn : t.login.verifyOtpLoginBtn}
                </Button>
              </div>
            )}

            {authError && (
              <div
                role="alert"
                className="flex items-start gap-2 text-xs font-medium text-amber-900 bg-amber-50 border border-amber-200 rounded-xl p-3"
              >
                <Info className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{authError}</span>
              </div>
            )}
          </form>
        ) : (
          <form onSubmit={(e) => void handlePasswordSubmit(e)} className="space-y-4">
            <TextInput
              label={t.profile.aadhaarLabel}
              placeholder={t.profile.aadhaarPlaceholder}
              inputMode="numeric"
              maxLength={12}
              required
              error={aadhaarError}
              value={aadhaarInput}
              onChange={(e) => {
                setAadhaarInput(e.target.value);
                setAadhaarError(undefined);
              }}
            />

            <div className="relative">
              <TextInput
                label={t.login.passcodeLabel}
                placeholder={t.login.passcodePlaceholder}
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                error={passwordError}
                value={password}
                className="pr-12"
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (e.target.value) setPasswordError(undefined);
                }}
              />
              <button
                type="button"
                aria-label={
                  showPassword ? t.login.hidePasswordLabel : t.login.showPasswordLabel
                }
                onClick={() => setShowPassword((v) => !v)}
                className="h-10 w-10 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 absolute right-1.5 top-[38px]"
              >
                {showPassword ? (
                  <EyeOff className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <Eye className="h-5 w-5" aria-hidden="true" />
                )}
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 text-sm">
              <label className="inline-flex items-center gap-2 text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-royal-600 focus:ring-royal-600"
                />
                <span>{t.login.rememberMeLabel}</span>
              </label>

              <Link
                to={ROUTES.forgotPassword}
                className="font-semibold text-royal-600 hover:underline shrink-0"
              >
                {t.login.forgotPasswordLink}
              </Link>
            </div>

            {authError && (
              <div
                role="alert"
                className="flex items-start gap-2 text-xs font-medium text-amber-900 bg-amber-50 border border-amber-200 rounded-xl p-3"
              >
                <Info className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{authError}</span>
              </div>
            )}

            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              loading={submitting}
              leftIcon={<LogIn className="h-5 w-5" aria-hidden="true" />}
            >
              {submitting ? t.login.signingInBtn : t.login.signInBtn}
            </Button>
          </form>
        )}
      </Card>

      <Card className="text-center space-y-2" padding="md">
        <p className="text-sm text-slate-700">
          {t.login.createAccountPrompt}{' '}
          <Link to={ROUTES.register} className="font-bold text-royal-600 hover:underline">
            {t.login.createAccountLink}
          </Link>
        </p>
      </Card>

      <Card className="space-y-3 bg-slate-50">
        <p className="text-xs text-slate-600 text-center leading-relaxed">{t.login.guestHint}</p>
        <Button variant="outline" fullWidth onClick={() => navigate(ROUTES.home)}>
          {t.login.continueAsGuestBtn}
        </Button>
      </Card>
    </AppShell>
  );
}
