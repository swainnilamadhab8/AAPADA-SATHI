import { useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Info,
  Loader2,
  MapPin,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import type {
  PhotoValidationSummary,
  PhotoWarningReason,
  VerificationCheckStatus,
} from '../../services/photoValidationService';
import { Button, ListenButton } from '../ui';

export interface PhotoValidationPanelProps {
  validation?: PhotoValidationSummary;
  showGpsUnavailable?: boolean;
  onReplace: () => void;
  onRetake?: () => void;
  onRetry?: () => void;
  onReviewCategory?: () => void;
  onReviewLocation?: () => void;
}

export function PhotoValidationPanel({
  validation,
  showGpsUnavailable = true,
  onReplace,
  onRetake,
  onRetry,
  onReviewCategory,
  onReviewLocation,
}: PhotoValidationPanelProps) {
  const { t } = useLanguage();
  const pv = t.photoValidation;
  const [aiWarningDismissed, setAiWarningDismissed] = useState(false);

  if (!validation) return null;

  if (validation.status === 'VALIDATING') {
    return (
      <div
        role="status"
        className="rounded-xl border border-royal-200 bg-royal-50/70 p-2.5 flex items-center gap-2 text-xs font-semibold text-royal-900"
      >
        <Loader2 className="h-4 w-4 animate-spin shrink-0 text-royal-600" aria-hidden="true" />
        <span>{pv.validatingLabel}</span>
      </div>
    );
  }

  if (validation.status === 'ERROR') {
    return (
      <div
        role="alert"
        className="rounded-xl border border-red-300 bg-red-50 p-3 space-y-2 text-xs text-red-900"
      >
        <div className="flex items-start gap-2">
          <XCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-0.5">
            <p className="font-bold">{pv.errorLabel}</p>
            <p className="text-red-800 leading-relaxed">{pv.invalidCorruptedMsg}</p>
          </div>
        </div>
        <Button
          type="button"
          variant="outline"
          size="md"
          leftIcon={<RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
          onClick={onReplace}
        >
          {pv.replacePhotoBtn}
        </Button>
      </div>
    );
  }

  const renderWarningCard = (reason: PhotoWarningReason) => {
    const meta: Record<
      PhotoWarningReason,
      {
        title: string;
        message: string;
        primaryLabel: string;
        onPrimary: () => void;
        secondaryLabel?: string;
        onSecondary?: () => void;
      }
    > = {
      WRONG_CATEGORY: {
        title: pv.wrongCategoryTitle,
        message: pv.wrongCategoryMsg,
        primaryLabel: pv.replacePhotoBtn,
        onPrimary: onReplace,
        secondaryLabel: onReviewCategory ? pv.reviewCategoryBtn : undefined,
        onSecondary: onReviewCategory,
      },
      BLURRY_OR_POOR_QUALITY: {
        title: pv.blurryTitle,
        message: pv.blurryMsg,
        primaryLabel: onRetake ? pv.retakePhotoBtn : pv.uploadAnotherBtn,
        onPrimary: onRetake ?? onReplace,
        secondaryLabel: onRetake ? pv.uploadAnotherBtn : undefined,
        onSecondary: onRetake ? onReplace : undefined,
      },
      POSSIBLE_AI_GENERATED: {
        title: pv.aiGeneratedTitle,
        message: pv.aiGeneratedMsg,
        primaryLabel: pv.replacePhotoBtn,
        onPrimary: onReplace,
        secondaryLabel: pv.continueAnywayBtn,
        onSecondary: () => setAiWarningDismissed(true),
      },
      POSSIBLE_DUPLICATE: {
        title: pv.duplicateTitle,
        message: pv.duplicateMsg,
        primaryLabel: pv.replacePhotoBtn,
        onPrimary: onReplace,
        secondaryLabel: pv.reviewPhotoBtn,
        onSecondary: onReplace,
      },
      PHOTO_CHECK_UNAVAILABLE: {
        title: pv.photoCheckUnavailableTitle,
        message: pv.photoCheckUnavailableMsg,
        primaryLabel: pv.replacePhotoBtn,
        onPrimary: onReplace,
      },
      GPS_MISMATCH: {
        title: pv.gpsMismatchTitle,
        message: pv.gpsMismatchMsg,
        primaryLabel: pv.replacePhotoBtn,
        onPrimary: onReplace,
        secondaryLabel: onReviewLocation ? pv.reviewLocationBtn : undefined,
        onSecondary: onReviewLocation,
      },
    };

    const cfg = meta[reason];
    return (
      <div
        key={reason}
        role="alert"
        className="w-full min-w-0 rounded-xl border border-amber-300 bg-amber-50 p-3 space-y-2.5 text-xs text-amber-950"
      >
        <div className="flex items-start gap-2 min-w-0">
          <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="min-w-0 flex-1 space-y-1">
            <p className="font-bold leading-snug break-words">{cfg.title}</p>
            <p className="text-amber-900 leading-relaxed break-words">{cfg.message}</p>
          </div>
          <ListenButton
            compact
            text={`${cfg.title}. ${cfg.message}`}
            className="shrink-0"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="md"
            className="flex-1 min-w-[120px]"
            leftIcon={
              reason === 'BLURRY_OR_POOR_QUALITY' && onRetake ? (
                <Camera className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              )
            }
            onClick={cfg.onPrimary}
          >
            {cfg.primaryLabel}
          </Button>
          {cfg.secondaryLabel && cfg.onSecondary && (
            <Button
              type="button"
              variant="ghost"
              size="md"
              className="flex-1 min-w-[120px]"
              onClick={cfg.onSecondary}
            >
              {cfg.secondaryLabel}
            </Button>
          )}
        </div>
      </div>
    );
  };

  const statusBadge = (st: VerificationCheckStatus) => {
    const label =
      st === 'Verified'
        ? pv.statusVerified
        : st === 'Warning'
          ? pv.statusWarning
          : st === 'Inconclusive'
            ? pv.statusInconclusive
            : pv.statusUnavailable;
    const cls =
      st === 'Verified'
        ? 'bg-emerald-100 text-emerald-800'
        : st === 'Warning'
          ? 'bg-amber-100 text-amber-900'
          : st === 'Inconclusive'
            ? 'bg-royal-100 text-royal-900'
            : 'bg-slate-100 text-slate-700';
    return (
      <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold shrink-0 ${cls}`}>
        {label}
      </span>
    );
  };

  return (
    <div className="w-full min-w-0 space-y-2">
      {validation.checksSummary && (
        <div className="w-full rounded-xl border border-slate-200 bg-slate-50/80 p-2.5 space-y-1.5 text-xs">
          {showGpsUnavailable && validation.checksSummary.gpsVerification && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-700 font-medium">{pv.checkGpsLabel}</span>
              {statusBadge(validation.checksSummary.gpsVerification)}
            </div>
          )}
          {showGpsUnavailable && validation.checksSummary.locationMatch && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-700 font-medium">{pv.checkLocationLabel}</span>
              {statusBadge(validation.checksSummary.locationMatch)}
            </div>
          )}
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-700 font-medium">{pv.checkQualityLabel}</span>
            {statusBadge(validation.checksSummary.imageQuality)}
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-700 font-medium">{pv.checkDuplicateLabel}</span>
            {statusBadge(validation.checksSummary.duplicateDetection)}
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-700 font-medium">{pv.checkAiLabel}</span>
            {statusBadge(validation.checksSummary.aiGeneratedAnalysis)}
          </div>
        </div>
      )}

      {validation.status === 'VALID' && (
        <div className="w-full rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 flex items-center justify-between gap-2 text-xs font-semibold text-emerald-900">
          <div className="flex items-center gap-2 min-w-0">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" aria-hidden="true" />
            <span className="break-words">{pv.validLabel}</span>
          </div>
          <ListenButton compact text={pv.validLabel} className="shrink-0" />
        </div>
      )}

      {validation.aiObservation && (
        <div
          className={`w-full rounded-xl border px-3 py-2.5 space-y-1.5 text-xs ${
            validation.aiObservation.relevance === 'not_relevant'
              ? 'border-amber-200 bg-amber-50/70 text-amber-950'
              : validation.aiObservation.relevance === 'uncertain'
                ? 'border-royal-200 bg-royal-50/70 text-royal-950'
                : 'border-emerald-200 bg-emerald-50/60 text-emerald-950'
          }`}
        >
          <div className="flex items-start justify-between gap-2 min-w-0">
            <div className="min-w-0 space-y-0.5">
              {validation.aiObservation.relevance === 'uncertain' && (
                <p className="font-bold leading-snug break-words">{pv.aiUncertainTitle}</p>
              )}
              {validation.aiObservation.relevance === 'relevant' && (
                <p className="font-bold leading-snug break-words">{pv.aiRelevanceVerifiedMsg}</p>
              )}
              {validation.aiObservation.visibleObjects && (
                <p className="leading-relaxed break-words">
                  <span className="font-semibold">{pv.aiObservedLabel} </span>
                  {validation.aiObservation.visibleObjects}
                </p>
              )}
              {validation.aiObservation.reason && (
                <p className="leading-relaxed break-words opacity-90">
                  {validation.aiObservation.reason}
                </p>
              )}
              {validation.aiObservation.relevance === 'uncertain' && (
                <p className="leading-relaxed break-words opacity-90">{pv.aiUncertainMsg}</p>
              )}
            </div>
            <ListenButton
              compact
              text={[
                validation.aiObservation.relevance === 'uncertain'
                  ? pv.aiUncertainMsg
                  : validation.aiObservation.relevance === 'relevant'
                    ? pv.aiRelevanceVerifiedMsg
                    : '',
                validation.aiObservation.visibleObjects
                  ? `${pv.aiObservedLabel} ${validation.aiObservation.visibleObjects}`
                  : '',
                validation.aiObservation.reason || '',
              ]
                .filter(Boolean)
                .join(' ')}
              className="shrink-0"
            />
          </div>
          {validation.aiObservation.relevance === 'uncertain' && (
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={onReplace}
                className="font-bold underline text-royal-700"
              >
                {pv.replacePhotoBtn}
              </button>
              {onRetry && (
                <button
                  type="button"
                  onClick={onRetry}
                  className="font-bold underline text-royal-700"
                >
                  {pv.retryValidationBtn}
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {validation.warnings
        .filter((w) => showGpsUnavailable || w !== 'GPS_MISMATCH')
        .filter((w) => !(w === 'POSSIBLE_AI_GENERATED' && aiWarningDismissed))
        .map(renderWarningCard)}

      {showGpsUnavailable && validation.gpsUnavailable && (
        <div className="w-full rounded-xl border border-royal-200 bg-royal-50/70 px-3 py-2 flex items-start gap-2 text-xs text-royal-950">
          <MapPin className="h-4 w-4 text-royal-600 shrink-0 mt-0.5" aria-hidden="true" />
          <span className="leading-relaxed break-words">{pv.gpsUnavailableMsg}</span>
        </div>
      )}

      {validation.aiAuthenticity?.status === 'ANALYSIS_UNAVAILABLE' && (
        <div className="w-full rounded-xl border border-royal-200 bg-royal-50/70 px-3 py-2 flex items-start gap-2 text-xs text-royal-950">
          <Info className="h-4 w-4 text-royal-600 shrink-0 mt-0.5" aria-hidden="true" />
          <span className="break-words">{pv.aiDetectorUnavailableMsg}</span>
        </div>
      )}

      {validation.aiAuthenticity?.status === 'INCONCLUSIVE' && (
        <div className="w-full rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2 flex items-start gap-2 text-xs text-amber-950">
          <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
          <span className="break-words">{pv.aiInconclusiveMsg}</span>
        </div>
      )}

      {validation.aiAuthenticity?.status === 'ANALYSIS_FAILED' && (
        <div className="w-full rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-950">
          <div className="flex items-start gap-1.5 min-w-0">
            <Info className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="min-w-0 space-y-0.5">
              <p className="break-words">{pv.aiAnalysisFailedMsg}</p>
              {validation.aiAuthenticity.error && (
                <p className="text-[11px] font-semibold text-amber-900 break-words">
                  {validation.aiAuthenticity.error}
                </p>
              )}
            </div>
          </div>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="font-bold underline text-royal-700 shrink-0"
            >
              {pv.retryValidationBtn}
            </button>
          )}
        </div>
      )}

      {validation.aiAuthenticity?.status === 'NO_SIGNALS_DETECTED' && (
        <div className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 flex items-start gap-2 text-xs text-slate-700">
          <Info className="h-4 w-4 text-slate-500 shrink-0 mt-0.5" aria-hidden="true" />
          <span className="break-words">
            {pv.aiNoSignalsMsg}
            {typeof validation.aiAuthenticity.probability === 'number'
              ? ` (AI probability: ${Math.round(validation.aiAuthenticity.probability * 100)}%)`
              : ''}
          </span>
        </div>
      )}

      {validation.aiUnavailable && (
        <div className="w-full rounded-xl border border-royal-200 bg-royal-50/70 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-royal-950">
          <span className="flex items-center gap-1.5 min-w-0">
            <Info className="h-4 w-4 text-royal-600 shrink-0" aria-hidden="true" />
            <span className="break-words">{pv.verificationUnavailableMsg}</span>
          </span>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="font-bold underline text-royal-700 shrink-0"
            >
              {pv.retryValidationBtn}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
