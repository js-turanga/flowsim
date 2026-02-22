// ============================================================================
// WebSocket Simulation Server
// ============================================================================
// Runs SYNAMO on the server side and streams simulation events to the client
// via WebSocket. This keeps the UI thread free and matches the architecture
// requirement: "Die Simulation-Engine läuft auf dem Server (Bun)."
//
// Protocol:
//   Client → Server:
//     { type: 'start', model: ProcessFlowModel }
//     { type: 'pause' }
//     { type: 'resume' }
//     { type: 'stop' }
//     { type: 'step' }
//     { type: 'speed', value: number }
//     { type: 'seek', interval: number }
//
//   Server → Client:
//     { type: 'snapshot', snapshot: Snapshot }
//     { type: 'complete', metrics: SimulationMetrics }
//     { type: 'error', message: string }
//     { type: 'state', state: 'running'|'paused'|'completed'|'error'|'idle' }
// ============================================================================

import { Simulation } from 'synamo';
import type {
	SimulationConfig,
	NodeConfig,
	FlowConfig,
	ResourceConfig,
	EntityTypeConfig,
	Snapshot,
} from 'synamo';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface ClientMessage {
	type: 'start' | 'pause' | 'resume' | 'stop' | 'step' | 'speed' | 'seek';
	model?: Record<string, unknown>;
	value?: number;
	interval?: number;
}

interface ServerMessage {
	type: 'snapshot' | 'complete' | 'error' | 'state';
	snapshot?: Snapshot;
	metrics?: Record<string, unknown>;
	message?: string;
	state?: string;
}

type SendFn = (msg: ServerMessage) => void;

// ---------------------------------------------------------------------------
// Session Manager
// ---------------------------------------------------------------------------

export class SimulationSession {
	private sim: Simulation | null = null;
	private running = false;
	private paused = false;
	private speed = 1;
	private stepCount = 168;
	private abortController: AbortController | null = null;
	private send: SendFn;

	constructor(send: SendFn) {
		this.send = send;
	}

	async handleMessage(msg: ClientMessage): Promise<void> {
		switch (msg.type) {
			case 'start':
				await this.start(msg.model);
				break;
			case 'pause':
				this.pause();
				break;
			case 'resume':
				this.resume();
				break;
			case 'stop':
				this.stop();
				break;
			case 'step':
				await this.step();
				break;
			case 'speed':
				this.setSpeed(msg.value ?? 1);
				break;
			case 'seek':
				this.seek(msg.interval ?? 0);
				break;
		}
	}

	// ─── Start ──────────────────────────────────────────────────
	private async start(modelData: Record<string, unknown> | undefined): Promise<void> {
		if (!modelData) {
			this.send({ type: 'error', message: 'Kein Modell übergeben.' });
			return;
		}

		try {
			this.stop(); // Clean up any previous session

			const model = modelData as {
				id: string;
				name: string;
				description?: string;
				simulationConfig: Record<string, unknown>;
				nodes: Record<string, unknown>[];
				flows: Record<string, unknown>[];
				resources: Record<string, unknown>[];
				entityTypes: Record<string, unknown>[];
			};

			// Build simulation config
			const simConfig = this.buildSimConfig(model);
			this.sim = new Simulation(simConfig);

			// Add resources
			for (const res of model.resources ?? []) {
				this.sim.addResource(this.toResourceConfig(res));
			}

			// Add nodes
			for (const node of model.nodes ?? []) {
				this.sim.addNode(this.toNodeConfig(node));
			}

			// Add flows
			for (const flow of model.flows ?? []) {
				this.sim.addFlow(this.toFlowConfig(flow));
			}

			// Add entities
			for (const et of model.entityTypes ?? []) {
				this.sim.addEntity(this.toEntityConfig(et));
			}

			this.running = true;
			this.paused = false;
			this.abortController = new AbortController();

			this.send({ type: 'state', state: 'running' });

			// Run simulation loop
			await this.runLoop();
		} catch (err) {
			this.send({ type: 'error', message: String(err) });
			this.send({ type: 'state', state: 'error' });
		}
	}

