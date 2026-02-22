// ============================================================================
// Analytics Data Extractor – Derive chart-ready time-series from Snapshots
// ============================================================================

import type { Snapshot, NodeSnapshot, ResourceSnapshot, SimulationMetrics } from '$lib/types';

// ---------------------------------------------------------------------------
// Output types for charts
// ---------------------------------------------------------------------------

interface TimeSeriesPoint {
  interval: number;
  value: number;
}

interface MultiSeriesPoint {
  interval: number;
  [seriesName: string]: number;
}

interface HistogramBin {
  min: number;
  max: number;
  count: number;
  label: string;
}

interface NodeComparisonRow {
  id: string;
  name: string;
  avgQueueLength: number;
  maxQueueLength: number;
  avgUtilization: number;
  throughput: number;
  avgWaitTime: number;
}

interface ResourceUtilRow {
  id: string;
  name: string;
  avgUtilization: number;
  peakUtilization: number;
}

// ---------------------------------------------------------------------------
// Time-series extractors
// ---------------------------------------------------------------------------

/** Extract WIP (entities in process) over time */
export function extractWIPTimeSeries(snapshots: Snapshot[]): TimeSeriesPoint[] {
  return snapshots.map((s) => ({
    interval: s.interval,
    value: s.metrics?.entitiesInProcess ?? 0,
  }));
}

/** Extract throughput over time */
export function extractThroughputTimeSeries(snapshots: Snapshot[]): TimeSeriesPoint[] {
  return snapshots.map((s) => ({
    interval: s.interval,
    value: s.metrics?.throughput ?? 0,
  }));
}

/** Extract cumulative completed entities */
export function extractCumulativeCompleted(snapshots: Snapshot[]): TimeSeriesPoint[] {
  return snapshots.map((s) => ({
    interval: s.interval,
    value: s.metrics?.entitiesCompleted ?? 0,
  }));
}

/** Extract queue lengths per node over time */
export function extractQueueLengthSeries(
  snapshots: Snapshot[],
  nodeIds?: string[]
): { labels: number[]; series: { name: string; data: number[] }[] } {
  if (snapshots.length === 0) return { labels: [], series: [] };

  const labels = snapshots.map((s) => s.interval);

  // Discover all nodes from first snapshot
  const allNodes = snapshots[0]?.nodes ?? [];
  const filtered = nodeIds
    ? allNodes.filter((n) => nodeIds.includes(n.id))
    : allNodes.filter((n) => n.type !== 'entry' && n.type !== 'exit');

  const series = filtered.map((node) => ({
    name: node.name || node.id,
    data: snapshots.map((s) => {
      const ns = s.nodes?.find((n) => n.id === node.id);
      return ns?.inputQueueLength ?? 0;
    }),
  }));

  return { labels, series };
}

/** Extract resource utilization per resource over time */
export function extractResourceUtilSeries(
  snapshots: Snapshot[]
): { labels: number[]; series: { name: string; data: number[] }[] } {
  if (snapshots.length === 0) return { labels: [], series: [] };

  const labels = snapshots.map((s) => s.interval);
  const allResources = snapshots[0]?.resources ?? [];

  const series = allResources.map((res) => ({
    name: res.name || res.id,
    data: snapshots.map((s) => {
      const rs = s.resources?.find((r) => r.id === res.id);
      return (rs?.utilization ?? 0) * 100; // Convert to percentage
    }),
  }));

  return { labels, series };
}

/** Extract node utilization per node over time */
export function extractNodeUtilSeries(
  snapshots: Snapshot[]
): { labels: number[]; series: { name: string; data: number[] }[] } {
  if (snapshots.length === 0) return { labels: [], series: [] };

  const labels = snapshots.map((s) => s.interval);
  const atomicNodes = (snapshots[0]?.nodes ?? []).filter(
    (n) => n.type === 'atomic' || n.processorUtilization !== undefined
  );

  const series = atomicNodes.map((node) => ({
    name: node.name || node.id,
    data: snapshots.map((s) => {
      const ns = s.nodes?.find((n) => n.id === node.id);
      return (ns?.processorUtilization ?? 0) * 100;
    }),
  }));

  return { labels, series };
}

