import { useState } from 'react';
import {
  ChevronRight,
  ClipboardList,
  Home,
  PawPrint,
  ShieldCheck,
  Sprout,
  User,
  UserSearch,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import {
  DashboardFeatureVisual,
  type DashboardFeatureId,
} from '../components/dashboard/DashboardFeatureVisual';
import { AppShell } from '../components/layout';
import { Card, ListenButton, SectionHeader } from '../components/ui';
import { useLanguage } from '../i18n/LanguageContext';
import { ROUTES } from '../routes/routes';

export function CitizenDashboardPage() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [selectedRoute, setSelectedRoute] = useState<string | null>(null);

  const primaryServices: {
    id: DashboardFeatureId;
    title: string;
    desc: string;
    route: string;
    icon: typeof Home;
    iconBg: string;
  }[] = [
      {
        id: 'house',
        title: t.citizenDashboard.cardHouseTitle,
        desc: t.citizenDashboard.cardHouseDesc,
        route: ROUTES.reportHouse,
        icon: Home,
        iconBg: 'bg-royal-50 text-royal-700',
      },
      {
        id: 'crop',
        title: t.citizenDashboard.cardCropTitle,
        desc: t.citizenDashboard.cardCropDesc,
        route: ROUTES.reportCrop,
        icon: Sprout,
        iconBg: 'bg-teal-50 text-teal-700',
      },
      {
        id: 'livestock',
        title: t.citizenDashboard.cardLivestockTitle,
        desc: t.citizenDashboard.cardLivestockDesc,
        route: ROUTES.reportLivestock,
        icon: PawPrint,
        iconBg: 'bg-amber-50 text-amber-700',
      },
      {
        id: 'missing',
        title: t.citizenDashboard.cardMissingTitle,
        desc: t.citizenDashboard.cardMissingDesc,
        route: ROUTES.missingPerson,
        icon: UserSearch,
        iconBg: 'bg-red-50 text-red-700',
      },
      {
        id: 'profile',
        title: t.citizenDashboard.cardProfileTitle,
        desc: t.citizenDashboard.cardProfileDesc,
        route: ROUTES.profile,
        icon: User,
        iconBg: 'bg-slate-100 text-navy-900',
      },
      {
        id: 'status',
        title: t.citizenDashboard.cardStatusTitle,
        desc: t.citizenDashboard.cardStatusDesc,
        route: ROUTES.myReports,
        icon: ClipboardList,
        iconBg: 'bg-royal-50 text-royal-600',
      },
    ];

  return (
    <AppShell title={t.citizenDashboard.pageTitle}>
      {/* Welcome */}
      <Card className="border-royal-200 space-y-3" padding="lg">
        <div className="flex items-start gap-3">
          <div className="h-12 w-12 rounded-2xl bg-royal-50 text-royal-600 flex items-center justify-center shrink-0">
            <ShieldCheck className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
              {t.citizenDashboard.welcomePrefix}
            </p>
            <h2 className="text-xl font-bold text-navy-900 leading-tight break-words">
              {user?.name || user?.id}
            </h2>
            <p className="text-sm text-slate-700 leading-relaxed">
              {t.citizenDashboard.subtitle}
            </p>
          </div>
        </div>

        <div className="pt-2 border-t border-slate-100">
          <ListenButton
            text={`${t.citizenDashboard.welcomePrefix} ${user?.name || ''}. ${t.citizenDashboard.subtitle}`}
          />
        </div>
      </Card>

      {/* Six Primary Visual Feature Cards */}
      <section className="space-y-3">
        <SectionHeader title={t.citizenDashboard.servicesTitle} />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {primaryServices.map((svc) => {
            const Icon = svc.icon;
            const isSelected = selectedRoute === svc.route;
            return (
              <button
                key={svc.route}
                type="button"
                onClick={() => {
                  setSelectedRoute(svc.route);
                  navigate(svc.route);
                }}
                aria-label={`${svc.title} — ${svc.desc}`}
                className={[
                  'w-full rounded-2xl border-2 p-3.5 text-left flex flex-col gap-3 transition-all min-h-[188px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal-600 focus-visible:ring-offset-2',
                  isSelected
                    ? 'bg-royal-50/70 border-royal-600 shadow-md ring-2 ring-royal-500/25'
                    : 'bg-white border-slate-200 shadow-card hover:border-royal-500 hover:shadow-md active:bg-slate-50',
                ].join(' ')}
              >
                <DashboardFeatureVisual feature={svc.id} />

                <div className="flex items-start gap-2.5 flex-1">
                  <div
                    className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${svc.iconBg}`}
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <h3 className="text-base font-bold text-navy-900 leading-snug">
                      {svc.title}
                    </h3>
                    <p className="text-xs text-slate-600 leading-snug">{svc.desc}</p>
                  </div>
                  <ChevronRight
                    className="h-5 w-5 text-royal-600 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </AppShell>
  );
}
