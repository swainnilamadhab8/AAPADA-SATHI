import {
  Bot,
  ClipboardList,
  FileWarning,
  Home,
  LayoutDashboard,
  MapPin,
  PhoneCall,
  User,
} from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { ROUTES } from '../../routes/routes';

export function BottomNav() {
  const { t } = useLanguage();
  const { isAuthenticated } = useAuth();

  const items = isAuthenticated
    ? [
        { to: ROUTES.dashboard, label: t.nav.dashboard, icon: LayoutDashboard, end: true },
        { to: ROUTES.home, label: t.nav.publicHome, icon: Home, end: true },
        { to: ROUTES.report, label: t.nav.damage, icon: FileWarning, end: false },
        { to: ROUTES.myReports, label: t.nav.myReports, icon: ClipboardList, end: false },
        { to: ROUTES.profile, label: t.nav.profile, icon: User, end: false },
      ]
    : [
        { to: ROUTES.home, label: t.nav.home, icon: Home, end: true },
        { to: ROUTES.map, label: t.nav.map, icon: MapPin, end: false },
        { to: ROUTES.emergencyReport, label: t.nav.report, icon: FileWarning, end: false },
        { to: ROUTES.needAssistance, label: t.nav.help, icon: PhoneCall, end: false },
        { to: ROUTES.aiSahayata, label: t.nav.aiSahayata, icon: Bot, end: false },
      ];

  return (
    <nav
      aria-label="Primary"
      className="fixed bottom-0 left-0 right-0 z-30 flex justify-center pointer-events-none"
    >
      <div className="w-full max-w-md bg-white border-t border-slate-200 shadow-nav safe-bottom pointer-events-auto">
        <ul className="grid grid-cols-5">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    [
                      'min-h-16 px-1 py-2 flex flex-col items-center justify-center gap-1 transition-colors',
                      isActive
                        ? 'text-royal-600 font-bold'
                        : 'text-slate-600 hover:text-navy-900 font-medium',
                    ].join(' ')
                  }
                >
                  {({ isActive }) => (
                    <>
                      <span
                        className={[
                          'px-2.5 py-1 rounded-full transition-colors',
                          isActive ? 'bg-royal-50' : '',
                        ].join(' ')}
                      >
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <span className="text-[11px] leading-tight text-center truncate max-w-full">
                        {item.label}
                      </span>
                    </>
                  )}
                </NavLink>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}
