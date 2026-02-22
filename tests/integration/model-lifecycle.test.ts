// ============================================================================
// Integration Test: Complete Model Lifecycle
// ============================================================================
// Tests the full pipeline: Create model → Configure → Validate → Export → Import
// This verifies that all stores and services work together correctly.

import { describe, it, expect, beforeEach } from 'vitest';
import { get } from 'svelte/store';
import {
  model,
  nodes,
  flows,
  resources,
  entities,
  validationErrors,
  isModelValid,
  addNode,
  addFlow,
  addResource,
  addEntity,
  updateNode,
  updateFlow,
  updateResource,
  updateEntity,
  updateSimulationConfig,
  removeNode,
  resetModel,
  undo,
  redo,
  exportModelJSON,
  importModelJSON,
  loadModel,
  duplicateModel,
} from '$stores/model';
import { validateModel } from '$lib/services/simulation-runner';
import type { ProcessFlowModel, FrontendNodeConfig } from '$lib/types';

// ---------------------------------------------------------------------------
// Setup
// ---------------------------------------------------------------------------

beforeEach(() => {
  resetModel();
});

// ---------------------------------------------------------------------------
// Full Model Build → Validate → Export → Import
// ---------------------------------------------------------------------------

describe('Complete Model Lifecycle', () => {
  it('builds a valid model from scratch and exports/imports it', () => {
    // 1. Configure simulation
    updateSimulationConfig({
      interval: '1h',
      steps: '30d',
      warmup: '3d',
      startDay: 'Monday',
      startTime: '09:00',
    });

    // 2. Add resources
    const teamId = addResource({ name: 'Dev-Team', type: 'human', count: 5 });
    const qaId = addResource({ name: 'QA-Team', type: 'human', count: 2 });

    // 3. Build workflow
    const source = addNode('entry', 'Backlog');
    const dev = addNode('atomic', 'Entwicklung');
    const review = addNode('atomic', 'Code-Review');
    const exit = addNode('exit', 'Fertig');

    // 4. Connect flows
    const f1 = addFlow(source, dev);
    const f2 = addFlow(dev, review);
    const f3 = addFlow(review, exit);

    // 5. Configure processors
    updateNode(dev, {
      processor: { resourceIds: [teamId], wipLimit: 5 },
      leanCategory: 'value-add',
      inputQueue: { strategy: 'FIFO', capacity: 30 },
    });
    updateNode(review, {
      processor: { resourceIds: [qaId], wipLimit: 3 },
      leanCategory: 'value-add',
    });

    // 6. Add entities
    addEntity({
      type: 'Feature',
      count: 50,
      priority: 70,
      arrivalDistribution: { type: 'exponential', mean: 5 },
    });
    addEntity({
      type: 'Bug',
      count: 30,
      priority: 90,
      arrivalDistribution: { type: 'exponential', mean: 3 },
    });

    // 7. Verify structure
    expect(get(nodes)).toHaveLength(4);
    expect(get(flows)).toHaveLength(3);
    expect(get(resources)).toHaveLength(2);
    expect(get(entities)).toHaveLength(2);

    // 8. Validate
    const errors = validateModel(get(model)).filter(m => m.level === 'error');
    expect(errors).toHaveLength(0);

    // 9. Export
    const json = exportModelJSON();
    const parsed = JSON.parse(json);
    expect(parsed.nodes).toHaveLength(4);
    expect(parsed.flows).toHaveLength(3);
    expect(parsed.resources).toHaveLength(2);
    expect(parsed.entities).toHaveLength(2);

    // 10. Import into fresh state
    resetModel();
    expect(get(nodes)).toHaveLength(0);
    importModelJSON(json);
    expect(get(nodes)).toHaveLength(4);
    expect(get(flows)).toHaveLength(3);
    expect(get(resources)).toHaveLength(2);
    expect(get(entities)).toHaveLength(2);
  });
});

// ---------------------------------------------------------------------------
// Rework Loop Workflow
// ---------------------------------------------------------------------------

