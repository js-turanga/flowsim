// ============================================================================
// SimulationRunner – Bridge between Frontend State and SYNAMO Engine
// ============================================================================
// SYNAMO's Simulation class uses an async generator internally.
// - start() initializes the engine and generator
// - step() advances one interval, returns a Snapshot
// - run() runs all steps, returns the final Snapshot
// - pause()/resume()/stop() control execution
// - on('interval', cb) fires after each interval with the Snapshot
//
// Architecture: SYNAMO runs on the main thread (its async generator uses
// setTimeout for speed control). Snapshots are pushed into Svelte stores
// for reactive UI updates. For the MVP this is fine; a Web Worker approach
// can be added later for heavy models.
// ============================================================================

import { Simulation } from 'synamo';
import type {
  ProcessFlowModel,
  FrontendNodeConfig,
  FrontendFlowConfig,
  FrontendResourceConfig,
  FrontendEntityConfig,
  FrontendSimulationConfig,
  FrontendDistribution,
  Snapshot,
  SimulationConfig,
  NodeConfig,
  FlowConfig,
  ResourceConfig,
  EntityTypeConfig,
  TimeDistribution,
  SimulationMetrics,
  ValidationMessage,
  WeekDay,
} from '$lib/types';

// ---------------------------------------------------------------------------
// Model-to-SYNAMO conversion
// ---------------------------------------------------------------------------

/**
 * Convert frontend distribution to SYNAMO format.
 * Key fix: Frontend uses `mean` for exponential (user-friendly),
 * but SYNAMO API expects `lambda` (lambda = 1/mean). (Bug 4.6)
 */
function convertDistribution(dist: FrontendDistribution | undefined): TimeDistribution | undefined {
  if (!dist) return undefined;
  switch (dist.type) {
    case 'constant':
      return { type: 'constant', value: dist.value ?? 1 };
    case 'uniform':
      return { type: 'uniform', min: dist.min ?? 1, max: dist.max ?? 10 };
    case 'exponential':
      // Frontend stores 'mean'; SYNAMO expects 'lambda' (lambda = 1/mean)
      if (dist.mean != null) {
        return { type: 'exponential', lambda: dist.mean > 0 ? 1 / dist.mean : 0.1 };
      }
      return dist as unknown as TimeDistribution;
    case 'normal':
      return { type: 'normal', mean: dist.mean ?? 5, stdDev: dist.stdDev ?? 1 };
    case 'triangular':
      return { type: 'triangular', min: dist.min ?? 1, mode: dist.mode ?? 5, max: dist.max ?? 10 };
    default:
      return dist as unknown as TimeDistribution;
  }
}

function toSimulationConfig(
  modelId: string,
  modelName: string,
  cfg: FrontendSimulationConfig
): SimulationConfig {
  return {
    id: modelId,
    name: modelName,
    interval: cfg.interval,              // SYNAMO accepts time strings
    steps: cfg.steps,
    warmup: cfg.warmup,
    start: {
      day: cfg.startDay as WeekDay,
      time: cfg.startTime,
    },
    seed: cfg.seed,
    speed: 100,                          // Start at max speed; UI controls override
  };
}

function toNodeConfigs(nodes: FrontendNodeConfig[]): NodeConfig[] {
  return nodes.map((n) => {
    const config: NodeConfig = {
      id: n.id,
      name: n.name,
      type: n.type,
    };
    if (n.processor) {
      config.processor = {
        resourceIds: n.processor.resourceIds,
        wipLimit: n.processor.wipLimit,
        batchProcessing: n.processor.batchProcessing,
      };
    }
    // Pass processingDistribution to SYNAMO (converted)
    // If an atomic node has no distribution, provide a sensible default
    const dist = n.processingDistribution
      ?? (n.type === 'atomic' ? { type: 'constant' as const, value: 1 } : undefined);
    if (dist) {
      (config as Record<string, unknown>).processingDistribution = convertDistribution(dist);
    }
    if (n.inputQueue) {
      config.inputQueue = {
        strategy: n.inputQueue.strategy,
        capacity: n.inputQueue.capacity,
      };
    }
    if (n.childNodeIds) {
      config.childNodeIds = n.childNodeIds;
    }
    return config;
  });
}

