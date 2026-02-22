// ============================================================================
// Tests: Version History Store
// ============================================================================

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { get } from 'svelte/store';
import { versionHistory } from '$stores/version-history';
import type { ProcessFlowModel } from '$lib/types';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeModel(name = 'Test Model', nodeCount = 2): ProcessFlowModel {
  const nodes = Array.from({ length: nodeCount }, (_, i) => ({
    id: `node-${i}`,
    name: `Node ${i}`,
    type: i === 0 ? 'entry' : i === nodeCount - 1 ? 'exit' : 'atomic',
    position: { x: i * 200, y: 0 },
    leanCategory: 'unclassified',
  }));

  return {
    id: `model-${Date.now()}`,
    name,
    simulationConfig: {
      interval: '1h',
      steps: '7d',
      warmup: '1d',
      startDay: 'Monday',
      startTime: '09:00',
    },
    nodes: nodes as any[],
    flows: [],
    resources: [],
    entities: [],
    metadata: { createdAt: Date.now(), updatedAt: Date.now(), version: 1 },
  };
}

function makePositions(nodeCount = 2): Map<string, { x: number; y: number }> {
  const pos = new Map<string, { x: number; y: number }>();
  for (let i = 0; i < nodeCount; i++) {
    pos.set(`node-${i}`, { x: i * 200, y: 0 });
  }
  return pos;
}

// ---------------------------------------------------------------------------
// Setup
// ---------------------------------------------------------------------------

beforeEach(() => {
  versionHistory.clearAll();
});

// ---------------------------------------------------------------------------
// Capture
// ---------------------------------------------------------------------------

describe('capture', () => {
  it('creates a snapshot and returns its ID', () => {
    const model = makeModel();
    const positions = makePositions();
    const id = versionHistory.capture(model, positions);
    expect(id).toBeTruthy();
    expect(typeof id).toBe('string');
  });

  it('snapshot appears in the store', () => {
    const model = makeModel('Snapshot Test', 3);
    versionHistory.capture(model, makePositions(3));
    const list = get(versionHistory);
    expect(list).toHaveLength(1);
    expect(list[0].nodeCount).toBe(3);
    expect(list[0].flowCount).toBe(0);
  });

  it('newest snapshot is first', () => {
    versionHistory.capture(makeModel('First'), makePositions());
    versionHistory.capture(makeModel('Second'), makePositions());
    versionHistory.capture(makeModel('Third'), makePositions());
    const list = get(versionHistory);
    expect(list).toHaveLength(3);
    // Newest first
    expect(list[0].timestamp).toBeGreaterThanOrEqual(list[1].timestamp);
    expect(list[1].timestamp).toBeGreaterThanOrEqual(list[2].timestamp);
  });

  it('uses correct trigger type', () => {
    versionHistory.capture(makeModel(), makePositions(), 'auto');
    versionHistory.capture(makeModel(), makePositions(), 'manual');
    versionHistory.capture(makeModel(), makePositions(), 'before-import');
    versionHistory.capture(makeModel(), makePositions(), 'before-load');
    const list = get(versionHistory);
    const triggers = list.map(s => s.trigger);
    expect(triggers).toContain('auto');
    expect(triggers).toContain('manual');
    expect(triggers).toContain('before-import');
    expect(triggers).toContain('before-load');
  });

  it('auto-generates label when not provided', () => {
    versionHistory.capture(makeModel(), makePositions(), 'auto');
    const list = get(versionHistory);
    expect(list[0].label).toContain('Auto-Speicherung');
  });

  it('uses custom label when provided', () => {
    versionHistory.capture(makeModel(), makePositions(), 'manual', 'Mein Checkpoint');
    const list = get(versionHistory);
    expect(list[0].label).toBe('Mein Checkpoint');
  });

  it('stores serialized model JSON', () => {
    const model = makeModel('JSON Test');
    versionHistory.capture(model, makePositions());
    const list = get(versionHistory);
    const parsed = JSON.parse(list[0].modelJSON);
    expect(parsed.name).toBe('JSON Test');
  });

  it('stores serialized positions JSON', () => {
    const positions = makePositions(3);
    versionHistory.capture(makeModel('', 3), positions);
    const list = get(versionHistory);
    const parsed = JSON.parse(list[0].positionsJSON);
    expect(parsed['node-0']).toEqual({ x: 0, y: 0 });
    expect(parsed['node-1']).toEqual({ x: 200, y: 0 });
    expect(parsed['node-2']).toEqual({ x: 400, y: 0 });
  });
});

// ---------------------------------------------------------------------------
// getSnapshot
// ---------------------------------------------------------------------------

