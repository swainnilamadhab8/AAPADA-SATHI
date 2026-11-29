import { useEffect, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  ClipboardList,
  Clock,
  HeartHandshake,
  MapPin,
  PhoneCall,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button, Card, ErrorState, ListenButton, LoadingState, StatusBadge } from '../../components/ui';
import { useLanguage } from '../../i18n/LanguageContext';
import { VolunteerLayout } from '../layouts/VolunteerLayout';
import {
  fetchVolunteerDashboard,
  type VolunteerDashboardData,
} from '../services/volunteerPortalService';

export function VolunteerDashboardPage() {
  const { language } = useLanguage();
  const navigate = useNavigate();
  const isOr = language === 'or';

  const [data, setData] = useState<VolunteerDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const load = async () => {
    setLoading(true);
    setError(false);
    try {
      const res = await fetchVolunteerDashboard();
      setData(res);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  return (
    <VolunteerLayout title={isOr ? 'ଡ୍ୟାଶବୋର୍ଡ' : 'Dashboard'}>
      {loading ? (
        <LoadingState />
      ) : error || !data ? (
        <ErrorState onRetry={() => void load()} />
      ) : (
        <div className="space-y-5">
          {/* Welcome & Profile Summary */}
          <Card className="p-5 bg-white border-teal-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
                {isOr ? 'ସ୍ୱାଗତ, ସ୍ୱେଚ୍ଛାସେବୀ' : 'Welcome Back, Volunteer'}
              </p>
              <h2 className="text-xl font-bold text-navy-900">{data.volunteer.fullName}</h2>
              <p className="text-sm text-slate-600">
                {data.volunteer.area}, {data.volunteer.block}, {data.volunteer.district} •{' '}
                {data.volunteer.availability}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" onClick={() => navigate('/volunteer/tasks')}>
                {isOr ? 'କାର୍ଯ୍ୟ ଦେଖନ୍ତୁ' : 'Browse Tasks'}
              </Button>
              <Button variant="outline" onClick={() => navigate('/volunteer/donate')}>
                {isOr ? 'CM ରିଲିଫ୍ ପାଣ୍ଠି' : 'CM Relief Fund'}
              </Button>
            </div>
          </Card>

          {/* Work Statistics */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Card className="p-4 space-y-1">
              <p className="text-xs font-semibold text-slate-600">
                {isOr ? 'ଉପଲବ୍ଧ କାର୍ଯ୍ୟ' : 'Available Tasks'}
              </p>
              <p className="text-2xl font-bold text-navy-900">{data.stats.availableTasks}</p>
            </Card>
            <Card className="p-4 space-y-1">
              <p className="text-xs font-semibold text-slate-600">
                {isOr ? 'ଚାଲୁଥିବା କାର୍ଯ୍ୟ' : 'Active Tasks'}
              </p>
              <p className="text-2xl font-bold text-royal-700">{data.stats.activeTasks}</p>
            </Card>
            <Card className="p-4 space-y-1">
              <p className="text-xs font-semibold text-slate-600">
                {isOr ? 'ସମ୍ପୂର୍ଣ୍ଣ କାର୍ଯ୍ୟ' : 'Completed Tasks'}
              </p>
              <p className="text-2xl font-bold text-teal-700">{data.stats.completedTasks}</p>
            </Card>
            <Card className="p-4 space-y-1">
              <p className="text-xs font-semibold text-slate-600">
                {isOr ? 'ମୋଟ ଘଣ୍ଟା' : 'Hours Logged'}
              </p>
              <p className="text-2xl font-bold text-navy-900">{data.stats.hoursLogged}</p>
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* Important Disaster Notices */}
            <Card className="lg:col-span-2 p-5 space-y-3">
              <div className="flex items-center gap-2">
                <Bell className="h-5 w-5 text-red-600" aria-hidden="true" />
                <h3 className="text-base font-bold text-navy-900">
                  {isOr ? 'ଗୁରୁତ୍ୱପୂର୍ଣ୍ଣ ବିପର୍ଯ୍ୟୟ ସୂଚନା' : 'Important Disaster Notices'}
                </h3>
              </div>
              <div className="space-y-3">
                {data.notices.map((n) => {
                  const title = isOr ? n.odiaTitle || n.title : n.title;
                  const desc = isOr ? n.odiaShortDescription || n.shortDescription : n.shortDescription;
                  return (
                    <div
                      key={n.id}
                      className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-bold text-navy-900">{title}</p>
                        <StatusBadge
                          label={n.severity}
                          tone={n.severity === 'critical' ? 'critical' : 'warning'}
                        />
                      </div>
                      <p className="text-xs text-slate-700">{desc}</p>
                      <ListenButton compact text={`${title}. ${desc}`} />
                    </div>
                  );
                })}
              </div>
            </Card>

            {/* Areas Needing Help, Coordinator & CM Relief */}
            <div className="space-y-4">
              <Card className="p-5 space-y-3">
                <div className="flex items-center gap-2">
                  <MapPin className="h-5 w-5 text-teal-700" aria-hidden="true" />
                  <h3 className="text-base font-bold text-navy-900">
                    {isOr ? 'ସହାୟତା ଆବଶ୍ୟକ ଅଞ୍ଚଳ' : 'Areas Requiring Help'}
                  </h3>
                </div>
                <ul className="space-y-2 text-sm">
                  {data.areasNeedingHelp.map((a) => (
                    <li
                      key={a.district}
                      className="flex items-center justify-between py-1.5 border-b border-slate-100 last:border-0"
                    >
                      <span className="font-semibold text-slate-800">{a.district}</span>
                      <span className="text-xs font-bold text-teal-800 bg-teal-50 px-2.5 py-0.5 rounded-full">
                        {a.taskCount} {isOr ? 'କାର୍ଯ୍ୟ' : 'tasks'}
                      </span>
                    </li>
                  ))}
                </ul>
              </Card>

              <Card className="p-5 space-y-2.5 bg-royal-50/60 border-royal-200">
                <div className="flex items-center gap-2">
                  <PhoneCall className="h-4 w-4 text-royal-700" aria-hidden="true" />
                  <h3 className="text-sm font-bold text-navy-900">
                    {isOr ? 'ସମନ୍ୱୟକାରୀଙ୍କ ସହ ଯୋଗାଯୋଗ' : 'Contact Coordinator'}
                  </h3>
                </div>
                <p className="text-xs text-slate-700">
                  {isOr
                    ? 'OSDMA ରାଜ୍ୟ ନିୟନ୍ତ୍ରଣ କକ୍ଷ: 1070 • ଜିଲ୍ଲା DEOC: 1077 • ଜରୁରୀ: 112'
                    : 'OSDMA State Control Room: 1070 • District DEOC: 1077 • Emergency: 112'}
                </p>
                <div className="flex gap-2">
                  <a
                    href="tel:1070"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-royal-700 text-white text-xs font-bold"
                  >
                    <PhoneCall className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>1070</span>
                  </a>
                  <a
                    href="tel:1077"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-royal-300 text-royal-800 text-xs font-bold"
                  >
                    <span>1077</span>
                  </a>
                </div>
              </Card>

              <Card className="p-5 space-y-2.5 border-teal-200 bg-teal-50/50">
                <div className="flex items-center gap-2">
                  <HeartHandshake className="h-4 w-4 text-teal-700" aria-hidden="true" />
                  <h3 className="text-sm font-bold text-navy-900">
                    {isOr ? 'ଓଡ଼ିଶାକୁ ସହାୟତା / CM ରିଲିଫ୍ ପାଣ୍ଠି' : 'Support Odisha / CM Relief Fund'}
                  </h3>
                </div>
                <p className="text-xs text-slate-700">
                  {isOr
                    ? 'ସରକାରୀ ମୁଖ୍ୟମନ୍ତ୍ରୀ ରିଲିଫ୍ ପାଣ୍ଠି ବିବରଣୀ ଓ ନିର୍ଦ୍ଦେଶ ଦେଖନ୍ତୁ।'
                    : 'View verified official CM Relief Fund contribution instructions.'}
                </p>
                <Button
                  variant="outline"
                  fullWidth
                  onClick={() => navigate('/volunteer/donate')}
                >
                  {isOr ? 'ବିବରଣୀ ଦେଖନ୍ତୁ' : 'View Official Details'}
                </Button>
              </Card>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Button
              variant="outline"
              fullWidth
              leftIcon={<ClipboardList className="h-4 w-4" aria-hidden="true" />}
              onClick={() => navigate('/volunteer/tasks')}
            >
              {isOr ? 'ସମସ୍ତ କାର୍ଯ୍ୟ ଦେଖନ୍ତୁ' : 'All Volunteer Tasks'}
            </Button>
            <Button
              variant="outline"
              fullWidth
              leftIcon={<Clock className="h-4 w-4" aria-hidden="true" />}
              onClick={() => navigate('/volunteer/my-activities')}
            >
              {isOr ? 'ମୋ କାର୍ଯ୍ୟକଳାପ ଓ ଘଣ୍ଟା' : 'My Activities & Hours'}
            </Button>
            <Button
              variant="outline"
              fullWidth
              leftIcon={<CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
              onClick={() => navigate('/volunteer/profile')}
            >
              {isOr ? 'ମୋ ପ୍ରୋଫାଇଲ୍' : 'Volunteer Profile'}
            </Button>
          </div>
        </div>
      )}
    </VolunteerLayout>
  );
}
