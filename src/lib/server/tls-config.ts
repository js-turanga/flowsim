// ============================================================================
// TLS Configuration
// ============================================================================
// Loads TLS certificates for HTTPS support.
// Supports:
//   - Let's Encrypt (production)
//   - Self-signed certificates (development)
//   - Custom certificates (enterprise)
//
// Environment variables:
//   TLS_CERT_PATH  – Path to certificate file (PEM)
//   TLS_KEY_PATH   – Path to private key file (PEM)
//   TLS_CA_PATH    – Path to CA bundle (optional, for Let's Encrypt chain)
//   TLS_DOMAIN     – Domain name (for Let's Encrypt)
// ============================================================================

import { existsSync, readFileSync, watchFile, unwatchFile } from 'node:fs';
import { join } from 'node:path';

export interface TlsConfig {
	cert: string;
	key: string;
	ca?: string;
	domain?: string;
}

// ─── Default paths ──────────────────────────────────────────────────
const LETSENCRYPT_BASE = '/etc/letsencrypt/live';
const LOCAL_CERTS_DIR = join(process.cwd(), 'certs');

/**
 * Resolve TLS configuration from environment or convention.
 * Priority:
 *   1. Explicit TLS_CERT_PATH + TLS_KEY_PATH env vars
 *   2. Let's Encrypt path for TLS_DOMAIN
 *   3. Local ./certs/ directory (self-signed for dev)
 *   4. null (no TLS – plain HTTP)
 */
export function resolveTlsConfig(): TlsConfig | null {
	const certPath = process.env.TLS_CERT_PATH;
	const keyPath = process.env.TLS_KEY_PATH;
	const caPath = process.env.TLS_CA_PATH;
	const domain = process.env.TLS_DOMAIN;

	// 1. Explicit paths
	if (certPath && keyPath) {
		if (!existsSync(certPath)) {
			console.error(`❌ TLS_CERT_PATH nicht gefunden: ${certPath}`);
			return null;
		}
		if (!existsSync(keyPath)) {
			console.error(`❌ TLS_KEY_PATH nicht gefunden: ${keyPath}`);
			return null;
		}
		return {
			cert: readFileSync(certPath, 'utf-8'),
			key: readFileSync(keyPath, 'utf-8'),
			ca: caPath && existsSync(caPath) ? readFileSync(caPath, 'utf-8') : undefined,
			domain,
		};
	}

	// 2. Let's Encrypt convention
	if (domain) {
		const leDir = join(LETSENCRYPT_BASE, domain);
		const leCert = join(leDir, 'fullchain.pem');
		const leKey = join(leDir, 'privkey.pem');

		if (existsSync(leCert) && existsSync(leKey)) {
			console.log(`🔒 Let's Encrypt Zertifikat geladen: ${domain}`);
			return {
				cert: readFileSync(leCert, 'utf-8'),
				key: readFileSync(leKey, 'utf-8'),
				domain,
			};
		} else {
			console.warn(`⚠️  Let's Encrypt Zertifikate für ${domain} nicht gefunden.`);
			console.warn(`   Erwartet: ${leCert}`);
			console.warn(`   Nutze: bun run certs:letsencrypt -- --domain ${domain}`);
		}
	}

	// 3. Local self-signed certs
	const localCert = join(LOCAL_CERTS_DIR, 'cert.pem');
	const localKey = join(LOCAL_CERTS_DIR, 'key.pem');

	if (existsSync(localCert) && existsSync(localKey)) {
		console.log('🔒 Lokale Zertifikate geladen (self-signed)');
		return {
			cert: readFileSync(localCert, 'utf-8'),
			key: readFileSync(localKey, 'utf-8'),
			domain: domain ?? 'localhost',
		};
	}

	// 4. No TLS available
	return null;
}

/**
 * Watch certificate files for changes (Let's Encrypt auto-renewal).
 * Calls `onReload` when certificates are updated.
 */
export function watchCertificates(
	config: TlsConfig,
	onReload: (newConfig: TlsConfig) => void
): () => void {
	const domain = config.domain;
	if (!domain) return () => {};

	// Determine which files to watch
	const certPath = process.env.TLS_CERT_PATH ?? join(LETSENCRYPT_BASE, domain, 'fullchain.pem');
	const keyPath = process.env.TLS_KEY_PATH ?? join(LETSENCRYPT_BASE, domain, 'privkey.pem');

	if (!existsSync(certPath) || !existsSync(keyPath)) return () => {};

	let reloadTimer: ReturnType<typeof setTimeout> | null = null;

	const handleChange = () => {
		// Debounce – certbot writes multiple files
		if (reloadTimer) clearTimeout(reloadTimer);
		reloadTimer = setTimeout(() => {
			try {
				const newConfig: TlsConfig = {
					cert: readFileSync(certPath, 'utf-8'),
					key: readFileSync(keyPath, 'utf-8'),
					domain,
				};
				console.log('🔄 TLS-Zertifikate neu geladen');
				onReload(newConfig);
			} catch (err) {
				console.error('❌ Fehler beim Neuladen der Zertifikate:', err);
			}
		}, 2000);
	};

	watchFile(certPath, { interval: 60_000 }, handleChange);
	watchFile(keyPath, { interval: 60_000 }, handleChange);

	return () => {
		unwatchFile(certPath);
		unwatchFile(keyPath);
		if (reloadTimer) clearTimeout(reloadTimer);
	};
}
