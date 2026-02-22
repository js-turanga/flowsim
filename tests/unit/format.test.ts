// ============================================================================
// Tests: Format Utilities
// ============================================================================

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  formatDate,
  formatRelative,
  formatSeconds,
  efficiencyGrade,
  formatPercent,
} from '$lib/utils/format';

// ---------------------------------------------------------------------------
// formatDate
// ---------------------------------------------------------------------------

describe('formatDate', () => {
  it('returns a German locale formatted date with year', () => {
    // 2025-06-15 14:30 UTC
    const ts = new Date('2025-06-15T14:30:00Z').getTime();
    const result = formatDate(ts);
    // German locale: dd.mm.yy, HH:MM (exact format depends on locale impl)
    expect(result).toMatch(/\d{2}\.\d{2}\.\d{2}/); // date part
    expect(result).toMatch(/\d{2}:\d{2}/);          // time part
  });

  it('omits year when includeYear is false', () => {
    const ts = new Date('2025-06-15T14:30:00Z').getTime();
    const withYear = formatDate(ts, true);
    const withoutYear = formatDate(ts, false);
    // Without year should be shorter or different
    expect(withoutYear.length).toBeLessThanOrEqual(withYear.length);
  });

  it('handles epoch 0', () => {
    const result = formatDate(0);
    expect(typeof result).toBe('string');
    expect(result.length).toBeGreaterThan(0);
  });

  it('handles future dates', () => {
    const ts = new Date('2030-12-31T23:59:00Z').getTime();
    const result = formatDate(ts);
    expect(result).toMatch(/31\.12/);
  });
});

// ---------------------------------------------------------------------------
// formatRelative
// ---------------------------------------------------------------------------

describe('formatRelative', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns "gerade eben" for timestamps < 1 min ago', () => {
    const now = Date.now();
    vi.setSystemTime(now);
    expect(formatRelative(now - 30_000)).toBe('gerade eben');
    expect(formatRelative(now)).toBe('gerade eben');
  });

  it('returns minutes for 1-59 min ago', () => {
    const now = Date.now();
    vi.setSystemTime(now);
    expect(formatRelative(now - 5 * 60_000)).toBe('vor 5 Min');
    expect(formatRelative(now - 59 * 60_000)).toBe('vor 59 Min');
  });

  it('returns hours for 1-23 hours ago', () => {
    const now = Date.now();
    vi.setSystemTime(now);
    expect(formatRelative(now - 2 * 3600_000)).toBe('vor 2 Std');
    expect(formatRelative(now - 23 * 3600_000)).toBe('vor 23 Std');
  });

  it('returns singular day for exactly 1 day ago', () => {
    const now = Date.now();
    vi.setSystemTime(now);
    expect(formatRelative(now - 24 * 3600_000)).toBe('vor 1 Tag');
  });

  it('returns plural days for > 1 day ago', () => {
    const now = Date.now();
    vi.setSystemTime(now);
    expect(formatRelative(now - 3 * 24 * 3600_000)).toBe('vor 3 Tagen');
    expect(formatRelative(now - 30 * 24 * 3600_000)).toBe('vor 30 Tagen');
  });

  it('handles 1 min boundary', () => {
    const now = Date.now();
    vi.setSystemTime(now);
    expect(formatRelative(now - 60_000)).toBe('vor 1 Min');
  });

  it('handles 1 hour boundary', () => {
    const now = Date.now();
    vi.setSystemTime(now);
    expect(formatRelative(now - 3600_000)).toBe('vor 1 Std');
  });
});

// ---------------------------------------------------------------------------
// formatSeconds
// ---------------------------------------------------------------------------

