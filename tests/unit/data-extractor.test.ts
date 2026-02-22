// ============================================================================
// Tests: Analytics Data Extractor
// ============================================================================

import { describe, it, expect } from 'vitest';
import {
  buildHistogram,
  percentile,
  calcPercentiles,
  extractWIPTimeSeries,
  extractThroughputTimeSeries,
  extractCumulativeCompleted,
  extractNodeComparison,
  identifyBottlenecks,
  buildUtilHeatmap,
  extractQueueLengthSeries,
  extractResourceUtilSeries,
} from '$lib/analytics/data-extractor';
import type { Snapshot } from '$lib/types';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeSnapshot(interval: number, overrides: Partial<Snapshot> = {}): Snapshot {
  return {
    interval,
    time: interval * 3600,
    metrics: {
      entitiesCreated: interval * 2,
      entitiesCompleted: Math.max(0, interval - 5),
      entitiesInProcess: 10 + interval,
      avgLeadTime: 5000,
      avgCycleTime: 5000,
      avgProcessingTime: 3000,
      avgWaitTime: 2000,
      flowEfficiency: 0.6,
      throughput: 0.5 + interval * 0.1,
    },
    nodes: [
      {
        id: 'node-a',
        name: 'Station A',
        type: 'atomic',
        inputQueueLength: interval % 5,
        processorUtilization: 0.3 + interval * 0.05,
        entitiesInProcess: 2,
        metrics: {
          avgInputQueueLength: interval % 3,
          maxInputQueueLength: interval,
          throughput: 0.4,
          avgWaitTime: 1200,
        },
      },
      {
        id: 'node-b',
        name: 'Station B',
        type: 'atomic',
        inputQueueLength: interval % 3,
        processorUtilization: 0.7 + interval * 0.02,
        entitiesInProcess: 3,
        metrics: {
          avgInputQueueLength: interval % 2 + 1,
          maxInputQueueLength: interval + 2,
          throughput: 0.6,
          avgWaitTime: 2400,
        },
      },
    ] as any[],
    resources: [
      {
        id: 'res-1',
        name: 'Team Alpha',
        utilization: 0.5 + interval * 0.03,
        metrics: {
          avgUtilization: 0.55,
          peakUtilization: 0.85,
        },
      },
    ] as any[],
    entities: [],
    ...overrides,
  } as Snapshot;
}

function makeSnapshots(count: number): Snapshot[] {
  return Array.from({ length: count }, (_, i) => makeSnapshot(i + 1));
}

// ---------------------------------------------------------------------------
// Histogram
// ---------------------------------------------------------------------------

describe('buildHistogram', () => {
  it('returns empty array for empty input', () => {
    expect(buildHistogram([])).toEqual([]);
  });

  it('creates correct number of bins', () => {
    const values = Array.from({ length: 100 }, (_, i) => i);
    const bins = buildHistogram(values, 10);
    expect(bins).toHaveLength(10);
  });

  it('all values accounted for', () => {
    const values = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    const bins = buildHistogram(values, 5);
    const total = bins.reduce((sum, b) => sum + b.count, 0);
    expect(total).toBe(10);
  });

  it('handles single value', () => {
    const bins = buildHistogram([42], 5);
    expect(bins).toHaveLength(1);
    expect(bins[0].count).toBe(1);
  });

  it('handles identical values', () => {
    const bins = buildHistogram([7, 7, 7, 7], 5);
    expect(bins).toHaveLength(1);
    expect(bins[0].count).toBe(4);
  });

  it('bins have correct range', () => {
    const bins = buildHistogram([0, 50, 100], 2);
    expect(bins[0].min).toBe(0);
    expect(bins[1].max).toBe(100);
  });
});

// ---------------------------------------------------------------------------
// Percentiles
// ---------------------------------------------------------------------------

describe('percentile', () => {
  it('returns correct P50 (median)', () => {
    const sorted = [1, 2, 3, 4, 5];
    expect(percentile(sorted, 50)).toBe(3);
  });

  it('handles single element', () => {
    expect(percentile([42], 50)).toBe(42);
    expect(percentile([42], 99)).toBe(42);
  });

  it('returns 0 for empty array', () => {
    expect(percentile([], 50)).toBe(0);
  });

  it('interpolates correctly', () => {
    const sorted = [10, 20, 30, 40];
    const p25 = percentile(sorted, 25);
    expect(p25).toBeCloseTo(15, 0);
  });
});

describe('calcPercentiles', () => {
  it('returns empty for empty input', () => {
    expect(calcPercentiles([])).toEqual({});
  });

  it('returns all requested percentiles', () => {
    const values = Array.from({ length: 100 }, (_, i) => i + 1);
    const result = calcPercentiles(values, [50, 90, 95]);
    expect(result).toHaveProperty('P50');
    expect(result).toHaveProperty('P90');
    expect(result).toHaveProperty('P95');
  });

  it('P50 is correct for known distribution', () => {
    const values = Array.from({ length: 101 }, (_, i) => i); // 0..100
    const result = calcPercentiles(values, [50]);
    expect(result.P50).toBe(50);
  });
});

