import React, { useState } from 'react';
import { Eye, EyeOff, Info, KeyRound } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { AppShell } from '../components/layout';
import { Button, Card, StatusBadge, TextInput } from '../components/ui';
import { useLanguage } from '../i18n/LanguageContext';
import { ROUTES } from '../routes/routes';
import {
  requestForgotPasswordOtp,
  resetCitizenPassword,
  verifyForgotPasswordOtp,
} from '../services/authService';

export function ForgotPasswordPage() {
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [identifier, setIdentifier] = useState('');
  const [otp, setOtp] = useState('');
  const [testOtpHint, setTestOtpHint] = useState<string | undefined>();
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNew, setShowNew] = useState(false);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setErrorMsg(null);
    const val = identifier.trim();
    if (!/^\d{10}$/.test(val) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) {
      setErrorMsg(t.login.identifierError);
      return;
    }
    setBusy(true);
    const res = await requestForgotPasswordOtp(val);
    setBusy(false);
    if (!res.ok) {
      if (res.reason === 'not_found') setErrorMsg(t.forgotPassword.accountNotFoundError);
      else if (res.reason === 'rate_limited') setErrorMsg(t.login.rateLimitedError);
      else if (res.reason === 'backend_unavailable') setErrorMsg(t.login.backendUnavailableNote);
      else setErrorMsg(t.forgotPassword.resetError);
      return;
    }
    setTestOtpHint(res.testOtpHint);
    setStep(2);
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setErrorMsg(null);
    if (!/^\d{6}$/.test(otp.trim())) {
      setErrorMsg(t.profile.otpInvalidError);
      return;
    }
    setBusy(true);
    const res = await verifyForgotPasswordOtp(identifier.trim(), otp.trim());
    setBusy(false);
    if (!res.ok) {
      setErrorMsg(res.rateLimited ? t.login.rateLimitedError : t.profile.aadhaarVerifyFailedError);
      return;
    }
    setStep(3);
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setErrorMsg(null);
    if (newPassword.length < 8 || !/[A-Za-z]/.test(newPassword) || !/\d/.test(newPassword)) {
      setErrorMsg(t.register.passwordWeakError);
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg(t.register.passwordMismatchError);
      return;
    }
    setBusy(true);
    const res = await resetCitizenPassword(identifier.trim(), newPassword, confirmPassword);
    setBusy(false);
    if (!res.ok) {
      setErrorMsg(t.forgotPassword.resetError);
      return;
    }
    navigate(`${ROUTES.login}?reset=1`, { replace: true });
  };

  return (
    <AppShell title={t.forgotPassword.pageTitle} showBack showBottomNav={false}>
      <div className="space-y-2">
        <StatusBadge label={t.forgotPassword.mockBadge} tone="warning" />
        <p className="text-sm text-slate-600 leading-relaxed">{t.forgotPassword.mockNotice}</p>
      </div>

      {step === 1 && (
        <Card>
          <form onSubmit={(e) => void handleRequestOtp(e)} className="space-y-4">
            <h2 className="text-base font-bold text-navy-900">{t.forgotPassword.step1Title}</h2>
            <TextInput
              label={t.login.identifierLabel}
              placeholder={t.login.identifierPlaceholder}
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
            />
            {errorMsg && (
              <p role="alert" className="text-xs font-medium text-red-700 flex items-center gap-1.5">
                <Info className="h-4 w-4 shrink-0" />
                <span>{errorMsg}</span>
              </p>
            )}
            <Button type="submit" variant="primary" fullWidth loading={busy}>
              {t.forgotPassword.sendOtpBtn}
            </Button>
          </form>
        </Card>
      )}

      {step === 2 && (
        <Card>
          <form onSubmit={(e) => void handleVerifyOtp(e)} className="space-y-4">
            <h2 className="text-base font-bold text-navy-900">{t.forgotPassword.step2Title}</h2>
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
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
            />
            {errorMsg && (
              <p role="alert" className="text-xs font-medium text-red-700 flex items-center gap-1.5">
                <Info className="h-4 w-4 shrink-0" />
                <span>{errorMsg}</span>
              </p>
            )}
            <Button type="submit" variant="primary" fullWidth loading={busy}>
              {t.forgotPassword.verifyCodeBtn}
            </Button>
          </form>
        </Card>
      )}

      {step === 3 && (
        <Card>
          <form onSubmit={(e) => void handleResetPassword(e)} className="space-y-4">
            <h2 className="text-base font-bold text-navy-900">{t.forgotPassword.step3Title}</h2>
            <div className="relative">
              <TextInput
                label={t.forgotPassword.newPasswordLabel}
                placeholder={t.register.passwordPlaceholder}
                helperText={t.register.passwordHelper}
                type={showNew ? 'text' : 'password'}
                required
                value={newPassword}
                className="pr-12"
                onChange={(e) => setNewPassword(e.target.value)}
              />
              <button
                type="button"
                aria-label={showNew ? t.login.hidePasswordLabel : t.login.showPasswordLabel}
                onClick={() => setShowNew((v) => !v)}
                className="h-10 w-10 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 absolute right-1.5 top-[38px]"
              >
                {showNew ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
              </button>
            </div>
            <TextInput
              label={t.register.confirmPasswordLabel}
              placeholder={t.register.confirmPasswordPlaceholder}
              type={showNew ? 'text' : 'password'}
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
            {errorMsg && (
              <p role="alert" className="text-xs font-medium text-red-700 flex items-center gap-1.5">
                <Info className="h-4 w-4 shrink-0" />
                <span>{errorMsg}</span>
              </p>
            )}
            <Button
              type="submit"
              variant="teal"
              fullWidth
              loading={busy}
              leftIcon={<KeyRound className="h-5 w-5" />}
            >
              {t.forgotPassword.savePasswordBtn}
            </Button>
          </form>
        </Card>
      )}
    </AppShell>
  );
}
