// ============================================================================
// Integration Tests: Simulation Runner – End-to-End Flows
// ============================================================================
// These tests require the SYNAMO library to be linked.
// Run with: bun test tests/integration/
// ============================================================================

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { SimulationRunner, validateModel } from '$lib/services/simulation-runner';
import { createProductionLine, createReworkModel, createComplexValueStream } from '$lib/models/examples';
import type { ProcessFlowModel, Snapshot } from '$lib/types';

// ---------------------------------------------------------------------------
// Runner lifecycle
// ---------------------------------------------------------------------------

describe('SimulationRunner lifecycle', () => {
  let runner: SimulationRunner;

  beforeEach(() => {
    runner = new SimulationRunner();
  });

  it('initializes in idle state', () => {
    expect(runner.getState()).toBe('idle');
  });

  it('transitions to running on start', async () => {
    const model = createProductionLine();
    await runner.start(model);
    expect(runner.getState()).toBe('running');
  });

  it('transitions to stopped on stop', async () => {
    const model = createProductionLine();
    await runner.start(model);
    runner.stop();
    expect(runner.getState()).toBe('stopped');
  });

  it('can be reset after stop', async () => {
    const model = createProductionLine();
    await runner.start(model);
    runner.stop();
    runner.reset();
    expect(runner.getState()).toBe('idle');
  });
});

// ---------------------------------------------------------------------------
// Simulation execution
// ---------------------------------------------------------------------------

describe('SimulationRunner execution', () => {
  it('emits snapshots via callback', async () => {
    const runner = new SimulationRunner();
    const model = createProductionLine();
    const snapshots: Snapshot[] = [];

    runner.onInterval((snapshot) => {
      snapshots.push(snapshot);
    });

    await runner.runToCompletion(model);

    expect(snapshots.length).toBeGreaterThan(0);
    expect(snapshots[0]).toHaveProperty('interval');
    expect(snapshots[0]).toHaveProperty('metrics');
    expect(snapshots[0]).toHaveProperty('nodes');
  });

  it('step() advances exactly one interval', async () => {
    const runner = new SimulationRunner();
    const model = createProductionLine();
    await runner.start(model);

    const snap1 = await runner.step();
    expect(snap1?.interval).toBe(1);

    const snap2 = await runner.step();
    expect(snap2?.interval).toBe(2);

    runner.stop();
  });

  it('produces valid metrics at completion', async () => {
    const runner = new SimulationRunner();
    const model = createProductionLine();
    const final = await runner.runToCompletion(model);

    expect(final).toBeTruthy();
    expect(final!.metrics.entitiesCreated).toBeGreaterThan(0);
    expect(final!.metrics.throughput).toBeGreaterThanOrEqual(0);
  });
});

// ---------------------------------------------------------------------------
// Example model integration
// ---------------------------------------------------------------------------

describe('Example models run successfully', () => {
  it('Production Line completes without errors', async () => {
    const runner = new SimulationRunner();
    const model = createProductionLine();
    const final = await runner.runToCompletion(model);
    expect(final).toBeTruthy();
    expect(final!.metrics.entitiesCompleted).toBeGreaterThan(0);
  });

  it('Rework Model completes without errors', async () => {
    const runner = new SimulationRunner();
    const model = createReworkModel();
    const final = await runner.runToCompletion(model);
    expect(final).toBeTruthy();
  });

  it('Complex Value Stream completes without errors', async () => {
    const runner = new SimulationRunner();
    const model = createComplexValueStream();
    const final = await runner.runToCompletion(model);
    expect(final).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------
// Validation + Simulation
// ---------------------------------------------------------------------------

describe('Validation gates simulation', () => {
  it('valid model has no blocking errors', () => {
    const model = createProductionLine();
    const messages = validateModel(model);
    const errors = messages.filter(m => m.level === 'error');
    expect(errors).toHaveLength(0);
  });

  it('invalid model cannot produce meaningful simulation', () => {
    const model: ProcessFlowModel = {
      id: 'empty',
      name: 'Empty',
      simulationConfig: { interval: '1h', steps: '1d', warmup: '0h', startDay: 'Monday', startTime: '09:00' },
      nodes: [],
      flows: [],
      resources: [],
      entities: [],
      metadata: { createdAt: Date.now(), updatedAt: Date.now(), version: 1 },
    };
    const messages = validateModel(model);
    const errors = messages.filter(m => m.level === 'error');
    expect(errors.length).toBeGreaterThan(0);
  });
});
