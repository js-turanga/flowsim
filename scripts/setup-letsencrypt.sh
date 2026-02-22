#!/usr/bin/env bash
# ============================================================================
# Let's Encrypt Certificate Setup
# ============================================================================
# Installs certbot and obtains a Let's Encrypt TLS certificate using
# the webroot method. The SYNAMO server must be running on port 80
# to serve ACME challenges.
#
# Usage:
#   sudo bash scripts/setup-letsencrypt.sh --domain sim.example.com --email admin@example.com
#
# Prerequisites:
#   - Domain DNS pointing to this server
#   - Port 80 accessible from the internet
#   - Root/sudo privileges
#
# After setup:
#   TLS_DOMAIN=sim.example.com bun run start
# ============================================================================

set -euo pipefail

# ─── Parse arguments ─────────────────────────────────────────────────
DOMAIN=""
EMAIL=""
STAGING=""
WEBROOT_PATH=""

while [[ $# -gt 0 ]]; do
  case $1 in
    --domain)   DOMAIN="$2"; shift 2 ;;
    --email)    EMAIL="$2"; shift 2 ;;
    --staging)  STAGING="--staging"; shift ;;
    --webroot)  WEBROOT_PATH="$2"; shift 2 ;;
    *)          echo "Unbekannte Option: $1"; exit 1 ;;
  esac
done

if [ -z "$DOMAIN" ]; then
  echo "❌ --domain ist erforderlich"
  echo "   Beispiel: sudo bash scripts/setup-letsencrypt.sh --domain sim.example.com --email admin@example.com"
  exit 1
fi

if [ -z "$EMAIL" ]; then
  echo "❌ --email ist erforderlich (für Let's Encrypt Benachrichtigungen)"
  exit 1
fi

# Default webroot = project acme-challenges directory
if [ -z "$WEBROOT_PATH" ]; then
  WEBROOT_PATH="$(cd "$(dirname "$0")/.." && pwd)/acme-challenges"
fi

echo "🔐 Let's Encrypt Setup"
echo "   Domain:  ${DOMAIN}"
echo "   Email:   ${EMAIL}"
echo "   Webroot: ${WEBROOT_PATH}"
if [ -n "$STAGING" ]; then
  echo "   ⚠️  STAGING-Modus (Test-Zertifikat)"
fi
echo ""

# ─── Install certbot ─────────────────────────────────────────────────
if ! command -v certbot &>/dev/null; then
  echo "📦 Installiere certbot..."

  if command -v apt-get &>/dev/null; then
    apt-get update -qq
    apt-get install -y -qq certbot
  elif command -v dnf &>/dev/null; then
    dnf install -y certbot
  elif command -v pacman &>/dev/null; then
    pacman -S --noconfirm certbot
  elif command -v brew &>/dev/null; then
    brew install certbot
  else
    echo "❌ Paketmanager nicht erkannt. Bitte certbot manuell installieren:"
    echo "   https://certbot.eff.org/instructions"
    exit 1
  fi
fi

echo "✅ certbot Version: $(certbot --version 2>&1)"

# ─── Ensure webroot directory exists ─────────────────────────────────
mkdir -p "${WEBROOT_PATH}/.well-known/acme-challenge"

# ─── Obtain certificate ──────────────────────────────────────────────
echo ""
echo "📡 Fordere Zertifikat an..."
echo "   Stelle sicher, dass der SYNAMO-Server auf Port 80 läuft!"
echo ""

certbot certonly \
  --webroot \
  --webroot-path "$WEBROOT_PATH" \
  --domain "$DOMAIN" \
  --email "$EMAIL" \
  --agree-tos \
  --non-interactive \
  $STAGING

CERT_DIR="/etc/letsencrypt/live/${DOMAIN}"

if [ -d "$CERT_DIR" ]; then
  echo ""
  echo "✅ Zertifikat erfolgreich erhalten!"
  echo ""
  echo "   📄 Cert:     ${CERT_DIR}/fullchain.pem"
  echo "   🔑 Key:      ${CERT_DIR}/privkey.pem"
  echo ""
  echo "🚀 Starten mit:"
  echo "   TLS_DOMAIN=${DOMAIN} bun run start"
  echo ""
  echo "   Oder in .env:"
  echo "   TLS_DOMAIN=${DOMAIN}"
  echo ""
else
  echo "❌ Zertifikat konnte nicht erstellt werden."
  echo "   Prüfe: DNS-Eintrag, Port 80 Erreichbarkeit, Certbot-Logs"
  exit 1
fi

# ─── Setup auto-renewal ─────────────────────────────────────────────
echo "⏰ Automatische Erneuerung einrichten..."

RENEW_HOOK="$(cd "$(dirname "$0")" && pwd)/renew-hook.sh"

# Create renewal hook
cat > "$RENEW_HOOK" << 'HOOKEOF'
#!/usr/bin/env bash
# Post-renewal hook: restart SYNAMO server to pick up new certs
echo "🔄 Zertifikat erneuert – starte SYNAMO neu..."
if systemctl is-active --quiet synamo; then
  systemctl restart synamo
  echo "✅ SYNAMO neugestartet"
elif command -v pm2 &>/dev/null && pm2 list | grep -q synamo; then
  pm2 restart synamo
  echo "✅ SYNAMO neugestartet (pm2)"
else
  echo "⚠️  Bitte SYNAMO manuell neustarten"
fi
HOOKEOF
chmod +x "$RENEW_HOOK"

# Add certbot renewal hook
CERTBOT_RENEW_HOOK_DIR="/etc/letsencrypt/renewal-hooks/deploy"
if [ -d "$CERTBOT_RENEW_HOOK_DIR" ]; then
  ln -sf "$RENEW_HOOK" "${CERTBOT_RENEW_HOOK_DIR}/synamo-restart.sh"
  echo "✅ Renewal-Hook installiert"
fi

# Test renewal (dry-run)
echo ""
echo "🧪 Teste automatische Erneuerung (dry-run)..."
certbot renew --dry-run 2>/dev/null && echo "✅ Auto-Renewal funktioniert" || echo "⚠️  Auto-Renewal Test fehlgeschlagen"

echo ""
echo "═══════════════════════════════════════════════"
echo "  Let's Encrypt Setup abgeschlossen!"
echo "═══════════════════════════════════════════════"
echo ""
echo "  Nächste Schritte:"
echo "  1. TLS_DOMAIN=${DOMAIN} bun run start"
echo "  2. Browser: https://${DOMAIN}"
echo ""
echo "  Erneuerung: Automatisch alle 60 Tage via certbot cron/timer"
echo "  Manuell:    sudo certbot renew"
echo ""
