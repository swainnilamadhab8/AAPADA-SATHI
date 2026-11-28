import { useEffect, useState } from 'react';
import {
  Bookmark,
  Bot,
  CheckCircle2,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { VoiceAlertPlayer } from '../components/alerts';
import { getGuideVisual } from '../components/guides/guideIcons';
import { AppShell } from '../components/layout';
import { Button, Card, EmptyState, StatusBadge } from '../components/ui';
import { SAFETY_GUIDES, type SafetyGuide } from '../data/safetyGuidesData';
import { useLanguage } from '../i18n/LanguageContext';
import { ROUTES, guideDetailPath } from '../routes/routes';
import {
  loadSavedGuideIds,
  recordRecentGuide,
  saveGuideIds,
} from '../services/safetyGuidesService';
import { isTtsSupported } from '../services/ttsService';

export function SafetyGuideDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { language, t } = useLanguage();

  const guide: SafetyGuide | undefined = SAFETY_GUIDES.find((g) => g.id === id);
  const [savedIds, setSavedIds] = useState<Set<string>>(loadSavedGuideIds);

  useEffect(() => {
    if (guide) {
      recordRecentGuide(guide.id);
    }
  }, [guide]);

  if (!guide) {
    return (
      <AppShell title={t.safetyGuides.pageTitle} showBack>
        <EmptyState
          title={t.safetyGuides.notFoundTitle}
          description={t.safetyGuides.notFoundDesc}
          actionLabel={t.safetyGuides.backToGuides}
          onAction={() => navigate(ROUTES.guides)}
        />
      </AppShell>
    );
  }

  const vis = getGuideVisual(guide.id);
  const Icon = vis.icon;
  const isSaved = savedIds.has(guide.id);
  const ttsSupported = isTtsSupported();

  const toggleSave = () => {
    setSavedIds((prev) => {
      const next = new Set(prev);
      if (next.has(guide.id)) next.delete(guide.id);
      else next.add(guide.id);
      saveGuideIds(next);
      return next;
    });
  };

  const narrationText = [
    guide.title[language],
    guide.intro[language],
    ...guide.steps.map((s) => s[language]),
    guide.reminder[language],
  ].join('. ');

  const relatedGuides = guide.relatedIds
    .map((rid) => SAFETY_GUIDES.find((g) => g.id === rid))
    .filter((g): g is SafetyGuide => Boolean(g));

  return (
    <AppShell title={guide.title[language]} showBack>
      {/* Header Card */}
      <Card className="space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-3">
            <div
              className={`h-12 w-12 rounded-xl flex items-center justify-center shrink-0 ${vis.badge}`}
            >
              <Icon className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <h2 className="text-xl font-bold text-navy-900 leading-snug">
                {guide.title[language]}
              </h2>
              <div className="flex flex-wrap gap-1.5">
                <StatusBadge label={t.safetyGuides.educationalBadge} tone="info" />
                <StatusBadge
                  label={`${guide.readMinutes} ${t.safetyGuides.readTimeSuffix}`}
                  tone="neutral"
                />
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={toggleSave}
            aria-label={isSaved ? t.safetyGuides.savedGuideLabel : t.safetyGuides.saveGuideLabel}
            className="h-11 w-11 rounded-xl border border-slate-200 flex items-center justify-center hover:bg-slate-50 shrink-0"
          >
            <Bookmark
              className={`h-5 w-5 ${isSaved ? 'fill-teal-600 text-teal-600' : 'text-slate-400'}`}
              aria-hidden="true"
            />
          </button>
        </div>

        <p className="text-base text-slate-700 leading-relaxed">{guide.intro[language]}</p>
      </Card>

      {/* Audio Narration (only shown when TTS is supported) */}
      {ttsSupported && <VoiceAlertPlayer textToRead={narrationText} />}

      {/* Step-by-Step Visual Cards */}
      <Card className="space-y-3">
        <h3 className="text-base font-bold text-navy-900">{t.safetyGuides.stepsTitle}</h3>
        <ol className="space-y-3">
          {guide.steps.map((step, idx) => (
            <li key={idx} className="flex items-start gap-3">
              <span className="h-7 w-7 rounded-full bg-royal-600 text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                {idx + 1}
              </span>
              <p className="text-base text-slate-800 leading-relaxed">{step[language]}</p>
            </li>
          ))}
        </ol>
      </Card>

      {/* Do / Don't */}
      <div className="grid grid-cols-1 gap-3">
        <Card className="bg-teal-50/60 border-teal-200 space-y-2.5">
          <h3 className="text-base font-bold text-teal-900">{t.safetyGuides.dosTitle}</h3>
          <ul className="space-y-2">
            {guide.dos.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2 text-sm text-slate-800">
                <CheckCircle2 className="h-5 w-5 text-teal-600 shrink-0 mt-0.5" aria-hidden="true" />
                <span className="leading-relaxed">{item[language]}</span>
              </li>
            ))}
          </ul>
        </Card>

        <Card className="bg-red-50/50 border-red-200 space-y-2.5">
          <h3 className="text-base font-bold text-red-900">{t.safetyGuides.dontsTitle}</h3>
          <ul className="space-y-2">
            {guide.donts.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2 text-sm text-slate-800">
                <XCircle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
                <span className="leading-relaxed">{item[language]}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      {/* Important Safety Reminder */}
      <Card className="bg-amber-50 border-amber-200 flex items-start gap-3">
        <ShieldAlert className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
        <div className="space-y-0.5">
          <p className="text-sm font-bold text-amber-950">{t.safetyGuides.reminderTitle}</p>
          <p className="text-sm text-amber-900 leading-relaxed">{guide.reminder[language]}</p>
        </div>
      </Card>

      {/* Ask AI Sahayata */}
      <Button
        variant="teal"
        fullWidth
        leftIcon={<Bot className="h-5 w-5" aria-hidden="true" />}
        onClick={() =>
          navigate(`${ROUTES.aiSahayata}?q=${encodeURIComponent(guide.title[language])}`)
        }
      >
        {t.safetyGuides.askAiAboutGuideBtn}
      </Button>

      {/* Related Guides */}
      {relatedGuides.length > 0 && (
        <div className="space-y-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 px-1">
            {t.safetyGuides.relatedGuidesTitle}
          </h3>
          <div className="grid grid-cols-2 gap-2.5">
            {relatedGuides.map((rel) => {
              const rVis = getGuideVisual(rel.id);
              const RIcon = rVis.icon;
              return (
                <button
                  key={rel.id}
                  type="button"
                  onClick={() => navigate(guideDetailPath(rel.id))}
                  className="bg-white rounded-2xl border border-slate-200 shadow-card p-3 text-left flex flex-col gap-2 hover:border-royal-600"
                >
                  <div
                    className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${rVis.badge}`}
                  >
                    <RIcon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <span className="text-sm font-bold text-navy-900 leading-snug">
                    {rel.title[language]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </AppShell>
  );
}
