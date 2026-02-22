#!/usr/bin/env bun
// ============================================================================
// Development WebSocket Server
// ============================================================================
// Runs a standalone WebSocket server on port 3001 during development.
// The frontend WS client auto-detects this port when the same-port
// connection (production mode) is unavailable.
//
// Usage:
//   bun run dev:ws          # Start this server
//   bun run dev:full        # Start Vite + WS server concurrently
// ============================================================================

import {
	createSession,
	destroySession,
	sessions,
} from './src/lib/server/ws-simulation';

const PORT = parseInt(process.env.WS_PORT ?? '3001');

const server = Bun.serve({
	port: PORT,
	hostname: 'localhost',

	fetch(req, server) {
		const url = new URL(req.url);

		// CORS headers for dev mode (Vite runs on different port)
		const corsHeaders = {
			'Access-Control-Allow-Origin': '*',
			'Access-Control-Allow-Methods': 'GET, OPTIONS',
			'Access-Control-Allow-Headers': 'Content-Type',
		};

		if (req.method === 'OPTIONS') {
			return new Response(null, { headers: corsHeaders });
		}

		if (url.pathname === '/ws/simulation') {
			const sessionId = url.searchParams.get('id') ?? crypto.randomUUID();
			const ok = server.upgrade(req, { data: { sessionId } });
			return ok
				? (undefined as unknown as Response)
				: new Response('WebSocket upgrade failed', { status: 400, headers: corsHeaders });
		}

		// Health check
		return new Response(
			JSON.stringify({ status: 'ok', ws: true, sessions: sessions.size }),
			{ headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
		);
	},

	websocket: {
		open(ws) {
			const { sessionId } = ws.data as { sessionId: string };
			createSession(sessionId, (msg) => {
				try {
					ws.send(JSON.stringify(msg));
				} catch {
					/* connection closed */
				}
			});
			ws.send(JSON.stringify({ type: 'state', state: 'idle' }));
		},

		async message(ws, message) {
			const { sessionId } = ws.data as { sessionId: string };
			try {
				const msg = JSON.parse(
					typeof message === 'string' ? message : new TextDecoder().decode(message)
				);
				const session = sessions.get(sessionId);
				if (session) {
					await session.handleMessage(msg);
				}
			} catch (err) {
				ws.send(JSON.stringify({ type: 'error', message: String(err) }));
			}
		},

		close(ws) {
			const { sessionId } = ws.data as { sessionId: string };
			destroySession(sessionId);
		},
	},
});

console.log(`
  🔌 SYNAMO WebSocket Simulation Server (Development)
  ─────────────────────────────────────────────────────
  WebSocket:  ws://localhost:${PORT}/ws/simulation
  Health:     http://localhost:${PORT}/
  ─────────────────────────────────────────────────────
`);
