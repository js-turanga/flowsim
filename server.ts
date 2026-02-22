// ============================================================================
// Custom Bun Server – SvelteKit + WebSocket + HTTPS
// ============================================================================
// Runs production server with:
//   1. SvelteKit (HTTP/HTTPS) – serves the app
//   2. WebSocket (/ws/simulation) – streams simulation data (WS or WSS)
//   3. TLS/HTTPS – Let's Encrypt, self-signed, or custom certs
//   4. HTTP→HTTPS redirect + ACME challenge handler on port 80
//
// Environment variables:
//   PORT           – HTTPS port (default: 3000, or 443 with TLS)
//   HOST           – Hostname (default: 0.0.0.0)
//   TLS_CERT_PATH  – Path to TLS certificate (PEM)
//   TLS_KEY_PATH   – Path to TLS private key (PEM)
//   TLS_CA_PATH    – Path to CA bundle (optional)
//   TLS_DOMAIN     – Domain for Let's Encrypt (e.g. sim.example.com)
//   FORCE_HTTPS    – Redirect HTTP→HTTPS even without TLS_DOMAIN (true/false)
//   HSTS_MAX_AGE   – HSTS max-age in seconds (default: 31536000 = 1 year)
//
// Usage:
//   bun run server.ts                                     # HTTP (dev)
//   TLS_DOMAIN=sim.example.com bun run server.ts          # HTTPS (Let's Encrypt)
//   TLS_CERT_PATH=./certs/cert.pem TLS_KEY_PATH=./certs/key.pem bun run server.ts
// ============================================================================

import { createSession, destroySession, sessions } from './src/lib/server/ws-simulation';
import { resolveTlsConfig, watchCertificates, type TlsConfig } from './src/lib/server/tls-config';
import { startHttpRedirectServer, handleAcmeChallenge } from './src/lib/server/acme';

const HOST = process.env.HOST ?? '0.0.0.0';
const FORCE_HTTPS = process.env.FORCE_HTTPS === 'true';
const HSTS_MAX_AGE = parseInt(process.env.HSTS_MAX_AGE ?? '31536000', 10);

// ─── TLS Setup ──────────────────────────────────────────────────────
const tlsConfig = resolveTlsConfig();
const useTls = tlsConfig !== null;
const DEFAULT_PORT = useTls ? 443 : 3000;
const PORT = parseInt(process.env.PORT ?? String(DEFAULT_PORT), 10);

// ─── SvelteKit Handler ──────────────────────────────────────────────
let svelteKitHandler: ((req: Request) => Promise<Response>) | null = null;

try {
	const mod = await import('./build/handler.js');
	svelteKitHandler = mod.handler;
	console.log('✅ SvelteKit Handler geladen');
} catch {
	console.log('⚠️  Kein Production-Build. Nutze "bun run dev" für Entwicklung.');
}

// ─── Security Headers ───────────────────────────────────────────────
function addSecurityHeaders(response: Response): Response {
	const headers = new Headers(response.headers);

	if (useTls) {
		headers.set('Strict-Transport-Security', `max-age=${HSTS_MAX_AGE}; includeSubDomains`);
	}

	headers.set('X-Content-Type-Options', 'nosniff');
	headers.set('X-Frame-Options', 'SAMEORIGIN');
	headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');

	return new Response(response.body, {
		status: response.status,
		statusText: response.statusText,
		headers,
	});
}

