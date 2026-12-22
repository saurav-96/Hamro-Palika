import { describe, expect, it } from 'vitest';
import { en, ne } from '../i18n';

function collectLeafKeys(obj: Record<string, unknown>, prefix = ''): string[] {
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const fullKey = prefix ? `${prefix}.${k}` : k;
    if (v !== null && typeof v === 'object' && !Array.isArray(v)) {
      keys.push(...collectLeafKeys(v as Record<string, unknown>, fullKey));
    } else {
      keys.push(fullKey);
    }
  }
  return keys.sort();
}

function getValueByPath(obj: Record<string, unknown>, path: string): unknown {
  return path.split('.').reduce<unknown>((acc, part) => {
    if (acc && typeof acc === 'object') {
      return (acc as Record<string, unknown>)[part];
    }
    return undefined;
  }, obj);
}

describe('i18n translations (ne & en)', () => {
  it('has identical translation key sets in Nepali and English', () => {
    const neKeys = collectLeafKeys(ne as unknown as Record<string, unknown>);
    const enKeys = collectLeafKeys(en as unknown as Record<string, unknown>);
    expect(neKeys).toEqual(enKeys);
    expect(neKeys.length).toBeGreaterThan(50);
  });

  it('has non-empty string values for all translation keys', () => {
    const keys = collectLeafKeys(en as unknown as Record<string, unknown>);
    for (const key of keys) {
      const neVal = getValueByPath(ne as unknown as Record<string, unknown>, key);
      const enVal = getValueByPath(en as unknown as Record<string, unknown>, key);
      expect(typeof neVal, `ne.${key} should be string`).toBe('string');
      expect(typeof enVal, `en.${key} should be string`).toBe('string');
      expect((neVal as string).trim().length, `ne.${key} should not be empty`).toBeGreaterThan(0);
      expect((enVal as string).trim().length, `en.${key} should not be empty`).toBeGreaterThan(0);
    }
  });

  it('contains expected app branding in both languages', () => {
    expect(ne.app.name).toBe('हाम्रो पालिका');
    expect(en.app.name).toBe('Hamro Palika');
  });
});
