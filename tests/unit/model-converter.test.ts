// ============================================================================
// Tests: Model Converter
// ============================================================================

import { describe, it, expect } from 'vitest';
import {
  NODE_VISUALS,
  LEAN_COLORS,
  modelToNodes,
  modelToEdges,
  flowNodesToPositions,
  getNodeVisuals,
  getUtilizationState,
} from '$lib/converters/model-converter';
import type { FrontendNodeConfig, FrontendFlowConfig, NodePosition } from '$lib/types';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeNode(id: string, type = 'atomic', position?: { x: number; y: number }): FrontendNodeConfig {
  return {
    id,
    name: `Node ${id}`,
    type: type as any,
    position: position ?? { x: 0, y: 0 },
    leanCategory: 'unclassified',
  } as FrontendNodeConfig;
}

function makeFlow(id: string, from: string, to: string, overrides: Partial<FrontendFlowConfig> = {}): FrontendFlowConfig {
  return { id, from, to, ...overrides } as FrontendFlowConfig;
}

// ---------------------------------------------------------------------------
// NODE_VISUALS & LEAN_COLORS
// ---------------------------------------------------------------------------

describe('NODE_VISUALS', () => {
  it('has entry for all standard types', () => {
    expect(NODE_VISUALS).toHaveProperty('entry');
    expect(NODE_VISUALS).toHaveProperty('atomic');
    expect(NODE_VISUALS).toHaveProperty('composite');
    expect(NODE_VISUALS).toHaveProperty('exit');
    expect(NODE_VISUALS).toHaveProperty('queue');
  });

  it('each visual has required fields', () => {
    for (const v of Object.values(NODE_VISUALS)) {
      expect(v).toHaveProperty('label');
      expect(v).toHaveProperty('icon');
      expect(v).toHaveProperty('color');
      expect(v).toHaveProperty('bgColor');
      expect(v).toHaveProperty('borderColor');
    }
  });
});

describe('LEAN_COLORS', () => {
  it('has all categories', () => {
    expect(LEAN_COLORS).toHaveProperty('value-add');
    expect(LEAN_COLORS).toHaveProperty('non-value-add');
    expect(LEAN_COLORS).toHaveProperty('necessary-nva');
    expect(LEAN_COLORS).toHaveProperty('unclassified');
  });
});

// ---------------------------------------------------------------------------
// modelToNodes
// ---------------------------------------------------------------------------

describe('modelToNodes', () => {
  it('returns empty array for empty input', () => {
    expect(modelToNodes([], new Map())).toEqual([]);
  });

  it('creates SvelteFlow nodes with correct IDs', () => {
    const nodes = [makeNode('a'), makeNode('b')];
    const result = modelToNodes(nodes, new Map());
    expect(result).toHaveLength(2);
    expect(result[0].id).toBe('a');
    expect(result[1].id).toBe('b');
  });

  it('uses positions from map when available', () => {
    const positions = new Map<string, NodePosition>([['a', { x: 100, y: 200 }]]);
    const nodes = [makeNode('a')];
    const result = modelToNodes(nodes, positions);
    expect(result[0].position).toEqual({ x: 100, y: 200 });
  });

  it('falls back to config position when not in map', () => {
    const nodes = [makeNode('a', 'atomic', { x: 50, y: 75 })];
    const result = modelToNodes(nodes, new Map());
    expect(result[0].position).toEqual({ x: 50, y: 75 });
  });

  it('falls back to index-based position when no position at all', () => {
    const node = { id: 'x', name: 'X', type: 'atomic' } as FrontendNodeConfig;
    const result = modelToNodes([node], new Map());
    expect(result[0].position.x).toBe(0); // index 0 * 250
    expect(result[0].position.y).toBe(100);
  });

  it('sets type to "stage" for all nodes', () => {
    const nodes = [makeNode('a', 'entry'), makeNode('b', 'exit')];
    const result = modelToNodes(nodes, new Map());
    result.forEach(n => expect(n.type).toBe('stage'));
  });

  it('attaches snapshot data when provided', () => {
    const nodes = [makeNode('a')];
    const snaps = [{ id: 'a', processorUtilization: 0.85 }] as any;
    const result = modelToNodes(nodes, new Map(), snaps);
    expect(result[0].data.snapshot?.processorUtilization).toBe(0.85);
  });
});

// ---------------------------------------------------------------------------
// modelToEdges
// ---------------------------------------------------------------------------

describe('modelToEdges', () => {
  it('returns empty for empty input', () => {
    expect(modelToEdges([])).toEqual([]);
  });

  it('creates edges with source/target from flows', () => {
    const flows = [makeFlow('f1', 'a', 'b')];
    const result = modelToEdges(flows);
    expect(result[0].source).toBe('a');
    expect(result[0].target).toBe('b');
  });

  it('uses explicit label from flow', () => {
    const flows = [makeFlow('f1', 'a', 'b', { label: 'Test Label' })];
    const result = modelToEdges(flows);
    expect(result[0].label).toBe('Test Label');
  });

  it('builds label from condition', () => {
    const flows = [makeFlow('f1', 'a', 'b', {
      condition: { attribute: 'priority', operator: '>', value: 80 }
    })];
    const result = modelToEdges(flows);
    expect(result[0].label).toBe('priority > 80');
  });

  it('labels default edges', () => {
    const flows = [makeFlow('f1', 'a', 'b', { isDefault: true })];
    const result = modelToEdges(flows);
    expect(result[0].label).toBe('Default');
  });

  it('sets animated flag', () => {
    const flows = [makeFlow('f1', 'a', 'b')];
    expect(modelToEdges(flows, false)[0].animated).toBe(false);
    expect(modelToEdges(flows, true)[0].animated).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// flowNodesToPositions
// ---------------------------------------------------------------------------

describe('flowNodesToPositions', () => {
  it('returns empty map for empty input', () => {
    expect(flowNodesToPositions([]).size).toBe(0);
  });

  it('extracts positions from nodes', () => {
    const nodes = [
      { id: 'a', position: { x: 10, y: 20 }, data: {} },
      { id: 'b', position: { x: 30, y: 40 }, data: {} },
    ] as any;
    const map = flowNodesToPositions(nodes);
    expect(map.get('a')).toEqual({ x: 10, y: 20 });
    expect(map.get('b')).toEqual({ x: 30, y: 40 });
  });
});

// ---------------------------------------------------------------------------
// Utility functions
// ---------------------------------------------------------------------------

describe('getNodeVisuals', () => {
  it('returns correct visuals for known types', () => {
    expect(getNodeVisuals('entry').icon).toBe('▶');
    expect(getNodeVisuals('exit').icon).toBe('⏹');
  });

  it('falls back to atomic for unknown type', () => {
    expect(getNodeVisuals('unknown')).toEqual(NODE_VISUALS['atomic']);
  });
});

describe('getUtilizationState', () => {
  it('returns normal for < 70%', () => {
    expect(getUtilizationState(0.5)).toBe('normal');
    expect(getUtilizationState(0.69)).toBe('normal');
  });

  it('returns warning for 70-90%', () => {
    expect(getUtilizationState(0.71)).toBe('warning');
    expect(getUtilizationState(0.89)).toBe('warning');
  });

  it('returns critical for > 90%', () => {
    expect(getUtilizationState(0.91)).toBe('critical');
    expect(getUtilizationState(1.0)).toBe('critical');
  });

  it('handles edge values', () => {
    expect(getUtilizationState(0.7)).toBe('normal');
    expect(getUtilizationState(0.9)).toBe('warning');
  });
});
