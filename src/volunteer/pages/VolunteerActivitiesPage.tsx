import { useEffect, useState } from 'react';
import { CheckCircle2, Clock, History } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Card, EmptyState, ErrorState, LoadingState, StatusBadge } from '../../components/ui';
import { useLanguage } from '../../i18n/LanguageContext';
import { VolunteerLayout } from '../layouts/VolunteerLayout';
import {
  fetchVolunteerActivities,
  type VolunteerTaskAssignment,
} from '../services/volunteerPortalService';

export function VolunteerActivitiesPage() {
  const { language } = useLanguage();
  const navigate = useNavigate();
  const isOr = language === 'or';

  const [assignments, setAssignments] = useState<VolunteerTaskAssignment[]>([]);
  const [totalHours, setTotalHours] = useState(0);
  const [completedCount, setCompletedCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const load = async () => {
    setLoading(true);
    setError(false);
    try {
      const res = await fetchVolunteerActivities();
      setAssignments(res.assignments);
      setTotalHours(res.totalHours);
      setCompletedCount(res.completedCount);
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
    <VolunteerLayout title={isOr ? 'ମୋ କାର୍ଯ୍ୟକଳାପ' : 'My Activities'}>
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Card className="p-4 flex items-center gap-3">
            <History className="h-6 w-6 text-royal-700" aria-hidden="true" />
            <div>
              <p className="text-xs text-slate-600">{isOr ? 'ମୋଟ କାର୍ଯ୍ୟ' : 'Total Assignments'}</p>
              <p className="text-xl font-bold text-navy-900">{assignments.length}</p>
            </div>
          </Card>
          <Card className="p-4 flex items-center gap-3">
            <CheckCircle2 className="h-6 w-6 text-teal-700" aria-hidden="true" />
            <div>
              <p className="text-xs text-slate-600">{isOr ? 'ସମ୍ପୂର୍ଣ୍ଣ' : 'Completed Tasks'}</p>
              <p className="text-xl font-bold text-teal-700">{completedCount}</p>
            </div>
          </Card>
          <Card className="p-4 flex items-center gap-3">
            <Clock className="h-6 w-6 text-navy-900" aria-hidden="true" />
            <div>
              <p className="text-xs text-slate-600">{isOr ? 'ସ୍ୱେଚ୍ଛାସେବୀ ଘଣ୍ଟା' : 'Volunteer Hours'}</p>
              <p className="text-xl font-bold text-navy-900">{totalHours} hrs</p>
            </div>
          </Card>
        </div>

        {loading ? (
          <LoadingState />
        ) : error ? (
          <ErrorState onRetry={() => void load()} />
        ) : assignments.length === 0 ? (
          <EmptyState
            icon={<History className="h-7 w-7" />}
            title={isOr ? 'ଏପର୍ଯ୍ୟନ୍ତ କୌଣସି କାର୍ଯ୍ୟକଳାପ ନାହିଁ' : 'No volunteer activities yet'}
            description={
              isOr
                ? 'କାର୍ଯ୍ୟ ତାଲିକାରୁ ଏକ କାର୍ଯ୍ୟ ଗ୍ରହଣ କରନ୍ତୁ।'
                : 'Browse available volunteer tasks to accept your first assignment.'
            }
            actionLabel={isOr ? 'କାର୍ଯ୍ୟ ଦେଖନ୍ତୁ' : 'Browse Tasks'}
            onAction={() => navigate('/volunteer/tasks')}
          />
        ) : (
          <div className="space-y-3">
            {assignments.map((a) => (
              <Card key={a.id} className="p-5 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-navy-900">
                      {isOr ? a.taskTitleOr || a.taskTitle : a.taskTitle}
                    </h3>
                    <p className="text-xs text-slate-600">
                      {a.location} ({a.block}, {a.district}) • {a.hoursLogged} hrs
                    </p>
                  </div>
                  <StatusBadge
                    label={a.status.replace('_', ' ')}
                    tone={
                      a.status === 'completed'
                        ? 'success'
                        : a.status === 'withdrawn'
                          ? 'neutral'
                          : 'info'
                    }
                  />
                </div>
                {a.completionNote && (
                  <p className="text-xs text-slate-700 bg-slate-50 rounded-lg p-2.5 border border-slate-200">
                    <strong>{isOr ? 'ଟିପ୍ପଣୀ:' : 'Note:'}</strong> {a.completionNote}
                  </p>
                )}
                {a.history && a.history.length > 0 && (
                  <div className="pt-2 border-t border-slate-100 space-y-1">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      {isOr ? 'କାର୍ଯ୍ୟ ଇତିହାସ' : 'Work History'}
                    </p>
                    {a.history.map((h, i) => (
                      <p key={i} className="text-xs text-slate-600">
                        • <strong>{h.status}</strong> ({new Date(h.timestamp).toLocaleString()}){' '}
                        {h.note ? `— ${h.note}` : ''}
                      </p>
                    ))}
                  </div>
                )}
              </Card>
            ))}
          </div>
        )}
      </div>
    </VolunteerLayout>
  );
}
