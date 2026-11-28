import { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  Check,
  ChevronRight,
  RotateCcw,
} from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { getGuideVisual } from '../components/guides/guideIcons';
import { AppShell } from '../components/layout';
import {
  Card,
  ConfirmationDialog,
  EmptyState,
  LoadingState,
  SearchInput,
  SectionHeader,
  StatusBadge,
} from '../components/ui';
import {
  PREPAREDNESS_CHECKLIST,
  type DisasterPhase,
  type DisasterType,
  type SafetyGuide,
} from '../data/safetyGuidesData';
import { useLanguage } from '../i18n/LanguageContext';
import { guideDetailPath } from '../routes/routes';
import {
  loadChecklistState,
  loadRecentGuideIds,
  loadSafetyGuides,
  loadSavedGuideIds,
  saveChecklistState,
  saveGuideIds,
} from '../services/safetyGuidesService';

type PhaseFilter = 'all' | DisasterPhase;
type TypeFilter = 'all' | DisasterType;

export function SafetyGuidesPage() {
  const { language, t } = useLanguage();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [guides, setGuides] = useState<SafetyGuide[]>([]);
  const [cacheVersion, setCacheVersion] = useState('v1.0');
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [phaseFilter, setPhaseFilter] = useState<PhaseFilter>('all');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [savedOnly, setSavedOnly] = useState(false);

  const [checkedIds, setCheckedIds] = useState<Set<string>>(loadChecklistState);
  const [savedIds, setSavedIds] = useState<Set<string>>(loadSavedGuideIds);
  const [recentIds] = useState<string[]>(loadRecentGuideIds);
  const [resetDialogOpen, setResetDialogOpen] = useState(false);

  // Support deep link ?topic=cyclone|flood|kit|after from HomePage
  useEffect(() => {
    const topic = searchParams.get('topic');
    if (!topic) return;
    const mapped = topic === 'kit' ? 'supplies' : topic;
    navigate(guideDetailPath(mapped), { replace: true });
  }, [searchParams, navigate]);

  useEffect(() => {
    let active = true;
    void loadSafetyGuides().then((res) => {
      if (!active) return;
      setGuides(res.guides);
      setCacheVersion(res.cacheVersion);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const toggleChecklistItem = (id: string) => {
    setCheckedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      saveChecklistState(next);
      return next;
    });
  };

  const handleResetChecklist = () => {
    const empty = new Set<string>();
    setCheckedIds(empty);
    saveChecklistState(empty);
    setResetDialogOpen(false);
  };

  const toggleSaveGuide = (id: string) => {
    setSavedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      saveGuideIds(next);
      return next;
    });
  };

  const filteredGuides = useMemo(() => {
    const q = search.trim().toLowerCase();
    return guides.filter((g) => {
      if (phaseFilter !== 'all' && g.phase !== phaseFilter) return false;
      if (typeFilter !== 'all' && g.disasterType !== typeFilter) return false;
      if (savedOnly && !savedIds.has(g.id)) return false;
      if (q) {
        const hay = [
          g.title.en,
          g.title.or,
          g.shortDesc.en,
          g.shortDesc.or,
          ...g.steps.map((s) => `${s.en} ${s.or}`),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [guides, phaseFilter, typeFilter, savedOnly, savedIds, search]);

  const recentGuides = useMemo(
    () =>
      recentIds
        .map((id) => guides.find((g) => g.id === id))
        .filter((g): g is SafetyGuide => Boolean(g)),
    [recentIds, guides]
  );

  const checklistPercent = Math.round(
    (checkedIds.size / PREPAREDNESS_CHECKLIST.length) * 100
  );

  const phaseLabel = (phase: DisasterPhase) =>
    phase === 'before'
      ? t.safetyGuides.phaseBefore
      : phase === 'during'
        ? t.safetyGuides.phaseDuring
        : t.safetyGuides.phaseAfter;

  return (
    <AppShell title={t.safetyGuides.pageTitle} showBack>
      <div className="space-y-2">
        <p className="text-sm text-slate-600 leading-relaxed">{t.safetyGuides.intro}</p>
        <div className="flex flex-wrap gap-2">
          <StatusBadge label={t.safetyGuides.educationalBadge} tone="info" />
          <StatusBadge
            label={`${t.safetyGuides.offlineCacheBadge} (${cacheVersion})`}
            tone="success"
          />
        </div>
      </div>

      {/* Multilingual Search */}
      <SearchInput
        label={t.safetyGuides.searchLabel}
        placeholder={t.safetyGuides.searchPlaceholder}
        clearLabel={t.safetyGuides.searchClear}
        value={search}
        onChange={setSearch}
      />

      {/* Phase & Type Filters */}
      <div className="space-y-2">
        <div className="flex items-center gap-2 overflow-x-auto pb-1" role="group">
          {(
            [
              { value: 'all', label: t.safetyGuides.phaseAll },
              { value: 'before', label: t.safetyGuides.phaseBefore },
              { value: 'during', label: t.safetyGuides.phaseDuring },
              { value: 'after', label: t.safetyGuides.phaseAfter },
            ] as const
          ).map((chip) => (
            <button
              key={chip.value}
              type="button"
              aria-pressed={phaseFilter === chip.value}
              onClick={() => setPhaseFilter(chip.value)}
              className={[
                'min-h-10 px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border transition-colors',
                phaseFilter === chip.value
                  ? 'bg-navy-900 text-white border-navy-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-royal-600',
              ].join(' ')}
            >
              {chip.label}
            </button>
          ))}

          <button
            type="button"
            aria-pressed={savedOnly}
            onClick={() => setSavedOnly((v) => !v)}
            className={[
              'min-h-10 px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border inline-flex items-center gap-1.5 transition-colors',
              savedOnly
                ? 'bg-teal-600 text-white border-teal-600'
                : 'bg-white text-slate-700 border-slate-200 hover:border-teal-600',
            ].join(' ')}
          >
            <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.safetyGuides.savedFilterBtn}</span>
          </button>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1" role="group">
          {(
            [
              { value: 'all', label: t.safetyGuides.typeAll },
              { value: 'cyclone', label: t.safetyGuides.typeCyclone },
              { value: 'flood', label: t.safetyGuides.typeFlood },
              { value: 'general', label: t.safetyGuides.typeGeneral },
            ] as const
          ).map((chip) => (
            <button
              key={chip.value}
              type="button"
              aria-pressed={typeFilter === chip.value}
              onClick={() => setTypeFilter(chip.value)}
              className={[
                'min-h-9 px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap border transition-colors',
                typeFilter === chip.value
                  ? 'bg-royal-600 text-white border-royal-600'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-royal-600',
              ].join(' ')}
            >
              {chip.label}
            </button>
          ))}
        </div>
      </div>

      {/* Recently Viewed */}
      {recentGuides.length > 0 && !search && phaseFilter === 'all' && typeFilter === 'all' && !savedOnly && (
        <section className="space-y-2.5">
          <SectionHeader title={t.safetyGuides.recentlyViewedTitle} />
          <div className="flex gap-2.5 overflow-x-auto pb-1">
            {recentGuides.map((g) => {
              const vis = getGuideVisual(g.id);
              const Icon = vis.icon;
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => navigate(guideDetailPath(g.id))}
                  className="min-w-44 bg-white rounded-2xl border border-slate-200 shadow-card p-3 text-left flex items-center gap-2.5 shrink-0 hover:border-royal-600"
                >
                  <div
                    className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${vis.badge}`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <span className="text-xs font-bold text-navy-900 line-clamp-2">
                    {g.title[language]}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Guides List */}
      <section className="space-y-3">
        <SectionHeader title={t.safetyGuides.categoriesTitle} />
        {loading ? (
          <LoadingState />
        ) : filteredGuides.length === 0 ? (
          <EmptyState
            title={t.safetyGuides.emptySearchTitle}
            description={t.safetyGuides.emptySearchDesc}
            actionLabel={t.safetyGuides.phaseAll}
            onAction={() => {
              setSearch('');
              setPhaseFilter('all');
              setTypeFilter('all');
              setSavedOnly(false);
            }}
          />
        ) : (
          <div className="space-y-2.5">
            {filteredGuides.map((guide) => {
              const vis = getGuideVisual(guide.id);
              const Icon = vis.icon;
              const isSaved = savedIds.has(guide.id);

              return (
                <Card key={guide.id} className="p-0 overflow-hidden" padding="none">
                  <div className="flex items-stretch">
                    <button
                      type="button"
                      onClick={() => navigate(guideDetailPath(guide.id))}
                      className="flex-1 p-4 text-left flex items-center gap-3.5 min-w-0 hover:bg-slate-50 transition-colors"
                    >
                      <div
                        className={`h-12 w-12 rounded-xl flex items-center justify-center shrink-0 ${vis.badge}`}
                      >
                        <Icon className="h-6 w-6" aria-hidden="true" />
                      </div>
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                            {phaseLabel(guide.phase)}
                          </span>
                          <span className="text-[11px] text-slate-500">
                            {guide.readMinutes} {t.safetyGuides.readTimeSuffix}
                          </span>
                        </div>
                        <h3 className="text-base font-bold text-navy-900 leading-snug">
                          {guide.title[language]}
                        </h3>
                        <p className="text-xs text-slate-600 leading-snug">
                          {guide.shortDesc[language]}
                        </p>
                      </div>
                      <ChevronRight className="h-5 w-5 text-slate-400 shrink-0" aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleSaveGuide(guide.id)}
                      aria-label={
                        isSaved ? t.safetyGuides.savedGuideLabel : t.safetyGuides.saveGuideLabel
                      }
                      className="px-3 border-l border-slate-100 flex items-center justify-center hover:bg-slate-50 shrink-0"
                    >
                      <Bookmark
                        className={`h-5 w-5 ${
                          isSaved ? 'fill-teal-600 text-teal-600' : 'text-slate-400'
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      {/* Interactive Preparedness Checklist */}
      <section className="space-y-3 pt-2">
        <div className="flex items-center justify-between gap-2">
          <SectionHeader title={t.safetyGuides.checklistTitle} />
          <button
            type="button"
            onClick={() => setResetDialogOpen(true)}
            className="text-xs font-bold text-slate-600 hover:text-navy-900 inline-flex items-center gap-1 min-h-9 px-2 rounded-lg"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.safetyGuides.checklistResetBtn}</span>
          </button>
        </div>

        <Card className="space-y-3.5">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-bold text-navy-900">
              <span>
                {checkedIds.size} / {PREPAREDNESS_CHECKLIST.length}{' '}
                {t.safetyGuides.checklistProgress}
              </span>
              <span>{checklistPercent}%</span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-slate-200 overflow-hidden">
              <div
                className="h-full bg-teal-600 rounded-full transition-all duration-200"
                style={{ width: `${checklistPercent}%` }}
              />
            </div>
          </div>

          <div className="space-y-2">
            {PREPAREDNESS_CHECKLIST.map((item) => {
              const checked = checkedIds.has(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  role="checkbox"
                  aria-checked={checked}
                  onClick={() => toggleChecklistItem(item.id)}
                  className={[
                    'w-full min-h-12 p-3 rounded-xl border text-left flex items-start gap-3 transition-colors',
                    checked
                      ? 'bg-teal-50/70 border-teal-200 text-slate-700'
                      : 'bg-white border-slate-200 text-slate-900 hover:border-royal-600',
                  ].join(' ')}
                >
                  <span
                    className={[
                      'h-5 w-5 rounded-md border-2 flex items-center justify-center shrink-0 mt-0.5',
                      checked
                        ? 'bg-teal-600 border-teal-600 text-white'
                        : 'border-slate-300 bg-white',
                    ].join(' ')}
                  >
                    {checked && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                  </span>
                  <span
                    className={`text-sm leading-snug ${checked ? 'line-through opacity-75' : 'font-medium'}`}
                  >
                    {item.label[language]}
                  </span>
                </button>
              );
            })}
          </div>

          <p className="text-xs text-slate-500 leading-snug">
            {t.safetyGuides.checklistEducationalNote}
          </p>
        </Card>
      </section>

      <ConfirmationDialog
        open={resetDialogOpen}
        title={t.safetyGuides.checklistResetConfirmTitle}
        description={t.safetyGuides.checklistResetConfirmDesc}
        confirmLabel={t.common.confirm}
        cancelLabel={t.common.cancel}
        tone="danger"
        onConfirm={handleResetChecklist}
        onCancel={() => setResetDialogOpen(false)}
      />
    </AppShell>
  );
}
