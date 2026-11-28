import type { Language, TranslationDictionary } from '../../i18n/types';
import type { AlertCategory, AlertSeverity, DisasterAlert } from '../../services/alertsService';

export function getSeverityLabel(severity: AlertSeverity, t: TranslationDictionary): string {
  switch (severity) {
    case 'critical':
      return t.alerts.severityCritical;
    case 'warning':
      return t.alerts.severityWarning;
    case 'advisory':
      return t.alerts.severityAdvisory;
    case 'info':
      return t.alerts.severityInfo;
  }
}

export function getCategoryLabel(category: AlertCategory, t: TranslationDictionary): string {
  switch (category) {
    case 'cyclone':
      return t.alerts.catCyclone;
    case 'flood':
      return t.alerts.catFlood;
    case 'heavy_rain':
      return t.alerts.catHeavyRain;
    case 'thunderstorm':
      return t.alerts.catThunderstorm;
    case 'heatwave':
      return t.alerts.catHeatwave;
    case 'general':
      return t.alerts.catGeneral;
  }
}

export function resolveAlertContent(alert: DisasterAlert, language: Language) {
  if (language === 'or') {
    const hasOdiaMessage = Boolean(alert.odiaMessage && alert.odiaMessage.trim().length > 0);
    return {
      title: alert.odiaTitle?.trim() || alert.title,
      shortDescription: alert.odiaShortDescription?.trim() || alert.shortDescription,
      message: alert.odiaMessage?.trim() || alert.message,
      recommendedActions:
        alert.odiaRecommendedActions && alert.odiaRecommendedActions.length > 0
          ? alert.odiaRecommendedActions
          : alert.recommendedActions,
      missingOdiaTranslation: !hasOdiaMessage,
      isMachineTranslated: Boolean(alert.isMachineTranslated && hasOdiaMessage),
    };
  }

  return {
    title: alert.title,
    shortDescription: alert.shortDescription,
    message: alert.message,
    recommendedActions: alert.recommendedActions,
    missingOdiaTranslation: false,
    isMachineTranslated: false,
  };
}
