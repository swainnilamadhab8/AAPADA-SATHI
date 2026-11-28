import { Globe, Check } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import type { Language } from '../../i18n/types';

export function LanguageSwitcher({
  variant = 'pill',
}: {
  variant?: 'pill' | 'cards';
}) {
  const { language, setLanguage, toggleLanguage, t } = useLanguage();

  if (variant === 'pill') {
    const nextLabel = language === 'en' ? t.language.switchToOdia : t.language.switchToEnglish;
    return (
      <button
        type="button"
        onClick={toggleLanguage}
        aria-label={t.language.label}
        className="inline-flex items-center gap-1.5 min-h-10 px-3 py-1.5 rounded-full bg-white/15 hover:bg-white/25 active:bg-white/30 text-white text-sm font-semibold border border-white/25 transition-colors"
      >
        <Globe className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{nextLabel}</span>
      </button>
    );
  }

  const options: { code: Language; native: string; secondary: string }[] = [
    { code: 'or', native: 'ଓଡ଼ିଆ', secondary: 'Odia' },
    { code: 'en', native: 'English', secondary: 'ଇଂରାଜୀ' },
  ];

  return (
    <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label={t.language.label}>
      {options.map((opt) => {
        const selected = language === opt.code;
        return (
          <button
            key={opt.code}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => setLanguage(opt.code)}
            className={[
              'min-h-20 p-4 rounded-2xl border-2 text-left flex flex-col justify-between transition-all',
              selected
                ? 'border-royal-600 bg-royal-50 shadow-card'
                : 'border-slate-200 bg-white hover:border-slate-300',
            ].join(' ')}
          >
            <div className="flex items-center justify-between w-full">
              <span className="text-xl font-bold text-navy-900">{opt.native}</span>
              <span
                className={[
                  'h-6 w-6 rounded-full flex items-center justify-center border-2',
                  selected
                    ? 'bg-royal-600 border-royal-600 text-white'
                    : 'border-slate-300 bg-white',
                ].join(' ')}
              >
                {selected && <Check className="h-4 w-4" aria-hidden="true" />}
              </span>
            </div>
            <span className="text-sm font-medium text-slate-600 mt-1">{opt.secondary}</span>
          </button>
        );
      })}
    </div>
  );
}
