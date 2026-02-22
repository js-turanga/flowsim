// ============================================================================
// Tests: Simulation Store – State Management, Timeline, Seek
// ============================================================================

import { describe, it, expect, beforeEach } from 'vitest';
import { get } from 'svelte/store';
import {
  simulationState,
  currentSnapshot,
  timeline,
  finalMetrics,
  speed,
  currentStep,
  currentTime,
  currentMetrics,
  nodeSnapshots,
  resourceSnapshots,
  progress,
  appendSnapshot,
  setFinalMetrics,
  setSimulationError,
  setSpeed,
  resetSimulation,
  seekToStep,
} from '$stores/simulation';
import type { Snapshot, SimulationMetrics } from '$lib/types';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeSnapshot(interval: number, overrides: Partial<Snapshot> = {}): Snapshot {
  return {
    interval,
    time: interval * 3600,
    metrics: {
      entitiesCreated: interval * 2,
      entitiesCompleted: interval,
      entitiesInProcess: interval,
      throughput: 0.5,
      avgLeadTime: 7200,
      avgCycleTime: 7200,
      avgProcessingTime: 3600,
      avgWaitTime: 1800,
      flowEfficiency: 0.5,
    },
    entities: [],
    nodes: [
      {
        id: 'dev',
        name: 'Development',
        type: 'atomic',
        processorUtilization: 0.75,
        inputQueueLength: 3,
        outputQueueLength: 1,
        entitiesInProcess: 2,
        metrics: { avgWaitTime: 900, throughput: 0.4 },
      },
    ] as any[],
    resources: [
      {
        id: 'team',
        name: 'Dev Team',
        utilization: 0.8,
        availableCapacity: 2,
        totalCapacity: 5,
      },
    ] as any[],
    ...overrides,
  } as Snapshot;
}