function toFlowConfigs(flows: FrontendFlowConfig[]): FlowConfig[] {
  return flows.map((f) => {
    const config: FlowConfig = {
      id: f.id,
      from: f.from,
      to: f.to,
    };
    if (f.condition) {
      config.condition = {
        attribute: f.condition.attribute,
        operator: f.condition.operator,
        value: f.condition.value,
      };
    }
    if (f.isDefault) config.isDefault = true;
    if (f.transportTime) config.transportTime = f.transportTime;
    return config;
  });
}

function toResourceConfigs(resources: FrontendResourceConfig[]): ResourceConfig[] {
  return resources.map((r) => ({
    id: r.id,
    name: r.name,
    type: r.type,
    count: r.count,
    availability: r.availability,
  }));
}

function toEntityConfigs(entities: FrontendEntityConfig[]): EntityTypeConfig[] {
  return entities.map((e) => ({
    type: e.type,
    count: e.count,
    priority: e.priority,
    complexity: e.complexity,
    arrivalDistribution: convertDistribution(e.arrivalDistribution),
    attributes: e.attributes,
  }));
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

export function validateModel(model: ProcessFlowModel): ValidationMessage[] {
  const messages: ValidationMessage[] = [];

  // Must have nodes
  if (model.nodes.length === 0) {
    messages.push({ level: 'error', message: 'Modell hat keine Prozessschritte.' });
    return messages;
  }

  // Must have entry node
  const entries = model.nodes.filter((n) => n.type === 'entry');
  if (entries.length === 0) {
    messages.push({ level: 'error', message: 'Kein Eingangs-Node (Source) definiert.' });
  }

  // Must have exit node
  const exits = model.nodes.filter((n) => n.type === 'exit');
  if (exits.length === 0) {
    messages.push({ level: 'error', message: 'Kein Ausgangs-Node (Sink) definiert.' });
  }

  // Must have entities
  if (model.entities.length === 0) {
    messages.push({ level: 'error', message: 'Keine Aufträge (Entities) definiert.' });
  }

  // Check each node has connections
  const nodeIds = new Set(model.nodes.map((n) => n.id));
  for (const node of model.nodes) {
    const hasIncoming = model.flows.some((f) => f.to === node.id);
    const hasOutgoing = model.flows.some((f) => f.from === node.id);

    if (node.type !== 'entry' && !hasIncoming) {
      messages.push({
        level: 'error',
        message: `"${node.name}" hat keine eingehende Verbindung.`,
        nodeId: node.id,
      });
    }
    if (node.type !== 'exit' && !hasOutgoing) {
      messages.push({
        level: 'error',
        message: `"${node.name}" hat keine ausgehende Verbindung.`,
        nodeId: node.id,
      });
    }
  }

  // Check flows reference valid nodes
  for (const flow of model.flows) {
    if (!nodeIds.has(flow.from)) {
      messages.push({
        level: 'error',
        message: `Flow "${flow.id}" referenziert unbekannten Source-Node.`,
        flowId: flow.id,
      });
    }
    if (!nodeIds.has(flow.to)) {
      messages.push({
        level: 'error',
        message: `Flow "${flow.id}" referenziert unbekannten Target-Node.`,
        flowId: flow.id,
      });
    }
  }

  // Check atomic nodes have resources (warning)
  for (const node of model.nodes) {
    if (node.type === 'atomic') {
      if (!node.processor || node.processor.resourceIds.length === 0) {
        messages.push({
          level: 'warning',
          message: `"${node.name}" hat keine Ressourcen zugewiesen.`,
          nodeId: node.id,
        });
      } else {
        // Verify referenced resources exist
        for (const rid of node.processor.resourceIds) {
          if (!model.resources.find((r) => r.id === rid)) {
            messages.push({
              level: 'error',
              message: `"${node.name}" referenziert unbekannte Ressource "${rid}".`,
              nodeId: node.id,
              resourceId: rid,
            });
          }
        }
      }
    }
  }

  // Check unused resources (info)
  const usedResourceIds = new Set(
    model.nodes
      .filter((n) => n.processor)
      .flatMap((n) => n.processor!.resourceIds)
  );
  for (const res of model.resources) {
    if (!usedResourceIds.has(res.id)) {
      messages.push({
        level: 'info',
        message: `Ressource "${res.name}" wird von keinem Prozessschritt verwendet.`,
        resourceId: res.id,
      });
    }
  }

  // ─── ED-042: Exhaustive routing check ─────────────────────────────
  for (const node of model.nodes) {
    if (node.type === 'exit') continue;
    const outgoing = model.flows.filter(f => f.from === node.id);
    if (outgoing.length > 1) {
      const hasConditions = outgoing.some(f => f.condition);
      const hasDefault = outgoing.some(f => f.isDefault);
      if (hasConditions && !hasDefault) {
        messages.push({
          level: 'error',
          message: `"${node.name}" hat bedingte Flows aber keinen Default-Flow. Aufträge könnten steckenbleiben.`,
          nodeId: node.id,
        });
      }
    }
  }

  // ─── UX-022: WIP-Limit without queue capacity warning ────────────
  for (const node of model.nodes) {
    if (node.type !== 'atomic') continue;
    if (node.processor?.wipLimit && (!node.inputQueue?.capacity || node.inputQueue.capacity < 0)) {
      messages.push({
        level: 'warning',
        message: `"${node.name}" hat WIP-Limit aber unbegrenzte Queue-Kapazität.`,
        nodeId: node.id,
      });
    }
  }

  // ─── RES-022: Resource skill conflict check ──────────────────────
  for (const node of model.nodes) {
    if (node.type !== 'atomic' || !node.processor) continue;
    // Check if node has skill requirements defined
    const requiredSkills = node.requiredSkills;
    if (!requiredSkills?.length) continue;

    for (const rid of node.processor.resourceIds) {
      const res = model.resources.find(r => r.id === rid);
      if (!res) continue;
      const resSkills = res.skills ?? [];
      for (const reqSkill of requiredSkills) {
        if (!resSkills.includes(reqSkill)) {
          messages.push({
            level: 'error',
            message: `"${node.name}" benötigt Skill "${reqSkill}", aber "${res.name}" hat diesen nicht.`,
            nodeId: node.id,
            resourceId: rid,
          });
        }
      }
    }

    // Also check if ANY resource has the required skills
    const allResourceSkills = new Set(
      node.processor.resourceIds
        .map(rid => model.resources.find(r => r.id === rid))
        .filter(Boolean)
        .flatMap(r => r!.skills ?? [])
    );
    for (const reqSkill of requiredSkills) {
      if (!allResourceSkills.has(reqSkill)) {
        messages.push({
          level: 'error',
          message: `"${node.name}" benötigt Skill "${reqSkill}", aber keine zugewiesene Ressource hat diesen Skill.`,
          nodeId: node.id,
        });
      }
    }
  }

  // ─── Missing processingDistribution warning ──────────────────────
  for (const node of model.nodes) {
    if (node.type !== 'atomic') continue;
    if (!node.processingDistribution) {
      messages.push({
        level: 'warning',
        message: `"${node.name}" hat keine Prozesszeit definiert – Default (konstant 1h) wird verwendet.`,
        nodeId: node.id,
      });
    }
  }

  // ─── Source without entities warning ─────────────────────────────
  if (entries.length > 0 && model.entities.length > 0) {
    for (const entity of model.entities) {
      if (!entity.arrivalDistribution) {
        messages.push({
          level: 'warning',
          message: `Auftragstyp "${entity.type}" hat keine Ankunftsrate definiert.`,
        });
      }
    }
  }

  return messages;
}

// ---------------------------------------------------------------------------
// SimulationRunner
// ---------------------------------------------------------------------------

type RunnerCallback = (event: {
  type: 'snapshot' | 'complete' | 'error' | 'state-change';
  snapshot?: Snapshot;
  metrics?: SimulationMetrics;
  error?: string;
  state?: string;
}) => void;

export class SimulationRunner {
  private sim: Simulation | null = null;
  private running = false;
  private callback: RunnerCallback;

  constructor(callback: RunnerCallback) {
    this.callback = callback;
  }

  /** Build and start a simulation from a ProcessFlowModel */
  async start(model: ProcessFlowModel): Promise<void> {
    // 1. Validate
    const errors = validateModel(model).filter((m) => m.level === 'error');
    if (errors.length > 0) {
      this.callback({
        type: 'error',
        error: `Modell hat ${errors.length} Fehler: ${errors[0].message}`,
      });
      return;
    }

    // 2. Create SYNAMO Simulation instance
    const simConfig = toSimulationConfig(
      model.id,
      model.name,
      model.simulationConfig
    );
    this.sim = new Simulation(simConfig);

    // 3. Add resources first (nodes reference them)
    const resourceConfigs = toResourceConfigs(model.resources);
    for (const rc of resourceConfigs) {
      this.sim.addResource(rc);
    }

    // 4. Add nodes
    const nodeConfigs = toNodeConfigs(model.nodes);
    for (const nc of nodeConfigs) {
      this.sim.addNode(nc);
    }

    // 5. Add flows
    const flowConfigs = toFlowConfigs(model.flows);
    for (const fc of flowConfigs) {
      this.sim.addFlow(fc);
    }

    // 6. Add entities
    const entityConfigs = toEntityConfigs(model.entities);
    for (const ec of entityConfigs) {
      this.sim.addEntity(ec);
    }

    // 7. Register event listeners
    this.sim.on('interval', (data: unknown) => {
      const snapshot = data as Snapshot;
      this.callback({ type: 'snapshot', snapshot });
    });

    this.sim.on('complete', () => {
      this.running = false;
      const lastSnapshot = this.sim?.getCurrentSnapshot();
      this.callback({
        type: 'complete',
        snapshot: lastSnapshot ?? undefined,
        metrics: lastSnapshot?.metrics,
      });
      this.callback({ type: 'state-change', state: 'completed' });
    });

    this.sim.on('error', (data: unknown) => {
      this.running = false;
      this.callback({
        type: 'error',
        error: data instanceof Error ? data.message : String(data),
      });
      this.callback({ type: 'state-change', state: 'error' });
    });

    // 8. Start execution
    this.running = true;
    this.callback({ type: 'state-change', state: 'running' });

    try {
      const finalSnapshot = await this.sim.run();
      // 'complete' event handles the rest
      if (finalSnapshot && this.running) {
        this.callback({
          type: 'complete',
          snapshot: finalSnapshot,
          metrics: finalSnapshot.metrics,
        });
        this.running = false;
        this.callback({ type: 'state-change', state: 'completed' });
      }
    } catch (err) {
      this.running = false;
      this.callback({
        type: 'error',
        error: err instanceof Error ? err.message : String(err),
      });
      this.callback({ type: 'state-change', state: 'error' });
    }
  }

  /** Run step-by-step (for debugging / single-step mode) */
  async stepOnce(model: ProcessFlowModel): Promise<Snapshot | null> {
    if (!this.sim) {
      // First step: initialize
      const simConfig = toSimulationConfig(
        model.id,
        model.name,
        model.simulationConfig
      );
      this.sim = new Simulation(simConfig);

      for (const rc of toResourceConfigs(model.resources)) this.sim.addResource(rc);
      for (const nc of toNodeConfigs(model.nodes)) this.sim.addNode(nc);
      for (const fc of toFlowConfigs(model.flows)) this.sim.addFlow(fc);
      for (const ec of toEntityConfigs(model.entities)) this.sim.addEntity(ec);

      await this.sim.start();
      this.running = true;
      this.callback({ type: 'state-change', state: 'running' });
    }

    const snapshot = await this.sim.step();
    if (snapshot) {
      this.callback({ type: 'snapshot', snapshot });
    } else {
      // Simulation complete
      this.running = false;
      this.callback({ type: 'state-change', state: 'completed' });
    }
    return snapshot;
  }

  pause(): void {
    if (this.sim && this.running) {
      this.sim.pause();
      this.callback({ type: 'state-change', state: 'paused' });
    }
  }

  resume(): void {
    if (this.sim) {
      this.sim.resume();
      this.callback({ type: 'state-change', state: 'running' });
    }
  }

  stop(): void {
    if (this.sim) {
      this.sim.stop();
      this.running = false;
      this.callback({ type: 'state-change', state: 'idle' });
    }
  }

  setSpeed(speed: number): void {
    if (this.sim) {
      // Clamp to SYNAMO range: 0.1–100
      const clamped = Math.max(0.1, Math.min(100, speed));
      this.sim.setSpeed(clamped);
    }
  }

  /** Seek to a specific interval in the timeline (playback) */
  seek(interval: number): Snapshot | null {
    if (!this.sim) return null;
    return this.sim.seek(interval);
  }

  /** Get entity statistics */
  getEntityStats() {
    return this.sim?.getEntityStats() ?? null;
  }

  /** Get completed entities for analytics */
  getCompletedEntities() {
    return this.sim?.getCompletedEntities() ?? [];
  }

  /** Get current simulation state */
  getState(): string {
    return this.sim?.getState() ?? 'idle';
  }

  /** Destroy the runner and release resources */
  destroy(): void {
    if (this.sim) {
      try { this.sim.stop(); } catch { /* ignore if not started */ }
      this.sim.reset();
    }
    this.sim = null;
    this.running = false;
  }

  /** Check if a simulation instance exists */
  get isInitialized(): boolean {
    return this.sim !== null;
  }
}
