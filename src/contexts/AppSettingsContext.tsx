import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { getWardOptions, type WardOption } from '../types/database';
import {
  DEFAULT_SITE_CONFIG,
  fetchSiteConfig,
  loadCachedSiteConfig,
  resetSiteConfig as resetSiteConfigApi,
  saveSiteConfig as saveSiteConfigApi,
  type AdminNavKey,
  type CitizenNavKey,
  type SiteConfig,
} from '../services/settingsService';
import { useAuth } from './AuthContext';

export interface AppSettingsContextValue {
  config: SiteConfig;
  wardOptions: WardOption[];
  loading: boolean;
  saving: boolean;
  isCitizenNavVisible: (key: CitizenNavKey) => boolean;
  isAdminNavVisible: (key: AdminNavKey) => boolean;
  updateConfig: (nextConfig: SiteConfig) => Promise<SiteConfig>;
  resetConfig: () => Promise<SiteConfig>;
  refreshConfig: () => Promise<void>;
}

const AppSettingsContext = createContext<AppSettingsContextValue | null>(null);

export function AppSettingsProvider({
  children,
}: {
  children: React.ReactNode;
}): React.ReactElement {
  const { user } = useAuth();
  const [config, setConfig] = useState<SiteConfig>(() => loadCachedSiteConfig());
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);

  const refreshConfig = useCallback(async () => {
    try {
      const remote = await fetchSiteConfig();
      setConfig(remote);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshConfig();
  }, [refreshConfig]);

  const wardOptions = useMemo(
    () => getWardOptions(config.wardCount),
    [config.wardCount]
  );

  const isCitizenNavVisible = useCallback(
    (key: CitizenNavKey) => {
      // Never allow hiding core Home or Profile routes
      if (key === 'home' || key === 'profile') return true;
      return !config.hiddenCitizenNav.includes(key);
    },
    [config.hiddenCitizenNav]
  );

  const isAdminNavVisible = useCallback(
    (key: AdminNavKey) => {
      // Never allow hiding Dashboard or Settings (so super_admin can never lock themselves out)
      if (key === 'dashboard' || key === 'settings') return true;
      return !config.hiddenAdminNav.includes(key);
    },
    [config.hiddenAdminNav]
  );

  const updateConfig = useCallback(
    async (nextConfig: SiteConfig) => {
      setSaving(true);
      try {
        const saved = await saveSiteConfigApi(nextConfig, user?.id ?? null);
        setConfig(saved);
        return saved;
      } finally {
        setSaving(false);
      }
    },
    [user?.id]
  );

  const resetConfig = useCallback(async () => {
    setSaving(true);
    try {
      const saved = await resetSiteConfigApi(user?.id ?? null);
      setConfig(saved);
      return saved;
    } finally {
      setSaving(false);
    }
  }, [user?.id]);

  const value = useMemo<AppSettingsContextValue>(
    () => ({
      config,
      wardOptions,
      loading,
      saving,
      isCitizenNavVisible,
      isAdminNavVisible,
      updateConfig,
      resetConfig,
      refreshConfig,
    }),
    [
      config,
      wardOptions,
      loading,
      saving,
      isCitizenNavVisible,
      isAdminNavVisible,
      updateConfig,
      resetConfig,
      refreshConfig,
    ]
  );

  return (
    <AppSettingsContext.Provider value={value}>
      {children}
    </AppSettingsContext.Provider>
  );
}

const FALLBACK_VALUE: AppSettingsContextValue = {
  config: DEFAULT_SITE_CONFIG,
  wardOptions: getWardOptions(19),
  loading: false,
  saving: false,
  isCitizenNavVisible: () => true,
  isAdminNavVisible: () => true,
  updateConfig: async (next) => next,
  resetConfig: async () => DEFAULT_SITE_CONFIG,
  refreshConfig: async () => undefined,
};

export function useAppSettings(): AppSettingsContextValue {
  const ctx = useContext(AppSettingsContext);
  return ctx ?? FALLBACK_VALUE;
}
