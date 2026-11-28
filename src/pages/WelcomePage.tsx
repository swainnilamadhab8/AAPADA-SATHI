import { ShieldCheck, Wifi } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button, Card, LanguageSwitcher } from '../components/ui';
import { useLanguage } from '../i18n/LanguageContext';
import { ROUTES } from '../routes/routes';

const ONBOARDING_KEY = 'odc_onboarded';

export function WelcomePage() {
  const { t } = useLanguage();
  const navigate = useNavigate();

  const handleContinue = () => {
    try {
      localStorage.setItem(ONBOARDING_KEY, 'true');
    } catch {
      // Ignore storage errors
    }
    navigate(ROUTES.home, { replace: true });
  };

  return (
    <div className="min-h-dvh bg-slate-200/70 flex justify-center">
      <div className="w-full max-w-md min-h-dvh bg-gradient-to-b from-navy-900 via-navy-800 to-[#F8FAFC] flex flex-col justify-between p-5 shadow-xl">
        <div className="pt-6 pb-4 text-center text-white space-y-4">
          <div className="mx-auto h-16 w-16 rounded-2xl bg-teal-600 flex items-center justify-center shadow-lg">
            <ShieldCheck className="h-9 w-9 text-white" aria-hidden="true" />
          </div>
          <div className="space-y-2">
            <span className="inline-block text-xs font-semibold uppercase tracking-wider px-3 py-1 rounded-full bg-white/15 text-teal-200">
              {t.app.officialBadge}
            </span>
            <h1 className="text-2xl font-bold leading-tight">{t.welcome.title}</h1>
            <p className="text-sm text-slate-200 leading-relaxed max-w-sm mx-auto">
              {t.welcome.subtitle}
            </p>
          </div>
        </div>

        <Card padding="lg" className="space-y-5 my-auto">
          <div className="space-y-1 text-center">
            <h2 className="text-lg font-bold text-navy-900">{t.language.selectTitle}</h2>
            <p className="text-sm text-slate-600">{t.language.selectSubtitle}</p>
          </div>

          <LanguageSwitcher variant="cards" />

          <div className="flex items-center justify-center gap-2 text-xs font-medium text-teal-700 bg-teal-50 rounded-xl py-2.5 px-3">
            <Wifi className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t.welcome.trustNote}</span>
          </div>

          <Button variant="primary" size="lg" fullWidth onClick={handleContinue}>
            {t.welcome.continueBtn}
          </Button>

          <p className="text-xs text-center text-slate-500">{t.welcome.changeLaterHint}</p>
        </Card>

        <div className="pt-4 text-center text-xs text-slate-500">{t.app.name}</div>
      </div>
    </div>
  );
}
