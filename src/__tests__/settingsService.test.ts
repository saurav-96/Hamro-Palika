import { describe, expect, it } from 'vitest';
import { en } from '../i18n/en';
import { getWardOptions } from '../types/database';
import { mergeTranslations, normalizeSiteConfig } from '../services/settingsService';

describe('settingsService & Super Admin customization', () => {
  it('merges Super Admin overrides for app name, menu items, and section titles', () => {
    const merged = mergeTranslations(en, {
      app: { name: 'Custom Palika' },
      nav: { home: 'Start', complaints: 'Issues' },
      citizenHome: { recentActivity: 'Latest Updates' },
    });

    expect(merged.app.name).toBe('Custom Palika');
    expect(merged.app.tagline).toBe(en.app.tagline);
    expect(merged.nav.home).toBe('Start');
    expect(merged.nav.complaints).toBe('Issues');
    expect(merged.nav.profile).toBe(en.nav.profile);
    expect(merged.citizenHome.recentActivity).toBe('Latest Updates');
  });

  it('normalizes wardCount safely between 1 and 35 and generates numbered-only wards', () => {
    expect(normalizeSiteConfig({ wardCount: 12 }).wardCount).toBe(12);
    expect(normalizeSiteConfig({ wardCount: 99 }).wardCount).toBe(19);
    const wards = getWardOptions(12);
    expect(wards).toHaveLength(12);
    expect(wards[0].labelEn).toBe('Ward No. 1');
    expect(wards[11].labelEn).toBe('Ward No. 12');
    expect(wards[0].areaEn).toBe('');
  });
});
