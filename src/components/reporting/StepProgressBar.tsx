import { useLanguage } from '../../i18n/LanguageContext';

export interface StepProgressBarProps {
  currentStep: number;
  totalSteps: number;
  title: string;
}

export function StepProgressBar({
  currentStep,
  totalSteps,
  title,
}: StepProgressBarProps) {
  const { t } = useLanguage();
  const percent = Math.round((currentStep / totalSteps) * 100);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2 text-xs font-bold text-slate-600">
        <span>
          {t.damageReport.stepOf} {currentStep} / {totalSteps}
        </span>
        <span>{percent}%</span>
      </div>
      <div
        className="h-2.5 w-full rounded-full bg-slate-200 overflow-hidden"
        role="progressbar"
        aria-valuenow={currentStep}
        aria-valuemin={1}
        aria-valuemax={totalSteps}
      >
        <div
          className="h-full bg-royal-600 rounded-full transition-all duration-200"
          style={{ width: `${percent}%` }}
        />
      </div>
      <h2 className="text-lg font-bold text-navy-900 pt-1">{title}</h2>
    </div>
  );
}