// ---------------------------------------------------------------------------
// Histogram builders
// ---------------------------------------------------------------------------

/** Build histogram bins from an array of values */
export function buildHistogram(
  values: number[],
  binCount = 15
): HistogramBin[] {
  if (values.length === 0) return [];

  const min = Math.min(...values);
  const max = Math.max(...values);
  if (min === max) {
    return [{ min, max: max + 1, count: values.length, label: `${min.toFixed(1)}` }];
  }

  const binWidth = (max - min) / binCount;
  const bins: HistogramBin[] = Array.from({ length: binCount }, (_, i) => ({
    min: min + i * binWidth,
    max: min + (i + 1) * binWidth,
    count: 0,
    label: `${(min + i * binWidth).toFixed(1)}–${(min + (i + 1) * binWidth).toFixed(1)}`,
  }));

  for (const v of values) {
    const idx = Math.min(Math.floor((v - min) / binWidth), binCount - 1);
    bins[idx].count++;
  }

  return bins;
}

/** Calculate percentile from sorted values */
export function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = (p / 100) * (sorted.length - 1);
  const lower = Math.floor(idx);
  const upper = Math.ceil(idx);
  if (lower === upper) return sorted[lower];
  return sorted[lower] + (sorted[upper] - sorted[lower]) * (idx - lower);
}

/** Calculate percentiles for lead time / cycle time distributions */
export function calcPercentiles(
  values: number[],
  ps: number[] = [50, 75, 90, 95, 99]
): Record<string, number> {
  if (values.length === 0) return {};
  const sorted = [...values].sort((a, b) => a - b);
  const result: Record<string, number> = {};
  for (const p of ps) {
    result[`P${p}`] = percentile(sorted, p);
  }
  return result;
}

// ---------------------------------------------------------------------------
// Aggregate summaries
// ---------------------------------------------------------------------------

/** Get per-node comparison data from final snapshot */
export function extractNodeComparison(snapshot: Snapshot): NodeComparisonRow[] {
  if (!snapshot?.nodes) return [];

  return snapshot.nodes
    .filter((n) => n.type === 'atomic' || n.metrics)
    .map((n) => ({
      id: n.id,
      name: n.name || n.id,
      avgQueueLength: n.metrics?.avgInputQueueLength ?? 0,
      maxQueueLength: n.metrics?.maxInputQueueLength ?? 0,
      avgUtilization: (n.processorUtilization ?? 0) * 100,
      throughput: n.metrics?.throughput ?? 0,
      avgWaitTime: n.metrics?.avgWaitTime ?? 0,
    }));
}

/** Get per-resource utilization data from final snapshot */
export function extractResourceComparison(snapshot: Snapshot): ResourceUtilRow[] {
  if (!snapshot?.resources) return [];

  return snapshot.resources.map((r) => ({
    id: r.id,
    name: r.name || r.id,
    avgUtilization: (r.metrics?.avgUtilization ?? 0) * 100,
    peakUtilization: (r.metrics?.peakUtilization ?? 0) * 100,
  }));
}

/** Identify bottleneck nodes (highest utilization + queue) */
export function identifyBottlenecks(
  snapshot: Snapshot,
  threshold = 80
): NodeComparisonRow[] {
  const rows = extractNodeComparison(snapshot);
  return rows
    .filter((r) => r.avgUtilization >= threshold)
    .sort((a, b) => b.avgUtilization - a.avgUtilization);
}

// ---------------------------------------------------------------------------
// Heatmap data
// ---------------------------------------------------------------------------

interface HeatmapCell {
  x: number;  // time interval index
  y: number;  // node index
  value: number;
}

