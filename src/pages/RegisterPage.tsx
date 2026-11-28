import React, { useEffect, useMemo, useState } from 'react';
import { Eye, EyeOff, Info, ShieldCheck, UserPlus } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { AppShell } from '../components/layout';
import { StepProgressBar } from '../components/reporting';
import { Button, Card, SearchableSelect, StatusBadge, TextInput } from '../components/ui';
import { useLanguage } from '../i18n/LanguageContext';
import { ROUTES } from '../routes/routes';
import {
  computeAadhaarPrototypeRef,
  registerCitizen,
  requestRegisterOtp,
  verifyRegisterOtp,
} from '../services/authService';
import {
  fetchOdishaLocationDirectory,
  type DistrictNode,
} from '../services/locationDirectoryService';

export function RegisterPage() {
  const { language, t } = useLanguage();
  const navigate = useNavigate();

  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Step 1 & 2: Full Name + Mock Aadhaar + Mock OTP
  const [fullName, setFullName] = useState('');
  const [aadhaarInput, setAadhaarInput] = useState('');
  const [aadhaarRef, setAadhaarRef] = useState('');
  const [aadhaarLast4, setAadhaarLast4] = useState('');
  const [testOtpHint, setTestOtpHint] = useState<string | undefined>();
  const [otpInput, setOtpInput] = useState('');

  // Step 3: Personal Details
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [districts, setDistricts] = useState<DistrictNode[]>([]);
  const [isPrototypeLocation, setIsPrototypeLocation] = useState(true);
  const [locationSourceLabel, setLocationSourceLabel] = useState<string | undefined>();

  const [district, setDistrict] = useState('');
  const [block, setBlock] = useState('');
  const [gramPanchayat, setGramPanchayat] = useState('');
  const [village, setVillage] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    void fetchOdishaLocationDirectory().then((dir) => {
      if (!active) return;
      setDistricts(dir.districts);
      setIsPrototypeLocation(dir.isPrototypeData);
      setLocationSourceLabel(dir.sourceLabel);
    });
    return () => {
      active = false;
    };
  }, []);

  const selectedDistrict = useMemo(
    () => districts.find((d) => d.name === district) || null,
    [districts, district]
  );
  const blocks = useMemo(() => selectedDistrict?.blocks || [], [selectedDistrict]);
  const selectedBlock = useMemo(
    () => blocks.find((b) => b.name === block) || null,
    [blocks, block]
  );
  const gramPanchayats = useMemo(
    () => selectedBlock?.gramPanchayats || [],
    [selectedBlock]
  );
  const selectedGp = useMemo(
    () => gramPanchayats.find((g) => g.name === gramPanchayat) || null,
    [gramPanchayats, gramPanchayat]
  );
  const villages = useMemo(() => selectedGp?.villages || [], [selectedGp]);

  const labelFor = (item: { name: string; nameOr?: string }) =>
    language === 'or' ? item.nameOr || item.name : item.name;

  // Step 1 -> Step 2: Request Mock Aadhaar OTP
  const handleVerifyAadhaarStep1 = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitError(null);

    const nextErrors: Record<string, string | undefined> = {};
    if (!fullName.trim()) nextErrors.fullName = t.profile.nameRequiredError;
    const digits = aadhaarInput.replace(/\D/g, '');
    if (!/^\d{12}$/.test(digits)) nextErrors.aadhaar = t.profile.aadhaarInvalidError;

    setErrors(nextErrors);
    if (Object.values(nextErrors).some(Boolean)) return;

    setSubmitting(true);
    const computed = await computeAadhaarPrototypeRef(digits);
    const res = await requestRegisterOtp(computed.aadhaarRef, computed.last4);
    setSubmitting(false);

    if (!res.ok) {
      if (res.reason === 'duplicate_aadhaar') setSubmitError(t.register.duplicateAadhaarError);
      else if (res.reason === 'rate_limited') setSubmitError(t.login.rateLimitedError);
      else if (res.reason === 'backend_unavailable') setSubmitError(t.login.backendUnavailableNote);
      else setSubmitError(t.register.registerError);
      return;
    }

    // Mask Aadhaar immediately; never keep raw 12-digit number in state
    setAadhaarInput(`XXXX-XXXX-${computed.last4}`);
    setAadhaarRef(computed.aadhaarRef);
    setAadhaarLast4(computed.last4);
    setTestOtpHint(res.testOtpHint);
    setStep(2);
  };

  // Step 2 -> Step 3: Verify Mock OTP
  const handleVerifyOtpStep2 = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitError(null);

    if (!/^\d{6}$/.test(otpInput.trim())) {
      setErrors({ otp: t.profile.otpInvalidError });
      return;
    }
    setErrors({});

    setSubmitting(true);
    const res = await verifyRegisterOtp(aadhaarRef, otpInput.trim());
    setSubmitting(false);

    if (!res.ok) {
      setSubmitError(
        res.rateLimited ? t.login.rateLimitedError : t.profile.aadhaarVerifyFailedError
      );
      return;
    }

    setOtpInput('');
    setStep(3);
  };

  // Step 3 -> Create Account
  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitError(null);

    const nextErrors: Record<string, string | undefined> = {};
    if (!/^\d{10}$/.test(phone.trim())) nextErrors.phone = t.login.phoneError;
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErrors.email = t.profile.emailInvalidError;
    }
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      nextErrors.password = t.register.passwordWeakError;
    }
    if (password !== confirmPassword) {
      nextErrors.confirmPassword = t.register.passwordMismatchError;
    }
    if (!district) nextErrors.district = t.profile.districtSelect;
    if (!block) nextErrors.block = t.profile.blockSelect;
    if (!gramPanchayat) nextErrors.gramPanchayat = t.profile.gpSelect;
    if (!village) nextErrors.village = t.profile.villageSelect;
    if (!acceptedTerms) nextErrors.terms = t.register.termsError;

    setErrors(nextErrors);
    if (Object.values(nextErrors).some(Boolean)) return;

    setSubmitting(true);
    const res = await registerCitizen({
      fullName: fullName.trim(),
      aadhaarRef,
      last4: aadhaarLast4,
      phone: phone.trim(),
      email: email.trim() || undefined,
      password,
      confirmPassword,
      district,
      block,
      gramPanchayat,
      village,
      preferredLanguage: language,
      acceptedTerms,
    });
    setSubmitting(false);

    if (!res.ok) {
      if (res.reason === 'duplicate_aadhaar') setSubmitError(t.register.duplicateAadhaarError);
      else if (res.reason === 'duplicate_phone') setSubmitError(t.register.duplicatePhoneError);
      else if (res.reason === 'duplicate_email') setSubmitError(t.register.duplicateEmailError);
      else if (res.reason === 'backend_unavailable') setSubmitError(t.login.backendUnavailableNote);
      else setSubmitError(t.register.registerError);
      return;
    }

    navigate(`${ROUTES.login}?registered=1`, { replace: true });
  };

  return (
    <AppShell title={t.register.pageTitle} showBack showBottomNav={false}>
      <div className="space-y-1">
        <h2 className="text-xl font-bold text-navy-900">{t.register.pageTitle}</h2>
        <p className="text-sm text-slate-600 leading-relaxed">{t.register.subtitle}</p>
      </div>

      <StepProgressBar
        currentStep={step}
        totalSteps={3}
        title={
          step === 1
            ? t.register.step1Title
            : step === 2
              ? t.register.step2Title
              : t.register.step3Title
        }
      />

      {step === 1 && (
        <Card className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <StatusBadge label={t.profile.aadhaarMockBadge} tone="warning" />
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            {t.register.mockAadhaarPlaceholderNote}
          </p>

          <form onSubmit={(e) => void handleVerifyAadhaarStep1(e)} className="space-y-4">
            <TextInput
              label={t.profile.fullName}
              placeholder={t.profile.fullNamePlaceholder}
              required
              enableVoice
              error={errors.fullName}
              value={fullName}
              onChange={(e) => {
                setFullName(e.target.value);
                if (e.target.value.trim()) setErrors((p) => ({ ...p, fullName: undefined }));
              }}
            />

            <TextInput
              label={t.profile.aadhaarLabel}
              placeholder={t.profile.aadhaarPlaceholder}
              inputMode="numeric"
              maxLength={12}
              required
              error={errors.aadhaar}
              value={aadhaarInput}
              onChange={(e) => {
                setAadhaarInput(e.target.value);
                setErrors((p) => ({ ...p, aadhaar: undefined }));
              }}
            />

            {submitError && (
              <p role="alert" className="text-xs font-medium text-red-700 flex items-center gap-1.5">
                <Info className="h-4 w-4 shrink-0" />
                <span>{submitError}</span>
              </p>
            )}

            <Button type="submit" variant="primary" size="lg" fullWidth loading={submitting}>
              {t.register.verifyAadhaarBtn}
            </Button>
          </form>
        </Card>
      )}

      {step === 2 && (
        <Card className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <StatusBadge label={t.profile.aadhaarMockBadge} tone="warning" />
            <span className="text-xs font-mono font-semibold text-slate-600">
              XXXX-XXXX-{aadhaarLast4}
            </span>
          </div>

          <p className="text-xs text-slate-600 leading-relaxed">{t.forgotPassword.mockNotice}</p>

          {testOtpHint && (
            <p className="text-xs font-semibold text-royal-700 bg-royal-50 p-2.5 rounded-lg">
              {t.forgotPassword.otpHintPrefix} <strong>{testOtpHint}</strong>
            </p>
          )}

          <form onSubmit={(e) => void handleVerifyOtpStep2(e)} className="space-y-4">
            <TextInput
              label={t.profile.otpLabel}
              placeholder={t.profile.otpPlaceholder}
              inputMode="numeric"
              maxLength={6}
              required
              error={errors.otp}
              value={otpInput}
              onChange={(e) => {
                setOtpInput(e.target.value);
                setErrors({});
              }}
            />

            {submitError && (
              <p role="alert" className="text-xs font-medium text-red-700 flex items-center gap-1.5">
                <Info className="h-4 w-4 shrink-0" />
                <span>{submitError}</span>
              </p>
            )}

            <div className="grid grid-cols-2 gap-3">
              <Button type="button" variant="outline" onClick={() => setStep(1)}>
                {t.damageReport.backBtn}
              </Button>
              <Button type="submit" variant="teal" loading={submitting}>
                {t.register.verifyOtpBtn}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {step === 3 && (
        <form onSubmit={(e) => void handleCreateAccount(e)} className="space-y-4">
          <Card className="space-y-3 bg-teal-50/40 border-teal-200">
            <div className="flex items-center gap-2">
              <StatusBadge
                label={`${t.register.maskedAadhaarLabel} (XXXX-XXXX-${aadhaarLast4})`}
                tone="success"
                icon={<ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />}
              />
            </div>
            <p className="text-sm font-bold text-navy-900">{fullName}</p>
          </Card>

          <Card className="space-y-4">
            <h3 className="text-base font-bold text-navy-900">{t.profile.personalSection}</h3>

            <TextInput
              label={t.profile.phone}
              placeholder={t.profile.phonePlaceholder}
              type="tel"
              inputMode="numeric"
              maxLength={10}
              required
              error={errors.phone}
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value);
                if (/^\d{10}$/.test(e.target.value.trim())) {
                  setErrors((p) => ({ ...p, phone: undefined }));
                }
              }}
            />

            <TextInput
              label={t.profile.email}
              placeholder={t.profile.emailPlaceholder}
              type="email"
              error={errors.email}
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setErrors((p) => ({ ...p, email: undefined }));
              }}
            />

            <div className="relative">
              <TextInput
                label={t.register.passwordLabel}
                placeholder={t.register.passwordPlaceholder}
                helperText={t.register.passwordHelper}
                type={showPassword ? 'text' : 'password'}
                required
                error={errors.password}
                value={password}
                className="pr-12"
                onChange={(e) => {
                  setPassword(e.target.value);
                  setErrors((p) => ({ ...p, password: undefined }));
                }}
              />
              <button
                type="button"
                aria-label={showPassword ? t.login.hidePasswordLabel : t.login.showPasswordLabel}
                onClick={() => setShowPassword((v) => !v)}
                className="h-10 w-10 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 absolute right-1.5 top-[38px]"
              >
                {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
              </button>
            </div>

            <div className="relative">
              <TextInput
                label={t.register.confirmPasswordLabel}
                placeholder={t.register.confirmPasswordPlaceholder}
                type={showConfirm ? 'text' : 'password'}
                required
                error={errors.confirmPassword}
                value={confirmPassword}
                className="pr-12"
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  setErrors((p) => ({ ...p, confirmPassword: undefined }));
                }}
              />
              <button
                type="button"
                aria-label={showConfirm ? t.login.hidePasswordLabel : t.login.showPasswordLabel}
                onClick={() => setShowConfirm((v) => !v)}
                className="h-10 w-10 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 absolute right-1.5 top-[38px]"
              >
                {showConfirm ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
              </button>
            </div>
          </Card>

          <Card className="space-y-4">
            <div className="space-y-1">
              <h3 className="text-base font-bold text-navy-900">{t.profile.addressSection}</h3>
              {isPrototypeLocation && (
                <p className="text-xs text-slate-600 flex items-start gap-1.5">
                  <Info className="h-3.5 w-3.5 text-royal-600 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{locationSourceLabel || t.profile.prototypeLocationNote}</span>
                </p>
              )}
            </div>

            <SearchableSelect
              label={t.profile.district}
              placeholder={t.profile.districtSelect}
              searchPlaceholder={t.profile.searchOptionPlaceholder}
              emptyText={t.profile.noMatchingLocations}
              required
              error={errors.district}
              value={district}
              options={districts.map((d) => ({ value: d.name, label: labelFor(d) }))}
              onChange={(next) => {
                setDistrict(next);
                setBlock('');
                setGramPanchayat('');
                setVillage('');
                setErrors((p) => ({ ...p, district: undefined }));
              }}
            />

            <SearchableSelect
              label={t.profile.block}
              placeholder={t.profile.blockSelect}
              searchPlaceholder={t.profile.searchOptionPlaceholder}
              emptyText={t.profile.noMatchingLocations}
              required
              disabled={!selectedDistrict}
              error={errors.block}
              value={block}
              options={blocks.map((b) => ({ value: b.name, label: labelFor(b) }))}
              onChange={(next) => {
                setBlock(next);
                setGramPanchayat('');
                setVillage('');
                setErrors((p) => ({ ...p, block: undefined }));
              }}
            />

            <SearchableSelect
              label={t.profile.gramPanchayat}
              placeholder={t.profile.gpSelect}
              searchPlaceholder={t.profile.searchOptionPlaceholder}
              emptyText={t.profile.noMatchingLocations}
              required
              disabled={!selectedBlock}
              error={errors.gramPanchayat}
              value={gramPanchayat}
              options={gramPanchayats.map((g) => ({ value: g.name, label: labelFor(g) }))}
              onChange={(next) => {
                setGramPanchayat(next);
                setVillage('');
                setErrors((p) => ({ ...p, gramPanchayat: undefined }));
              }}
            />

            <SearchableSelect
              label={t.profile.village}
              placeholder={t.profile.villageSelect}
              searchPlaceholder={t.profile.searchOptionPlaceholder}
              emptyText={t.profile.noMatchingLocations}
              required
              disabled={!selectedGp}
              error={errors.village}
              value={village}
              options={villages.map((v) => ({ value: v.name, label: labelFor(v) }))}
              onChange={(next) => {
                setVillage(next);
                setErrors((p) => ({ ...p, village: undefined }));
              }}
            />
          </Card>

          <Card className="space-y-2">
            <label className="flex items-start gap-2.5 text-sm text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={acceptedTerms}
                onChange={(e) => {
                  setAcceptedTerms(e.target.checked);
                  if (e.target.checked) setErrors((p) => ({ ...p, terms: undefined }));
                }}
                className="mt-1 h-4 w-4 rounded border-slate-300 text-royal-600 focus:ring-royal-600"
              />
              <span>{t.register.acceptTermsLabel}</span>
            </label>
            {errors.terms && (
              <p role="alert" className="text-xs font-semibold text-red-600">
                {errors.terms}
              </p>
            )}
          </Card>

          {submitError && (
            <div
              role="alert"
              className="flex items-start gap-2 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-xl p-3"
            >
              <Info className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{submitError}</span>
            </div>
          )}

          <Button
            type="submit"
            variant="primary"
            size="lg"
            fullWidth
            loading={submitting}
            leftIcon={<UserPlus className="h-5 w-5" aria-hidden="true" />}
          >
            {submitting ? t.register.creatingBtn : t.register.createAccountBtn}
          </Button>
        </form>
      )}

      <p className="text-center text-sm pt-1">
        <Link to={ROUTES.login} className="font-semibold text-royal-600 hover:underline">
          {t.register.alreadyHaveAccountLink}
        </Link>
      </p>
    </AppShell>
  );
}
