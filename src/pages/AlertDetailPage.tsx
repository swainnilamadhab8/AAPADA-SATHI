import { useEffect } from 'react';
import {
  Building2,
  CheckCircle2,
  Clock,
  Info,
  MapPin,
  Radio,
  Share2,
  Shield,
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertSeverityBadge,
  VoiceAlertPlayer,
  getCategoryLabel,
  resolveAlertContent,
} from '../components/alerts';
import { AppShell } from '../components/layout';
import { Button, Card, EmptyState } from '../components/ui';
import { useAlerts } from '../context/AlertsContext';
import { useLanguage } from '../i18n/LanguageContext';
import { ROUTES } from '../routes/routes';

export function AlertDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { language, t } = useLanguage();
  const { getAlertById, markAsRead } = useAlerts();

  const alert = id ? getAlertById(decodeURIComponent(id)) : undefined;

  useEffect(() => {
    if (alert) {
      markAsRead(alert.id);
    }
  }, [alert, markAsRead]);

  if (!alert) {
    return (
      <AppShell title={t.alerts.pageTitle} showBack>
        <EmptyState
          title={t.alerts.notFoundTitle}
          description={t.alerts.notFoundDesc}
          actionLabel={t.alerts.backToAlerts}
          onAction={() => navigate(ROUTES.alerts)}
        />
      </AppShell>
    );
  }

  const content = resolveAlertContent(alert, language);
  const voiceText = [content.title, content.message, ...content.recommendedActions].join('. ');
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleShare = async () => {
    if (!canShare) return;
    try {
      await navigator.share({
        title: content.title,
        text: `${content.title}\n\n${content.message}`,
      });
    } catch {
      // User cancelled share
    }
  };

  return (
    <AppShell title={t.alerts.pageTitle} showBack>
      {/* Header Summary */}
      <Card className="space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <AlertSeverityBadge severity={alert.severity} />
          <span className="text-xs font-semibold text-slate-600">
            {getCategoryLabel(alert.category, t)}
          </span>
        </div>

        <h2 className="text-xl font-bold text-navy-900 leading-snug">{content.title}</h2>

        {alert.affectedAreas.length > 0 && (
          <div className="flex items-start gap-2 text-sm text-slate-700 pt-1">
            <MapPin className="h-4 w-4 text-royal-600 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <span className="font-semibold">{t.alerts.affectedAreasLabel}: </span>
              <span>{alert.affectedAreas.join(', ')}</span>
            </div>
          </div>
        )}
      </Card>

      {/* Recommended Safety Actions near the top for stressed users */}
      {content.recommendedActions.length > 0 && (
        <Card className="bg-teal-50/70 border-teal-200 space-y-3">
          <h3 className="text-base font-bold text-navy-900">
            {t.alerts.recommendedActionsTitle}
          </h3>
          <ul className="space-y-2.5">
            {content.recommendedActions.map((step, index) => (
              <li key={index} className="flex items-start gap-2.5 text-sm text-slate-800">
                <CheckCircle2
                  className="h-5 w-5 text-teal-600 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span className="leading-relaxed">{step}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {/* Voice Alert Playback */}
      <VoiceAlertPlayer textToRead={voiceText} />

      {/* Official Alert Message */}
      <Card className="space-y-3">
        <h3 className="text-base font-bold text-navy-900">{t.alerts.officialMessageTitle}</h3>

        {content.missingOdiaTranslation && (
          <div className="flex items-start gap-2 text-xs font-medium text-amber-900 bg-amber-50 border border-amber-200 rounded-xl p-3">
            <Info className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{t.alerts.noOdiaTranslationNotice}</span>
          </div>
        )}

        {content.isMachineTranslated && (
          <div className="flex items-start gap-2 text-xs font-medium text-royal-700 bg-royal-50 border border-royal-200 rounded-xl p-3">
            <Info className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{t.alerts.machineTranslatedNotice}</span>
          </div>
        )}

        <p className="text-base text-slate-800 leading-relaxed whitespace-pre-line">
          {content.message}
        </p>
      </Card>

      {/* Metadata: Authority, Source, Timestamps */}
      <Card className="space-y-2.5 text-sm text-slate-700">
        <div className="flex items-center gap-2">
          <Shield className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
          <span>
            <strong className="text-slate-900">{t.alerts.authorityLabel}:</strong>{' '}
            {alert.issuingAuthority}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Radio className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
          <span>
            <strong className="text-slate-900">{t.alerts.sourceLabel}:</strong> {alert.source}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
          <span>
            <strong className="text-slate-900">{t.alerts.issuedLabel}:</strong> {alert.issuedAt}
          </span>
        </div>
        {alert.updatedAt && (
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
            <span>
              <strong className="text-slate-900">{t.alerts.updatedLabel}:</strong>{' '}
              {alert.updatedAt}
            </span>
          </div>
        )}
        {alert.expiresAt && (
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
            <span>
              <strong className="text-slate-900">{t.alerts.expiresLabel}:</strong>{' '}
              {alert.expiresAt}
            </span>
          </div>
        )}
      </Card>

      {/* Related Actions */}
      <div className="space-y-2.5">
        {alert.hasMapInfo && (
          <Button
            variant="secondary"
            fullWidth
            leftIcon={<Building2 className="h-5 w-5" aria-hidden="true" />}
            onClick={() => navigate(ROUTES.map)}
          >
            {t.alerts.viewOnMapBtn}
          </Button>
        )}

        {canShare && (
          <Button
            variant="outline"
            fullWidth
            leftIcon={<Share2 className="h-5 w-5" aria-hidden="true" />}
            onClick={() => void handleShare()}
          >
            {t.alerts.shareBtn}
          </Button>
        )}
      </div>
    </AppShell>
  );
}
