// ============================================================================
// ACME Challenge Handler (Let's Encrypt HTTP-01)
// ============================================================================
// Serves ACME HTTP-01 challenges at /.well-known/acme-challenge/
// Used during Let's Encrypt certificate issuance and renewal.
//
// The challenge tokens are stored in a local directory (default: ./acme-challenges/)
// and served over plain HTTP on port 80.
//
// Usage:
//   1. certbot writes challenge files to --webroot-path
//   2. This handler serves them at /.well-known/acme-challenge/<token>
//   3. Let's Encrypt validates domain ownership
//   4. certbot receives the certificate
// ============================================================================

import { existsSync, readFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const ACME_DIR = join(process.cwd(), 'acme-challenges', '.well-known', 'acme-challenge');

/**
 * Ensure the ACME challenge directory exists.
 */
export function ensureAcmeDir(): string {
	const dir = ACME_DIR;
	if (!existsSync(dir)) {
		mkdirSync(dir, { recursive: true });
	}
	return join(process.cwd(), 'acme-challenges');
}

/**
 * Try to handle an ACME challenge request.
 * Returns a Response if the path matches, or null otherwise.
 */
export function handleAcmeChallenge(url: URL): Response | null {
	const prefix = '/.well-known/acme-challenge/';
	if (!url.pathname.startsWith(prefix)) return null;

	const token = url.pathname.slice(prefix.length);
	if (!token || token.includes('/') || token.includes('..')) {
		return new Response('Invalid token', { status: 400 });
	}

	const challengePath = join(ACME_DIR, token);

	if (existsSync(challengePath)) {
		const content = readFileSync(challengePath, 'utf-8');
		return new Response(content, {
			headers: { 'Content-Type': 'text/plain' },
		});
	}

	return new Response('Challenge not found', { status: 404 });
}

/**
 * Start a minimal HTTP server on port 80 that:
 *   1. Serves ACME challenges
 *   2. Redirects everything else to HTTPS
 *
 * This is required because Let's Encrypt HTTP-01 validation
 * must happen over plain HTTP port 80.
 */
export function startHttpRedirectServer(
	httpsPort: number,
	domain: string
): { stop: () => void } {
	ensureAcmeDir();

	const server = Bun.serve({
		port: 80,
		hostname: '0.0.0.0',

		fetch(req) {
			const url = new URL(req.url);

			// Serve ACME challenges
			const acmeResponse = handleAcmeChallenge(url);
			if (acmeResponse) return acmeResponse;

			// Redirect to HTTPS
			const httpsUrl = new URL(req.url);
			httpsUrl.protocol = 'https:';
			httpsUrl.hostname = domain;
			httpsUrl.port = httpsPort === 443 ? '' : String(httpsPort);

			return Response.redirect(httpsUrl.toString(), 301);
		},
	});

	console.log(`🔀 HTTP → HTTPS Redirect auf Port 80 (inkl. ACME Challenges)`);

	return {
		stop: () => server.stop(),
	};
}
