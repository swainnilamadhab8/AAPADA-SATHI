import { useEffect, useState } from 'react';
import {
  Bell,
  BookOpen,
  Bot,
  HandCoins,
  Info,
  Lock,
  LogOut,
  MapPin,
  Shield,
  Users,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { AppShell } from '../components/layout';
import {
  Button,
  Card,
  ConfirmationDialog,
  LanguageSwitcher,
  StatusBadge,
  ToggleSwitch,
} from '../components/ui';
import {
  useAccessibility,
  type TextSizeOption,
} from '../context/AccessibilityContext';
import { useLanguage } from '../i18n/LanguageContext';
import { ROUTES } from '../routes/routes';
import {
  loadNotificationPrefs,
  queryBrowserPermission,
  saveNotificationPrefs,
  type NotificationPreferences,
  type PermissionCheckState,
} from '../services/profileService';

export function SettingsPage() {
  const { language, t } = useLanguage();
  const { isAuthenticated, user, signOut } = useAuth();
  const {
    settings,
    setTextSize,
    setHighContrast,
    setReducedMotion,
    setSimpleMode,
    setVoiceAssistant,
  } = useAccessibility();
  const navigate = useNavigate();

  const [notifPrefs, setNotifPrefs] = useState<NotificationPreferences>(() =>
    loadNotificationPrefs(language)
  );
  const [notifPermission, setNotifPermission] = useState<string>(() =>
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'unsupported'
  );

  const [geoPerm, setGeoPerm] = useState<PermissionCheckState>('unavailable');
  const [camPerm, setCamPerm] = useState<PermissionCheckState>('unavailable');
  const [micPerm, setMicPerm] = useState<PermissionCheckState>('unavailable');
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false);

  useEffect(() => {
    saveNotificationPrefs(notifPrefs);
  }, [notifPrefs]);

  useEffect(() => {
    void Promise.all([
      queryBrowserPermission('geolocation'),
      queryBrowserPermission('camera'),
      queryBrowserPermission('microphone'),
    ]).then(([g, c, m]) => {
      setGeoPerm(g);
      setCamPerm(c);
      setMicPerm(m);
    });
  }, []);

  const handleRequestNotifPermission = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    try {
      const result = await Notification.requestPermission();
      setNotifPermission(result);
    } catch {
      // Ignore permission request errors
    }
  };

  const handleRequestLocationCheck = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoPerm('unavailable');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      () => setGeoPerm('granted'),
      () => setGeoPerm('denied'),
      { timeout: 6000 }
    );
  };

  const permLabel = (state: PermissionCheckState) => {
    switch (state) {
      case 'granted':
        return { text: t.settings.permGranted, tone: 'success' as const };
      case 'denied':
        return { text: t.settings.permDenied, tone: 'critical' as const };
      case 'prompt':
        return { text: t.settings.permPrompt, tone: 'warning' as const };
      case 'unavailable':
        return { text: t.settings.permUnavailable, tone: 'neutral' as const };
    }
  };

  const textSizeOptions: { value: TextSizeOption; label: string }[] = [
    { value: 'standard', label: t.settings.textSizeStandard },
    { value: 'large', label: t.settings.textSizeLarge },
    { value: 'xlarge', label: t.settings.textSizeXLarge },
  ];

  return (
    <AppShell title={t.settings.title} showBack>
      {/* 1. Language Settings */}
      <section className="space-y-2.5">
        <h2 className="text-sm font-bold uppercase tracking-wider text-slate-600 px-1">
          {t.settings.languageSection}
        </h2>
        <Card>
          <LanguageSwitcher variant="cards" />
        </Card>
      </section>

      {/* 2. Accessibility Settings */}
      <section className="space-y-2.5">
        <h2 className="text-sm font-bold uppercase tracking-wider text-slate-600 px-1">
          {t.settings.accessibilitySection}
        </h2>
        <Card className="space-y-4">
          <div className="space-y-2">
            <p className="text-base font-semibold text-slate-900">
              {t.settings.textSizeLabel}
            </p>
            <div className="grid grid-cols-3 gap-2" role="radiogroup">
              {textSizeOptions.map((opt) => {
                const selected = settings.textSize === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setTextSize(opt.value)}
                    className={[
                      'min-h-11 px-2 py-2 rounded-xl border-2 text-xs font-bold transition-colors',
                      selected
                        ? 'border-royal-600 bg-royal-50 text-navy-900'
                        : 'border-slate-200 bg-white text-slate-700',
                    ].join(' ')}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            <ToggleSwitch
              label={t.settings.highContrastLabel}
              description={t.settings.highContrastDesc}
              checked={settings.highContrast}
              onChange={setHighContrast}
            />
            <ToggleSwitch
              label={t.settings.reducedMotionLabel}
              description={t.settings.reducedMotionDesc}
              checked={settings.reducedMotion}
              onChange={setReducedMotion}
            />
            <ToggleSwitch
              label={t.settings.simpleModeLabel}
              description={t.settings.simpleModeDesc}
              checked={settings.simpleMode}
              onChange={setSimpleMode}
            />
            <ToggleSwitch
              label={language === 'or' ? 'ଭଏସ୍ ସହାୟକ ମୋଡ୍' : 'Voice Assistant Mode'}
              description={
                language === 'or'
                  ? 'ପୃଷ୍ଠା ନିର୍ଦ୍ଦେଶ ଶୁଣନ୍ତୁ ଏବଂ ଭଏସ୍ ଦ୍ୱାରା ଫର୍ମ ପୂରଣ କରନ୍ତୁ (ବୈକଳ୍ପିକ)'
                  : 'Optional spoken page guidance and voice-assisted form filling'
              }
              checked={settings.voiceAssistant}
              onChange={setVoiceAssistant}
            />
          </div>
        </Card>
      </section>

      {/* 3. Notification Settings */}
      <section className="space-y-2.5">
        <h2 className="text-sm font-bold uppercase tracking-wider text-slate-600 px-1">
          {t.settings.notificationsSection}
        </h2>
        <Card className="space-y-3">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
            <div className="flex items-center gap-2 text-sm font-semibold text-navy-900">
              <Bell className="h-4 w-4 text-royal-600" aria-hidden="true" />
              <span>{t.settings.notifPermissionLabel}</span>
            </div>
            <StatusBadge
              label={notifPermission}
              tone={notifPermission === 'granted' ? 'success' : 'neutral'}
            />
          </div>

          {notifPermission === 'default' && (
            <Button
              variant="outline"
              fullWidth
              onClick={() => void handleRequestNotifPermission()}
            >
              {t.settings.notifEnableBtn}
            </Button>
          )}

          <div className="divide-y divide-slate-100">
            <ToggleSwitch
              label={t.settings.notifOfficialAlerts}
              checked={notifPrefs.officialAlerts}
              onChange={(v) => setNotifPrefs({ ...notifPrefs, officialAlerts: v })}
            />
            <ToggleSwitch
              label={t.settings.notifCycloneFlood}
              checked={notifPrefs.cycloneFlood}
              onChange={(v) => setNotifPrefs({ ...notifPrefs, cycloneFlood: v })}
            />
            <ToggleSwitch
              label={t.settings.notifReportUpdates}
              checked={notifPrefs.reportUpdates}
              onChange={(v) => setNotifPrefs({ ...notifPrefs, reportUpdates: v })}
            />
            <ToggleSwitch
              label={t.settings.notifAssistanceUpdates}
              checked={notifPrefs.assistanceUpdates}
              onChange={(v) => setNotifPrefs({ ...notifPrefs, assistanceUpdates: v })}
            />
            <ToggleSwitch
              label={t.settings.notifShelterUpdates}
              checked={notifPrefs.shelterUpdates}
              onChange={(v) => setNotifPrefs({ ...notifPrefs, shelterUpdates: v })}
            />
            <ToggleSwitch
              label={t.settings.notifSafetyGuides}
              checked={notifPrefs.safetyGuides}
              onChange={(v) => setNotifPrefs({ ...notifPrefs, safetyGuides: v })}
            />
            <ToggleSwitch
              label={t.settings.notifSound}
              checked={notifPrefs.soundEnabled}
              onChange={(v) => setNotifPrefs({ ...notifPrefs, soundEnabled: v })}
            />
          </div>

          <p className="text-xs text-slate-600 bg-amber-50 border border-amber-200 rounded-xl p-3 leading-relaxed">
            {t.settings.notifDisclaimer}
          </p>
        </Card>
      </section>

      {/* 4. Location Settings */}
      <section className="space-y-2.5">
        <h2 className="text-sm font-bold uppercase tracking-wider text-slate-600 px-1">
          {t.settings.locationSection}
        </h2>
        <Card className="space-y-3">
          <div className="flex items-start gap-2.5 text-sm text-slate-700">
            <MapPin className="h-5 w-5 text-royal-600 shrink-0 mt-0.5" aria-hidden="true" />
            <p className="leading-relaxed">{t.settings.locationExplain}</p>
          </div>
          <Button variant="outline" fullWidth onClick={handleRequestLocationCheck}>
            {t.settings.testLocationBtn}
          </Button>
        </Card>
      </section>

      {/* 5. Privacy & Permissions */}
      <section className="space-y-2.5">
        <h2 className="text-sm font-bold uppercase tracking-wider text-slate-600 px-1">
          {t.settings.privacySection}
        </h2>
        <Card className="space-y-3">
          <div className="flex items-start gap-2.5 text-sm text-slate-700">
            <Shield className="h-5 w-5 text-teal-600 shrink-0 mt-0.5" aria-hidden="true" />
            <p className="leading-relaxed">{t.settings.privacySummary}</p>
          </div>

          <div className="divide-y divide-slate-100 text-sm">
            {[
              {
                label: t.settings.permLocationLabel,
                why: t.settings.permLocationWhy,
                state: permLabel(geoPerm),
              },
              {
                label: t.settings.permCameraLabel,
                why: t.settings.permCameraWhy,
                state: permLabel(camPerm),
              },
              {
                label: t.settings.permMicLabel,
                why: t.settings.permMicWhy,
                state: permLabel(micPerm),
              },
            ].map((perm) => (
              <div key={perm.label} className="py-2.5 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-navy-900">{perm.label}</span>
                  <StatusBadge label={perm.state.text} tone={perm.state.tone} />
                </div>
                <p className="text-xs text-slate-600">{perm.why}</p>
              </div>
            ))}
          </div>
        </Card>
      </section>

      {/* 6. Account Security & Logout */}
      <section className="space-y-2.5">
        <h2 className="text-sm font-bold uppercase tracking-wider text-slate-600 px-1">
          {t.settings.securitySection}
        </h2>
        <Card className="space-y-3">
          <div className="flex items-center gap-2.5 text-sm font-semibold text-navy-900">
            <Lock className="h-4 w-4 text-royal-600 shrink-0" aria-hidden="true" />
            <span>
              {isAuthenticated
                ? `${t.settings.sessionActiveLabel}: ${user?.name || user?.id}`
                : t.settings.sessionGuestLabel}
            </span>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">{t.settings.securityNote}</p>
          {isAuthenticated && (
            <Button
              variant="danger"
              fullWidth
              leftIcon={<LogOut className="h-4 w-4" aria-hidden="true" />}
              onClick={() => setLogoutDialogOpen(true)}
            >
              {t.settings.logoutBtn}
            </Button>
          )}
        </Card>
      </section>

      {/* 7. Help & Support */}
      <section className="space-y-2.5">
        <h2 className="text-sm font-bold uppercase tracking-wider text-slate-600 px-1">
          {t.settings.helpSection}
        </h2>
        <Card className="space-y-2.5">
          <Button
            variant="outline"
            fullWidth
            leftIcon={<Bot className="h-4 w-4 text-teal-600" aria-hidden="true" />}
            onClick={() => navigate(ROUTES.aiSahayata)}
          >
            {t.settings.helpAiSahayata}
          </Button>
          <Button
            variant="outline"
            fullWidth
            leftIcon={<BookOpen className="h-4 w-4 text-royal-600" aria-hidden="true" />}
            onClick={() => navigate(ROUTES.guides)}
          >
            {t.settings.helpSafetyGuides}
          </Button>
          <Button
            variant="outline"
            fullWidth
            leftIcon={<Users className="h-4 w-4 text-teal-600" aria-hidden="true" />}
            onClick={() => navigate(ROUTES.volunteer)}
          >
            {t.volunteer.pageTitle}
          </Button>
          <Button
            variant="outline"
            fullWidth
            leftIcon={<HandCoins className="h-4 w-4 text-royal-600" aria-hidden="true" />}
            onClick={() => navigate(ROUTES.relief)}
          >
            {t.relief.pageTitle}
          </Button>
          <Button
            variant="ghost"
            fullWidth
            onClick={() => navigate(ROUTES.welcome)}
          >
            {t.settings.resetWelcomeBtn}
          </Button>

          <div className="pt-2 border-t border-slate-100 text-center space-y-0.5">
            <p className="text-xs font-bold text-navy-900 flex items-center justify-center gap-1">
              <Info className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              <span>{t.settings.aboutTitle}</span>
            </p>
            <p className="text-xs text-slate-600">{t.settings.aboutDesc}</p>
            <p className="text-[11px] text-slate-500 pt-1">{t.settings.versionLabel}</p>
          </div>
        </Card>
      </section>

      <ConfirmationDialog
        open={logoutDialogOpen}
        title={t.settings.logoutConfirmTitle}
        description={t.settings.logoutConfirmDesc}
        confirmLabel={t.settings.logoutBtn}
        cancelLabel={t.common.cancel}
        tone="danger"
        onConfirm={() => {
          signOut();
          setLogoutDialogOpen(false);
          navigate(ROUTES.home, { replace: true });
        }}
        onCancel={() => setLogoutDialogOpen(false)}
      />
    </AppShell>
  );
}
