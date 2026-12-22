import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
} from 'react';
import {
  I18nProvider,
  useI18n,
  type Language,
  type TranslationSchema,
} from '../i18n';
import { isSupabaseConfigured } from '../lib/supabase';
import { updatePreferredLanguage } from '../services/authService';
import { mergeTranslations } from '../services/settingsService';
import { useAppSettings } from './AppSettingsContext';
import { useAuth } from './AuthContext';

export interface LanguageContextValue {
  language: Language;
  setLanguage: (lang: Language) => void;
  toggleLanguage: () => void;
  t: TranslationSchema;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

function LanguageSyncBridge({
  children,
}: {
  children: React.ReactNode;
}): React.ReactElement {
  const { language, setLanguage: setI18nLanguage, t: baseT } = useI18n();
  const { user, profile } = useAuth();
  const { config } = useAppSettings();
  const syncedUserIdRef = useRef<string | null>(null);

  const t = useMemo<TranslationSchema>(
    () => mergeTranslations(baseT, config.overrides[language]),
    [baseT, config.overrides, language]
  );

  // Keep browser document.title synced with Super Admin app name
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.title = `${t.app.name} — ${t.app.civicService}`;
    }
  }, [t.app.name, t.app.civicService]);

  // Sync preferred_language from profile when user logs in
  useEffect(() => {
    if (!user || !profile) {
      syncedUserIdRef.current = null;
      return;
    }

    if (syncedUserIdRef.current !== user.id) {
      syncedUserIdRef.current = user.id;
      if (
        (profile.preferred_language === 'ne' ||
          profile.preferred_language === 'en') &&
        profile.preferred_language !== language
      ) {
        setI18nLanguage(profile.preferred_language);
      }
    }
  }, [user, profile, language, setI18nLanguage]);

  const persistLanguageToProfile = useCallback(
    (nextLang: Language) => {
      if (user && isSupabaseConfigured) {
        void updatePreferredLanguage(user.id, nextLang).catch((err) => {
          console.error(
            '[LanguageContext] Failed to sync preferred_language:',
            err
          );
        });
      }
    },
    [user]
  );

  const setLanguage = useCallback(
    (nextLang: Language) => {
      setI18nLanguage(nextLang);
      persistLanguageToProfile(nextLang);
    },
    [setI18nLanguage, persistLanguageToProfile]
  );

  const toggleLanguage = useCallback(() => {
    const nextLang: Language = language === 'ne' ? 'en' : 'ne';
    setI18nLanguage(nextLang);
    persistLanguageToProfile(nextLang);
  }, [language, setI18nLanguage, persistLanguageToProfile]);

  const value = useMemo<LanguageContextValue>(
    () => ({
      language,
      setLanguage,
      toggleLanguage,
      t,
    }),
    [language, setLanguage, toggleLanguage, t]
  );

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
}

export function LanguageProvider({
  children,
}: {
  children: React.ReactNode;
}): React.ReactElement {
  return (
    <I18nProvider>
      <LanguageSyncBridge>{children}</LanguageSyncBridge>
    </I18nProvider>
  );
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  const i18n = useI18n();
  // Graceful fallback to useI18n if used outside LanguageProvider
  return ctx ?? i18n;
}
