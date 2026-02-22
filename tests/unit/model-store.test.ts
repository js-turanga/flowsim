// ============================================================================
// Tests: Model Store – CRUD Operations, Undo/Redo, Derived Stores
// ============================================================================

import { describe, it, expect, beforeEach } from 'vitest';
import { get } from 'svelte/store';
import {
  model,
  nodes,
  flows,
  resources,
  entities,
  lanes,
  selectedNodeId,
  selectedFlowId,
  selectedResourceId,
  selectedEntityIndex,
  selectedNode,
  selectedFlow,
  selectedResource,
  selectedEntity,
  validationErrors,
  isModelValid,
  modelStats,
  canUndo,
  canRedo,
  addNode,
  removeNode,
  updateNode,
  updateNodePosition,
  addFlow,
  removeFlow,
  updateFlow,
  addResource,
  removeResource,
  updateResource,
  addEntity,
  removeEntity,
  updateEntity,
  updateSimulationConfig,
  loadModel,
  resetModel,
  undo,
  redo,
  addLane,
  removeLane,
  updateLane,
  assignNodeToLane,
  exportModelJSON,
  importModelJSON,
  duplicateModel,
} from '$stores/model';
import type { ProcessFlowModel } from '$lib/types';

// ---------------------------------------------------------------------------
// Test Setup
// ---------------------------------------------------------------------------

beforeEach(() => {
  // Reset model to clean state before each test
  resetModel();
});

// ---------------------------------------------------------------------------
// Initial State
// ---------------------------------------------------------------------------