describe('formatSeconds', () => {
  it('formats sub-60 as seconds', () => {
    expect(formatSeconds(0)).toBe('0s');
    expect(formatSeconds(30)).toBe('30s');
    expect(formatSeconds(59)).toBe('59s');
  });

  it('formats 60-3599 as minutes', () => {
    expect(formatSeconds(60)).toBe('1.0 Min');
    expect(formatSeconds(90)).toBe('1.5 Min');
    expect(formatSeconds(3599)).toBe('60.0 Min');
  });

  it('formats 3600-86399 as hours', () => {
    expect(formatSeconds(3600)).toBe('1.0 Std');
    expect(formatSeconds(7200)).toBe('2.0 Std');
    expect(formatSeconds(5400)).toBe('1.5 Std');
  });

  it('formats >= 86400 as days', () => {
    expect(formatSeconds(86400)).toBe('1.0 Tage');
    expect(formatSeconds(172800)).toBe('2.0 Tage');
    expect(formatSeconds(129600)).toBe('1.5 Tage');
  });

  it('handles fractional seconds', () => {
    expect(formatSeconds(0.5)).toBe('1s'); // toFixed(0) rounds up
    expect(formatSeconds(45.3)).toBe('45s');
  });
});

// ---------------------------------------------------------------------------
// efficiencyGrade
// ---------------------------------------------------------------------------

describe('efficiencyGrade', () => {
  it('returns Exzellent for >= 80%', () => {
    expect(efficiencyGrade(80)).toEqual({ label: 'Exzellent', color: 'var(--emerald-400)' });
    expect(efficiencyGrade(100)).toEqual({ label: 'Exzellent', color: 'var(--emerald-400)' });
    expect(efficiencyGrade(95)).toEqual({ label: 'Exzellent', color: 'var(--emerald-400)' });
  });

  it('returns Gut for 60-79%', () => {
    expect(efficiencyGrade(60)).toEqual({ label: 'Gut', color: 'var(--emerald-500)' });
    expect(efficiencyGrade(79)).toEqual({ label: 'Gut', color: 'var(--emerald-500)' });
  });

  it('returns Mittel for 40-59%', () => {
    expect(efficiencyGrade(40)).toEqual({ label: 'Mittel', color: 'var(--amber-400)' });
    expect(efficiencyGrade(59)).toEqual({ label: 'Mittel', color: 'var(--amber-400)' });
  });

  it('returns Schlecht for 20-39%', () => {
    expect(efficiencyGrade(20)).toEqual({ label: 'Schlecht', color: 'var(--red-400)' });
    expect(efficiencyGrade(39)).toEqual({ label: 'Schlecht', color: 'var(--red-400)' });
  });

  it('returns Kritisch for < 20%', () => {
    expect(efficiencyGrade(0)).toEqual({ label: 'Kritisch', color: 'var(--red-500)' });
    expect(efficiencyGrade(19)).toEqual({ label: 'Kritisch', color: 'var(--red-500)' });
    expect(efficiencyGrade(10)).toEqual({ label: 'Kritisch', color: 'var(--red-500)' });
  });

  it('handles exact boundary values', () => {
    expect(efficiencyGrade(80).label).toBe('Exzellent');
    expect(efficiencyGrade(60).label).toBe('Gut');
    expect(efficiencyGrade(40).label).toBe('Mittel');
    expect(efficiencyGrade(20).label).toBe('Schlecht');
    expect(efficiencyGrade(19.9).label).toBe('Kritisch');
  });
});

// ---------------------------------------------------------------------------
// formatPercent
// ---------------------------------------------------------------------------

describe('formatPercent', () => {
  it('formats with default 1 decimal', () => {
    expect(formatPercent(42.567)).toBe('42.6%');
    expect(formatPercent(100)).toBe('100.0%');
    expect(formatPercent(0)).toBe('0.0%');
  });

  it('formats with custom decimals', () => {
    expect(formatPercent(42.567, 0)).toBe('43%');
    expect(formatPercent(42.567, 2)).toBe('42.57%');
    expect(formatPercent(42.567, 3)).toBe('42.567%');
  });

  it('handles negative values', () => {
    expect(formatPercent(-5.5)).toBe('-5.5%');
  });

  it('handles very large values', () => {
    expect(formatPercent(9999.99)).toBe('10000.0%');
  });
});