describe('Rework-Loop Workflow', () => {
  it('builds a valid rework loop with conditional routing', () => {
    // Setup
    updateSimulationConfig({ interval: '1h', steps: '14d', warmup: '1d', startDay: 'Monday', startTime: '08:00' });
    const teamId = addResource({ name: 'Produktion', type: 'human', count: 4 });

    // Nodes
    const src = addNode('entry', 'Auftragseingang');
    const prod = addNode('atomic', 'Fertigung');
    const qa = addNode('atomic', 'Qualitätsprüfung');
    const done = addNode('exit', 'Versand');

    // Flows with routing
    addFlow(src, prod);
    addFlow(prod, qa);
    const reworkFlow = addFlow(qa, prod);
    const passFlow = addFlow(qa, done);

    // Configure rework condition
    updateFlow(reworkFlow, {
      condition: { attribute: 'quality', operator: '<', value: 80 },
      label: 'Nacharbeit',
    });
    updateFlow(passFlow, {
      isDefault: true,
      label: 'Bestanden',
    });

    // Configure processors
    updateNode(prod, { processor: { resourceIds: [teamId] }, leanCategory: 'value-add' });
    updateNode(qa, { processor: { resourceIds: [teamId] }, leanCategory: 'necessary-non-value-add' });

    // Entities
    addEntity({ type: 'Auftrag', count: 100, arrivalDistribution: { type: 'constant', value: 3600 } });

    // Validate – should be error-free
    const errors = validateModel(get(model)).filter(m => m.level === 'error');
    expect(errors).toHaveLength(0);

    // Verify flow structure
    const qaFlows = get(flows).filter(f => f.from === qa);
    expect(qaFlows).toHaveLength(2);
    expect(qaFlows.some(f => f.condition)).toBe(true);
    expect(qaFlows.some(f => f.isDefault)).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Undo/Redo preserves model integrity
// ---------------------------------------------------------------------------

describe('Undo/Redo Model Integrity', () => {
  it('undoing node removal restores connected flows', () => {
    const src = addNode('entry');
    const mid = addNode('atomic');
    const exit = addNode('exit');
    addFlow(src, mid);
    addFlow(mid, exit);

    expect(get(nodes)).toHaveLength(3);
    expect(get(flows)).toHaveLength(2);

    // Remove middle node
    removeNode(mid);
    expect(get(nodes)).toHaveLength(2);
    expect(get(flows)).toHaveLength(0);

    // Undo
    undo();
    expect(get(nodes)).toHaveLength(3);
    expect(get(flows)).toHaveLength(2);
  });

  it('redo after undo produces same result', () => {
    const src = addNode('entry', 'Eingang');
    updateSimulationConfig({ interval: '30m' });
    addResource({ name: 'Team', count: 3 });

    const stateAfterSetup = JSON.parse(exportModelJSON());

    undo(); // undo addResource
    undo(); // undo updateSimulationConfig
    redo();
    redo();

    const stateAfterRedos = JSON.parse(exportModelJSON());

    expect(stateAfterRedos.resources).toHaveLength(stateAfterSetup.resources.length);
    expect(stateAfterRedos.simulationConfig.interval).toBe(stateAfterSetup.simulationConfig.interval);
  });
});

// ---------------------------------------------------------------------------
// Model Duplication
// ---------------------------------------------------------------------------

describe('Model Duplication', () => {
  it('duplicate preserves all model data', () => {
    addNode('entry', 'Start');
    addNode('atomic', 'Work');
    addNode('exit', 'End');
    addResource({ name: 'Team', count: 4 });
    addEntity({ type: 'Task', count: 20 });

    const original = get(model);
    const copy = duplicateModel();

    expect(copy.id).not.toBe(original.id);
    expect(copy.name).toContain('Kopie');
    expect(copy.nodes).toHaveLength(original.nodes.length);
    expect(copy.resources).toHaveLength(original.resources.length);
    expect(copy.entities).toHaveLength(original.entities.length);
  });

  it('duplicate has independent state (no shared references)', () => {
    const nodeId = addNode('atomic', 'Shared?');
    const copy = duplicateModel();

    // Modify original
    updateNode(nodeId, { name: 'Modified' });

    // Copy should not be affected
    const originalNode = get(nodes).find(n => n.id === nodeId);
    expect(originalNode?.name).toBe('Modified');
    // Copy was made before modification
    const copyNode = copy.nodes.find(n => n.id === nodeId);
    expect(copyNode?.name).toBe('Shared?');
  });
});

// ---------------------------------------------------------------------------
// Edge Cases
// ---------------------------------------------------------------------------

describe('Edge Cases', () => {
  it('adding flow between same node (self-loop)', () => {
    const nodeId = addNode('atomic');
    const flowId = addFlow(nodeId, nodeId);
    expect(get(flows)).toHaveLength(1);
    expect(get(flows)[0].from).toBe(nodeId);
    expect(get(flows)[0].to).toBe(nodeId);
  });

  it('adding multiple entities of same type', () => {
    addEntity({ type: 'Task', count: 10 });
    addEntity({ type: 'Task', count: 20 });
    expect(get(entities)).toHaveLength(2);
    expect(get(entities)[0].count).toBe(10);
    expect(get(entities)[1].count).toBe(20);
  });

  it('large model with many nodes', () => {
    const ids: string[] = [];
    ids.push(addNode('entry', 'Start'));
    for (let i = 0; i < 20; i++) {
      ids.push(addNode('atomic', `Step ${i}`));
    }
    ids.push(addNode('exit', 'End'));

    // Chain all nodes
    for (let i = 0; i < ids.length - 1; i++) {
      addFlow(ids[i], ids[i + 1]);
    }

    expect(get(nodes)).toHaveLength(22);
    expect(get(flows)).toHaveLength(21);
  });

  it('import invalid JSON throws error', () => {
    expect(() => importModelJSON('{invalid json')).toThrow();
  });

  it('export → import roundtrip preserves simulation config', () => {
    updateSimulationConfig({
      interval: '15m',
      steps: '90d',
      warmup: '7d',
      startDay: 'Wednesday',
      startTime: '06:30',
    });

    const json = exportModelJSON();
    resetModel();
    importModelJSON(json);

    const cfg = get(model).simulationConfig;
    expect(cfg.interval).toBe('15m');
    expect(cfg.steps).toBe('90d');
    expect(cfg.warmup).toBe('7d');
    expect(cfg.startDay).toBe('Wednesday');
    expect(cfg.startTime).toBe('06:30');
  });
});

// ---------------------------------------------------------------------------
// Validation Progression
// ---------------------------------------------------------------------------

describe('Validation Progression', () => {
  it('errors decrease as model is built up', () => {
    // Step 0: Empty – many errors
    const errors0 = validateModel(get(model)).filter(m => m.level === 'error').length;
    expect(errors0).toBeGreaterThan(0);

    // Step 1: Add entry
    addNode('entry');
    const errors1 = validateModel(get(model)).filter(m => m.level === 'error').length;

    // Step 2: Add exit
    addNode('exit');
    const errors2 = validateModel(get(model)).filter(m => m.level === 'error').length;

    // Step 3: Add entity
    addEntity({ type: 'Task', count: 10, arrivalDistribution: { type: 'constant', value: 3600 } });
    const errors3 = validateModel(get(model)).filter(m => m.level === 'error').length;

    // Step 4: Connect flow
    const ns = get(nodes);
    const entryId = ns.find(n => n.type === 'entry')!.id;
    const exitId = ns.find(n => n.type === 'exit')!.id;
    addFlow(entryId, exitId);
    const errors4 = validateModel(get(model)).filter(m => m.level === 'error').length;

    // Errors should generally decrease
    expect(errors4).toBeLessThan(errors0);
  });
});
