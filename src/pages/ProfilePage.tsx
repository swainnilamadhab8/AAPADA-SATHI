import { useEffect, useState } from 'react';
import {
  Calendar,
  Edit3,
  Globe,
  LogIn,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  User,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { AppShell } from '../components/layout';
import { Button, Card, LoadingState, StatusBadge } from '../components/ui';
import { useLanguage } from '../i18n/LanguageContext';
import { ROUTES } from '../routes/routes';
import {
  fetchCitizenProfile,
  type CitizenProfileData,
} from '../services/profileService';

export function ProfilePage() {
  const { language, t } = useLanguage();
  const { isAuthenticated, user } = useAuth();
  const navigate = useNavigate();

  const [profile, setProfile] = useState<CitizenProfileData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    void fetchCitizenProfile(language).then((data) => {
      if (!active) return;
      setProfile(data);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [language]);

  const displayName = profile?.fullName || user?.name || t.profile.notProvided;

  if (!isAuthenticated) {
    return (
      <AppShell title={t.profile.title} showBack>
        <Card className="text-center py-8 px-5 space-y-4">
          <div className="mx-auto h-14 w-14 rounded-2xl bg-navy-900 text-white flex items-center justify-center">
            <User className="h-7 w-7" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-navy-900">{t.home.recentReportsGuestTitle}</h2>
            <p className="text-sm text-slate-600 max-w-xs mx-auto">
              {t.home.recentReportsGuestDesc}
            </p>
          </div>
          <Button
            variant="primary"
            fullWidth
            leftIcon={<LogIn className="h-5 w-5" aria-hidden="true" />}
            onClick={() => navigate(`${ROUTES.login}?returnTo=${encodeURIComponent(ROUTES.profile)}`)}
          >
            {t.home.recentReportsLoginBtn}
          </Button>
        </Card>
      </AppShell>
    );
  }

  return (
    <AppShell title={t.profile.title} showBack>
      <p className="text-sm text-slate-600">{t.profile.subtitle}</p>

      {loading ? (
        <LoadingState />
      ) : (
        <>
          <Card className="space-y-4">
            <div className="flex items-center gap-3.5">
              {profile?.photoUrl ? (
                <img
                  src={profile.photoUrl}
                  alt={displayName}
                  className="h-14 w-14 rounded-2xl object-cover border border-slate-200 shrink-0"
                />
              ) : (
                <div className="h-14 w-14 rounded-2xl bg-navy-900 text-white flex items-center justify-center shrink-0">
                  <User className="h-7 w-7" aria-hidden="true" />
                </div>
              )}

              <div className="min-w-0 space-y-1">
                <h2 className="text-lg font-bold text-navy-900 truncate">{displayName}</h2>
                {typeof profile?.verified === 'boolean' && (
                  <StatusBadge
                    label={
                      profile.verified ? t.profile.verifiedBadge : t.profile.unverifiedBadge
                    }
                    tone={profile.verified ? 'success' : 'neutral'}
                    icon={<ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />}
                  />
                )}
              </div>
            </div>

            <div className="space-y-2.5 pt-2 border-t border-slate-100 text-sm text-slate-700">
              <div className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
                <span>
                  <strong className="text-slate-900">{t.profile.phone}:</strong>{' '}
                  {profile?.phone || t.profile.notProvided}
                </span>
              </div>

              {profile?.email && (
                <div className="flex items-center gap-2.5">
                  <Mail className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
                  <span>
                    <strong className="text-slate-900">{t.profile.email}:</strong> {profile.email}
                  </span>
                </div>
              )}

              {profile?.district && (
                <div className="flex items-start gap-2.5">
                  <MapPin className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    <strong className="text-slate-900">{t.profile.addressSection}:</strong>{' '}
                    {[profile.village, profile.gramPanchayat, profile.block, profile.district]
                      .filter(Boolean)
                      .join(', ')}
                  </span>
                </div>
              )}

              <div className="flex items-center gap-2.5">
                <ShieldCheck className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
                <span className="flex items-center gap-2 flex-wrap">
                  <strong className="text-slate-900">{t.profile.aadhaarSection}:</strong>
                  <StatusBadge
                    label={
                      profile?.aadhaarVerified
                        ? `${t.profile.aadhaarVerifiedBadge}${
                            profile.aadhaarLast4 ? ` (XXXX-XXXX-${profile.aadhaarLast4})` : ''
                          }`
                        : t.profile.aadhaarUnverifiedBadge
                    }
                    tone={profile?.aadhaarVerified ? 'success' : 'neutral'}
                  />
                </span>
              </div>

              <div className="flex items-center gap-2.5">
                <Globe className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
                <span>
                  <strong className="text-slate-900">{t.profile.preferredLangLabel}:</strong>{' '}
                  {language === 'or' ? t.language.odia : t.language.english}
                </span>
              </div>

              {profile?.createdAt && (
                <div className="flex items-center gap-2.5">
                  <Calendar className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
                  <span>
                    <strong className="text-slate-900">{t.profile.memberSinceLabel}:</strong>{' '}
                    {profile.createdAt}
                  </span>
                </div>
              )}
            </div>

            {isAuthenticated && (
              <Button
                variant="primary"
                fullWidth
                leftIcon={<Edit3 className="h-4 w-4" aria-hidden="true" />}
                onClick={() => navigate(ROUTES.editProfile)}
              >
                {t.profile.editProfileBtn}
              </Button>
            )}
          </Card>

          {!isAuthenticated && (
            <Card className="space-y-3 bg-royal-50/70 border-royal-200">
              <p className="text-sm font-semibold text-navy-900">
                {t.home.recentReportsGuestTitle}
              </p>
              <Button
                variant="outline"
                fullWidth
                leftIcon={<LogIn className="h-4 w-4" aria-hidden="true" />}
                onClick={() => navigate(ROUTES.login)}
              >
                {t.home.recentReportsLoginBtn}
              </Button>
            </Card>
          )}
        </>
      )}
    </AppShell>
  );
}
