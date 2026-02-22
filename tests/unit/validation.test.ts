// ============================================================================
// Tests: Model Validation
// ============================================================================

import { describe, it, expect } from 'vitest';
import { validateModel } from '$lib/services/simulation-runner';
import type { ProcessFlowModel, FrontendNodeConfig, FrontendFlowConfig } from '$lib/types';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function minimalModel(): ProcessFlowModel {
  return {
    id: 'test',
    name: 'Test',
    simulationConfig: {
      interval: '1h',
      steps: '7d',
      warmup: '1d',
      startDay: 'Monday',
      startTime: '09:00',
    },
    nodes: [
      { id: 'source', name: 'Eingang', type: 'entry', position: { x: 0, y: 0 }, leanCategory: 'unclassified' },
      { id: 'work', name: 'Arbeit', type: 'atomic', position: { x: 200, y: 0 }, leanCategory: 'value-add', processor: { resourceIds: ['team'] } },
      { id: 'done', name: 'Fertig', type: 'exit', position: { x: 400, y: 0 }, leanCategory: 'unclassified' },
    ] as FrontendNodeConfig[],
    flows: [
      { id: 'f1', from: 'source', to: 'work' },
      { id: 'f2', from: 'work', to: 'done' },
    ] as FrontendFlowConfig[],
    resources: [
      { id: 'team', name: 'Team', type: 'human', count: 3 },
    ] as any[],
    entities: [
      { type: 'Task', count: 10, arrivalDistribution: { type: 'constant', value: 3600 } },
    ] as any[],
    metadata: { createdAt: Date.now(), updatedAt: Date.now(), version: 1 },
  };
}

// ---------------------------------------------------------------------------
// Valid model
// ---------------------------------------------------------------------------

describe('validateModel – valid model', () => {
  it('returns no errors for a minimal valid model', () => {
    const msgs = validateModel(minimalModel());
    const errors = msgs.filter(m => m.level === 'error');
    expect(errors).toHaveLength(0);
  });
});

// ---------------------------------------------------------------------------
// Missing structural elements
// ---------------------------------------------------------------------------

describe('validateModel – structural errors', () => {
  it('reports error for empty nodes', () => {
    const model = minimalModel();
    model.nodes = [];
    const msgs = validateModel(model);
    expect(msgs.some(m => m.level === 'error' && m.message.includes('keine Prozessschritte'))).toBe(true);
  });

  it('reports error for missing entry node', () => {
    const model = minimalModel();
    model.nodes = model.nodes.filter(n => n.type !== 'entry');
    model.flows = model.flows.filter(f => f.from !== 'source' && f.to !== 'source');
    const msgs = validateModel(model);
    expect(msgs.some(m => m.level === 'error' && m.message.includes('Eingangs-Node'))).toBe(true);
  });

  it('reports error for missing exit node', () => {
    const model = minimalModel();
    model.nodes = model.nodes.filter(n => n.type !== 'exit');
    model.flows = model.flows.filter(f => f.from !== 'done' && f.to !== 'done');
    const msgs = validateModel(model);
    expect(msgs.some(m => m.level === 'error' && m.message.includes('Ausgangs-Node'))).toBe(true);
  });

  it('reports error for no entities', () => {
    const model = minimalModel();
    model.entities = [];
    const msgs = validateModel(model);
    expect(msgs.some(m => m.level === 'error' && m.message.includes('Aufträge'))).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Connection errors
// ---------------------------------------------------------------------------

describe('validateModel – connection errors', () => {
  it('reports error for disconnected non-entry node (no incoming)', () => {
    const model = minimalModel();
    // Add orphan node
    model.nodes.push({
      id: 'orphan', name: 'Orphan', type: 'atomic',
      position: { x: 0, y: 200 }, leanCategory: 'unclassified',
    } as FrontendNodeConfig);
    const msgs = validateModel(model);
    expect(msgs.some(m => m.level === 'error' && m.message.includes('Orphan') && m.message.includes('eingehende'))).toBe(true);
  });

  it('reports error for disconnected non-exit node (no outgoing)', () => {
    const model = minimalModel();
    model.nodes.push({
      id: 'deadend', name: 'Sackgasse', type: 'atomic',
      position: { x: 0, y: 200 }, leanCategory: 'unclassified',
    } as FrontendNodeConfig);
    // Add incoming but no outgoing
    model.flows.push({ id: 'f-in', from: 'work', to: 'deadend' } as FrontendFlowConfig);
    const msgs = validateModel(model);
    expect(msgs.some(m => m.level === 'error' && m.message.includes('Sackgasse') && m.message.includes('ausgehende'))).toBe(true);
  });

  it('reports error for flow referencing unknown source node', () => {
    const model = minimalModel();
    model.flows.push({ id: 'bad', from: 'nonexistent', to: 'work' } as FrontendFlowConfig);
    const msgs = validateModel(model);
    expect(msgs.some(m => m.level === 'error' && m.message.includes('unbekannten Source'))).toBe(true);
  });

  it('reports error for flow referencing unknown target node', () => {
    const model = minimalModel();
    model.flows.push({ id: 'bad', from: 'work', to: 'nonexistent' } as FrontendFlowConfig);
    const msgs = validateModel(model);
    expect(msgs.some(m => m.level === 'error' && m.message.includes('unbekannten Target'))).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Resource errors
// ---------------------------------------------------------------------------

describe('validateModel – resource checks', () => {
  it('warns when atomic node has no resources', () => {
    const model = minimalModel();
    const workNode = model.nodes.find(n => n.id === 'work')! as any;
    workNode.processor = undefined;
    const msgs = validateModel(model);
    expect(msgs.some(m => m.level === 'warning' && m.message.includes('keine Ressourcen'))).toBe(true);
  });

  it('reports error when node references nonexistent resource', () => {
    const model = minimalModel();
    const workNode = model.nodes.find(n => n.id === 'work')! as any;
    workNode.processor = { resourceIds: ['ghost-team'] };
    const msgs = validateModel(model);
    expect(msgs.some(m => m.level === 'error' && m.message.includes('ghost-team'))).toBe(true);
  });

  it('reports info for unused resources', () => {
    const model = minimalModel();
    model.resources.push({ id: 'unused', name: 'Unused Team', type: 'human', count: 2 } as any);
    const msgs = validateModel(model);
    expect(msgs.some(m => m.level === 'info' && m.message.includes('Unused Team'))).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Multiple errors
// ---------------------------------------------------------------------------

describe('validateModel – accumulates all issues', () => {
  it('returns multiple errors for badly configured model', () => {
    const model: ProcessFlowModel = {
      id: 'bad',
      name: 'Bad',
      simulationConfig: { interval: '1h', steps: '1d', warmup: '0h', startDay: 'Monday', startTime: '09:00' },
      nodes: [
        { id: 'a', name: 'A', type: 'atomic', position: { x: 0, y: 0 }, leanCategory: 'unclassified' },
      ] as FrontendNodeConfig[],
      flows: [],
      resources: [],
      entities: [],
      metadata: { createdAt: Date.now(), updatedAt: Date.now(), version: 1 },
    };
    const msgs = validateModel(model);
    const errors = msgs.filter(m => m.level === 'error');
    // Missing: entry, exit, entities, node without connections
    expect(errors.length).toBeGreaterThanOrEqual(3);
  });
});