describe('getSnapshot', () => {
  it('returns model and positions for valid ID', () => {
    const model = makeModel('Restore Test', 4);
    const positions = makePositions(4);
    const id = versionHistory.capture(model, positions, 'manual');

    const restored = versionHistory.getSnapshot(id);
    expect(restored).not.toBeNull();
    expect(restored!.model.name).toBe('Restore Test');
    expect(restored!.model.nodes).toHaveLength(4);
    expect(restored!.positions.size).toBe(4);
    expect(restored!.positions.get('node-0')).toEqual({ x: 0, y: 0 });
  });

  it('returns null for unknown ID', () => {
    expect(versionHistory.getSnapshot('non-existent')).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// rename
// ---------------------------------------------------------------------------

describe('rename', () => {
  it('updates snapshot label', () => {
    const id = versionHistory.capture(makeModel(), makePositions(), 'auto');
    versionHistory.rename(id, 'Neuer Name');
    const list = get(versionHistory);
    const snap = list.find(s => s.id === id);
    expect(snap?.label).toBe('Neuer Name');
  });

  it('does not affect other snapshots', () => {
    const id1 = versionHistory.capture(makeModel(), makePositions(), 'manual', 'A');
    const id2 = versionHistory.capture(makeModel(), makePositions(), 'manual', 'B');
    versionHistory.rename(id1, 'Updated A');
    const list = get(versionHistory);
    expect(list.find(s => s.id === id1)?.label).toBe('Updated A');
    expect(list.find(s => s.id === id2)?.label).toBe('B');
  });
});

// ---------------------------------------------------------------------------
// remove
// ---------------------------------------------------------------------------

describe('remove', () => {
  it('deletes a snapshot by ID', () => {
    const id = versionHistory.capture(makeModel(), makePositions());
    expect(get(versionHistory)).toHaveLength(1);
    versionHistory.remove(id);
    expect(get(versionHistory)).toHaveLength(0);
  });

  it('does not affect other snapshots', () => {
    versionHistory.capture(makeModel(), makePositions());
    const id2 = versionHistory.capture(makeModel(), makePositions());
    versionHistory.capture(makeModel(), makePositions());
    versionHistory.remove(id2);
    expect(get(versionHistory)).toHaveLength(2);
  });
});

// ---------------------------------------------------------------------------
// clearAuto
// ---------------------------------------------------------------------------

describe('clearAuto', () => {
  it('removes auto snapshots but keeps manual ones', () => {
    versionHistory.capture(makeModel(), makePositions(), 'auto');
    versionHistory.capture(makeModel(), makePositions(), 'auto');
    versionHistory.capture(makeModel(), makePositions(), 'manual', 'Keep me');
    versionHistory.capture(makeModel(), makePositions(), 'auto');

    expect(get(versionHistory)).toHaveLength(4);
    versionHistory.clearAuto();
    const remaining = get(versionHistory);
    expect(remaining).toHaveLength(1);
    expect(remaining[0].label).toBe('Keep me');
    expect(remaining[0].trigger).toBe('manual');
  });

  it('removes before-import and before-load too', () => {
    versionHistory.capture(makeModel(), makePositions(), 'before-import');
    versionHistory.capture(makeModel(), makePositions(), 'before-load');
    versionHistory.capture(makeModel(), makePositions(), 'manual', 'Safe');

    versionHistory.clearAuto();
    const remaining = get(versionHistory);
    expect(remaining).toHaveLength(1);
    expect(remaining[0].trigger).toBe('manual');
  });
});

// ---------------------------------------------------------------------------
// clearAll
// ---------------------------------------------------------------------------

describe('clearAll', () => {
  it('removes all snapshots including manual', () => {
    versionHistory.capture(makeModel(), makePositions(), 'auto');
    versionHistory.capture(makeModel(), makePositions(), 'manual');
    expect(get(versionHistory)).toHaveLength(2);

    versionHistory.clearAll();
    expect(get(versionHistory)).toHaveLength(0);
  });
});

// ---------------------------------------------------------------------------
// Capacity limit
// ---------------------------------------------------------------------------

describe('Capacity Limit', () => {
  it('trims to MAX_SNAPSHOTS (30)', () => {
    // Create 35 snapshots – should be trimmed to 30
    for (let i = 0; i < 35; i++) {
      versionHistory.capture(makeModel(), makePositions(), 'auto');
    }
    const list = get(versionHistory);
    expect(list.length).toBeLessThanOrEqual(30);
  });

  it('prioritizes manual snapshots during trimming', () => {
    // Fill with 25 auto
    for (let i = 0; i < 25; i++) {
      versionHistory.capture(makeModel(), makePositions(), 'auto');
    }
    // Add 10 manual (total = 35, over limit)
    for (let i = 0; i < 10; i++) {
      versionHistory.capture(makeModel(), makePositions(), 'manual', `Manual ${i}`);
    }

    const list = get(versionHistory);
    expect(list.length).toBeLessThanOrEqual(30);
    // All 10 manual should still be present
    const manualCount = list.filter(s => s.trigger === 'manual').length;
    expect(manualCount).toBe(10);
  });
});

// ---------------------------------------------------------------------------
// Label Generation
// ---------------------------------------------------------------------------

describe('Label Generation', () => {
  it('auto trigger includes "Auto-Speicherung"', () => {
    versionHistory.capture(makeModel(), makePositions(), 'auto');
    expect(get(versionHistory)[0].label).toContain('Auto-Speicherung');
  });

  it('manual trigger includes "Manuell"', () => {
    versionHistory.capture(makeModel(), makePositions(), 'manual');
    expect(get(versionHistory)[0].label).toContain('Manuell');
  });

  it('before-import trigger includes "Vor Import"', () => {
    versionHistory.capture(makeModel(), makePositions(), 'before-import');
    expect(get(versionHistory)[0].label).toContain('Vor Import');
  });

  it('before-load trigger includes model name', () => {
    versionHistory.capture(makeModel('Mein Modell'), makePositions(), 'before-load');
    expect(get(versionHistory)[0].label).toContain('Mein Modell');
  });
});
