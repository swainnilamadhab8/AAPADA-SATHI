import { ArrowLeft, Bell, LogIn, Settings, ShieldAlert, User } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { useAlerts } from '../../context/AlertsContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { ROUTES } from '../../routes/routes';
import { LanguageSwitcher } from '../ui/LanguageSwitcher';

export interface HeaderProps {
  title?: string;
  showBack?: boolean;
  onBack?: () => void;
  showNotificationsButton?: boolean;
  showProfileButton?: boolean;
  showSettingsButton?: boolean;
}

export function Header({
  title,
  showBack = false,
  onBack,
  showNotificationsButton = true,
  showProfileButton = true,
  showSettingsButton = true,
}: HeaderProps) {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const { isAuthenticated } = useAuth();
  const { unreadCount } = useAlerts();

  const handleBack = () => {
    if (onBack) {
      onBack();
      return;
    }
    navigate(-1);
  };

  return (
    <header className="sticky top-0 z-30 bg-navy-900 text-white shadow-sm">
      <div className="min-h-14 px-3 py-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {showBack ? (
            <button
              type="button"
              onClick={handleBack}
              aria-label={t.nav.back}
              className="h-11 w-11 rounded-xl flex items-center justify-center hover:bg-white/10 active:bg-white/20 shrink-0 transition-colors"
            >
              <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            </button>
          ) : (
            <div className="h-9 w-9 rounded-xl bg-teal-600 flex items-center justify-center shrink-0">
              <ShieldAlert className="h-5 w-5 text-white" aria-hidden="true" />
            </div>
          )}

          <div className="min-w-0">
            <h1 className="text-base font-bold leading-tight truncate">
              {title ?? t.app.name}
            </h1>
            {!showBack && (
              <p className="text-[11px] text-slate-300 leading-tight truncate">
                {t.app.officialBadge}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <LanguageSwitcher variant="pill" />

          {showNotificationsButton && (
            <button
              type="button"
              onClick={() => navigate(ROUTES.alerts)}
              aria-label={t.home.notificationsLabel}
              className="relative h-10 w-10 rounded-full flex items-center justify-center hover:bg-white/15 active:bg-white/25 transition-colors"
            >
              <Bell className="h-5 w-5" aria-hidden="true" />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 min-w-4 h-4 px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center leading-none">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>
          )}

          {showProfileButton &&
            (isAuthenticated ? (
              <button
                type="button"
                onClick={() => navigate(ROUTES.dashboard)}
                aria-label={t.nav.dashboard}
                className="h-10 w-10 rounded-full flex items-center justify-center bg-white/10 hover:bg-white/20 active:bg-white/25 transition-colors"
              >
                <User className="h-5 w-5" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigate(ROUTES.login)}
                aria-label={t.login.headerBtn}
                className="min-h-10 px-3 py-1.5 rounded-full bg-teal-600 hover:bg-teal-500 active:bg-teal-700 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors shrink-0"
              >
                <LogIn className="h-4 w-4" aria-hidden="true" />
                <span>{t.login.headerBtn}</span>
              </button>
            ))}

          {showSettingsButton && (
            <button
              type="button"
              onClick={() => navigate(ROUTES.settings)}
              aria-label={t.nav.settings}
              className="h-10 w-10 rounded-full flex items-center justify-center hover:bg-white/15 active:bg-white/25 transition-colors"
            >
              <Settings className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
