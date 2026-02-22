#!/usr/bin/env bash
# ============================================================================
# Self-Signed Certificate Generator
# ============================================================================
# Generates a self-signed TLS certificate for local HTTPS development.
# Certificates are stored in ./certs/ and valid for 365 days.
#
# Usage:
#   bun run certs:self-signed
#   # or:
#   bash scripts/generate-self-signed.sh [domain]
#
# Default domain: localhost
# ============================================================================

set -euo pipefail

DOMAIN="${1:-localhost}"
CERTS_DIR="$(cd "$(dirname "$0")/.." && pwd)/certs"

echo "🔐 Generiere Self-Signed Zertifikat für: ${DOMAIN}"
echo "   Zielverzeichnis: ${CERTS_DIR}"

mkdir -p "$CERTS_DIR"

# Generate private key + certificate
openssl req -x509 \
  -newkey rsa:2048 \
  -keyout "${CERTS_DIR}/key.pem" \
  -out "${CERTS_DIR}/cert.pem" \
  -days 365 \
  -nodes \
  -subj "/CN=${DOMAIN}/O=SYNAMO Development/C=CH" \
  -addext "subjectAltName=DNS:${DOMAIN},DNS:*.${DOMAIN},IP:127.0.0.1,IP:::1" \
  2>/dev/null

echo ""
echo "✅ Zertifikate erstellt:"
echo "   📄 ${CERTS_DIR}/cert.pem"
echo "   🔑 ${CERTS_DIR}/key.pem"
echo ""
echo "   Gültig für 365 Tage."
echo ""
echo "🚀 Starten mit:"
echo "   bun run start"
echo ""
echo "⚠️  Browser wird eine Warnung zeigen (self-signed)."
echo "   In Chrome: chrome://flags/#allow-insecure-localhost"
echo "   In Firefox: Warnung akzeptieren → 'Risiko akzeptieren'"
