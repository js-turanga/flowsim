// ============================================================================
// Tests: CSV Export
// ============================================================================

import { describe, it, expect, vi } from 'vitest';
import {
  entityMetricsToCSV,
  timelineToCSV,
  nodeMetricsToCSV,
  downloadCSV,
} from '$lib/analytics/csv-export';
import type { EntityMetricData } from '$stores/simulation';
import type { Snapshot } from '$lib/types';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeEntityMetric(overrides: Partial<EntityMetricData> = {}): EntityMetricData {
  return {
    id: 'e-1',
    type: 'Task',
    priority: 50,
    waitTime: 120.5,
    leadTime: 360.25,
    cycleTime: 360.25,
    processingTime: 240.75,
    flowEfficiency: 66.8,
    path: ['source', 'dev', 'done'],
    ...overrides,
  };
}

function makeSnapshot(interval: number, overrides: Partial<Snapshot> = {}): Snapshot {
  return {
    interval,
    time: interval * 3600,
    metrics: {
      entitiesCreated: 10,
      entitiesCompleted: 8,
      entitiesInProcess: 2,
      throughput: 0.5,
      avgLeadTime: 7200,
      avgCycleTime: 7200,
      avgProcessingTime: 3600,
      avgWaitTime: 1800,
      flowEfficiency: 0.5,
    },
    entities: [],
    nodes: [],
    resources: [],
    ...overrides,
  } as Snapshot;
}

// ---------------------------------------------------------------------------
// entityMetricsToCSV
// ---------------------------------------------------------------------------

describe('entityMetricsToCSV', () => {
  it('generates correct German headers with semicolons', () => {
    const csv = entityMetricsToCSV([makeEntityMetric()]);
    const header = csv.split('\n')[0];
    expect(header).toContain('ID');
    expect(header).toContain('Typ');
    expect(header).toContain('Priorität');
    expect(header).toContain('Wartezeit');
    expect(header).toContain('Durchlaufzeit');
    expect(header).toContain('Zykluszeit');
    expect(header).toContain('Bearbeitungszeit');
    expect(header).toContain('Flow-Effizienz (%)');
    expect(header).toContain('Pfad');
    // Semicolon-separated (German Excel compatible)
    expect(header.split(';')).toHaveLength(9);
  });

  it('generates correct data rows', () => {
    const entity = makeEntityMetric({
      id: 'e-42',
      type: 'Bug',
      priority: 85,
      waitTime: 100,
      leadTime: 500,
      cycleTime: 500,
      processingTime: 400,
      flowEfficiency: 80.0,
      path: ['backlog', 'dev', 'review', 'done'],
    });
    const csv = entityMetricsToCSV([entity]);
    const rows = csv.split('\n');
    expect(rows).toHaveLength(2); // header + 1 row
    const data = rows[1].split(';');
    expect(data[0]).toBe('e-42');
    expect(data[1]).toBe('Bug');
    expect(data[2]).toBe('85');
    expect(data[3]).toBe('100.00');
    expect(data[4]).toBe('500.00');
    expect(data[5]).toBe('500.00');
    expect(data[6]).toBe('400.00');
    expect(data[7]).toBe('80.0');
    expect(data[8]).toBe('backlog → dev → review → done');
  });

  it('handles empty array', () => {
    const csv = entityMetricsToCSV([]);
    const rows = csv.split('\n');
    expect(rows).toHaveLength(1); // header only
  });

  it('handles multiple entities', () => {
    const entities = [
      makeEntityMetric({ id: 'e-1' }),
      makeEntityMetric({ id: 'e-2', type: 'Feature' }),
      makeEntityMetric({ id: 'e-3', type: 'Bug' }),
    ];
    const csv = entityMetricsToCSV(entities);
    const rows = csv.split('\n');
    expect(rows).toHaveLength(4); // header + 3 rows
  });

  it('handles empty path', () => {
    const csv = entityMetricsToCSV([makeEntityMetric({ path: [] })]);
    const data = csv.split('\n')[1].split(';');
    expect(data[8]).toBe('');
  });
});

// ---------------------------------------------------------------------------
// timelineToCSV
// ---------------------------------------------------------------------------

describe('timelineToCSV', () => {
  it('returns empty string for empty timeline', () => {
    expect(timelineToCSV([])).toBe('');
  });

  it('generates correct German headers', () => {
    const csv = timelineToCSV([makeSnapshot(1)]);
    const header = csv.split('\n')[0];
    expect(header).toContain('Intervall');
    expect(header).toContain('Erstellt');
    expect(header).toContain('Abgeschlossen');
    expect(header).toContain('In Bearbeitung');
    expect(header).toContain('Durchsatz');
    expect(header).toContain('Ø Durchlaufzeit');
    expect(header).toContain('Flow-Effizienz (%)');
    expect(header.split(';')).toHaveLength(10);
  });

  it('generates correct data rows from snapshots', () => {
    const snap = makeSnapshot(5, {
      metrics: {
        entitiesCreated: 20,
        entitiesCompleted: 15,
        entitiesInProcess: 5,
        throughput: 1.234,
        avgLeadTime: 7200,
        avgCycleTime: 7200,
        avgProcessingTime: 3600,
        avgWaitTime: 1800,
        flowEfficiency: 0.65,
      },
    });
    const csv = timelineToCSV([snap]);
    const data = csv.split('\n')[1].split(';');
    expect(data[0]).toBe('5');           // interval
    expect(data[1]).toBe('20');          // created
    expect(data[2]).toBe('15');          // completed
    expect(data[3]).toBe('5');           // in process
    expect(data[4]).toBe('1.234');       // throughput
    expect(data[9]).toBe('65.0');        // flow efficiency (%)
  });

  it('handles snapshots with missing metrics gracefully', () => {
    const snap = makeSnapshot(1, { metrics: undefined as any });
    const csv = timelineToCSV([snap]);
    const data = csv.split('\n')[1].split(';');
    expect(data[1]).toBe('0'); // defaults to 0
    expect(data[4]).toBe('0.000');
  });

  it('generates multiple rows for multiple snapshots', () => {
    const snaps = [makeSnapshot(1), makeSnapshot(2), makeSnapshot(3)];
    const csv = timelineToCSV(snaps);
    expect(csv.split('\n')).toHaveLength(4); // header + 3
  });
});

