import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { ne, type TranslationSchema } from './ne';
import { en } from './en';

export type Language = 'ne' | 'en';

const STORAGE_KEY = 'hamro_palika_lang';

const TRANSLATIONS: Record<Language, TranslationSchema> = {
  ne,
  en,
};

function getInitialLanguage(): Language {
  if (typeof window === 'undefined') return 'ne';
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'ne' || saved === 'en') {
      return saved;
    }
  } catch {
    // Ignore storage access errors in restricted environments
  }
  return 'ne';
}

export interface I18nContextValue {
  language: Language;
  setLanguage: (lang: Language) => void;
  toggleLanguage: () => void;
  t: TranslationSchema;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export interface I18nProviderProps {
  children: React.ReactNode;
  defaultLanguage?: Language;
}

export function I18nProvider({ children, defaultLanguage }: I18nProviderProps): React.ReactElement {
  const [language, setLanguageState] = useState<Language>(() => defaultLanguage ?? getInitialLanguage());

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, language);
    } catch {
      // Ignore storage errors
    }
    if (typeof document !== 'undefined') {
      document.documentElement.lang = language;
    }
  }, [language]);

  const setLanguage = useCallback((lang: Language) => {
    setLanguageState(lang);
  }, []);

  const toggleLanguage = useCallback(() => {
    setLanguageState((prev) => (prev === 'ne' ? 'en' : 'ne'));
  }, []);

  const value = useMemo<I18nContextValue>(
    () => ({
      language,
      setLanguage,
      toggleLanguage,
      t: TRANSLATIONS[language],
    }),
    [language, setLanguage, toggleLanguage]
  );

  return React.createElement(I18nContext.Provider, { value }, children);
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    return {
      language: 'ne',
      setLanguage: () => undefined,
      toggleLanguage: () => undefined,
      t: ne,
    };
  }
  return ctx;
}

export { ne, en };
export type { TranslationSchema };
