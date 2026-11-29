import React from 'react';
import {
  ClipboardCheck,
  HeartHandshake,
  History,
  LayoutDashboard,
  LogOut,
  ShieldCheck,
  User,
} from 'lucide-react';
import { NavLink, useNavigate } from 'react-router-dom';
import { LanguageSwitcher } from '../../components/ui';
import { useLanguage } from '../../i18n/LanguageContext';
import { useVolunteerAuth } from '../auth/VolunteerAuthContext';

export function VolunteerLayout({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  const { language } = useLanguage();
  const { volunteer, isAuthenticated, logout } = useVolunteerAuth();
  const navigate = useNavigate();
  const isOr = language === 'or';

  const navItems = [
    {
      to: '/volunteer/dashboard',
      label: isOr ? 'ଡ୍ୟାଶବୋର୍ଡ' : 'Dashboard',
      icon: LayoutDashboard,
    },
    {
      to: '/volunteer/tasks',
      label: isOr ? 'କାର୍ଯ୍ୟ' : 'Tasks',
      icon: ClipboardCheck,
    },
    {
      to: '/volunteer/my-activities',
      label: isOr ? 'ମୋ କାର୍ଯ୍ୟକଳାପ' : 'My Activities',
      icon: History,
    },
    {
      to: '/volunteer/donate',
      label: isOr ? 'CM ରିଲିଫ୍ ପାଣ୍ଠି' : 'CM Relief Fund',
      icon: HeartHandshake,
    },
    {
      to: '/volunteer/profile',
      label: isOr ? 'ପ୍ରୋଫାଇଲ୍' : 'Profile',
      icon: User,
    },
  ];

  const handleLogout = async () => {
    await logout();
    navigate('/volunteer/login', { replace: true });
  };

  return (
    <div className="min-h-dvh bg-[#F3F6FA] flex flex-col">
      <a
        href="#volunteer-main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:px-3 focus:py-2 focus:rounded-lg focus:bg-navy-900 focus:text-white focus:text-xs focus:font-bold"
      >
        Skip to main content
      </a>

      <header className="sticky top-0 z-30 bg-[#0B1F3A] text-white border-b border-slate-700 shadow-sm">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-10 w-10 rounded-xl bg-teal-600 flex items-center justify-center shrink-0">
              <ShieldCheck className="h-5 w-5 text-white" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-wider text-teal-300">
                {isOr ? 'ଓଡ଼ିଶା ଡିଜାଷ୍ଟର୍ କନେକ୍ଟ' : 'Odisha Disaster Connect'}
              </p>
              <h1 className="text-base sm:text-lg font-bold truncate">
                {isOr ? 'ସ୍ୱେଚ୍ଛାସେବୀ ପୋର୍ଟାଲ୍' : 'Volunteer Coordination Portal'} — {title}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <LanguageSwitcher variant="pill" />
            {isAuthenticated && volunteer && (
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="inline-flex items-center gap-1.5 min-h-10 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white border border-slate-600"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>{isOr ? 'ଲଗ୍ ଆଉଟ୍' : 'Sign Out'}</span>
              </button>
            )}
          </div>
        </div>

        {isAuthenticated && (
          <nav
            aria-label={isOr ? 'ସ୍ୱେଚ୍ଛାସେବୀ ନାଭିଗେସନ୍' : 'Volunteer navigation'}
            className="bg-white text-slate-800 border-t border-slate-200"
          >
            <div className="max-w-6xl mx-auto px-3 flex items-center gap-1 overflow-x-auto">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={({ isActive }) =>
                      [
                        'inline-flex items-center gap-2 min-h-12 px-3.5 py-2.5 text-xs sm:text-sm font-bold whitespace-nowrap border-b-2 transition-colors',
                        isActive
                          ? 'border-teal-700 text-teal-800 bg-teal-50/50'
                          : 'border-transparent text-slate-600 hover:text-navy-900',
                      ].join(' ')
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </div>
          </nav>
        )}
      </header>

      <main
        id="volunteer-main"
        tabIndex={-1}
        className="flex-1 max-w-6xl w-full mx-auto px-4 py-6 space-y-5 focus:outline-none"
      >
        {children}
      </main>
    </div>
  );
}
