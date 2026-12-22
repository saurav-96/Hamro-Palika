import { describe, expect, it } from 'vitest';
import {
  COMPLAINT_CATEGORIES,
  COMPLAINT_STATUSES,
  DEFAULT_WARDS,
  getCategoryMeta,
  getStatusMeta,
  getWardOptions,
  toNepaliDigits,
  type ComplaintCategory,
  type ComplaintStatus,
} from '../types/database';

describe('databaseTypes & Hamro Palika metadata', () => {
  it('defines numbered-only wards with no place names across 1..35', () => {
    expect(DEFAULT_WARDS).toHaveLength(19);
    expect(DEFAULT_WARDS[0].wardNumber).toBe(1);
    expect(DEFAULT_WARDS[0].labelEn).toBe('Ward No. 1');
    expect(DEFAULT_WARDS[0].labelNe).toBe('वडा नं. १');
    expect(DEFAULT_WARDS[18].wardNumber).toBe(19);
    expect(DEFAULT_WARDS[18].labelEn).toBe('Ward No. 19');
    expect(DEFAULT_WARDS[18].labelNe).toBe('वडा नं. १९');

    for (const ward of DEFAULT_WARDS) {
      expect(ward.areaEn).toBe('');
      expect(ward.areaNe).toBe('');
    }

    const maxWards = getWardOptions(35);
    expect(maxWards).toHaveLength(35);
    expect(maxWards[34].labelEn).toBe('Ward No. 35');
    expect(maxWards[34].labelNe).toBe('वडा नं. ३५');
  });

  it('converts Western digits to Nepali Devanagari digits', () => {
    expect(toNepaliDigits(0)).toBe('०');
    expect(toNepaliDigits(19)).toBe('१९');
    expect(toNepaliDigits('2026-05-12')).toBe('२०२६-०५-१२');
    expect(toNepaliDigits('Ward No. 10')).toBe('Ward No. १०');
  });

  it('defines all 11 complaint categories and resolves metadata', () => {
    expect(COMPLAINT_CATEGORIES).toHaveLength(11);
    for (const cat of COMPLAINT_CATEGORIES) {
      const meta = getCategoryMeta(cat.id);
      expect(meta.id).toBe(cat.id);
      expect(meta.labelEn.length).toBeGreaterThan(0);
      expect(meta.labelNe.length).toBeGreaterThan(0);
      expect(meta.icon.length).toBeGreaterThan(0);
    }

    const fallback = getCategoryMeta('unknown' as ComplaintCategory);
    expect(fallback.id).toBe('other');
  });

  it('defines all 5 complaint statuses and resolves metadata', () => {
    expect(COMPLAINT_STATUSES).toHaveLength(5);
    const expectedIds: ComplaintStatus[] = [
      'pending',
      'reviewing',
      'in_progress',
      'resolved',
      'rejected',
    ];
    expect(COMPLAINT_STATUSES.map((s) => s.id)).toEqual(expectedIds);

    for (const status of COMPLAINT_STATUSES) {
      const meta = getStatusMeta(status.id);
      expect(meta.id).toBe(status.id);
      expect(meta.labelEn.length).toBeGreaterThan(0);
      expect(meta.labelNe.length).toBeGreaterThan(0);
    }

    const fallback = getStatusMeta('invalid' as ComplaintStatus);
    expect(fallback.id).toBe('pending');
  });
});