	// ─── Simulation Loop ────────────────────────────────────────
	private async runLoop(): Promise<void> {
		if (!this.sim) return;

		const signal = this.abortController?.signal;

		try {
			const steps = this.getStepCount();

			for (let i = 0; i < steps; i++) {
				// Check abort
				if (signal?.aborted || !this.running) break;

				// Wait while paused
				while (this.paused && !signal?.aborted) {
					await this.sleep(100);
				}
				if (signal?.aborted || !this.running) break;

				// Execute one step
				this.sim.step();

				// Send snapshot
				const snapshot = this.sim.getSnapshot();
				this.send({ type: 'snapshot', snapshot });

				// Speed-controlled delay
				if (this.speed < 100) {
					const delay = Math.max(1, Math.floor(50 / this.speed));
					await this.sleep(delay);
				}
			}

			// Simulation complete
			if (this.running) {
				const metrics = this.sim.getMetrics();
				this.send({ type: 'complete', metrics: metrics as unknown as Record<string, unknown> });
				this.send({ type: 'state', state: 'completed' });
				this.running = false;
			}
		} catch (err) {
			this.send({ type: 'error', message: String(err) });
			this.send({ type: 'state', state: 'error' });
			this.running = false;
		}
	}

	// ─── Controls ───────────────────────────────────────────────
	private pause(): void {
		if (this.running && !this.paused) {
			this.paused = true;
			this.send({ type: 'state', state: 'paused' });
		}
	}

	private resume(): void {
		if (this.running && this.paused) {
			this.paused = false;
			this.send({ type: 'state', state: 'running' });
		}
	}

	private stop(): void {
		this.running = false;
		this.paused = false;
		this.abortController?.abort();
		this.abortController = null;
		this.sim = null;
		this.send({ type: 'state', state: 'idle' });
	}

	private async step(): Promise<void> {
		if (!this.sim) return;

		// If running, pause first
		if (this.running) {
			this.paused = true;
		}

		try {
			this.sim.step();
			const snapshot = this.sim.getSnapshot();
			this.send({ type: 'snapshot', snapshot });
			this.send({ type: 'state', state: 'paused' });
		} catch (err) {
			this.send({ type: 'error', message: String(err) });
		}
	}

	private setSpeed(speed: number): void {
		this.speed = Math.max(0.1, Math.min(100, speed));
	}

	private seek(interval: number): void {
		if (!this.sim) return;
		try {
			const snapshot = this.sim.seek(interval);
			if (snapshot) {
				this.send({ type: 'snapshot', snapshot });
			}
		} catch (err) {
			this.send({ type: 'error', message: String(err) });
		}
	}

	// ─── Cleanup ────────────────────────────────────────────────
	destroy(): void {
		this.stop();
	}

	// ─── Config Converters ──────────────────────────────────────

	private buildSimConfig(model: Record<string, unknown>): SimulationConfig {
		const sc = model.simulationConfig as Record<string, unknown> ?? {};
		const steps = (sc.steps as string | number) ?? '7d';

		// Store step count for the run loop
		this.stepCount = this.parseSteps(steps);

		return {
			id: (model.id as string) ?? 'ws-sim',
			name: (model.name as string) ?? 'WebSocket Simulation',
			description: model.description as string,
			interval: (sc.interval as string | number) ?? '1h',
			steps,
			warmup: (sc.warmup as string | number) ?? '1d',
			start: (sc.start as SimulationConfig['start']) ?? { day: 'Monday', time: '09:00' },
			seed: sc.seed as number | undefined,
			speed: sc.speed as number | undefined,
		};
	}

