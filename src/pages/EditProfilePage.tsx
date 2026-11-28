import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Info, Lock, LogIn, ShieldCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { AppShell } from '../components/layout';
import {
  Button,
  Card,
  ConfirmationDialog,
  SearchableSelect,
  SelectField,
  StatusBadge,
  TextInput,
} from '../components/ui';
import { useLanguage } from '../i18n/LanguageContext';
import type { Language } from '../i18n/types';
import { ROUTES } from '../routes/routes';
import {
  fetchOdishaLocationDirectory,
  type DistrictNode,
} from '../services/locationDirectoryService';
import {
  fetchCitizenProfile,
  requestMockAadhaarOtp,
  saveCitizenProfile,
  verifyMockAadhaarOtp,
  type CitizenProfileData,
} from '../services/profileService';

export function EditProfilePage() {
  const { language, setLanguage, t } = useLanguage();
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [initial, setInitial] = useState<CitizenProfileData | null>(null);
  const [form, setForm] = useState<CitizenProfileData>({
    fullName: '',
    phone: '',
    email: '',
    district: '',
    block: '',
    gramPanchayat: '',
    village: '',
    preferredLanguage: language,
  });

  // Cascading Location Directory
  const [districts, setDistricts] = useState<DistrictNode[]>([]);
  const [isPrototypeLocation, setIsPrototypeLocation] = useState(true);
  const [locationSourceLabel, setLocationSourceLabel] = useState<string | undefined>();

  // Form validation & save state
  const [nameError, setNameError] = useState<string | undefined>();
  const [emailError, setEmailError] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [discardDialogOpen, setDiscardDialogOpen] = useState(false);

  // Mock Aadhaar verification state (full number is NEVER persisted)
  const [aadhaarInput, setAadhaarInput] = useState('');
  const [aadhaarError, setAadhaarError] = useState<string | undefined>();
  const [otpStepOpen, setOtpStepOpen] = useState(false);
  const [otpInput, setOtpInput] = useState('');
  const [otpError, setOtpError] = useState<string | undefined>();
  const [otpNotice, setOtpNotice] = useState<string | null>(null);
  const [aadhaarBusy, setAadhaarBusy] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) return;
    let active = true;
    void Promise.all([
      fetchCitizenProfile(language),
      fetchOdishaLocationDirectory(),
    ]).then(([profileData, locDir]) => {
      if (!active) return;
      setInitial(profileData);
      setForm(profileData);
      setDistricts(locDir.districts);
      setIsPrototypeLocation(locDir.isPrototypeData);
      setLocationSourceLabel(locDir.sourceLabel);
    });
    return () => {
      active = false;
    };
  }, [isAuthenticated, language]);

  const selectedDistrictNode = useMemo(
    () => districts.find((d) => d.name === form.district || d.id === form.district) || null,
    [districts, form.district]
  );

  const blocks = useMemo(
    () => selectedDistrictNode?.blocks || [],
    [selectedDistrictNode]
  );

  const selectedBlockNode = useMemo(
    () => blocks.find((b) => b.name === form.block || b.id === form.block) || null,
    [blocks, form.block]
  );

  const gramPanchayats = useMemo(
    () => selectedBlockNode?.gramPanchayats || [],
    [selectedBlockNode]
  );

  const selectedGpNode = useMemo(
    () =>
      gramPanchayats.find(
        (gp) => gp.name === form.gramPanchayat || gp.id === form.gramPanchayat
      ) || null,
    [gramPanchayats, form.gramPanchayat]
  );

  const villages = useMemo(
    () => selectedGpNode?.villages || [],
    [selectedGpNode]
  );

  if (!isAuthenticated) {
    return (
      <AppShell title={t.profile.editTitle} showBack>
        <Card className="text-center py-8 px-5 space-y-4">
          <div className="mx-auto h-14 w-14 rounded-2xl bg-navy-900 text-white flex items-center justify-center">
            <Lock className="h-7 w-7" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-navy-900">
              {t.home.recentReportsGuestTitle}
            </h2>
            <p className="text-sm text-slate-600 max-w-xs mx-auto">
              {t.home.recentReportsGuestDesc}
            </p>
          </div>
          <Button
            variant="primary"
            fullWidth
            leftIcon={<LogIn className="h-5 w-5" aria-hidden="true" />}
            onClick={() => navigate(`${ROUTES.login}?returnTo=${encodeURIComponent(ROUTES.editProfile)}`)}
          >
            {t.home.recentReportsLoginBtn}
          </Button>
        </Card>
      </AppShell>
    );
  }

  const isDirty =
    initial !== null &&
    (form.fullName !== initial.fullName ||
      (form.email || '') !== (initial.email || '') ||
      (form.district || '') !== (initial.district || '') ||
      (form.block || '') !== (initial.block || '') ||
      (form.gramPanchayat || '') !== (initial.gramPanchayat || '') ||
      (form.village || '') !== (initial.village || '') ||
      form.preferredLanguage !== initial.preferredLanguage);

  const handleBack = () => {
    if (isDirty) {
      setDiscardDialogOpen(true);
      return;
    }
    navigate(ROUTES.profile);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavedNotice(null);
    setSaveError(null);

    if (!form.fullName.trim()) {
      setNameError(t.profile.nameRequiredError);
      return;
    }
    setNameError(undefined);

    if (form.email && form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setEmailError(t.profile.emailInvalidError);
      return;
    }
    setEmailError(undefined);

    setSaving(true);
    const res = await saveCitizenProfile({
      ...form,
      fullName: form.fullName.trim(),
      email: form.email?.trim() || '',
    });
    setSaving(false);

    if (!res.ok) {
      setSaveError(t.profile.saveErrorNotice);
      return;
    }

    setLanguage(form.preferredLanguage);
    setInitial(form);
    setSavedNotice(t.profile.savedNotice);
  };

  const handleRequestMockOtp = async () => {
    setAadhaarError(undefined);
    setOtpError(undefined);
    setOtpNotice(null);

    const digits = aadhaarInput.replace(/\D/g, '');
    if (!/^\d{12}$/.test(digits)) {
      setAadhaarError(t.profile.aadhaarInvalidError);
      return;
    }

    const last4 = digits.slice(-4);
    // Immediately mask Aadhaar input in memory; never store full 12 digits.
    setAadhaarInput(`XXXX-XXXX-${last4}`);
    setAadhaarBusy(true);
    const res = await requestMockAadhaarOtp(last4);
    setAadhaarBusy(false);

    if (res.rateLimited) {
      setAadhaarError(t.profile.aadhaarRateLimitError);
      return;
    }
    if (!res.ok) {
      setAadhaarError(t.profile.aadhaarVerifyFailedError);
      return;
    }
    setOtpStepOpen(true);
    setOtpNotice(t.profile.mockOtpSentNotice);
  };

  const handleVerifyMockOtp = async () => {
    setOtpError(undefined);
    const cleanOtp = otpInput.trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      setOtpError(t.profile.otpInvalidError);
      return;
    }

    setAadhaarBusy(true);
    const res = await verifyMockAadhaarOtp(cleanOtp);
    setAadhaarBusy(false);

    if (res.rateLimited) {
      setOtpError(t.profile.aadhaarRateLimitError);
      return;
    }
    if (!res.ok || !res.aadhaarVerified) {
      setOtpError(t.profile.aadhaarVerifyFailedError);
      return;
    }

    setForm((prev) => ({
      ...prev,
      aadhaarVerified: true,
      aadhaarVerificationMode: 'MOCK_PROTOTYPE',
      aadhaarLast4: res.aadhaarLast4,
      aadhaarVerifiedAt: res.aadhaarVerifiedAt,
    }));
    setInitial((prev) =>
      prev
        ? {
            ...prev,
            aadhaarVerified: true,
            aadhaarVerificationMode: 'MOCK_PROTOTYPE',
            aadhaarLast4: res.aadhaarLast4,
            aadhaarVerifiedAt: res.aadhaarVerifiedAt,
          }
        : prev
    );
    setOtpStepOpen(false);
    setOtpInput('');
  };

  const labelFor = (item: { name: string; nameOr?: string }) =>
    language === 'or' ? item.nameOr || item.name : item.name;

  return (
    <AppShell title={t.profile.editTitle} showBack onBack={handleBack}>
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        {/* A. Personal Information */}
        <Card className="space-y-4">
          <h2 className="text-base font-bold text-navy-900">{t.profile.personalSection}</h2>

          <TextInput
            label={t.profile.fullName}
            placeholder={t.profile.fullNamePlaceholder}
            required
            enableVoice
            error={nameError}
            value={form.fullName}
            onChange={(e) => {
              setForm({ ...form, fullName: e.target.value });
              if (e.target.value.trim()) setNameError(undefined);
            }}
          />

          <TextInput
            label={t.profile.phone}
            type="tel"
            readOnly
            disabled
            helperText={t.profile.phoneReadOnlyNote}
            value={form.phone}
          />

          <TextInput
            label={t.profile.email}
            type="email"
            placeholder={t.profile.emailPlaceholder}
            error={emailError}
            value={form.email || ''}
            onChange={(e) => {
              setForm({ ...form, email: e.target.value });
              setEmailError(undefined);
            }}
          />

          <SelectField
            label={t.profile.preferredLangLabel}
            value={form.preferredLanguage}
            onChange={(e) =>
              setForm({ ...form, preferredLanguage: e.target.value as Language })
            }
            options={[
              { value: 'or', label: t.language.odia },
              { value: 'en', label: t.language.english },
            ]}
          />
        </Card>

        {/* B. Cascading Address Information */}
        <Card className="space-y-4">
          <div className="space-y-1">
            <h2 className="text-base font-bold text-navy-900">{t.profile.addressSection}</h2>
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
            value={selectedDistrictNode?.name || form.district || ''}
            options={districts.map((d) => ({ value: d.name, label: labelFor(d) }))}
            onChange={(nextDistrict) => {
              setForm({
                ...form,
                district: nextDistrict,
                block: '',
                gramPanchayat: '',
                village: '',
              });
            }}
          />

          <SearchableSelect
            label={t.profile.block}
            placeholder={t.profile.blockSelect}
            searchPlaceholder={t.profile.searchOptionPlaceholder}
            emptyText={t.profile.noMatchingLocations}
            disabled={!selectedDistrictNode}
            value={selectedBlockNode?.name || form.block || ''}
            options={blocks.map((b) => ({ value: b.name, label: labelFor(b) }))}
            onChange={(nextBlock) => {
              setForm({
                ...form,
                block: nextBlock,
                gramPanchayat: '',
                village: '',
              });
            }}
          />

          <SearchableSelect
            label={t.profile.gramPanchayat}
            placeholder={t.profile.gpSelect}
            searchPlaceholder={t.profile.searchOptionPlaceholder}
            emptyText={t.profile.noMatchingLocations}
            disabled={!selectedBlockNode}
            value={selectedGpNode?.name || form.gramPanchayat || ''}
            options={gramPanchayats.map((gp) => ({ value: gp.name, label: labelFor(gp) }))}
            onChange={(nextGp) => {
              setForm({
                ...form,
                gramPanchayat: nextGp,
                village: '',
              });
            }}
          />

          <SearchableSelect
            label={t.profile.village}
            placeholder={t.profile.villageSelect}
            searchPlaceholder={t.profile.searchOptionPlaceholder}
            emptyText={t.profile.noMatchingLocations}
            disabled={!selectedGpNode}
            value={form.village || ''}
            options={villages.map((v) => ({ value: v.name, label: labelFor(v) }))}
            onChange={(nextVillage) => {
              setForm({
                ...form,
                village: nextVillage,
              });
            }}
          />
        </Card>

        {saveError && (
          <p className="text-sm font-medium text-red-600" role="alert">
            {saveError}
          </p>
        )}

        {savedNotice && (
          <div
            role="status"
            className="flex items-center gap-2 text-sm font-semibold text-teal-700 bg-teal-50 border border-teal-200 p-3 rounded-xl"
          >
            <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>{savedNotice}</span>
          </div>
        )}

        <Button type="submit" variant="primary" size="lg" fullWidth loading={saving}>
          {t.profile.saveBtn}
        </Button>
      </form>

      {/* C. Aadhaar Verification Section (Mock Prototype) */}
      <Card className="space-y-4 border-amber-200 bg-amber-50/30">
        <div className="flex items-start justify-between gap-2">
          <h2 className="text-base font-bold text-navy-900">{t.profile.aadhaarSection}</h2>
          <StatusBadge label={t.profile.aadhaarMockBadge} tone="warning" />
        </div>

        <p className="text-xs text-slate-700 leading-relaxed">{t.profile.aadhaarMockNotice}</p>

        <div className="flex items-center gap-2">
          <StatusBadge
            label={
              form.aadhaarVerified
                ? `${t.profile.aadhaarVerifiedBadge}${
                    form.aadhaarLast4 ? ` (XXXX-XXXX-${form.aadhaarLast4})` : ''
                  }`
                : t.profile.aadhaarUnverifiedBadge
            }
            tone={form.aadhaarVerified ? 'success' : 'neutral'}
            icon={<ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />}
          />
          {form.aadhaarVerified && form.aadhaarVerifiedAt && (
            <span className="text-[11px] text-slate-600">
              {t.profile.aadhaarVerifiedDateLabel}: {form.aadhaarVerifiedAt.slice(0, 10)}
            </span>
          )}
        </div>

        {!form.aadhaarVerified && (
          <div className="space-y-3">
            <TextInput
              label={t.profile.aadhaarLabel}
              placeholder={t.profile.aadhaarPlaceholder}
              inputMode="numeric"
              maxLength={14}
              error={aadhaarError}
              value={aadhaarInput}
              onChange={(e) => {
                setAadhaarInput(e.target.value);
                setAadhaarError(undefined);
              }}
            />

            <Button
              type="button"
              variant="outline"
              fullWidth
              loading={aadhaarBusy}
              onClick={() => void handleRequestMockOtp()}
            >
              {t.profile.verifyAadhaarBtn}
            </Button>

            {otpStepOpen && (
              <div className="space-y-3 pt-2 border-t border-amber-200">
                {otpNotice && (
                  <p className="text-xs font-semibold text-royal-700 bg-royal-50 p-2.5 rounded-lg">
                    {otpNotice}
                  </p>
                )}
                <TextInput
                  label={t.profile.otpLabel}
                  placeholder={t.profile.otpPlaceholder}
                  inputMode="numeric"
                  maxLength={6}
                  error={otpError}
                  value={otpInput}
                  onChange={(e) => {
                    setOtpInput(e.target.value);
                    setOtpError(undefined);
                  }}
                />
                <Button
                  type="button"
                  variant="teal"
                  fullWidth
                  loading={aadhaarBusy}
                  onClick={() => void handleVerifyMockOtp()}
                >
                  {t.profile.verifyOtpBtn}
                </Button>
              </div>
            )}
          </div>
        )}
      </Card>

      <ConfirmationDialog
        open={discardDialogOpen}
        title={t.profile.discardConfirmTitle}
        description={t.profile.discardConfirmDesc}
        confirmLabel={t.common.confirm}
        cancelLabel={t.common.cancel}
        tone="danger"
        onConfirm={() => {
          setDiscardDialogOpen(false);
          navigate(ROUTES.profile);
        }}
        onCancel={() => setDiscardDialogOpen(false)}
      />
    </AppShell>
  );
}
