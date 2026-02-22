// ============================================================================
// Tests: Example Models – Structural Validation
// ============================================================================

import { describe, it, expect } from 'vitest';
import {
  createProductionLine,
  createReworkModel,
  createComplexValueStream,
  EXAMPLE_MODELS,
} from '$lib/models/examples';
import type { ProcessFlowModel, FrontendNodeConfig, FrontendFlowConfig } from '$lib/types';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function validateModel(model: ProcessFlowModel) {
  // Has required fields
  expect(model.id).toBeTruthy();
  expect(model.name).toBeTruthy();
  expect(model.simulationConfig).toBeTruthy();
  expect(model.nodes.length).toBeGreaterThan(0);
  expect(model.flows.length).toBeGreaterThan(0);
  expect(model.entities.length).toBeGreaterThan(0);
  expect(model.metadata).toBeTruthy();

  // At least one entry and one exit
  const hasEntry = model.nodes.some(n => n.type === 'entry');
  const hasExit = model.nodes.some(n => n.type === 'exit');
  expect(hasEntry).toBe(true);
  expect(hasExit).toBe(true);

  // All node IDs are unique
  const nodeIds = model.nodes.map(n => n.id);
  expect(new Set(nodeIds).size).toBe(nodeIds.length);

  // All flow IDs are unique
  const flowIds = model.flows.map(f => f.id);
  expect(new Set(flowIds).size).toBe(flowIds.length);

  // All flows reference existing nodes
  for (const flow of model.flows) {
    expect(nodeIds).toContain(flow.from);
    expect(nodeIds).toContain(flow.to);
  }

  // All nodes have positions
  for (const node of model.nodes) {
    expect(node.position).toBeTruthy();
    expect(typeof node.position?.x).toBe('number');
    expect(typeof node.position?.y).toBe('number');
  }

  // Simulation config has valid time strings
  expect(model.simulationConfig.interval).toMatch(/^\d+[mhdw]$/);
  expect(model.simulationConfig.steps).toMatch(/^\d+[mhdw]$/);
  expect(model.simulationConfig.warmup).toMatch(/^\d+[mhdw]$/);

  // Entities have arrival distributions
  for (const entity of model.entities) {
    expect(entity.type).toBeTruthy();
    expect(entity.count).toBeGreaterThan(0);
    expect(entity.arrivalDistribution).toBeTruthy();
  }
}

function getConnectedNodes(model: ProcessFlowModel): Set<string> {
  const connected = new Set<string>();
  for (const flow of model.flows) {
    connected.add(flow.from);
    connected.add(flow.to);
  }
  return connected;
}

// ---------------------------------------------------------------------------
// Production Line
// ---------------------------------------------------------------------------

describe('createProductionLine', () => {
  it('creates a valid model', () => {
    validateModel(createProductionLine());
  });

  it('has at least 5 stages (per spec)', () => {
    const model = createProductionLine();
    expect(model.nodes.length).toBeGreaterThanOrEqual(5);
  });

  it('is a linear flow (each node except entry/exit has exactly 1 in + 1 out)', () => {
    const model = createProductionLine();
    const atomicNodes = model.nodes.filter(n => n.type === 'atomic');
    for (const node of atomicNodes) {
      const inflows = model.flows.filter(f => f.to === node.id);
      const outflows = model.flows.filter(f => f.from === node.id);
      expect(inflows.length).toBe(1);
      expect(outflows.length).toBe(1);
    }
  });

  it('all nodes are connected', () => {
    const model = createProductionLine();
    const connected = getConnectedNodes(model);
    for (const node of model.nodes) {
      expect(connected.has(node.id)).toBe(true);
    }
  });

  it('has resources assigned', () => {
    const model = createProductionLine();
    expect(model.resources.length).toBeGreaterThan(0);
  });
});

// ---------------------------------------------------------------------------
// Rework Model
// ---------------------------------------------------------------------------

describe('createReworkModel', () => {
  it('creates a valid model', () => {
    validateModel(createReworkModel());
  });

  it('has at least one conditional flow (rework loop)', () => {
    const model = createReworkModel();
    const conditional = model.flows.filter(f => f.condition);
    expect(conditional.length).toBeGreaterThanOrEqual(1);
  });

  it('has a default flow', () => {
    const model = createReworkModel();
    const defaults = model.flows.filter(f => f.isDefault);
    expect(defaults.length).toBeGreaterThanOrEqual(1);
  });

  it('has a rework flow that loops back', () => {
    const model = createReworkModel();
    // Find flows where target comes before source in topology
    // Simplified: just check a flow exists that goes backward (to an earlier node)
    const nodeOrder = model.nodes.map(n => n.id);
    const backflows = model.flows.filter(f => {
      const fromIdx = nodeOrder.indexOf(f.from);
      const toIdx = nodeOrder.indexOf(f.to);
      return toIdx < fromIdx;
    });
    expect(backflows.length).toBeGreaterThanOrEqual(1);
  });
});

// ---------------------------------------------------------------------------
// Complex Value Stream
// ---------------------------------------------------------------------------

describe('createComplexValueStream', () => {
  it('creates a valid model', () => {
    validateModel(createComplexValueStream());
  });

  it('has multiple entity types', () => {
    const model = createComplexValueStream();
    expect(model.entities.length).toBeGreaterThanOrEqual(2);
    const types = new Set(model.entities.map(e => e.type));
    expect(types.size).toBeGreaterThanOrEqual(2);
  });

  it('has parallel paths (node with >1 outgoing flow)', () => {
    const model = createComplexValueStream();
    const outCounts = new Map<string, number>();
    for (const flow of model.flows) {
      outCounts.set(flow.from, (outCounts.get(flow.from) ?? 0) + 1);
    }
    const hasBranching = [...outCounts.values()].some(c => c > 1);
    expect(hasBranching).toBe(true);
  });

  it('has more resources than the simple model', () => {
    const simple = createProductionLine();
    const complex = createComplexValueStream();
    expect(complex.resources.length).toBeGreaterThanOrEqual(simple.resources.length);
  });
});

// ---------------------------------------------------------------------------
// EXAMPLE_MODELS catalog
// ---------------------------------------------------------------------------

describe('EXAMPLE_MODELS', () => {
  it('has at least 3 entries', () => {
    expect(EXAMPLE_MODELS.length).toBeGreaterThanOrEqual(3);
  });

  it('each entry has name, description, and factory', () => {
    for (const entry of EXAMPLE_MODELS) {
      expect(entry.name).toBeTruthy();
      expect(entry.description).toBeTruthy();
      expect(typeof entry.factory).toBe('function');
    }
  });

  it('all factories produce valid models', () => {
    for (const entry of EXAMPLE_MODELS) {
      const model = entry.factory();
      validateModel(model);
    }
  });

  it('factory calls produce fresh copies (no shared references)', () => {
    for (const entry of EXAMPLE_MODELS) {
      const a = entry.factory();
      const b = entry.factory();
      expect(a).not.toBe(b);
      expect(a.id).not.toBe(b.id); // Different UUIDs
    }
  });
});
