import type { SupabaseClient } from '@supabase/supabase-js';
import type { TranslationSchema } from '../i18n';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as unknown as SupabaseClient<any>;

export type DeepPartial<T> = {
  [K in keyof T]?: T[K] extends Record<string, unknown>
    ? DeepPartial<T[K]>
    : T[K];
};

export type CitizenNavKey = 'home' | 'complaints' | 'submit' | 'alerts' | 'profile';
export type AdminNavKey =
  | 'dashboard'
  | 'complaints'
  | 'citizens'
  | 'analytics'
  | 'wards'
  | 'categories'
  | 'reports'
  | 'announcements'
  | 'staff'
  | 'settings';

export interface SiteConfig {
  wardCount: number;
  hiddenCitizenNav: CitizenNavKey[];
  hiddenAdminNav: AdminNavKey[];
  overrides: {
    en: DeepPartial<TranslationSchema>;
    ne: DeepPartial<TranslationSchema>;
  };
}

export const SITE_CONFIG_KEY = 'site_config';
const LOCAL_CACHE_KEY = 'hamro_palika_site_config_v1';

export const DEFAULT_SITE_CONFIG: SiteConfig = {
  wardCount: 19,
  hiddenCitizenNav: [],
  hiddenAdminNav: [],
  overrides: {
    en: {},
    ne: {},
  },
};

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

export function normalizeSiteConfig(raw: unknown): SiteConfig {
  if (!isPlainObject(raw)) return { ...DEFAULT_SITE_CONFIG };

  const wardCountRaw = Number(raw.wardCount);
  const wardCount =
    Number.isFinite(wardCountRaw) && wardCountRaw >= 1 && wardCountRaw <= 35
      ? Math.floor(wardCountRaw)
      : DEFAULT_SITE_CONFIG.wardCount;

  const hiddenCitizenNav = Array.isArray(raw.hiddenCitizenNav)
    ? (raw.hiddenCitizenNav.filter((v) => typeof v === 'string') as CitizenNavKey[])
    : [];

  const hiddenAdminNav = Array.isArray(raw.hiddenAdminNav)
    ? (raw.hiddenAdminNav.filter((v) => typeof v === 'string') as AdminNavKey[])
    : [];

  const overridesRaw = isPlainObject(raw.overrides) ? raw.overrides : {};
  const enOverrides = isPlainObject(overridesRaw.en)
    ? (overridesRaw.en as DeepPartial<TranslationSchema>)
    : {};
  const neOverrides = isPlainObject(overridesRaw.ne)
    ? (overridesRaw.ne as DeepPartial<TranslationSchema>)
    : {};

  return {
    wardCount,
    hiddenCitizenNav,
    hiddenAdminNav,
    overrides: {
      en: enOverrides,
      ne: neOverrides,
    },
  };
}

export function mergeTranslations(
  base: TranslationSchema,
  override?: DeepPartial<TranslationSchema>
): TranslationSchema {
  if (!override || !isPlainObject(override)) return base;

  const result: Record<string, unknown> = {};
  for (const sectionKey of Object.keys(base) as Array<keyof TranslationSchema>) {
    const baseSection = base[sectionKey];
    const overrideSection = override[sectionKey];
    if (isPlainObject(baseSection) && isPlainObject(overrideSection)) {
      const mergedSection: Record<string, string> = {};
      for (const fieldKey of Object.keys(baseSection)) {
        const baseVal = (baseSection as Record<string, string>)[fieldKey];
        const overVal = (overrideSection as Record<string, unknown>)[fieldKey];
        mergedSection[fieldKey] =
          typeof overVal === 'string' && overVal.trim().length > 0
            ? overVal
            : baseVal;
      }
      result[sectionKey] = mergedSection;
    } else {
      result[sectionKey] = baseSection;
    }
  }
  return result as TranslationSchema;
}

export function loadCachedSiteConfig(): SiteConfig {
  if (typeof window === 'undefined') return DEFAULT_SITE_CONFIG;
  try {
    const stored = window.localStorage.getItem(LOCAL_CACHE_KEY);
    if (!stored) return DEFAULT_SITE_CONFIG;
    return normalizeSiteConfig(JSON.parse(stored));
  } catch {
    return DEFAULT_SITE_CONFIG;
  }
}

export function cacheSiteConfig(config: SiteConfig): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage errors
  }
}

export async function fetchSiteConfig(): Promise<SiteConfig> {
  if (!isSupabaseConfigured) {
    return loadCachedSiteConfig();
  }

  const { data, error } = await db
    .from('app_settings')
    .select('value')
    .eq('key', SITE_CONFIG_KEY)
    .maybeSingle();

  if (error) {
    console.warn('[settingsService] Could not fetch app_settings:', error.message);
    return loadCachedSiteConfig();
  }

  if (!data?.value) {
    return DEFAULT_SITE_CONFIG;
  }

  const normalized = normalizeSiteConfig(data.value);
  cacheSiteConfig(normalized);
  return normalized;
}

export async function saveSiteConfig(
  config: SiteConfig,
  actorId: string | null
): Promise<SiteConfig> {
  const normalized = normalizeSiteConfig(config);

  if (!isSupabaseConfigured) {
    cacheSiteConfig(normalized);
    return normalized;
  }

  const { error } = await db.from('app_settings').upsert(
    {
      key: SITE_CONFIG_KEY,
      value: normalized as unknown as Record<string, unknown>,
      updated_by: actorId,
    },
    { onConflict: 'key' }
  );

  if (error) {
    throw new Error(error.message);
  }

  cacheSiteConfig(normalized);
  return normalized;
}

export async function resetSiteConfig(actorId: string | null): Promise<SiteConfig> {
  return saveSiteConfig(DEFAULT_SITE_CONFIG, actorId);
}
