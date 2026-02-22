// ============================================================================
// WebSocket Simulation Client
// ============================================================================
// Connects to the server-side SYNAMO engine via WebSocket.
//
// Port detection:
//   Production (bun run start): WS on same port as HTTP (server.ts)
//   Development (bun run dev):  WS on port 3001 (vite plugin)
//
// Falls back to direct (main-thread) execution if WebSocket is unavailable.
// ============================================================================

import type { Snapshot, ProcessFlowModel } from '$lib/types';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type SimEventType = 'snapshot' | 'complete' | 'error' | 'state-change';

export interface SimEvent {
	type: SimEventType;
	snapshot?: Snapshot;
	metrics?: Record<string, unknown>;
	error?: string;
	state?: 'idle' | 'running' | 'paused' | 'completed' | 'error';
}

type SimEventCallback = (event: SimEvent) => void;

// ---------------------------------------------------------------------------
// WebSocket Client
// ---------------------------------------------------------------------------

/** Dev-mode WS port (must match vite-plugins/ws-simulation.ts) */
const DEV_WS_PORT = 3001;

/** Cached WebSocket base URL (detected once, reused) */
let cachedWsBaseUrl: string | null = null;

export class WebSocketSimClient {
	private ws: WebSocket | null = null;
	private callback: SimEventCallback;
	private sessionId: string;
	private reconnectAttempts = 0;
	private maxReconnects = 3;
	private reconnectDelay = 1000;
	private wasRunning = false;

	constructor(callback: SimEventCallback) {
		this.callback = callback;
		this.sessionId = crypto.randomUUID();
	}

	// ─── Connection ─────────────────────────────────────────────

	async connect(): Promise<boolean> {
		const baseUrl = await getWsBaseUrl();
		if (!baseUrl) return false;

		return this.connectToUrl(`${baseUrl}/ws/simulation?id=${this.sessionId}`);
	}

	get connected(): boolean {
		return this.ws?.readyState === WebSocket.OPEN;
	}

	disconnect(): void {
		this.reconnectAttempts = this.maxReconnects; // prevent auto-reconnect
		this.ws?.close();
		this.ws = null;
		this.wasRunning = false;
	}

	// ─── Commands ───────────────────────────────────────────────

	start(model: ProcessFlowModel): void {
		this.wasRunning = true;
		this.send({ type: 'start', model });
	}

	pause(): void {
		this.send({ type: 'pause' });
	}

	resume(): void {
		this.send({ type: 'resume' });
	}

	stop(): void {
		this.wasRunning = false;
		this.send({ type: 'stop' });
	}

	step(): void {
		this.send({ type: 'step' });
	}

	setSpeed(speed: number): void {
		this.send({ type: 'speed', value: speed });
	}

	seek(interval: number): void {
		this.send({ type: 'seek', interval });
	}

	// ─── Internal: Connection ───────────────────────────────────

	private connectToUrl(url: string): Promise<boolean> {
		return new Promise((resolve) => {
			try {
				this.ws = new WebSocket(url);

				const timeout = setTimeout(() => {
					this.ws?.close();
					resolve(false);
				}, 3000);

				this.ws.onopen = () => {
					clearTimeout(timeout);
					this.reconnectAttempts = 0;
					resolve(true);
				};

				this.ws.onmessage = (event) => {
					try {
						const msg = JSON.parse(event.data);
						this.handleServerMessage(msg);
					} catch {
						// Malformed message – ignore
					}
				};

				this.ws.onclose = () => {
					const wasConnected = this.ws !== null;
					this.ws = null;

					// Auto-reconnect if we were actively running
					if (wasConnected && this.wasRunning && this.reconnectAttempts < this.maxReconnects) {
						this.attemptReconnect();
					}
				};

				this.ws.onerror = () => {
					clearTimeout(timeout);
					this.ws = null;
					resolve(false);
				};
			} catch {
				resolve(false);
			}
		});
	}

	private async attemptReconnect(): Promise<void> {
		this.reconnectAttempts++;
		const delay = this.reconnectDelay * this.reconnectAttempts;

		this.callback({
			type: 'error',
			error: `Verbindung unterbrochen – Reconnect ${this.reconnectAttempts}/${this.maxReconnects}...`,
		});

		await new Promise((r) => setTimeout(r, delay));

		// Reset cache – server may have restarted on different port
		resetWsCache();

		const ok = await this.connect();
		if (ok) {
			// Connection restored – server session was lost, notify UI
			this.callback({ type: 'state-change', state: 'idle' });
			this.wasRunning = false;
		} else if (this.reconnectAttempts >= this.maxReconnects) {
			this.callback({
				type: 'error',
				error: 'WebSocket-Verbindung konnte nicht wiederhergestellt werden.',
			});
			this.wasRunning = false;
		}
	}

	// ─── Internal: Messaging ────────────────────────────────────

	private send(msg: Record<string, unknown>): void {
		if (this.ws?.readyState === WebSocket.OPEN) {
			this.ws.send(JSON.stringify(msg));
		}
	}

	private handleServerMessage(msg: Record<string, unknown>): void {
		switch (msg.type) {
			case 'snapshot':
				this.callback({
					type: 'snapshot',
					snapshot: msg.snapshot as Snapshot,
				});
				break;

			case 'complete':
				this.wasRunning = false;
				this.callback({
					type: 'complete',
					metrics: msg.metrics as Record<string, unknown>,
				});
				break;

			case 'error':
				this.callback({
					type: 'error',
					error: msg.message as string,
				});
				break;

			case 'state':
				this.callback({
					type: 'state-change',
					state: msg.state as SimEvent['state'],
				});
				break;
		}
	}
}

// ---------------------------------------------------------------------------
// Port Detection
// ---------------------------------------------------------------------------

/**
 * Detect the WebSocket base URL.
 * Tries same-port first (production), then dev port (3001).
 * Result is cached for the session.
 */
async function getWsBaseUrl(): Promise<string | null> {
	if (cachedWsBaseUrl !== null) return cachedWsBaseUrl;

	const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';

	// 1. Try same port (production: server.ts serves HTTP + WS)
	const samePort = `${protocol}//${location.host}`;
	if (await probeWs(`${samePort}/ws/simulation?id=probe`)) {
		cachedWsBaseUrl = samePort;
		return cachedWsBaseUrl;
	}

	// 2. Try dev port (vite plugin on 3001)
	const devPort = `${protocol}//${location.hostname}:${DEV_WS_PORT}`;
	if (await probeWs(`${devPort}/ws/simulation?id=probe`)) {
		cachedWsBaseUrl = devPort;
		return cachedWsBaseUrl;
	}

	return null;
}

/** Probe whether a WebSocket endpoint is reachable (2s timeout). */
function probeWs(url: string): Promise<boolean> {
	return new Promise((resolve) => {
		try {
			const ws = new WebSocket(url);
			const timeout = setTimeout(() => {
				ws.close();
				resolve(false);
			}, 2000);

			ws.onopen = () => {
				clearTimeout(timeout);
				ws.close();
				resolve(true);
			};

			ws.onerror = () => {
				clearTimeout(timeout);
				resolve(false);
			};
		} catch {
			resolve(false);
		}
	});
}

/**
 * Check if WebSocket simulation server is available (any port).
 */
export async function isWebSocketAvailable(): Promise<boolean> {
	const url = await getWsBaseUrl();
	return url !== null;
}

/**
 * Reset cached URL (useful if server restarts on different port).
 */
function resetWsCache(): void {
	cachedWsBaseUrl = null;
}