/** Build utilization heatmap: nodes × time */
export function buildUtilHeatmap(
  snapshots: Snapshot[],
  resolution = 1
): {
  xLabels: string[];
  yLabels: string[];
  data: HeatmapCell[];
} {
  if (snapshots.length === 0) return { xLabels: [], yLabels: [], data: [] };

  // Aggregate by resolution
  const aggregated: Snapshot[] = [];
  for (let i = 0; i < snapshots.length; i += resolution) {
    aggregated.push(snapshots[i]);
  }

  const atomicNodes = (snapshots[0]?.nodes ?? []).filter(
    (n) => n.type === 'atomic' || n.processorUtilization !== undefined
  );

  const xLabels = aggregated.map((s) => `${s.interval}`);
  const yLabels = atomicNodes.map((n) => n.name || n.id);
  const data: HeatmapCell[] = [];

  aggregated.forEach((snap, xi) => {
    atomicNodes.forEach((node, yi) => {
      const ns = snap.nodes?.find((n) => n.id === node.id);
      data.push({
        x: xi,
        y: yi,
        value: Math.round((ns?.processorUtilization ?? 0) * 100),
      });
    });
  });

  return { xLabels, yLabels, data };
}

// ─── Cumulative Flow Diagram (CFD) ──────────────────────────────────────

interface CFDSeries {
  name: string;
  data: number[];
}

/**
 * Build Cumulative Flow Diagram data.
 * Each series represents entities at or past a stage over time.
 * This creates the classic stacked "arrival / in-progress / completed" view.
 */
export function extractCFDSeries(
  snapshots: Snapshot[]
): { labels: number[]; series: CFDSeries[] } {
  if (snapshots.length === 0) return { labels: [], series: [] };

  const labels = snapshots.map((s) => s.interval);

  // Track: Created, In Queue, In Process, Completed
  const created: number[] = [];
  const inQueue: number[] = [];
  const inProcess: number[] = [];
  const completed: number[] = [];

  for (const snap of snapshots) {
    const m = snap.metrics;
    created.push(m?.entitiesCreated ?? 0);
    completed.push(m?.entitiesCompleted ?? 0);
    inProcess.push(m?.entitiesInProcess ?? 0);

    // Total in queues = created - inProcess - completed
    const totalQueue = Math.max(0, (m?.entitiesCreated ?? 0) - (m?.entitiesInProcess ?? 0) - (m?.entitiesCompleted ?? 0));
    inQueue.push(totalQueue);
  }

  return {
    labels,
    series: [
      { name: 'Abgeschlossen', data: completed },
      { name: 'In Bearbeitung', data: inProcess },
      { name: 'In Warteschlange', data: inQueue },
    ],
  };
}

// ─── WIP per Stage over time ────────────────────────────────────────────

/**
 * Extract WIP (entities in process) per atomic stage over time.
 */
export function extractWIPPerStageSeries(
  snapshots: Snapshot[]
): { labels: number[]; series: { name: string; data: number[] }[] } {
  if (snapshots.length === 0) return { labels: [], series: [] };

  const labels = snapshots.map((s) => s.interval);
  const firstSnap = snapshots[0];
  const atomicNodes = (firstSnap.nodes ?? []).filter(
    (n) => n.type === 'atomic' || n.type === 'composite'
  );

  const series = atomicNodes.map((node) => ({
    name: node.name || node.id,
    data: snapshots.map((s) => {
      const ns = s.nodes?.find((n) => n.id === node.id);
      return (ns?.entitiesInProcess ?? 0) + (ns?.inputQueueLength ?? 0);
    }),
  }));

  return { labels, series };
}

// ─── Flow Efficiency over time ──────────────────────────────────────────

/**
 * Extract flow efficiency trend over time.
 */
export function extractFlowEfficiencyTimeSeries(snapshots: Snapshot[]): TimeSeriesPoint[] {
  return snapshots.map((s) => ({
    interval: s.interval,
    value: (s.metrics?.flowEfficiency ?? 0) * 100,
  }));
}