	private toNodeConfig(n: Record<string, unknown>): NodeConfig {
		const cfg: NodeConfig = {
			id: n.id as string,
			name: n.name as string,
			type: n.type as NodeConfig['type'],
		};

		const proc = n.processor as Record<string, unknown> | undefined;
		if (proc) {
			cfg.processor = {
				resourceIds: (proc.resourceIds as string[]) ?? [],
				wipLimit: proc.wipLimit as number | undefined,
			};
			if (proc.batchProcessing) {
				const bp = proc.batchProcessing as Record<string, unknown>;
				cfg.processor!.batchProcessing = {
					minBatchSize: bp.minBatchSize as number,
					maxWaitTime: bp.maxWaitTime as number,
				};
			}
		}

		// processingDistribution (with exponential mean→lambda conversion)
		if (n.processingDistribution) {
			(cfg as Record<string, unknown>).processingDistribution =
				this.convertDistribution(n.processingDistribution as Record<string, unknown>);
		}

		const iq = n.inputQueue as Record<string, unknown> | undefined;
		if (iq) {
			cfg.inputQueue = {
				strategy: iq.strategy as string | undefined,
				capacity: iq.capacity as number | undefined,
			} as NodeConfig['inputQueue'];
		}

		if (n.childNodeIds) {
			cfg.childNodeIds = n.childNodeIds as string[];
		}

		return cfg;
	}

	private toFlowConfig(f: Record<string, unknown>): FlowConfig {
		const cfg: FlowConfig = {
			id: f.id as string,
			from: f.from as string,
			to: f.to as string,
		};
		if (f.condition) cfg.condition = f.condition as FlowConfig['condition'];
		if (f.isDefault) cfg.isDefault = f.isDefault as boolean;
		if (f.transportTime) cfg.transportTime = f.transportTime as number;
		return cfg;
	}

	private toResourceConfig(r: Record<string, unknown>): ResourceConfig {
		return {
			id: r.id as string,
			name: r.name as string,
			type: (r.type as string) ?? 'human',
			count: (r.count as number) ?? 1,
			availability: r.availability as ResourceConfig['availability'],
		};
	}

	private toEntityConfig(et: Record<string, unknown>): EntityTypeConfig {
		return {
			type: et.type as string,
			count: (et.count as number) ?? 10,
			arrivalDistribution: this.convertDistribution(
				et.arrivalDistribution as Record<string, unknown>
			) as EntityTypeConfig['arrivalDistribution'],
			priority: et.priority as number,
			complexity: et.complexity as number,
			attributes: et.attributes as Record<string, unknown>,
		};
	}

	/**
	 * Convert frontend distribution to SYNAMO format.
	 * Handles exponential mean→lambda conversion.
	 */
	private convertDistribution(dist: Record<string, unknown> | undefined): Record<string, unknown> | undefined {
		if (!dist) return dist;
		if (dist.type === 'exponential' && dist.mean != null) {
			const mean = dist.mean as number;
			return { type: 'exponential', lambda: mean > 0 ? 1 / mean : 0.1 };
		}
		return dist;
	}

	// ─── Helpers ────────────────────────────────────────────────

	private getStepCount(): number {
		return this.stepCount;
	}

	/**
	 * Parse step count from time string or number.
	 * SYNAMO uses time strings like '7d', '30d', '168' etc.
	 * For WS loop, we need the raw interval count.
	 */
	private parseSteps(steps: string | number): number {
		if (typeof steps === 'number') return steps;
		const match = steps.match(/^(\d+(?:\.\d+)?)\s*(m|h|d|w)?$/i);
		if (!match) return 168;
		const value = parseFloat(match[1]);
		const unit = (match[2] ?? '').toLowerCase();
		// Convert to hours (default interval is 1h)
		switch (unit) {
			case 'm': return Math.ceil(value / 60);
			case 'h': return Math.ceil(value);
			case 'd': return Math.ceil(value * 24);
			case 'w': return Math.ceil(value * 168);
			default: return Math.ceil(value);
		}
	}

	private sleep(ms: number): Promise<void> {
		return new Promise(resolve => setTimeout(resolve, ms));
	}
}

// ---------------------------------------------------------------------------
// Session Registry (one per WebSocket connection)
// ---------------------------------------------------------------------------

export const sessions = new Map<string, SimulationSession>();

export function createSession(id: string, send: SendFn): SimulationSession {
	// Clean up existing session for this ID
	const existing = sessions.get(id);
	if (existing) existing.destroy();

	const session = new SimulationSession(send);
	sessions.set(id, session);
	return session;
}

export function destroySession(id: string): void {
	const session = sessions.get(id);
	if (session) {
		session.destroy();
		sessions.delete(id);
	}
}