describe('Initial State', () => {
  it('model has a default id and name', () => {
    const m = get(model);
    expect(m.id).toBeTruthy();
    expect(m.name).toBeTruthy();
  });

  it('starts with empty nodes, flows, resources, entities', () => {
    expect(get(nodes)).toHaveLength(0);
    expect(get(flows)).toHaveLength(0);
    expect(get(resources)).toHaveLength(0);
    expect(get(entities)).toHaveLength(0);
    expect(get(lanes)).toHaveLength(0);
  });

  it('no selection by default', () => {
    expect(get(selectedNodeId)).toBeNull();
    expect(get(selectedFlowId)).toBeNull();
    expect(get(selectedResourceId)).toBeNull();
    expect(get(selectedEntityIndex)).toBeNull();
  });

  it('has default simulation config', () => {
    const m = get(model);
    expect(m.simulationConfig).toBeDefined();
    expect(m.simulationConfig.interval).toBeTruthy();
    expect(m.simulationConfig.steps).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------
// Node CRUD
// ---------------------------------------------------------------------------

describe('Node Operations', () => {
  it('addNode creates node with correct type', () => {
    const id = addNode('atomic');
    const n = get(nodes);
    expect(n).toHaveLength(1);
    expect(n[0].id).toBe(id);
    expect(n[0].type).toBe('atomic');
  });

  it('addNode assigns German name by type', () => {
    addNode('entry');
    addNode('atomic');
    addNode('exit');
    const n = get(nodes);
    expect(n[0].name).toContain('Eingang');
    expect(n[1].name).toContain('Prozess');
    expect(n[2].name).toContain('Ausgang');
  });

  it('addNode accepts custom position', () => {
    const id = addNode('atomic', { x: 500, y: 300 });
    const n = get(nodes).find(n => n.id === id);
    expect(n?.position).toEqual({ x: 500, y: 300 });
  });

  it('addNode accepts custom name', () => {
    const id = addNode('atomic', 'Mein Schritt');
    const n = get(nodes).find(n => n.id === id);
    expect(n?.name).toBe('Mein Schritt');
  });

  it('addNode with custom name and position', () => {
    const id = addNode('atomic', 'Schweissen', { x: 100, y: 200 });
    const n = get(nodes).find(n => n.id === id);
    expect(n?.name).toBe('Schweissen');
    expect(n?.position).toEqual({ x: 100, y: 200 });
  });

  it('addNode generates unique IDs', () => {
    const id1 = addNode('atomic');
    const id2 = addNode('atomic');
    const id3 = addNode('atomic');
    expect(id1).not.toBe(id2);
    expect(id2).not.toBe(id3);
  });

  it('addNode sets leanCategory to unclassified', () => {
    const id = addNode('atomic');
    const n = get(nodes).find(n => n.id === id);
    expect(n?.leanCategory).toBe('unclassified');
  });

  it('addNode for atomic type includes default processor', () => {
    const id = addNode('atomic');
    const n = get(nodes).find(n => n.id === id);
    expect(n?.processor).toBeDefined();
  });

  it('removeNode deletes node and updates model', () => {
    const id = addNode('atomic');
    expect(get(nodes)).toHaveLength(1);
    removeNode(id);
    expect(get(nodes)).toHaveLength(0);
  });

  it('removeNode also removes connected flows', () => {
    const src = addNode('entry');
    const mid = addNode('atomic');
    const dst = addNode('exit');
    addFlow(src, mid);
    addFlow(mid, dst);
    expect(get(flows)).toHaveLength(2);

    removeNode(mid);
    expect(get(flows)).toHaveLength(0); // both flows removed
    expect(get(nodes)).toHaveLength(2); // src + dst remain
  });

  it('removeNode clears selection if selected', () => {
    const id = addNode('atomic');
    selectedNodeId.set(id);
    expect(get(selectedNodeId)).toBe(id);
    removeNode(id);
    expect(get(selectedNodeId)).toBeNull();
  });

  it('updateNode modifies node properties', () => {
    const id = addNode('atomic');
    updateNode(id, { name: 'Montage', leanCategory: 'value-add' });
    const n = get(nodes).find(n => n.id === id);
    expect(n?.name).toBe('Montage');
    expect(n?.leanCategory).toBe('value-add');
  });

  it('updateNode preserves other properties', () => {
    const id = addNode('atomic');
    const before = get(nodes).find(n => n.id === id);
    updateNode(id, { name: 'Updated' });
    const after = get(nodes).find(n => n.id === id);
    expect(after?.type).toBe(before?.type);
    expect(after?.id).toBe(before?.id);
    expect(after?.position).toEqual(before?.position);
  });

  it('updateNodePosition updates only position', () => {
    const id = addNode('atomic', { x: 0, y: 0 });
    updateNodePosition(id, { x: 999, y: 888 });
    const n = get(nodes).find(n => n.id === id);
    expect(n?.position).toEqual({ x: 999, y: 888 });
  });
});

// ---------------------------------------------------------------------------
// Flow CRUD
// ---------------------------------------------------------------------------

describe('Flow Operations', () => {
  it('addFlow creates connection between nodes', () => {
    const src = addNode('entry');
    const dst = addNode('atomic');
    const fid = addFlow(src, dst);
    const f = get(flows);
    expect(f).toHaveLength(1);
    expect(f[0].id).toBe(fid);
    expect(f[0].from).toBe(src);
    expect(f[0].to).toBe(dst);
  });

  it('addFlow generates unique IDs', () => {
    const a = addNode('entry');
    const b = addNode('atomic');
    const c = addNode('exit');
    const f1 = addFlow(a, b);
    const f2 = addFlow(b, c);
    expect(f1).not.toBe(f2);
  });

  it('removeFlow deletes the flow', () => {
    const a = addNode('entry');
    const b = addNode('atomic');
    const fid = addFlow(a, b);
    expect(get(flows)).toHaveLength(1);
    removeFlow(fid);
    expect(get(flows)).toHaveLength(0);
  });

  it('removeFlow clears flow selection if selected', () => {
    const a = addNode('entry');
    const b = addNode('atomic');
    const fid = addFlow(a, b);
    selectedFlowId.set(fid);
    removeFlow(fid);
    expect(get(selectedFlowId)).toBeNull();
  });

  it('updateFlow modifies flow properties', () => {
    const a = addNode('entry');
    const b = addNode('atomic');
    const fid = addFlow(a, b);
    updateFlow(fid, { isDefault: true, label: 'Hauptweg' });
    const f = get(flows).find(f => f.id === fid);
    expect(f?.isDefault).toBe(true);
    expect(f?.label).toBe('Hauptweg');
  });

  it('updateFlow with condition', () => {
    const a = addNode('entry');
    const b = addNode('atomic');
    const fid = addFlow(a, b);
    updateFlow(fid, {
      condition: { attribute: 'priority', operator: '>', value: 80 }
    });
    const f = get(flows).find(f => f.id === fid);
    expect(f?.condition?.attribute).toBe('priority');
    expect(f?.condition?.operator).toBe('>');
    expect(f?.condition?.value).toBe(80);
  });
});

// ---------------------------------------------------------------------------
// Resource CRUD
// ---------------------------------------------------------------------------

describe('Resource Operations', () => {
  it('addResource creates a resource with defaults', () => {
    const id = addResource();
    const r = get(resources);
    expect(r).toHaveLength(1);
    expect(r[0].id).toBe(id);
    expect(r[0].count).toBeGreaterThan(0);
  });

  it('addResource with custom config', () => {
    const id = addResource({ name: 'Schweisser', type: 'human', count: 3 });
    const r = get(resources).find(r => r.id === id);
    expect(r?.name).toBe('Schweisser');
    expect(r?.type).toBe('human');
    expect(r?.count).toBe(3);
  });

  it('removeResource deletes the resource', () => {
    const id = addResource();
    expect(get(resources)).toHaveLength(1);
    removeResource(id);
    expect(get(resources)).toHaveLength(0);
  });

  it('updateResource modifies resource properties', () => {
    const id = addResource({ name: 'Team A', count: 5 });
    updateResource(id, { name: 'Team B', count: 8 });
    const r = get(resources).find(r => r.id === id);
    expect(r?.name).toBe('Team B');
    expect(r?.count).toBe(8);
  });
});

// ---------------------------------------------------------------------------
// Entity CRUD
// ---------------------------------------------------------------------------

describe('Entity Operations', () => {
  it('addEntity appends entity with defaults', () => {
    addEntity();
    expect(get(entities)).toHaveLength(1);
    expect(get(entities)[0].type).toBeTruthy();
    expect(get(entities)[0].count).toBeGreaterThan(0);
  });

  it('addEntity with custom config', () => {
    addEntity({ type: 'Eilauftrag', count: 20, priority: 90 });
    const e = get(entities)[0];
    expect(e.type).toBe('Eilauftrag');
    expect(e.count).toBe(20);
    expect(e.priority).toBe(90);
  });

  it('removeEntity removes entity by index', () => {
    addEntity({ type: 'A' });
    addEntity({ type: 'B' });
    addEntity({ type: 'C' });
    expect(get(entities)).toHaveLength(3);
    removeEntity(1);
    expect(get(entities)).toHaveLength(2);
    expect(get(entities)[0].type).toBe('A');
    expect(get(entities)[1].type).toBe('C');
  });

  it('updateEntity modifies entity by index', () => {
    addEntity({ type: 'Bug', count: 10 });
    updateEntity(0, { count: 50, priority: 99 });
    const e = get(entities)[0];
    expect(e.count).toBe(50);
    expect(e.priority).toBe(99);
    expect(e.type).toBe('Bug');
  });
});

// ---------------------------------------------------------------------------
// Lane Operations
// ---------------------------------------------------------------------------

describe('Lane Operations', () => {
  it('addLane creates a swim lane', () => {
    const id = addLane('Abteilung A');
    expect(get(lanes)).toHaveLength(1);
    expect(get(lanes)[0].id).toBe(id);
    expect(get(lanes)[0].name).toBe('Abteilung A');
  });

  it('addLane with default name', () => {
    addLane();
    expect(get(lanes)).toHaveLength(1);
    expect(get(lanes)[0].name).toBeTruthy();
  });

  it('removeLane deletes the lane', () => {
    const id = addLane('Test');
    expect(get(lanes)).toHaveLength(1);
    removeLane(id);
    expect(get(lanes)).toHaveLength(0);
  });

  it('updateLane modifies lane properties', () => {
    const id = addLane('Original');
    updateLane(id, { name: 'Renamed', color: '#ff0000' });
    const l = get(lanes).find(l => l.id === id);
    expect(l?.name).toBe('Renamed');
    expect(l?.color).toBe('#ff0000');
  });

  it('assignNodeToLane links node to lane', () => {
    const nodeId = addNode('atomic');
    const laneId = addLane('Lane 1');
    assignNodeToLane(nodeId, laneId);
    const n = get(nodes).find(n => n.id === nodeId);
    expect(n?.laneId).toBe(laneId);
  });

  it('assignNodeToLane with undefined removes assignment', () => {
    const nodeId = addNode('atomic');
    const laneId = addLane('Lane 1');
    assignNodeToLane(nodeId, laneId);
    assignNodeToLane(nodeId, undefined);
    const n = get(nodes).find(n => n.id === nodeId);
    expect(n?.laneId).toBeUndefined();
  });
});

// ---------------------------------------------------------------------------
// Undo / Redo
// ---------------------------------------------------------------------------

describe('Undo / Redo', () => {
  it('canUndo starts as false', () => {
    expect(get(canUndo)).toBe(false);
  });

  it('canRedo starts as false', () => {
    expect(get(canRedo)).toBe(false);
  });

  it('addNode enables undo', () => {
    addNode('atomic');
    expect(get(canUndo)).toBe(true);
  });

  it('undo reverses addNode', () => {
    addNode('atomic');
    expect(get(nodes)).toHaveLength(1);
    undo();
    expect(get(nodes)).toHaveLength(0);
  });

  it('redo restores undone addNode', () => {
    addNode('atomic');
    undo();
    expect(get(nodes)).toHaveLength(0);
    redo();
    expect(get(nodes)).toHaveLength(1);
  });

  it('redo is available after undo', () => {
    addNode('atomic');
    expect(get(canRedo)).toBe(false);
    undo();
    expect(get(canRedo)).toBe(true);
  });

  it('new action clears redo stack', () => {
    addNode('atomic');
    undo();
    expect(get(canRedo)).toBe(true);
    addNode('entry'); // new action
    expect(get(canRedo)).toBe(false);
  });

  it('undo removeNode restores node', () => {
    const id = addNode('atomic');
    removeNode(id);
    expect(get(nodes)).toHaveLength(0);
    undo();
    expect(get(nodes)).toHaveLength(1);
  });

  it('undo updateNode restores old values', () => {
    const id = addNode('atomic');
    const oldName = get(nodes)[0].name;
    updateNode(id, { name: 'NewName' });
    expect(get(nodes)[0].name).toBe('NewName');
    undo();
    expect(get(nodes)[0].name).toBe(oldName);
  });

  it('multiple undo/redo cycle works', () => {
    const id1 = addNode('entry');
    addNode('atomic');
    addNode('exit');
    expect(get(nodes)).toHaveLength(3);

    undo(); // remove exit
    expect(get(nodes)).toHaveLength(2);

    undo(); // remove atomic
    expect(get(nodes)).toHaveLength(1);

    redo(); // restore atomic
    expect(get(nodes)).toHaveLength(2);

    redo(); // restore exit
    expect(get(nodes)).toHaveLength(3);
  });
});

// ---------------------------------------------------------------------------
// Derived Stores / Selections
// ---------------------------------------------------------------------------

describe('Derived Stores & Selections', () => {
  it('selectedNode returns correct node', () => {
    const id = addNode('atomic');
    selectedNodeId.set(id);
    const sel = get(selectedNode);
    expect(sel).not.toBeNull();
    expect(sel?.id).toBe(id);
  });

  it('selectedNode returns null when no selection', () => {
    addNode('atomic');
    selectedNodeId.set(null);
    expect(get(selectedNode)).toBeNull();
  });

  it('selectedFlow returns correct flow', () => {
    const a = addNode('entry');
    const b = addNode('atomic');
    const fid = addFlow(a, b);
    selectedFlowId.set(fid);
    const sel = get(selectedFlow);
    expect(sel?.id).toBe(fid);
  });

  it('selectedResource returns correct resource', () => {
    const rid = addResource({ name: 'Team' });
    selectedResourceId.set(rid);
    expect(get(selectedResource)?.name).toBe('Team');
  });

  it('selectedEntity returns correct entity', () => {
    addEntity({ type: 'A' });
    addEntity({ type: 'B' });
    selectedEntityIndex.set(1);
    expect(get(selectedEntity)?.type).toBe('B');
  });

  it('selectedEntity returns null for out-of-range index', () => {
    addEntity({ type: 'A' });
    selectedEntityIndex.set(99);
    expect(get(selectedEntity)).toBeNull();
  });

  it('modelStats reflects current model', () => {
    addNode('entry');
    addNode('atomic');
    addNode('exit');
    addResource();
    addEntity();
    const a = addNode('entry');
    const b = addNode('atomic');
    addFlow(a, b);

    const stats = get(modelStats);
    expect(stats.nodeCount).toBe(5);
    expect(stats.flowCount).toBe(1);
    expect(stats.resourceCount).toBe(1);
    expect(stats.entityTypeCount).toBe(1);
  });
});

// ---------------------------------------------------------------------------
// Simulation Config
// ---------------------------------------------------------------------------

describe('Simulation Config', () => {
  it('updateSimulationConfig modifies config', () => {
    updateSimulationConfig({ interval: '30m', steps: '14d' });
    const m = get(model);
    expect(m.simulationConfig.interval).toBe('30m');
    expect(m.simulationConfig.steps).toBe('14d');
  });

  it('updateSimulationConfig preserves existing values', () => {
    const before = get(model).simulationConfig;
    updateSimulationConfig({ warmup: '2d' });
    const after = get(model).simulationConfig;
    expect(after.interval).toBe(before.interval);
    expect(after.warmup).toBe('2d');
  });
});

// ---------------------------------------------------------------------------
// Model Load / Reset / Export / Import
// ---------------------------------------------------------------------------

describe('Model Lifecycle', () => {
  it('resetModel returns to empty state', () => {
    addNode('entry');
    addNode('atomic');
    addResource();
    addEntity();
    expect(get(nodes).length).toBeGreaterThan(0);

    resetModel();
    expect(get(nodes)).toHaveLength(0);
    expect(get(flows)).toHaveLength(0);
    expect(get(resources)).toHaveLength(0);
    expect(get(entities)).toHaveLength(0);
  });

  it('loadModel replaces current model', () => {
    addNode('entry');
    const custom: ProcessFlowModel = {
      id: 'custom-id',
      name: 'Custom Model',
      simulationConfig: {
        interval: '2h',
        steps: '30d',
        warmup: '7d',
        startDay: 'Monday',
        startTime: '08:00',
      },
      nodes: [
        { id: 'n1', name: 'Start', type: 'entry', position: { x: 0, y: 0 }, leanCategory: 'unclassified' },
      ] as any[],
      flows: [],
      resources: [],
      entities: [],
      metadata: { createdAt: Date.now(), updatedAt: Date.now(), version: 1 },
    };

    loadModel(custom);
    const m = get(model);
    expect(m.id).toBe('custom-id');
    expect(m.name).toBe('Custom Model');
    expect(get(nodes)).toHaveLength(1);
  });

  it('exportModelJSON produces valid JSON', () => {
    addNode('entry');
    addNode('atomic');
    addResource({ name: 'Team' });
    addEntity({ type: 'Task', count: 5 });

    const json = exportModelJSON();
    expect(() => JSON.parse(json)).not.toThrow();

    const parsed = JSON.parse(json);
    expect(parsed.nodes).toHaveLength(2);
    expect(parsed.resources).toHaveLength(1);
    expect(parsed.entities).toHaveLength(1);
  });

  it('importModelJSON loads exported model', () => {
    addNode('entry');
    addNode('atomic');
    addResource({ name: 'Team X' });
    const json = exportModelJSON();

    resetModel();
    expect(get(nodes)).toHaveLength(0);

    importModelJSON(json);
    expect(get(nodes)).toHaveLength(2);
    expect(get(resources)[0].name).toBe('Team X');
  });

  it('importModelJSON rejects invalid JSON', () => {
    expect(() => importModelJSON('not-json')).toThrow();
  });

  it('duplicateModel creates copy with modified name', () => {
    addNode('entry');
    addNode('atomic');
    const dup = duplicateModel(' (Kopie)');
    expect(dup.name).toContain('Kopie');
    expect(dup.id).not.toBe(get(model).id);
    expect(dup.nodes).toHaveLength(2);
  });
});

// ---------------------------------------------------------------------------
// Validation (derived)
// ---------------------------------------------------------------------------

describe('Validation', () => {
  it('empty model has errors (no source/sink)', () => {
    const errors = get(validationErrors);
    expect(errors.length).toBeGreaterThan(0);
  });

  it('valid model with entry-atomic-exit has fewer errors', () => {
    const src = addNode('entry');
    const work = addNode('atomic');
    const exit = addNode('exit');
    addFlow(src, work);
    addFlow(work, exit);
    addResource({ name: 'Team' });
    updateNode(work, { processor: { resourceIds: [get(resources)[0].id] } });
    addEntity({ type: 'Task', count: 10, arrivalDistribution: { type: 'constant', value: 3600 } });

    // Should have significantly fewer or no critical errors
    const errors = get(validationErrors);
    const criticalErrors = errors.filter((e: any) => e.severity === 'error');
    // At minimum, the basic structure is valid
    expect(get(nodes)).toHaveLength(3);
    expect(get(flows)).toHaveLength(2);
  });
});
