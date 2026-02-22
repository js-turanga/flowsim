// ============================================================================
// Tests: Model Persistence (IndexedDB)
// ============================================================================
// Tests CRUD operations for models, simulation runs, templates, and auto-save.
// Uses the IndexedDB mock from tests/setup.ts.

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  saveModel,
  loadModel,
  listModels,
  deleteModel,
  saveSimulationRun,
  listSimulationRuns,
  exportModelAsJSON,
  importModelFromJSON,
  saveTemplate,
  listTemplates,
  deleteTemplate,
  seedBuiltInTemplates,
  scheduleAutoSave,
  cancelAutoSave,
} from '$lib/persistence/model-store';
import type { ProcessFlowModel } from '$lib/types';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeModel(overrides?: Partial<ProcessFlowModel>): ProcessFlowModel {
  return {
    id: overrides?.id ?? `model-${Date.now()}`,
    name: overrides?.name ?? 'Test-Modell',
    simulationConfig: {
      interval: '1h',
      steps: '7d',
      warmup: '1d',
      startDay: 'Monday',
      startTime: '09:00',
    },
    nodes: [
      { id: 'n1', name: 'Eingang', type: 'entry', position: { x: 0, y: 0 }, leanCategory: 'unclassified' },
      { id: 'n2', name: 'Fertig', type: 'exit', position: { x: 400, y: 0 }, leanCategory: 'unclassified' },
    ] as any[],
    flows: [{ id: 'f1', from: 'n1', to: 'n2' }] as any[],
    resources: [],
    entities: [{ type: 'Task', count: 10, arrivalDistribution: { type: 'constant', value: 3600 } }] as any[],
    metadata: {
      createdAt: Date.now() - 10000,
      updatedAt: Date.now(),
      version: 1,
    },
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Setup
// ---------------------------------------------------------------------------

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
});

afterEach(() => {
  cancelAutoSave();
  vi.useRealTimers();
});

// ---------------------------------------------------------------------------
// Model CRUD
// ---------------------------------------------------------------------------

describe('Model CRUD', () => {
  it('saveModel + loadModel roundtrip', async () => {
    const model = makeModel({ id: 'crud-1', name: 'Roundtrip Test' });
    await saveModel(model);

    const loaded = await loadModel('crud-1');
    expect(loaded).not.toBeNull();
    expect(loaded!.name).toBe('Roundtrip Test');
    expect(loaded!.nodes).toHaveLength(2);
  });

  it('loadModel returns null for non-existent ID', async () => {
    const loaded = await loadModel('nonexistent');
    expect(loaded).toBeNull();
  });

  it('listModels returns all saved models sorted by updatedAt desc', async () => {
    await saveModel(makeModel({ id: 'm1', name: 'Erste', metadata: { createdAt: 1000, updatedAt: 1000, version: 1 } }));
    await saveModel(makeModel({ id: 'm2', name: 'Zweite', metadata: { createdAt: 2000, updatedAt: 2000, version: 1 } }));
    await saveModel(makeModel({ id: 'm3', name: 'Dritte', metadata: { createdAt: 3000, updatedAt: 3000, version: 1 } }));

    const list = await listModels();
    expect(list).toHaveLength(3);
    // Most recently updated first
    expect(list[0].updatedAt).toBeGreaterThanOrEqual(list[1].updatedAt);
  });

  it('listModels returns empty array when no models exist', async () => {
    const list = await listModels();
    expect(list).toHaveLength(0);
  });

  it('deleteModel removes model', async () => {
    await saveModel(makeModel({ id: 'del-1' }));
    expect(await loadModel('del-1')).not.toBeNull();

    await deleteModel('del-1');
    expect(await loadModel('del-1')).toBeNull();
  });

  it('saveModel overwrites existing model with same ID', async () => {
    await saveModel(makeModel({ id: 'overwrite', name: 'Version 1' }));
    await saveModel(makeModel({ id: 'overwrite', name: 'Version 2' }));

    const loaded = await loadModel('overwrite');
    expect(loaded!.name).toBe('Version 2');

    const list = await listModels();
    expect(list.filter(m => m.id === 'overwrite')).toHaveLength(1);
  });
});

// ---------------------------------------------------------------------------
// Simulation Runs
// ---------------------------------------------------------------------------

describe('Simulation Runs', () => {
  it('saveSimulationRun stores run and returns ID', async () => {
    const id = await saveSimulationRun('model-1', 'Baseline Run', { throughput: 42 }, 100);
    expect(id).toBeTruthy();
    expect(typeof id).toBe('string');
  });

  it('listSimulationRuns filters by modelId', async () => {
    await saveSimulationRun('model-a', 'Run A1', {}, 50);
    await saveSimulationRun('model-a', 'Run A2', {}, 75);
    await saveSimulationRun('model-b', 'Run B1', {}, 100);

    const runsA = await listSimulationRuns('model-a');
    expect(runsA).toHaveLength(2);

    const runsB = await listSimulationRuns('model-b');
    expect(runsB).toHaveLength(1);
  });

  it('listSimulationRuns returns empty for unknown model', async () => {
    const runs = await listSimulationRuns('nonexistent');
    expect(runs).toHaveLength(0);
  });
});

// ---------------------------------------------------------------------------
// JSON Export/Import
// ---------------------------------------------------------------------------

