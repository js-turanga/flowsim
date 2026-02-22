/**
 * CSV Export utilities for simulation results.
 * Enables Process Engineers to analyze data in Excel.
 */

import type { EntityMetricData, SimulationResultsData } from '$stores/simulation';
import type { Snapshot } from '$lib/types';

// ─── Entity Metrics CSV ──────────────────────────────────────────────────

/**
 * Export entity-level metrics as CSV.
 * Columns: ID, Typ, Priorität, Wartezeit, Durchlaufzeit, Zykluszeit, Bearbeitungszeit, Flow-Effizienz, Pfad
 */
export function entityMetricsToCSV(entities: EntityMetricData[]): string {
  const headers = [
    'ID', 'Typ', 'Priorität', 'Wartezeit', 'Durchlaufzeit',
    'Zykluszeit', 'Bearbeitungszeit', 'Flow-Effizienz (%)', 'Pfad'
  ];

  const rows = entities.map(e => [
    e.id,
    e.type,
    e.priority,
    e.waitTime.toFixed(2),
    e.leadTime.toFixed(2),
    e.cycleTime.toFixed(2),
    e.processingTime.toFixed(2),
    e.flowEfficiency.toFixed(1),
    e.path.join(' → '),
  ]);

  return [headers.join(';'), ...rows.map(r => r.join(';'))].join('\n');
}

// ─── Timeline Metrics CSV ────────────────────────────────────────────────

/**
 * Export timeline (per-interval) metrics as CSV.
 */
export function timelineToCSV(timeline: Snapshot[]): string {
  if (timeline.length === 0) return '';

  const headers = [
    'Intervall', 'Erstellt', 'Abgeschlossen', 'In Bearbeitung',
    'Durchsatz', 'Ø Durchlaufzeit', 'Ø Zykluszeit',
    'Ø Bearbeitungszeit', 'Ø Wartezeit', 'Flow-Effizienz (%)'
  ];

  const rows = timeline.map(s => {
    const m = s.metrics;
    return [
      s.interval,
      m?.entitiesCreated ?? 0,
      m?.entitiesCompleted ?? 0,
      m?.entitiesInProcess ?? 0,
      (m?.throughput ?? 0).toFixed(3),
      (m?.avgLeadTime ?? 0).toFixed(2),
      (m?.avgCycleTime ?? 0).toFixed(2),
      (m?.avgProcessingTime ?? 0).toFixed(2),
      (m?.avgWaitTime ?? 0).toFixed(2),
      ((m?.flowEfficiency ?? 0) * 100).toFixed(1),
    ];
  });

  return [headers.join(';'), ...rows.map(r => r.join(';'))].join('\n');
}

// ─── Node Metrics CSV ────────────────────────────────────────────────────

/**
 * Export per-node metrics from final snapshot.
 */
export function nodeMetricsToCSV(snapshot: Snapshot): string {
  if (!snapshot?.nodes?.length) return '';

  const headers = [
    'Node', 'Typ', 'Auslastung (%)', 'Eingangs-Queue',
    'Ausgangs-Queue', 'In Bearbeitung', 'Ø Wartezeit', 'Durchsatz'
  ];

  const rows = (snapshot.nodes ?? []).map(n => [
    n.name || n.id,
    n.type ?? '',
    ((n.processorUtilization ?? 0) * 100).toFixed(1),
    n.inputQueueLength ?? 0,
    n.outputQueueLength ?? 0,
    n.entitiesInProcess ?? 0,
    (n.metrics?.avgWaitTime ?? 0).toFixed(2),
    (n.metrics?.throughput ?? 0).toFixed(3),
  ]);

  return [headers.join(';'), ...rows.map(r => r.join(';'))].join('\n');
}

// ─── Download helper ─────────────────────────────────────────────────────

/**
 * Trigger CSV file download.
 */
export function downloadCSV(csv: string, filename: string): void {
  // BOM for Excel UTF-8 compatibility
  const bom = '\uFEFF';
  const blob = new Blob([bom + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
