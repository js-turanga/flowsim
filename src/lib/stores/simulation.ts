// ============================================================================
// Simulation Store – Reactive state for simulation execution & results
// ============================================================================

import { writable, derived, get } from 'svelte/store';
import type {
  Snapshot,
  SimulationMetrics,
  NodeSnapshot,
  ResourceSnapshot,
  RunnerState,
} from '$lib/types';

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------

export const simulationState = writable<RunnerState>('idle');
export const currentSnapshot = writable<Snapshot | null>(null);
export const timeline = writable<Snapshot[]>([]);
export const finalMetrics = writable<SimulationMetrics | null>(null);
export const speed = writable<number>(1);

/** Internal – used by progress derived and resetSimulation */
const simulationError = writable<string | null>(null);
/** Internal – used by progress derived store */
const totalSteps = writable<number>(100);

// ---------------------------------------------------------------------------
// Derived
// ---------------------------------------------------------------------------

export const currentStep = derived(currentSnapshot, ($snap) =>
  $snap?.interval ?? 0
);
export const currentTime = derived(currentSnapshot, ($snap) =>
  $snap?.time ?? 0
);

export const currentMetrics = derived(currentSnapshot, ($snap) =>
  $snap?.metrics ?? null
);

export const nodeSnapshots = derived(currentSnapshot, ($snap): NodeSnapshot[] =>
  $snap?.nodes ?? []
);

export const resourceSnapshots = derived(currentSnapshot, ($snap): ResourceSnapshot[] =>
  $snap?.resources ?? []
);

export const progress = derived(
  [currentSnapshot, totalSteps],
  ([$snap, $total]) => {
    if (!$snap || $total === 0) return 0;
    return Math.min(100, ($snap.interval / $total) * 100);
  }
);

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------

export function appendSnapshot(snapshot: Snapshot): void {
  currentSnapshot.set(snapshot);
  timeline.update((t) => {
    const updated = [...t, snapshot];
    return updated.length > 1000 ? updated.slice(-1000) : updated;
  });
}

export function setFinalMetrics(metrics: SimulationMetrics): void {
  finalMetrics.set(metrics);
}

export function setSimulationError(error: string): void {
  simulationError.set(error);
  simulationState.set('error');
}

export function setSpeed(newSpeed: number): void {
  speed.set(newSpeed);
}

export function setTotalSteps(steps: number): void {
  totalSteps.set(steps);
}

export function resetSimulation(): void {
  simulationState.set('idle');
  currentSnapshot.set(null);
  timeline.set([]);
  finalMetrics.set(null);
  simulationError.set(null);
}

export function seekToStep(step: number): Snapshot | null {
  const tl = get(timeline);
  const snapshot = tl.find((s) => s.interval === step) ?? null;
  if (snapshot) {
    currentSnapshot.set(snapshot);
  }
  return snapshot;
}

// ─── Simulation Results (for analytics) ──────────────────────────────────

export interface EntityMetricData {
  id: string;
  type: string;
  priority: number;
  waitTime: number;
  leadTime: number;
  cycleTime: number;
  processingTime: number;
  flowEfficiency: number;
  path: string[];
}

export interface SimulationResultsData {
  entityMetrics: EntityMetricData[];
  entityPaths: string[][];
  utilizationTimeline: Record<string, number>[];
}

export const simulationResults = writable<SimulationResultsData | null>(null);

// ─── Scenario Store (SIM-030 to SIM-034) ─────────────────────────────────

export interface SavedScenario {
  id: string;
  name: string;
  description?: string;
  createdAt: number;
  config: Record<string, unknown>;
  metrics: SimulationMetrics | null;
  entityMetrics?: EntityMetricData[];
}

function createScenarioStore() {
  const key = 'synamo:scenarios';
  let initial: SavedScenario[] = [];
  if (typeof window !== 'undefined') {
    try {
      const saved = localStorage.getItem(key);
      if (saved) initial = JSON.parse(saved);
    } catch { /* */ }
  }
  const store = writable<SavedScenario[]>(initial);

  if (typeof window !== 'undefined') {
    store.subscribe(v => {
      try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* quota */ }
    });
  }

  return {
    ...store,
    save(name: string, description: string = '', config: Record<string, unknown> = {}, modelId?: string) {
      const metrics = get(finalMetrics);
      const results = get(simulationResults);
      const scenario: SavedScenario = {
        id: crypto.randomUUID(),
        name,
        description,
        createdAt: Date.now(),
        config,
        metrics,
        entityMetrics: results?.entityMetrics,
      };
      store.update(s => [scenario, ...s].slice(0, 20));

      if (modelId) {
        fetch('/api/simulations', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: scenario.id,
            model_id: modelId,
            name,
            config,
            metrics,
            snapshots: results?.entityMetrics ? [{ entityMetrics: results.entityMetrics }] : [],
            duration_ms: 0,
          }),
        }).catch(() => { /* offline */ });
      }

      return scenario.id;
    },
    remove(id: string) {
      store.update(s => s.filter(sc => sc.id !== id));
      fetch(`/api/simulations/${id}`, { method: 'DELETE' }).catch(() => {});
    },
    async loadFromServer(modelId: string): Promise<SavedScenario[]> {
      try {
        const res = await fetch(`/api/simulations?model_id=${modelId}`);
        if (!res.ok) return [];
        const data = await res.json();
        const runs = data.runs ?? [];
        return runs.map((r: Record<string, unknown>) => ({
          id: r.id as string,
          name: r.name as string,
          createdAt: r.created_at as number,
          config: {},
          metrics: null,
        }));
      } catch {
        return [];
      }
    },
    async loadRunDetail(id: string): Promise<SavedScenario | null> {
      try {
        const res = await fetch(`/api/simulations/${id}`);
        if (!res.ok) return null;
        const data = await res.json();
        return {
          id: data.id,
          name: data.name,
          createdAt: data.created_at,
          config: data.config ?? {},
          metrics: data.metrics ?? null,
          entityMetrics: data.snapshots?.[0]?.entityMetrics,
        };
      } catch {
        return null;
      }
    },
  };
}

export const scenarioStore = createScenarioStore();