// ---------------------------------------------------------------------------
// nodeMetricsToCSV
// ---------------------------------------------------------------------------

describe('nodeMetricsToCSV', () => {
  it('returns empty string for snapshot without nodes', () => {
    expect(nodeMetricsToCSV(makeSnapshot(1, { nodes: [] }))).toBe('');
    expect(nodeMetricsToCSV(makeSnapshot(1, { nodes: undefined as any }))).toBe('');
  });

  it('generates correct German headers', () => {
    const snap = makeSnapshot(1, {
      nodes: [{
        id: 'dev',
        name: 'Development',
        type: 'atomic',
        processorUtilization: 0.85,
        inputQueueLength: 5,
        outputQueueLength: 2,
        entitiesInProcess: 3,
        metrics: { avgWaitTime: 1800, throughput: 0.5 },
      }] as any[],
    });
    const csv = nodeMetricsToCSV(snap);
    const header = csv.split('\n')[0];
    expect(header).toContain('Node');
    expect(header).toContain('Auslastung (%)');
    expect(header).toContain('Eingangs-Queue');
    expect(header).toContain('Durchsatz');
    expect(header.split(';')).toHaveLength(8);
  });

  it('generates correct node data row', () => {
    const snap = makeSnapshot(1, {
      nodes: [{
        id: 'dev',
        name: 'Development',
        type: 'atomic',
        processorUtilization: 0.85,
        inputQueueLength: 5,
        outputQueueLength: 2,
        entitiesInProcess: 3,
        metrics: { avgWaitTime: 1800, throughput: 0.5 },
      }] as any[],
    });
    const csv = nodeMetricsToCSV(snap);
    const data = csv.split('\n')[1].split(';');
    expect(data[0]).toBe('Development');
    expect(data[1]).toBe('atomic');
    expect(data[2]).toBe('85.0');       // utilization %
    expect(data[3]).toBe('5');          // input queue
    expect(data[4]).toBe('2');          // output queue
    expect(data[5]).toBe('3');          // in process
  });

  it('falls back to node id when name is missing', () => {
    const snap = makeSnapshot(1, {
      nodes: [{
        id: 'dev-node',
        name: '',
        type: 'atomic',
        processorUtilization: 0,
        inputQueueLength: 0,
        outputQueueLength: 0,
        entitiesInProcess: 0,
        metrics: { avgWaitTime: 0, throughput: 0 },
      }] as any[],
    });
    const csv = nodeMetricsToCSV(snap);
    const data = csv.split('\n')[1].split(';');
    expect(data[0]).toBe('dev-node');
  });

  it('handles multiple nodes', () => {
    const snap = makeSnapshot(1, {
      nodes: [
        { id: 'a', name: 'A', type: 'entry', processorUtilization: 0, inputQueueLength: 0, outputQueueLength: 0, entitiesInProcess: 0, metrics: {} },
        { id: 'b', name: 'B', type: 'atomic', processorUtilization: 0.5, inputQueueLength: 3, outputQueueLength: 1, entitiesInProcess: 2, metrics: {} },
        { id: 'c', name: 'C', type: 'exit', processorUtilization: 0, inputQueueLength: 0, outputQueueLength: 0, entitiesInProcess: 0, metrics: {} },
      ] as any[],
    });
    const csv = nodeMetricsToCSV(snap);
    expect(csv.split('\n')).toHaveLength(4); // header + 3 nodes
  });
});

// ---------------------------------------------------------------------------
// downloadCSV
// ---------------------------------------------------------------------------

describe('downloadCSV', () => {
  it('creates and clicks a download link', () => {
    const createObjectURLSpy = vi.fn(() => 'blob:mock-url');
    const revokeObjectURLSpy = vi.fn();
    globalThis.URL.createObjectURL = createObjectURLSpy;
    globalThis.URL.revokeObjectURL = revokeObjectURLSpy;

    const clickSpy = vi.fn();
    const mockElement = { href: '', download: '', click: clickSpy };
    vi.spyOn(document, 'createElement').mockReturnValue(mockElement as any);

    downloadCSV('col1;col2\nval1;val2', 'export.csv');

    expect(document.createElement).toHaveBeenCalledWith('a');
    expect(mockElement.download).toBe('export.csv');
    expect(clickSpy).toHaveBeenCalledOnce();
    expect(revokeObjectURLSpy).toHaveBeenCalledWith('blob:mock-url');
  });
});
