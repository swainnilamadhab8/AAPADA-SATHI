import { HeartHandshake, LogIn, ShieldCheck, UserPlus } from 'lucide-react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Button, Card, ListenButton } from '../../components/ui';
import { useLanguage } from '../../i18n/LanguageContext';
import { useVolunteerAuth } from '../auth/VolunteerAuthContext';
import { VolunteerLayout } from '../layouts/VolunteerLayout';

export function VolunteerLandingPage() {
  const { isAuthenticated, loading } = useVolunteerAuth();
  const { language } = useLanguage();
  const navigate = useNavigate();
  const isOr = language === 'or';

  if (!loading && isAuthenticated) {
    return <Navigate to="/volunteer/dashboard" replace />;
  }

  const introText = isOr
    ? 'ଓଡ଼ିଶା ଡିଜାଷ୍ଟର୍ କନେକ୍ଟ ସ୍ୱେଚ୍ଛାସେବୀ ପୋର୍ଟାଲ୍ କୁ ସ୍ୱାଗତ। ଆପଣ ଏଠାରେ ସ୍ୱେଚ୍ଛାସେବୀ ଭାବେ ପଞ୍ଜୀକରଣ କରିପାରିବେ, ବିପର୍ଯ୍ୟୟ ରିଲିଫ୍ କାର୍ଯ୍ୟ ଗ୍ରହଣ କରିପାରିବେ ଏବଂ ମୁଖ୍ୟମନ୍ତ୍ରୀଙ୍କ ରିଲିଫ୍ ପାଣ୍ଠି ବିଷୟରେ ସୂଚନା ପାଇପାରିବେ।'
    : 'Welcome to the Odisha Disaster Connect Volunteer Portal. Register or sign in with your volunteer account to accept relief coordination tasks, update task progress, or view official CM Relief Fund details.';

  return (
    <VolunteerLayout title={isOr ? 'ସ୍ୱାଗତ' : 'Welcome'}>
      <Card className="p-6 sm:p-8 space-y-5 border-teal-200 bg-white">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="h-12 w-12 rounded-2xl bg-teal-700 text-white flex items-center justify-center shrink-0">
              <ShieldCheck className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-navy-900">
                {isOr ? 'ସ୍ୱେଚ୍ଛାସେବୀ ସମନ୍ୱୟ ପୋର୍ଟାଲ୍' : 'Independent Volunteer Portal'}
              </h2>
              <p className="text-sm text-slate-600">
                {isOr
                  ? 'ବିପର୍ଯ୍ୟୟ ରିଲିଫ୍ ଏବଂ ସମୁଦାୟ ସହାୟତା ପାଇଁ ପୃଥକ୍ ପୋର୍ଟାଲ୍'
                  : 'Dedicated workspace for disaster relief volunteers — separate from Citizen Dashboard'}
              </p>
            </div>
          </div>
          <ListenButton text={introText} />
        </div>

        <p className="text-sm sm:text-base text-slate-700 leading-relaxed">{introText}</p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
          <Button
            variant="primary"
            fullWidth
            leftIcon={<LogIn className="h-4 w-4" aria-hidden="true" />}
            onClick={() => navigate('/volunteer/login')}
          >
            {isOr ? 'ସ୍ୱେଚ୍ଛାସେବୀ ଲଗ୍ ଇନ୍' : 'Volunteer Sign In'}
          </Button>
          <Button
            variant="outline"
            fullWidth
            leftIcon={<UserPlus className="h-4 w-4" aria-hidden="true" />}
            onClick={() => navigate('/volunteer/register')}
          >
            {isOr ? 'ନୂଆ ସ୍ୱେଚ୍ଛାସେବୀ ପଞ୍ଜୀକରଣ' : 'Register as Volunteer'}
          </Button>
          <Button
            variant="outline"
            fullWidth
            leftIcon={<HeartHandshake className="h-4 w-4" aria-hidden="true" />}
            onClick={() => navigate('/volunteer/donate')}
          >
            {isOr ? 'CM ରିଲିଫ୍ ପାଣ୍ଠି' : 'CM Relief Fund'}
          </Button>
        </div>
      </Card>
    </VolunteerLayout>
  );
}
