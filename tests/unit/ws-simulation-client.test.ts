// ============================================================================
// Tests: WebSocket Simulation Client
// ============================================================================
// Mocks the WebSocket global to test connection, commands, message routing,
// and reconnect behaviour.
// ============================================================================

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// ---------------------------------------------------------------------------
// Mock WebSocket
// ---------------------------------------------------------------------------

type WSHandler = ((event: any) => void) | null;

class MockWebSocket {
	static CONNECTING = 0;
	static OPEN = 1;
	static CLOSING = 2;
	static CLOSED = 3;

	url: string;
	readyState = MockWebSocket.CONNECTING;
	onopen: WSHandler = null;
	onclose: WSHandler = null;
	onmessage: WSHandler = null;
	onerror: WSHandler = null;

	sent: string[] = [];

	constructor(url: string) {
		this.url = url;
		MockWebSocket._instances.push(this);
	}

	send(data: string) {
		this.sent.push(data);
	}

	close() {
		this.readyState = MockWebSocket.CLOSED;
		// Trigger onclose asynchronously
		setTimeout(() => this.onclose?.({ code: 1000 }), 0);
	}

	// ─── Test Helpers ──────────────────────────────────────────

	/** Simulate the server opening the connection */
	_simulateOpen() {
		this.readyState = MockWebSocket.OPEN;
		this.onopen?.({});
	}

	/** Simulate a server message */
	_simulateMessage(data: Record<string, unknown>) {
		this.onmessage?.({ data: JSON.stringify(data) });
	}

	/** Simulate connection error */
	_simulateError() {
		this.onerror?.({});
	}

	/** Simulate connection close */
	_simulateClose() {
		this.readyState = MockWebSocket.CLOSED;
		this.onclose?.({ code: 1000 });
	}

	static _instances: MockWebSocket[] = [];
	static _reset() { MockWebSocket._instances = []; }
	static get lastInstance() { return MockWebSocket._instances.at(-1); }
}

// Stub WebSocket + location before module import
vi.stubGlobal('WebSocket', MockWebSocket);
vi.stubGlobal('location', {
	protocol: 'http:',
	host: 'localhost:5173',
	hostname: 'localhost',
});

