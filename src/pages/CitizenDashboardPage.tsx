import { useEffect, useMemo, useState } from 'react';
import {
  ChevronRight,
  ClipboardList,
  FileWarning,
  HandCoins,
  Home,
  LogOut,
  ShieldCheck,
  User,
  UserSearch,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { AppShell } from '../components/layout';
import { Button, Card, SectionHeader } from '../components/ui';
import { useLanguage } from '../i18n/LanguageContext';
import { ROUTES } from '../routes/routes';
import { fetchAllMyReports, type CitizenReportRecord } from '../services/myReportsService';

export function CitizenDashboardPage() {
  const { t } = useLanguage();
  const { user, signOut } = useAuth();
  const navigate = useNavigate();

  const [reports, setReports] = useState<CitizenReportRecord[] | null>(null);

  useEffect(() => {
    if (!user?.id) return;
    let active = true;
    void fetchAllMyReports(user.id)
      .then((res) => {
        if (active) setReports(res.reports);
      })
      .catch(() => {
        if (active) setReports(null);
      });
    return () => {
      active = false;
    };
  }, [user?.id]);

  const summary = useMemo(() => {
    if (!reports) return null;
    let inProgress = 0;
    let attention = 0;
    for (const r of reports) {
      if (r.status === 'info_required') {
        attention += 1;
      } else if (
        r.status === 'submitted' ||
        r.status === 'received' ||
        r.status === 'under_review' ||
        r.status === 'verified' ||
        r.status === 'forwarded' ||
        r.status === 'in_progress'
      ) {
        inProgress += 1;
      }
    }
    return { total: reports.length, inProgress, attention };
  }, [reports]);

  const primaryServices = [
    {
      title: t.citizenDashboard.cardDamageTitle,
      desc: t.citizenDashboard.cardDamageDesc,
      action: t.citizenDashboard.cardDamageAction,
      route: ROUTES.report,
      icon: FileWarning,
      iconBg: 'bg-royal-50 text-royal-600',
    },
    {
      title: t.citizenDashboard.cardReliefTitle,
      desc: t.citizenDashboard.cardReliefDesc,
      action: t.citizenDashboard.cardReliefAction,
      route: ROUTES.relief,
      icon: HandCoins,
      iconBg: 'bg-teal-50 text-teal-700',
    },
    {
      title: t.citizenDashboard.cardMissingTitle,
      desc: t.citizenDashboard.cardMissingDesc,
      action: t.citizenDashboard.cardMissingAction,
      route: ROUTES.missingPerson,
      icon: UserSearch,
      iconBg: 'bg-red-50 text-red-700',
    },
    {
      title: t.citizenDashboard.cardMyReportsTitle,
      desc: t.citizenDashboard.cardMyReportsDesc,
      action: t.citizenDashboard.cardMyReportsAction,
      route: ROUTES.myReports,
      icon: ClipboardList,
      iconBg: 'bg-amber-50 text-amber-700',
    },
    {
      title: t.citizenDashboard.cardProfileTitle,
      desc: t.citizenDashboard.cardProfileDesc,
      action: t.citizenDashboard.cardProfileAction,
      route: ROUTES.profile,
      icon: User,
      iconBg: 'bg-slate-100 text-navy-900',
    },
  ];

  const handleLogout = () => {
    signOut();
    navigate(ROUTES.home, { replace: true });
  };

  return (
    <AppShell title={t.citizenDashboard.pageTitle}>
      {/* Welcome Header */}
      <Card className="border-royal-200 space-y-2.5" padding="lg">
        <div className="flex items-start gap-3.5">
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
            <p className="text-sm text-slate-600 leading-relaxed">
              {t.citizenDashboard.subtitle}
            </p>
          </div>
        </div>
      </Card>

      {/* Real Backend Personal Summary (shown only when real backend data is loaded) */}
      {summary && (
        <section className="space-y-2">
          <SectionHeader title={t.citizenDashboard.summaryTitle} />
          <div className="grid grid-cols-3 gap-2.5">
            <Card className="text-center py-3 px-2" padding="none">
              <p className="text-xl font-extrabold text-navy-900">{summary.total}</p>
              <p className="text-[11px] font-semibold text-slate-600 leading-tight mt-0.5">
                {t.citizenDashboard.summarySubmitted}
              </p>
            </Card>
            <Card className="text-center py-3 px-2" padding="none">
              <p className="text-xl font-extrabold text-royal-600">{summary.inProgress}</p>
              <p className="text-[11px] font-semibold text-slate-600 leading-tight mt-0.5">
                {t.citizenDashboard.summaryInProgress}
              </p>
            </Card>
            <Card className="text-center py-3 px-2" padding="none">
              <p className="text-xl font-extrabold text-amber-600">{summary.attention}</p>
              <p className="text-[11px] font-semibold text-slate-600 leading-tight mt-0.5">
                {t.citizenDashboard.summaryAttention}
              </p>
            </Card>
          </div>
        </section>
      )}

      {/* Five Prominent Personal Service Cards */}
      <section className="space-y-3">
        <SectionHeader title={t.citizenDashboard.servicesTitle} />
        <div className="space-y-3">
          {primaryServices.map((svc) => {
            const Icon = svc.icon;
            return (
              <button
                key={svc.route}
                type="button"
                onClick={() => navigate(svc.route)}
                className="w-full bg-white rounded-2xl border border-slate-200 shadow-card p-4 text-left flex items-center gap-3.5 hover:border-royal-600 active:bg-slate-50 transition-colors min-h-20"
              >
                <div
                  className={`h-12 w-12 rounded-xl flex items-center justify-center shrink-0 ${svc.iconBg}`}
                >
                  <Icon className="h-6 w-6" aria-hidden="true" />
                </div>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <h3 className="text-base font-bold text-navy-900 leading-snug">{svc.title}</h3>
                  <p className="text-xs text-slate-600 leading-snug">{svc.desc}</p>
                </div>
                <span className="inline-flex items-center gap-0.5 text-xs font-bold text-royal-600 shrink-0">
                  <span className="hidden sm:inline">{svc.action}</span>
                  <ChevronRight className="h-5 w-5" aria-hidden="true" />
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Public Guest Home & Logout */}
      <div className="space-y-2.5 pt-1">
        <Button
          variant="outline"
          fullWidth
          leftIcon={<Home className="h-4 w-4" aria-hidden="true" />}
          onClick={() => navigate(ROUTES.home)}
        >
          {t.citizenDashboard.publicModeBtn}
        </Button>
        <Button
          variant="danger"
          fullWidth
          leftIcon={<LogOut className="h-4 w-4" aria-hidden="true" />}
          onClick={handleLogout}
        >
          {t.citizenDashboard.logoutBtn}
        </Button>
      </div>
    </AppShell>
  );
}