// ─── Main Server ────────────────────────────────────────────────────
const serverOptions: Parameters<typeof Bun.serve>[0] = {
	port: PORT,
	hostname: HOST,

	// TLS configuration (Bun native TLS)
	...(tlsConfig ? {
		tls: {
			cert: tlsConfig.cert,
			key: tlsConfig.key,
			...(tlsConfig.ca ? { ca: tlsConfig.ca } : {}),
		},
	} : {}),

	async fetch(req, server) {
		const url = new URL(req.url);

		// ACME challenge (also serve on HTTPS port as fallback)
		const acmeResponse = handleAcmeChallenge(url);
		if (acmeResponse) return acmeResponse;

		// WebSocket upgrade
		if (url.pathname === '/ws/simulation') {
			const sessionId = url.searchParams.get('id') ?? crypto.randomUUID();
			const ok = server.upgrade(req, { data: { sessionId } });
			return ok
				? (undefined as unknown as Response)
				: new Response('Upgrade failed', { status: 400 });
		}

		// SvelteKit handles everything else
		if (svelteKitHandler) {
			const response = await svelteKitHandler(req);
			return addSecurityHeaders(response);
		}

		const protocol = useTls ? 'https' : 'http';
		const wsProtocol = useTls ? 'wss' : 'ws';
		return new Response(JSON.stringify({
			status: 'ok',
			app: `${protocol}://${HOST}:${PORT}`,
			ws: `${wsProtocol}://${HOST}:${PORT}/ws/simulation`,
			tls: useTls,
		}), { headers: { 'Content-Type': 'application/json' } });
	},

	websocket: {
		open(ws) {
			const { sessionId } = ws.data as { sessionId: string };
			createSession(sessionId, (msg) => {
				try { ws.send(JSON.stringify(msg)); } catch { /* closed */ }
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
};

const server = Bun.serve(serverOptions);

// ─── HTTP→HTTPS Redirect Server (port 80) ───────────────────────────
let redirectServer: { stop: () => void } | null = null;

if (useTls || FORCE_HTTPS) {
	const domain = tlsConfig?.domain ?? HOST;
	try {
		redirectServer = startHttpRedirectServer(PORT, domain);
	} catch (err) {
		console.warn(`⚠️  HTTP-Redirect Server (Port 80) konnte nicht gestartet werden: ${err}`);
		console.warn('   Eventuell fehlen Root-Rechte oder Port 80 ist belegt.');
	}
}

// ─── Certificate auto-reload (Let's Encrypt renewal) ────────────────
let unwatchCerts: (() => void) | null = null;

if (tlsConfig) {
	unwatchCerts = watchCertificates(tlsConfig, (_newConfig: TlsConfig) => {
		console.log('🔄 Zertifikate wurden erneuert – Server-Neustart empfohlen');
		console.log('   Bun unterstützt kein Hot-Reload von TLS-Certs.');
		console.log('   Neustart: systemctl restart synamo');
	});
}

// ─── Startup Log ────────────────────────────────────────────────────
const protocol = useTls ? 'https' : 'http';
const wsProtocol = useTls ? 'wss' : 'ws';

console.log('');
console.log('┌─────────────────────────────────────────────┐');
console.log('│           🚀 SYNAMO Server                  │');
console.log('├─────────────────────────────────────────────┤');
console.log(`│  App:       ${protocol}://${HOST}:${PORT}`);
console.log(`│  WebSocket: ${wsProtocol}://${HOST}:${PORT}/ws/simulation`);
console.log(`│  TLS:       ${useTls ? '✅ Aktiv' : '❌ Inaktiv (HTTP)'}`);
if (tlsConfig?.domain) {
	console.log(`│  Domain:    ${tlsConfig.domain}`);
}
if (redirectServer) {
	console.log(`│  Redirect:  http://${HOST}:80 → ${protocol}://${HOST}:${PORT}`);
}
console.log('└─────────────────────────────────────────────┘');
console.log('');

// ─── Graceful Shutdown ──────────────────────────────────────────────
process.on('SIGINT', () => {
	console.log('\n🛑 Server wird beendet...');
	server.stop();
	redirectServer?.stop();
	unwatchCerts?.();
	process.exit(0);
});

process.on('SIGTERM', () => {
	console.log('\n🛑 SIGTERM – Server wird beendet...');
	server.stop();
	redirectServer?.stop();
	unwatchCerts?.();
	process.exit(0);
});