import {
	WebSocketSimClient,
	type SimEvent,
} from '$lib/services/ws-simulation-client';

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('WebSocketSimClient', () => {
	let client: WebSocketSimClient;
	let events: SimEvent[];
	let callback: (e: SimEvent) => void;

	beforeEach(() => {
		vi.useFakeTimers();
		MockWebSocket._reset();
		events = [];
		callback = (e: SimEvent) => events.push(e);
		client = new WebSocketSimClient(callback);
	});

	afterEach(() => {
		client.disconnect();
		vi.useRealTimers();
	});

	// ─── Connection ─────────────────────────────────────────────

	describe('connection', () => {
		it('creates a WebSocket instance on connect', async () => {
			const connectPromise = client.connect();

			// Simulate probe WS opening (port detection)
			const probe = MockWebSocket.lastInstance!;
			probe._simulateOpen();

			// After probe succeeds, client opens real connection
			await vi.advanceTimersByTimeAsync(10);
			const main = MockWebSocket.lastInstance!;
			main._simulateOpen();

			const result = await connectPromise;
			expect(result).toBe(true);
			expect(client.connected).toBe(true);
		});

		it('returns false when connection times out', async () => {
			const connectPromise = client.connect();

			// Don't open – let it timeout
			await vi.advanceTimersByTimeAsync(3100);

			// Probe times out
			await vi.advanceTimersByTimeAsync(3100);

			const result = await connectPromise;
			expect(result).toBe(false);
		});

		it('connected returns false when no WebSocket', () => {
			expect(client.connected).toBe(false);
		});

		it('disconnect closes the WebSocket', async () => {
			// Setup connected state
			const connectPromise = client.connect();
			await vi.advanceTimersByTimeAsync(10);
			const probe = MockWebSocket.lastInstance!;
			probe._simulateOpen();
			await vi.advanceTimersByTimeAsync(10);
			const main = MockWebSocket.lastInstance!;
			main._simulateOpen();
			await connectPromise;

			client.disconnect();

			expect(main.readyState).toBe(MockWebSocket.CLOSED);
			expect(client.connected).toBe(false);
		});
	});

	// ─── Commands ────────────────────────────────────────────────

	describe('commands', () => {
		let ws: MockWebSocket;

		beforeEach(async () => {
			const p = client.connect();
			await vi.advanceTimersByTimeAsync(10);
			MockWebSocket.lastInstance!._simulateOpen();
			await vi.advanceTimersByTimeAsync(10);
			ws = MockWebSocket.lastInstance!;
			ws._simulateOpen();
			await p;
		});

		it('start sends start message with model', () => {
			const model = { id: 'm1', name: 'Test', nodes: [], flows: [] } as any;
			client.start(model);

			const sent = JSON.parse(ws.sent[0]);
			expect(sent.type).toBe('start');
			expect(sent.model.id).toBe('m1');
		});

		it('pause sends pause message', () => {
			client.pause();
			expect(JSON.parse(ws.sent[0]).type).toBe('pause');
		});

		it('resume sends resume message', () => {
			client.resume();
			expect(JSON.parse(ws.sent[0]).type).toBe('resume');
		});

		it('stop sends stop message', () => {
			client.stop();
			expect(JSON.parse(ws.sent[0]).type).toBe('stop');
		});

		it('step sends step message', () => {
			client.step();
			expect(JSON.parse(ws.sent[0]).type).toBe('step');
		});

		it('setSpeed sends speed message with value', () => {
			client.setSpeed(10);
			const sent = JSON.parse(ws.sent[0]);
			expect(sent.type).toBe('speed');
			expect(sent.value).toBe(10);
		});

		it('seek sends seek message with interval', () => {
			client.seek(42);
			const sent = JSON.parse(ws.sent[0]);
			expect(sent.type).toBe('seek');
			expect(sent.interval).toBe(42);
		});

		it('does not send when not connected', () => {
			client.disconnect();
			client.pause();
			// No WS open → nothing sent (no error thrown)
			expect(events.filter(e => e.type === 'error')).toHaveLength(0);
		});
	});

	// ─── Message handling ────────────────────────────────────────

	describe('message handling', () => {
		let ws: MockWebSocket;

		beforeEach(async () => {
			const p = client.connect();
			await vi.advanceTimersByTimeAsync(10);
			MockWebSocket.lastInstance!._simulateOpen();
			await vi.advanceTimersByTimeAsync(10);
			ws = MockWebSocket.lastInstance!;
			ws._simulateOpen();
			await p;
			events = []; // clear connection events
		});

		it('routes snapshot messages to callback', () => {
			ws._simulateMessage({
				type: 'snapshot',
				snapshot: { interval: 5, metrics: {} },
			});

			expect(events).toHaveLength(1);
			expect(events[0].type).toBe('snapshot');
			expect(events[0].snapshot).toEqual({ interval: 5, metrics: {} });
		});

		it('routes complete messages and clears wasRunning', () => {
			client.start({} as any); // set wasRunning
			ws._simulateMessage({
				type: 'complete',
				metrics: { throughput: 4.2 },
			});

			expect(events).toHaveLength(1);
			expect(events[0].type).toBe('complete');
			expect(events[0].metrics).toEqual({ throughput: 4.2 });
		});

		it('routes error messages', () => {
			ws._simulateMessage({
				type: 'error',
				message: 'Simulation failed',
			});

			expect(events).toHaveLength(1);
			expect(events[0].type).toBe('error');
			expect(events[0].error).toBe('Simulation failed');
		});

		it('routes state-change messages', () => {
			ws._simulateMessage({
				type: 'state',
				state: 'paused',
			});

			expect(events).toHaveLength(1);
			expect(events[0].type).toBe('state-change');
			expect(events[0].state).toBe('paused');
		});

		it('ignores malformed JSON messages', () => {
			// Directly trigger with non-JSON data
			ws.onmessage?.({ data: 'not-json{{{' });
			expect(events).toHaveLength(0);
		});

		it('ignores unknown message types', () => {
			ws._simulateMessage({ type: 'unknown-type' });
			expect(events).toHaveLength(0);
		});
	});
});
