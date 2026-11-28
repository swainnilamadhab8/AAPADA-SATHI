import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { Language, TranslationDictionary } from './types';
import { en } from './locales/en';
import { or } from './locales/or';

const STORAGE_KEY = 'odc_language';

const dictionaries: Record<Language, TranslationDictionary> = {
  en,
  or,
};

interface LanguageContextValue {
  language: Language;
  setLanguage: (lang: Language) => void;
  toggleLanguage: () => void;
  t: TranslationDictionary;
}

const LanguageContext = createContext<LanguageContextValue | undefined>(undefined);

function getInitialLanguage(): Language {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === 'en' || stored === 'or') {
      return stored;
    }
  } catch {
    // Ignore storage access errors in restricted environments
  }
  return 'en';
}

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<Language>(getInitialLanguage);
  const [announcement, setAnnouncement] = useState('');

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    setAnnouncement(
      lang === 'or'
        ? 'Language changed to Odia (ଓଡ଼ିଆ).'
        : 'Language changed to English.'
    );
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // Ignore storage write errors
    }
  };

  const toggleLanguage = () => {
    setLanguage(language === 'en' ? 'or' : 'en');
  };

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const value = useMemo<LanguageContextValue>(
    () => ({
      language,
      setLanguage,
      toggleLanguage,
      t: dictionaries[language],
    }),
    [language]
  );

  return (
    <LanguageContext.Provider value={value}>
      <div role="status" aria-live="polite" className="sr-only">
        {announcement}
      </div>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return ctx;
}
