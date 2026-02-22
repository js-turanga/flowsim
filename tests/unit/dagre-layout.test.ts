// ============================================================================
// Tests: Dagre Auto-Layout
// ============================================================================

import { describe, it, expect } from 'vitest';
import { getLayoutedElements, type LayoutOptions } from '$lib/layout/dagre-layout';
import type { Node, Edge } from '@xyflow/svelte';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeNodes(count: number): Node[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `node-${i}`,
    type: 'stage',
    position: { x: 0, y: 0 },
    data: {}
  }));
}

function linearEdges(nodeCount: number): Edge[] {
  return Array.from({ length: nodeCount - 1 }, (_, i) => ({
    id: `edge-${i}`,
    source: `node-${i}`,
    target: `node-${i + 1}`,
  }));
}

// ---------------------------------------------------------------------------
// Layout
// ---------------------------------------------------------------------------

describe('getLayoutedElements', () => {
  it('returns same number of nodes and edges', () => {
    const nodes = makeNodes(5);
    const edges = linearEdges(5);
    const result = getLayoutedElements(nodes, edges);
    expect(result.nodes).toHaveLength(5);
    expect(result.edges).toHaveLength(4);
  });

  it('assigns unique positions to all nodes', () => {
    const nodes = makeNodes(4);
    const edges = linearEdges(4);
    const result = getLayoutedElements(nodes, edges);
    const positions = result.nodes.map(n => `${n.position.x},${n.position.y}`);
    const unique = new Set(positions);
    expect(unique.size).toBe(4);
  });

  it('LR layout: nodes progress left-to-right', () => {
    const nodes = makeNodes(3);
    const edges = linearEdges(3);
    const result = getLayoutedElements(nodes, edges, { direction: 'LR' });
    // Each node should have increasing x
    expect(result.nodes[0].position.x).toBeLessThan(result.nodes[1].position.x);
    expect(result.nodes[1].position.x).toBeLessThan(result.nodes[2].position.x);
  });

  it('TB layout: nodes progress top-to-bottom', () => {
    const nodes = makeNodes(3);
    const edges = linearEdges(3);
    const result = getLayoutedElements(nodes, edges, { direction: 'TB' });
    // Each node should have increasing y
    expect(result.nodes[0].position.y).toBeLessThan(result.nodes[1].position.y);
    expect(result.nodes[1].position.y).toBeLessThan(result.nodes[2].position.y);
  });

  it('handles single node', () => {
    const nodes = makeNodes(1);
    const result = getLayoutedElements(nodes, []);
    expect(result.nodes).toHaveLength(1);
    expect(result.nodes[0].position.x).toBeGreaterThanOrEqual(0);
  });

  it('handles empty input', () => {
    const result = getLayoutedElements([], []);
    expect(result.nodes).toEqual([]);
    expect(result.edges).toEqual([]);
  });

  it('preserves node data and type', () => {
    const nodes: Node[] = [{
      id: 'a',
      type: 'stage',
      position: { x: 0, y: 0 },
      data: { label: 'Test', custom: true }
    }];
    const result = getLayoutedElements(nodes, []);
    expect(result.nodes[0].type).toBe('stage');
    expect(result.nodes[0].data.label).toBe('Test');
    expect(result.nodes[0].data.custom).toBe(true);
  });

  it('respects custom spacing options', () => {
    const nodes = makeNodes(3);
    const edges = linearEdges(3);

    const tight = getLayoutedElements(nodes, edges, { rankSep: 20, nodeSep: 10 });
    const loose = getLayoutedElements(nodes, edges, { rankSep: 200, nodeSep: 100 });

    // Loose layout should span more space
    const tightWidth = Math.max(...tight.nodes.map(n => n.position.x)) - Math.min(...tight.nodes.map(n => n.position.x));
    const looseWidth = Math.max(...loose.nodes.map(n => n.position.x)) - Math.min(...loose.nodes.map(n => n.position.x));
    expect(looseWidth).toBeGreaterThan(tightWidth);
  });

  it('handles graph with branching', () => {
    const nodes: Node[] = [
      { id: 'start', type: 'stage', position: { x: 0, y: 0 }, data: {} },
      { id: 'a', type: 'stage', position: { x: 0, y: 0 }, data: {} },
      { id: 'b', type: 'stage', position: { x: 0, y: 0 }, data: {} },
      { id: 'end', type: 'stage', position: { x: 0, y: 0 }, data: {} },
    ];
    const edges: Edge[] = [
      { id: 'e1', source: 'start', target: 'a' },
      { id: 'e2', source: 'start', target: 'b' },
      { id: 'e3', source: 'a', target: 'end' },
      { id: 'e4', source: 'b', target: 'end' },
    ];
    const result = getLayoutedElements(nodes, edges);
    expect(result.nodes).toHaveLength(4);
    // Branches a and b should have different y positions
    const posA = result.nodes.find(n => n.id === 'a')!.position;
    const posB = result.nodes.find(n => n.id === 'b')!.position;
    expect(posA.y).not.toBe(posB.y);
  });
});
