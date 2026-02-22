// ============================================================================
// Tests: Chart Colors – Analytics Color System
// ============================================================================

import { describe, it, expect } from 'vitest';
import {
  SERIES_COLORS,
  SERIES_COLORS_EXT,
  UTILIZATION_GRADIENT,
  utilizationColor,
  BOTTLENECK_COLORS,
  PERCENTILE_COLORS,
  ENTITY_TYPE_COLORS,
  entityColor,
  REWORK_COLOR,
  chartBackground,
  chartTextColor,
} from '$lib/analytics/chart-colors';

// ---------------------------------------------------------------------------
// Constants: SERIES_COLORS
// ---------------------------------------------------------------------------

describe('SERIES_COLORS', () => {
  it('has exactly 6 primary colors', () => {
    expect(SERIES_COLORS).toHaveLength(6);
  });

  it('all values are valid hex colors', () => {
    SERIES_COLORS.forEach(c => {
      expect(c).toMatch(/^#[0-9a-fA-F]{6}$/);
    });
  });

  it('all colors are unique', () => {
    const unique = new Set(SERIES_COLORS);
    expect(unique.size).toBe(SERIES_COLORS.length);
  });
});

describe('SERIES_COLORS_EXT', () => {
  it('has exactly 6 secondary colors', () => {
    expect(SERIES_COLORS_EXT).toHaveLength(6);
  });

  it('all values are valid hex colors', () => {
    SERIES_COLORS_EXT.forEach(c => {
      expect(c).toMatch(/^#[0-9a-fA-F]{6}$/);
    });
  });

  it('does not overlap with primary colors', () => {
    const primary = new Set(SERIES_COLORS);
    SERIES_COLORS_EXT.forEach(c => {
      expect(primary.has(c as any)).toBe(false);
    });
  });
});

// ---------------------------------------------------------------------------
// utilizationColor
// ---------------------------------------------------------------------------

describe('utilizationColor', () => {
  it('returns red for >= 90%', () => {
    expect(utilizationColor(90)).toBe('#ef4444');
    expect(utilizationColor(100)).toBe('#ef4444');
    expect(utilizationColor(95)).toBe('#ef4444');
  });

  it('returns amber for 70-89%', () => {
    expect(utilizationColor(70)).toBe('#f59e0b');
    expect(utilizationColor(89)).toBe('#f59e0b');
    expect(utilizationColor(80)).toBe('#f59e0b');
  });

  it('returns green for < 70%', () => {
    expect(utilizationColor(0)).toBe('#10b981');
    expect(utilizationColor(50)).toBe('#10b981');
    expect(utilizationColor(69)).toBe('#10b981');
  });

  it('handles boundary values exactly', () => {
    expect(utilizationColor(89.9)).toBe('#f59e0b');
    expect(utilizationColor(90)).toBe('#ef4444');
    expect(utilizationColor(69.9)).toBe('#10b981');
    expect(utilizationColor(70)).toBe('#f59e0b');
  });
});

// ---------------------------------------------------------------------------
// entityColor
// ---------------------------------------------------------------------------

describe('entityColor', () => {
  it('returns correct color for known entity types', () => {
    expect(entityColor('Feature')).toBe('#3b82f6');
    expect(entityColor('Bug')).toBe('#ef4444');
    expect(entityColor('Task')).toBe('#8b5cf6');
    expect(entityColor('TechDebt')).toBe('#f59e0b');
    expect(entityColor('Auftrag')).toBe('#06b6d4');
    expect(entityColor('Artikel')).toBe('#10b981');
    expect(entityColor('Eilauftrag')).toBe('#dc2626');
  });

  it('returns fallback gray for unknown entity types', () => {
    expect(entityColor('Unknown')).toBe('#64748b');
    expect(entityColor('')).toBe('#64748b');
    expect(entityColor('CustomType')).toBe('#64748b');
  });

  it('is case-sensitive', () => {
    expect(entityColor('feature')).toBe('#64748b'); // lowercase → not found
    expect(entityColor('Feature')).toBe('#3b82f6'); // exact match
  });
});

// ---------------------------------------------------------------------------
// ENTITY_TYPE_COLORS
// ---------------------------------------------------------------------------

describe('ENTITY_TYPE_COLORS', () => {
  it('has 7 predefined entity types', () => {
    expect(Object.keys(ENTITY_TYPE_COLORS)).toHaveLength(7);
  });

  it('all values are valid hex colors', () => {
    Object.values(ENTITY_TYPE_COLORS).forEach(c => {
      expect(c).toMatch(/^#[0-9a-fA-F]{6}$/);
    });
  });
});

// ---------------------------------------------------------------------------
// PERCENTILE_COLORS
// ---------------------------------------------------------------------------

describe('PERCENTILE_COLORS', () => {
  it('has entries for P50, P75, P90, P95, P99', () => {
    expect(PERCENTILE_COLORS).toHaveProperty('P50');
    expect(PERCENTILE_COLORS).toHaveProperty('P75');
    expect(PERCENTILE_COLORS).toHaveProperty('P90');
    expect(PERCENTILE_COLORS).toHaveProperty('P95');
    expect(PERCENTILE_COLORS).toHaveProperty('P99');
  });

  it('all values are valid hex colors', () => {
    Object.values(PERCENTILE_COLORS).forEach(c => {
      expect(c).toMatch(/^#[0-9a-fA-F]{6}$/);
    });
  });
});

// ---------------------------------------------------------------------------
// Gradients
// ---------------------------------------------------------------------------

describe('UTILIZATION_GRADIENT', () => {
  it('has 4 gradient stops', () => {
    expect(UTILIZATION_GRADIENT).toHaveLength(4);
  });

  it('goes from light (green) to dark (red)', () => {
    // First color should be lighter (higher RGB values)
    // Last color should be darker (lower RGB values)
    expect(UTILIZATION_GRADIENT[0]).toBe('#d1fae5'); // Light green
    expect(UTILIZATION_GRADIENT[3]).toBe('#991b1b'); // Dark red
  });
});

describe('BOTTLENECK_COLORS', () => {
  it('has 4 gradient stops', () => {
    expect(BOTTLENECK_COLORS).toHaveLength(4);
  });
});

// ---------------------------------------------------------------------------
// Theme Helpers
// ---------------------------------------------------------------------------

describe('chartBackground', () => {
  it('returns dark color for dark mode', () => {
    const bg = chartBackground(true);
    expect(bg).toBe('#1a1d24');
  });

  it('returns white for light mode', () => {
    const bg = chartBackground(false);
    expect(bg).toBe('#ffffff');
  });
});

describe('chartTextColor', () => {
  it('returns lighter text for dark mode', () => {
    const color = chartTextColor(true);
    expect(color).toBe('#8b949e');
  });

  it('returns darker text for light mode', () => {
    const color = chartTextColor(false);
    expect(color).toBe('#888888');
  });
});

// ---------------------------------------------------------------------------
// REWORK_COLOR
// ---------------------------------------------------------------------------

describe('REWORK_COLOR', () => {
  it('is a valid hex color', () => {
    expect(REWORK_COLOR).toMatch(/^#[0-9a-fA-F]{6}$/);
  });

  it('is amber (warning) color', () => {
    expect(REWORK_COLOR).toBe('#f59e0b');
  });
});