// ---------------------------------------------------------------------------
// Time-series extractors
// ---------------------------------------------------------------------------

describe('extractWIPTimeSeries', () => {
  it('returns empty for no snapshots', () => {
    expect(extractWIPTimeSeries([])).toEqual([]);
  });

  it('extracts correct values', () => {
    const snaps = makeSnapshots(3);
    const result = extractWIPTimeSeries(snaps);
    expect(result).toHaveLength(3);
    expect(result[0].interval).toBe(1);
    expect(result[0].value).toBe(11); // 10 + interval(1)
  });
});

describe('extractThroughputTimeSeries', () => {
  it('extracts throughput', () => {
    const snaps = makeSnapshots(5);
    const result = extractThroughputTimeSeries(snaps);
    expect(result).toHaveLength(5);
    expect(result[0].value).toBeCloseTo(0.6, 1); // 0.5 + 1*0.1
  });
});

describe('extractCumulativeCompleted', () => {
  it('extracts cumulative completed', () => {
    const snaps = makeSnapshots(10);
    const result = extractCumulativeCompleted(snaps);
    expect(result).toHaveLength(10);
    // interval 6: max(0, 6-5) = 1
    expect(result[5].value).toBe(1);
  });
});

// ---------------------------------------------------------------------------
// Multi-series extractors
// ---------------------------------------------------------------------------

describe('extractQueueLengthSeries', () => {
  it('returns series for each atomic node', () => {
    const snaps = makeSnapshots(5);
    const { labels, series } = extractQueueLengthSeries(snaps);
    expect(labels).toHaveLength(5);
    expect(series).toHaveLength(2); // node-a and node-b
    expect(series[0].name).toBe('Station A');
  });

  it('handles empty snapshots', () => {
    const { labels, series } = extractQueueLengthSeries([]);
    expect(labels).toEqual([]);
    expect(series).toEqual([]);
  });
});

describe('extractResourceUtilSeries', () => {
  it('returns percentage values', () => {
    const snaps = makeSnapshots(3);
    const { series } = extractResourceUtilSeries(snaps);
    expect(series).toHaveLength(1);
    // Values should be 0-100 range
    expect(series[0].data[0]).toBeGreaterThan(0);
    expect(series[0].data[0]).toBeLessThanOrEqual(100);
  });
});

// ---------------------------------------------------------------------------
// Node comparison & bottlenecks
// ---------------------------------------------------------------------------

describe('extractNodeComparison', () => {
  it('returns rows for atomic nodes', () => {
    const snap = makeSnapshot(10);
    const rows = extractNodeComparison(snap);
    expect(rows).toHaveLength(2);
    expect(rows[0].name).toBe('Station A');
  });

  it('returns empty for null snapshot', () => {
    expect(extractNodeComparison(null as any)).toEqual([]);
  });
});

describe('identifyBottlenecks', () => {
  it('returns nodes above threshold', () => {
    // At interval 10: node-a util = (0.3 + 10*0.05)*100 = 80%
    //                  node-b util = (0.7 + 10*0.02)*100 = 90%
    const snap = makeSnapshot(10);
    const bottlenecks = identifyBottlenecks(snap, 80);
    expect(bottlenecks.length).toBeGreaterThanOrEqual(1);
    // Sorted by utilization desc
    expect(bottlenecks[0].avgUtilization).toBeGreaterThanOrEqual(80);
  });

  it('returns empty when no bottlenecks', () => {
    const snap = makeSnapshot(1);
    const bottlenecks = identifyBottlenecks(snap, 99);
    expect(bottlenecks).toHaveLength(0);
  });
});

// ---------------------------------------------------------------------------
// Heatmap
// ---------------------------------------------------------------------------

describe('buildUtilHeatmap', () => {
  it('returns correct dimensions', () => {
    const snaps = makeSnapshots(10);
    const { xLabels, yLabels, data } = buildUtilHeatmap(snaps, 1);
    expect(xLabels).toHaveLength(10);
    expect(yLabels).toHaveLength(2); // 2 atomic nodes
    expect(data).toHaveLength(20); // 10 × 2
  });

  it('respects resolution parameter', () => {
    const snaps = makeSnapshots(20);
    const { xLabels } = buildUtilHeatmap(snaps, 5);
    expect(xLabels).toHaveLength(4); // 20/5
  });

  it('handles empty input', () => {
    const { xLabels, yLabels, data } = buildUtilHeatmap([]);
    expect(xLabels).toEqual([]);
    expect(yLabels).toEqual([]);
    expect(data).toEqual([]);
  });
});