describe('JSON Export', () => {
  it('exportModelAsJSON creates download link', () => {
    const model = makeModel({ name: 'Export Test' });

    const clickSpy = vi.fn();
    const appendSpy = vi.spyOn(document.body, 'appendChild').mockImplementation((el) => el);
    const removeSpy = vi.spyOn(document.body, 'removeChild').mockImplementation((el) => el);

    const mockElement = {
      href: '',
      download: '',
      click: clickSpy,
    };
    vi.spyOn(document, 'createElement').mockReturnValue(mockElement as any);

    exportModelAsJSON(model);

    expect(clickSpy).toHaveBeenCalledOnce();
    expect(mockElement.download).toContain('Export_Test');
    expect(mockElement.download).toContain('.synamo.json');

    appendSpy.mockRestore();
    removeSpy.mockRestore();
  });
});

describe('JSON Import', () => {
  it('importModelFromJSON parses valid file', async () => {
    const model = makeModel({ id: 'import-test', name: 'Import Test' });
    const json = JSON.stringify(model);
    const file = new File([json], 'test.synamo.json', { type: 'application/json' });

    const imported = await importModelFromJSON(file);
    expect(imported.name).toBe('Import Test');
    expect(imported.nodes).toHaveLength(2);
    // Should get a new ID
    expect(imported.id).not.toBe('import-test');
  });

  it('importModelFromJSON rejects invalid JSON', async () => {
    const file = new File(['not json'], 'bad.json', { type: 'application/json' });
    await expect(importModelFromJSON(file)).rejects.toThrow();
  });

  it('importModelFromJSON rejects model missing required fields', async () => {
    const json = JSON.stringify({ name: 'Missing nodes' });
    const file = new File([json], 'incomplete.json', { type: 'application/json' });
    await expect(importModelFromJSON(file)).rejects.toThrow('Pflichtfelder');
  });
});

// ---------------------------------------------------------------------------
// Stage Templates
// ---------------------------------------------------------------------------

describe('Stage Templates', () => {
  it('saveTemplate + listTemplates', async () => {
    await saveTemplate({
      id: 'tpl-1',
      name: 'Test-Template',
      tags: ['test'],
      node: { id: '', name: 'Test', type: 'atomic', leanCategory: 'value-add' } as any,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });

    const templates = await listTemplates();
    expect(templates.length).toBeGreaterThanOrEqual(1);
    expect(templates.some(t => t.id === 'tpl-1')).toBe(true);
  });

  it('deleteTemplate removes template', async () => {
    await saveTemplate({
      id: 'tpl-del',
      name: 'To Delete',
      tags: [],
      node: { id: '', name: 'Del', type: 'atomic', leanCategory: 'value-add' } as any,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });

    await deleteTemplate('tpl-del');
    const templates = await listTemplates();
    expect(templates.some(t => t.id === 'tpl-del')).toBe(false);
  });

  it('seedBuiltInTemplates creates default templates', async () => {
    await seedBuiltInTemplates();
    const templates = await listTemplates();
    expect(templates.length).toBeGreaterThanOrEqual(5);
    expect(templates.some(t => t.isBuiltIn)).toBe(true);
    expect(templates.some(t => t.name.includes('Qualitätsprüfung'))).toBe(true);
    expect(templates.some(t => t.name.includes('Montage'))).toBe(true);
    expect(templates.some(t => t.name.includes('Batch'))).toBe(true);
  });

  it('seedBuiltInTemplates is idempotent', async () => {
    await seedBuiltInTemplates();
    const count1 = (await listTemplates()).length;

    await seedBuiltInTemplates();
    const count2 = (await listTemplates()).length;

    expect(count2).toBe(count1);
  });
});

// ---------------------------------------------------------------------------
// Auto-Save
// ---------------------------------------------------------------------------

describe('Auto-Save', () => {
  it('scheduleAutoSave calls status callback', async () => {
    const statuses: string[] = [];
    const model = makeModel({ id: 'autosave-1' });

    scheduleAutoSave(model, (s) => statuses.push(s));

    // Wait for debounce (500ms) + async save
    await vi.advanceTimersByTimeAsync(600);

    expect(statuses).toContain('saving');
    expect(statuses).toContain('saved');
  });

  it('cancelAutoSave prevents pending save', async () => {
    const statuses: string[] = [];
    const model = makeModel({ id: 'cancel-test' });

    scheduleAutoSave(model, (s) => statuses.push(s));

    // Cancel before debounce fires
    cancelAutoSave();
    await vi.advanceTimersByTimeAsync(600);

    expect(statuses).not.toContain('saving');
  });

  it('multiple rapid calls debounce to one save', async () => {
    const statuses: string[] = [];
    const model = makeModel({ id: 'debounce-test' });

    // Simulate rapid edits
    scheduleAutoSave(model, (s) => statuses.push(s));
    await vi.advanceTimersByTimeAsync(100);
    scheduleAutoSave(model, (s) => statuses.push(s));
    await vi.advanceTimersByTimeAsync(100);
    scheduleAutoSave(model, (s) => statuses.push(s));
    await vi.advanceTimersByTimeAsync(600);

    // Should only save once (last one)
    const saveCount = statuses.filter(s => s === 'saved').length;
    expect(saveCount).toBe(1);
  });
});
