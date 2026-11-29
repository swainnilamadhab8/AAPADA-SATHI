import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  MapPin,
  PhoneCall,
  PlayCircle,
  Upload,
  XCircle,
} from 'lucide-react';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  ListenButton,
  LoadingState,
  SearchInput,
  StatusBadge,
  TextArea,
  TextInput,
} from '../../components/ui';
import { useLanguage } from '../../i18n/LanguageContext';
import { VolunteerLayout } from '../layouts/VolunteerLayout';
import {
  acceptVolunteerTask,
  fetchVolunteerTasks,
  updateVolunteerTaskProgress,
  type VolunteerTaskItem,
} from '../services/volunteerPortalService';

export function VolunteerTasksPage() {
  const { language } = useLanguage();
  const isOr = language === 'or';

  const [tasks, setTasks] = useState<VolunteerTaskItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');

  const [activeEditTaskId, setActiveEditTaskId] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [hours, setHours] = useState('2');
  const [proofBase64, setProofBase64] = useState<string | undefined>();
  const [proofName, setProofName] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(false);
    try {
      const list = await fetchVolunteerTasks();
      setTasks(list);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      if (categoryFilter !== 'all' && t.category !== categoryFilter) return false;
      if (!q) return true;
      return `${t.title} ${t.titleOr || ''} ${t.district} ${t.block} ${t.location}`
        .toLowerCase()
        .includes(q);
    });
  }, [tasks, search, categoryFilter]);

  const handleAccept = async (taskId: string) => {
    setBusyId(taskId);
    setActionMsg(null);
    try {
      await acceptVolunteerTask(taskId);
      await load();
      setActionMsg(isOr ? 'କାର୍ଯ୍ୟ ଗ୍ରହଣ କରାଗଲା।' : 'Task accepted.');
    } catch (e) {
      setActionMsg(e instanceof Error ? e.message : 'Failed to accept task.');
    } finally {
      setBusyId(null);
    }
  };

  const handleProgress = async (
    taskId: string,
    status: 'in_progress' | 'completed' | 'withdrawn'
  ) => {
    setBusyId(taskId);
    setActionMsg(null);
    try {
      await updateVolunteerTaskProgress(taskId, {
        status,
        note: note.trim() || undefined,
        hoursLogged: Number(hours) || 0,
        proofBase64,
      });
      setActiveEditTaskId(null);
      setNote('');
      setProofBase64(undefined);
      setProofName('');
      await load();
      setActionMsg(
        isOr ? 'କାର୍ଯ୍ୟ ସ୍ଥିତି ଅପଡେଟ୍ ହେଲା।' : `Task updated to ${status.replace('_', ' ')}.`
      );
    } catch (e) {
      setActionMsg(e instanceof Error ? e.message : 'Failed to update task.');
    } finally {
      setBusyId(null);
    }
  };

  const handleProofFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProofName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const res = String(reader.result || '');
      const comma = res.indexOf(',');
      if (comma >= 0) setProofBase64(res.slice(comma + 1));
    };
    reader.readAsDataURL(file);
  };

  return (
    <VolunteerLayout title={isOr ? 'କାର୍ଯ୍ୟ ତାଲିକା' : 'Tasks'}>
      <div className="space-y-4">
        <Card className="p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div>
              <h2 className="text-lg font-bold text-navy-900">
                {isOr ? 'ସ୍ୱେଚ୍ଛାସେବୀ କାର୍ଯ୍ୟ ପରିଚାଳନା' : 'Volunteer Task Management'}
              </h2>
              <p className="text-xs text-slate-600">
                {isOr
                  ? 'କାର୍ଯ୍ୟ ଗ୍ରହଣ କରନ୍ତୁ, ପ୍ରଗତି ଅପଡେଟ୍ କରନ୍ତୁ ଏବଂ ସମ୍ପୂର୍ଣ୍ଣ ଟିପ୍ପଣୀ ଦିଅନ୍ତୁ।'
                  : 'Accept available relief tasks, update progress, and log completion notes.'}
              </p>
            </div>
            <StatusBadge label="DEMO TASKS" tone="warning" />
          </div>

          <SearchInput
            label={isOr ? 'କାର୍ଯ୍ୟ ଖୋଜନ୍ତୁ' : 'Search tasks'}
            placeholder={isOr ? 'ଜିଲ୍ଲା, ସ୍ଥାନ କିମ୍ବା କାର୍ଯ୍ୟ ଖୋଜନ୍ତୁ...' : 'Search by district, location, or title...'}
            value={search}
            onChange={setSearch}
          />

          <div className="flex gap-2 overflow-x-auto pb-1">
            {[
              { id: 'all', label: isOr ? 'ସବୁ' : 'All' },
              { id: 'shelter_support', label: isOr ? 'ଆଶ୍ରୟସ୍ଥଳୀ' : 'Shelter Support' },
              { id: 'food_distribution', label: isOr ? 'ଖାଦ୍ୟ ଓ ଜଳ' : 'Food & Water' },
              { id: 'elderly_assistance', label: isOr ? 'ବରିଷ୍ଠ ସହାୟତା' : 'Elderly Assistance' },
              { id: 'cleanup_recovery', label: isOr ? 'ସଫେଇ ଓ ପୁନରୁଦ୍ଧାର' : 'Cleanup & Recovery' },
            ].map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryFilter(cat.id)}
                className={`min-h-9 px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap border ${
                  categoryFilter === cat.id
                    ? 'bg-teal-700 text-white border-teal-700'
                    : 'bg-white text-slate-700 border-slate-300'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </Card>

        {actionMsg && (
          <div
            role="status"
            className="rounded-xl border border-teal-300 bg-teal-50 px-4 py-2.5 text-xs font-bold text-teal-900"
          >
            {actionMsg}
          </div>
        )}

        {loading ? (
          <LoadingState />
        ) : error ? (
          <ErrorState onRetry={() => void load()} />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<ClipboardCheck className="h-7 w-7" />}
            title={isOr ? 'କୌଣସି କାର୍ଯ୍ୟ ମିଳିଲା ନାହିଁ' : 'No matching tasks found'}
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {filtered.map((task) => {
              const title = isOr ? task.titleOr || task.title : task.title;
              const desc = isOr ? task.descriptionOr || task.description : task.description;
              const instructions = isOr
                ? task.instructionsOr || task.instructions
                : task.instructions;
              const myStatus = task.myAssignment?.status;
              const isEditing = activeEditTaskId === task.id;

              return (
                <Card key={task.id} className="p-5 space-y-3 flex flex-col justify-between">
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-base font-bold text-navy-900">{title}</h3>
                      <StatusBadge
                        label={myStatus ? myStatus.replace('_', ' ') : task.priority}
                        tone={
                          myStatus === 'completed'
                            ? 'success'
                            : myStatus === 'in_progress' || myStatus === 'accepted'
                              ? 'info'
                              : task.priority === 'critical'
                                ? 'critical'
                                : 'warning'
                        }
                      />
                    </div>

                    <p className="text-sm text-slate-700">{desc}</p>

                    <div className="text-xs text-slate-600 space-y-1 bg-slate-50 rounded-xl p-3 border border-slate-200">
                      <p className="flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-teal-700 shrink-0" aria-hidden="true" />
                        <span>
                          {task.location} ({task.block}, {task.district})
                        </span>
                      </p>
                      <p className="flex items-center gap-1.5">
                        <PhoneCall className="h-3.5 w-3.5 text-royal-700 shrink-0" aria-hidden="true" />
                        <span>
                          {task.coordinatorName} ({task.coordinatorPhone}) • {task.shiftDetails || 'Flexible'}
                        </span>
                      </p>
                      <p>
                        <strong>{isOr ? 'ସ୍ୱେଚ୍ଛାସେବୀ:' : 'Volunteers:'}</strong>{' '}
                        {task.currentVolunteers} / {task.requiredVolunteers}
                      </p>
                    </div>

                    <div className="rounded-xl border border-royal-200 bg-royal-50/50 p-3 space-y-2">
                      <p className="text-xs font-bold text-navy-900">
                        {isOr ? 'କାର୍ଯ୍ୟ ନିର୍ଦ୍ଦେଶ:' : 'Task Instructions:'}
                      </p>
                      <p className="text-xs text-slate-700">{instructions}</p>
                      <ListenButton
                        compact
                        text={`${title}. ${desc}. ${instructions}`}
                        label={isOr ? 'ନିର୍ଦ୍ଦେଶ ଶୁଣନ୍ତୁ' : 'Listen to Instructions'}
                      />
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-200 space-y-3">
                    {!myStatus || myStatus === 'withdrawn' ? (
                      <Button
                        variant="primary"
                        fullWidth
                        loading={busyId === task.id}
                        onClick={() => void handleAccept(task.id)}
                      >
                        {isOr ? 'କାର୍ଯ୍ୟ ଗ୍ରହଣ କରନ୍ତୁ' : 'Accept Task'}
                      </Button>
                    ) : myStatus === 'completed' ? (
                      <div className="text-xs font-bold text-teal-800 flex items-center gap-1.5">
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        <span>
                          {isOr ? 'ସମ୍ପୂର୍ଣ୍ଣ ହୋଇଛି' : 'Completed'} (
                          {task.myAssignment?.hoursLogged || 0}h)
                        </span>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <div className="flex flex-wrap gap-2">
                          {myStatus === 'accepted' && (
                            <Button
                              variant="primary"
                              loading={busyId === task.id}
                              leftIcon={<PlayCircle className="h-4 w-4" aria-hidden="true" />}
                              onClick={() => void handleProgress(task.id, 'in_progress')}
                            >
                              {isOr ? 'ଆରମ୍ଭ କରନ୍ତୁ' : 'Start Task'}
                            </Button>
                          )}
                          <Button
                            variant="outline"
                            onClick={() =>
                              setActiveEditTaskId(isEditing ? null : task.id)
                            }
                          >
                            {isOr ? 'ସମ୍ପୂର୍ଣ୍ଣ / ଅପଡେଟ୍' : 'Update / Complete'}
                          </Button>
                          <Button
                            variant="outline"
                            loading={busyId === task.id}
                            leftIcon={<XCircle className="h-4 w-4" aria-hidden="true" />}
                            onClick={() => void handleProgress(task.id, 'withdrawn')}
                          >
                            {isOr ? 'ପ୍ରତ୍ୟାହାର' : 'Withdraw'}
                          </Button>
                        </div>

                        {isEditing && (
                          <div className="rounded-xl border border-slate-300 bg-slate-50 p-3 space-y-3">
                            <TextArea
                              label={isOr ? 'ସମ୍ପୂର୍ଣ୍ଣ ଟିପ୍ପଣୀ' : 'Progress / Completion Notes'}
                              value={note}
                              onChange={(e) => setNote(e.target.value)}
                              onVoiceChange={setNote}
                              enableVoice
                              placeholder={
                                isOr
                                  ? 'କାର୍ଯ୍ୟ ବିଷୟରେ କୁହନ୍ତୁ କିମ୍ବା ଲେଖନ୍ତୁ...'
                                  : 'Describe work completed or issues observed...'
                              }
                            />
                            <TextInput
                              label={isOr ? 'କାର୍ଯ୍ୟ ଘଣ୍ଟା' : 'Hours Logged'}
                              type="number"
                              min="0"
                              max="48"
                              step="0.5"
                              value={hours}
                              onChange={(e) => setHours(e.target.value)}
                              enableVoice={false}
                            />
                            <label className="block text-xs font-semibold text-slate-700 space-y-1">
                              <span className="inline-flex items-center gap-1.5">
                                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                                {isOr ? 'ପ୍ରମାଣ ଫଟୋ (ଇଚ୍ଛାଧୀନ)' : 'Upload Proof Photo (Optional)'}
                              </span>
                              <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                onChange={handleProofFile}
                                className="block w-full text-xs text-slate-600"
                              />
                              {proofName && (
                                <span className="text-[11px] text-teal-700">{proofName}</span>
                              )}
                            </label>
                            <div className="flex gap-2">
                              <Button
                                variant="primary"
                                loading={busyId === task.id}
                                onClick={() => void handleProgress(task.id, 'completed')}
                              >
                                {isOr ? 'ସମ୍ପୂର୍ଣ୍ଣ ଚିହ୍ନଟ କରନ୍ତୁ' : 'Mark Completed'}
                              </Button>
                              <Button
                                variant="outline"
                                loading={busyId === task.id}
                                onClick={() => void handleProgress(task.id, 'in_progress')}
                              >
                                {isOr ? 'ପ୍ରଗତି ସେଭ୍ କରନ୍ତୁ' : 'Save Progress'}
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </VolunteerLayout>
  );
}