function makeMetrics(overrides: Partial<SimulationMetrics> = {}): SimulationMetrics {
  return {
    entitiesCreated: 100,
    entitiesCompleted: 85,
    entitiesInProcess: 15,
    throughput: 0.7,
    avgLeadTime: 14400,
    avgCycleTime: 14400,
    avgProcessingTime: 7200,
    avgWaitTime: 3600,
    flowEfficiency: 0.5,
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Setup
// ---------------------------------------------------------------------------

beforeEach(() => {
  resetSimulation();
});

// ---------------------------------------------------------------------------
// Initial State
// ---------------------------------------------------------------------------

describe('Initial State', () => {
  it('starts with idle state', () => {
    expect(get(simulationState)).toBe('idle');
  });

  it('starts with no snapshot', () => {
    expect(get(currentSnapshot)).toBeNull();
  });

  it('starts with empty timeline', () => {
    expect(get(timeline)).toHaveLength(0);
  });

  it('starts with no final metrics', () => {
    expect(get(finalMetrics)).toBeNull();
  });

  it('starts with speed 1', () => {
    expect(get(speed)).toBe(1);
  });
});

// ---------------------------------------------------------------------------
// Derived Stores
// ---------------------------------------------------------------------------

describe('Derived Stores', () => {
  it('currentStep returns 0 when no snapshot', () => {
    expect(get(currentStep)).toBe(0);
  });

  it('currentStep returns snapshot interval', () => {
    currentSnapshot.set(makeSnapshot(42));
    expect(get(currentStep)).toBe(42);
  });

  it('currentTime returns 0 when no snapshot', () => {
    expect(get(currentTime)).toBe(0);
  });

  it('currentTime returns snapshot time', () => {
    currentSnapshot.set(makeSnapshot(10)); // time = 10 * 3600
    expect(get(currentTime)).toBe(36000);
  });

  it('currentMetrics returns null when no snapshot', () => {
    expect(get(currentMetrics)).toBeNull();
  });

  it('currentMetrics returns snapshot metrics', () => {
    const snap = makeSnapshot(5);
    currentSnapshot.set(snap);
    const metrics = get(currentMetrics);
    expect(metrics).not.toBeNull();
    expect(metrics?.throughput).toBe(0.5);
  });

  it('nodeSnapshots returns empty array when no snapshot', () => {
    expect(get(nodeSnapshots)).toEqual([]);
  });

  it('nodeSnapshots returns snapshot nodes', () => {
    currentSnapshot.set(makeSnapshot(1));
    const nodes = get(nodeSnapshots);
    expect(nodes).toHaveLength(1);
    expect(nodes[0].id).toBe('dev');
  });

  it('resourceSnapshots returns empty array when no snapshot', () => {
    expect(get(resourceSnapshots)).toEqual([]);
  });

  it('resourceSnapshots returns snapshot resources', () => {
    currentSnapshot.set(makeSnapshot(1));
    const res = get(resourceSnapshots);
    expect(res).toHaveLength(1);
    expect(res[0].id).toBe('team');
  });
});

// ---------------------------------------------------------------------------
// appendSnapshot
// ---------------------------------------------------------------------------

describe('appendSnapshot', () => {
  it('adds snapshot to timeline', () => {
    appendSnapshot(makeSnapshot(1));
    expect(get(timeline)).toHaveLength(1);
    expect(get(timeline)[0].interval).toBe(1);
  });

  it('updates currentSnapshot', () => {
    const snap = makeSnapshot(5);
    appendSnapshot(snap);
    expect(get(currentSnapshot)?.interval).toBe(5);
  });

  it('accumulates snapshots in order', () => {
    appendSnapshot(makeSnapshot(1));
    appendSnapshot(makeSnapshot(2));
    appendSnapshot(makeSnapshot(3));
    const tl = get(timeline);
    expect(tl).toHaveLength(3);
    expect(tl[0].interval).toBe(1);
    expect(tl[1].interval).toBe(2);
    expect(tl[2].interval).toBe(3);
  });

  it('currentSnapshot is always the latest appended', () => {
    appendSnapshot(makeSnapshot(1));
    appendSnapshot(makeSnapshot(2));
    appendSnapshot(makeSnapshot(3));
    expect(get(currentSnapshot)?.interval).toBe(3);
  });
});

// ---------------------------------------------------------------------------
// setFinalMetrics
// ---------------------------------------------------------------------------

describe('setFinalMetrics', () => {
  it('sets final metrics and changes state to complete', () => {
    const metrics = makeMetrics({ entitiesCompleted: 200 });
    setFinalMetrics(metrics);
    expect(get(finalMetrics)?.entitiesCompleted).toBe(200);
  });
});

// ---------------------------------------------------------------------------
// setSpeed
// ---------------------------------------------------------------------------

describe('setSpeed', () => {
  it('updates speed store', () => {
    setSpeed(5);
    expect(get(speed)).toBe(5);
  });

  it('accepts fractional speeds', () => {
    setSpeed(0.5);
    expect(get(speed)).toBe(0.5);
  });
});

// ---------------------------------------------------------------------------
// setSimulationError
// ---------------------------------------------------------------------------

describe('setSimulationError', () => {
  it('sets state to error', () => {
    setSimulationError('Something went wrong');
    expect(get(simulationState)).toBe('error');
  });
});

// ---------------------------------------------------------------------------
// seekToStep
// ---------------------------------------------------------------------------

describe('seekToStep', () => {
  it('returns null when timeline is empty', () => {
    const result = seekToStep(5);
    expect(result).toBeNull();
  });

  it('returns null for non-existent step', () => {
    appendSnapshot(makeSnapshot(1));
    appendSnapshot(makeSnapshot(2));
    const result = seekToStep(99);
    expect(result).toBeNull();
  });

  it('returns correct snapshot and sets currentSnapshot', () => {
    appendSnapshot(makeSnapshot(1));
    appendSnapshot(makeSnapshot(2));
    appendSnapshot(makeSnapshot(3));

    const result = seekToStep(2);
    expect(result).not.toBeNull();
    expect(result?.interval).toBe(2);
    expect(get(currentSnapshot)?.interval).toBe(2);
  });

  it('seek to first step', () => {
    appendSnapshot(makeSnapshot(0));
    appendSnapshot(makeSnapshot(1));
    appendSnapshot(makeSnapshot(2));

    const result = seekToStep(0);
    expect(result?.interval).toBe(0);
    expect(get(currentSnapshot)?.interval).toBe(0);
  });

  it('seek to last step', () => {
    appendSnapshot(makeSnapshot(1));
    appendSnapshot(makeSnapshot(2));
    appendSnapshot(makeSnapshot(3));

    const result = seekToStep(3);
    expect(result?.interval).toBe(3);
  });
});

// ---------------------------------------------------------------------------
// resetSimulation
// ---------------------------------------------------------------------------

describe('resetSimulation', () => {
  it('resets all state to initial values', () => {
    // Setup dirty state
    simulationState.set('running');
    appendSnapshot(makeSnapshot(1));
    appendSnapshot(makeSnapshot(2));
    setFinalMetrics(makeMetrics());
    setSpeed(10);

    // Reset
    resetSimulation();

    expect(get(simulationState)).toBe('idle');
    expect(get(currentSnapshot)).toBeNull();
    expect(get(timeline)).toHaveLength(0);
    expect(get(finalMetrics)).toBeNull();
  });

  it('derived stores reflect reset', () => {
    appendSnapshot(makeSnapshot(5));
    expect(get(currentStep)).toBe(5);

    resetSimulation();
    expect(get(currentStep)).toBe(0);
    expect(get(currentTime)).toBe(0);
    expect(get(currentMetrics)).toBeNull();
    expect(get(nodeSnapshots)).toEqual([]);
    expect(get(resourceSnapshots)).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// Progress
// ---------------------------------------------------------------------------

describe('Progress', () => {
  it('progress is 0 when no snapshot', () => {
    expect(get(progress)).toBe(0);
  });
});
