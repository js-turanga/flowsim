# HTTPS & TLS Setup

SYNAMO unterstützt HTTPS mit drei Methoden:

---

## 1. Self-Signed (Lokale Entwicklung)

```bash
# Zertifikat generieren
bun run certs:self-signed

# Server starten (erkennt ./certs/ automatisch)
bun run start
```

Der Server erkennt `./certs/cert.pem` und `./certs/key.pem` automatisch und aktiviert HTTPS.

**Browser-Warnung umgehen:**
- Chrome: `chrome://flags/#allow-insecure-localhost` → Enabled
- Firefox: Warnung → „Risiko akzeptieren und fortfahren"

---

## 2. Let's Encrypt (Produktion)

### Voraussetzungen
- Domain mit DNS auf diesen Server (z.B. `sim.example.com`)
- Port 80 + 443 von aussen erreichbar
- Root-Rechte (für certbot + Port 80)

### Ersteinrichtung

```bash
# 1. Server ohne TLS starten (für ACME Challenges auf Port 80)
PORT=80 bun run server.ts &

# 2. Zertifikat anfordern
sudo bun run certs:letsencrypt -- --domain sim.example.com --email admin@example.com

# 3. Server mit TLS neustarten
TLS_DOMAIN=sim.example.com bun run start
```

### Automatische Erneuerung

Certbot erneuert Zertifikate automatisch via systemd-Timer oder Cron:

```bash
# Prüfen ob Timer aktiv ist
sudo systemctl status certbot.timer

# Manuell erneuern
sudo certbot renew
```

Nach Erneuerung wird der SYNAMO-Server automatisch neugestartet
(über den deploy-hook in `/etc/letsencrypt/renewal-hooks/deploy/`).

### Als Systemd Service

```bash
# Service installieren
sudo cp scripts/synamo.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable synamo
sudo systemctl start synamo

# Logs anzeigen
sudo journalctl -u synamo -f
```

---

## 3. Eigene Zertifikate (Enterprise)

```bash
# Per Environment-Variablen
TLS_CERT_PATH=/etc/ssl/certs/mycompany.pem \
TLS_KEY_PATH=/etc/ssl/private/mycompany.key \
TLS_CA_PATH=/etc/ssl/certs/ca-chain.pem \
bun run start
```

Oder in `.env`:

```env
TLS_CERT_PATH=/etc/ssl/certs/mycompany.pem
TLS_KEY_PATH=/etc/ssl/private/mycompany.key
TLS_CA_PATH=/etc/ssl/certs/ca-chain.pem
```

---

## Konfigurationsreferenz

| Variable | Default | Beschreibung |
|----------|---------|-------------|
| `TLS_DOMAIN` | - | Let's Encrypt Domain |
| `TLS_CERT_PATH` | - | Pfad zum Zertifikat (PEM) |
| `TLS_KEY_PATH` | - | Pfad zum Private Key (PEM) |
| `TLS_CA_PATH` | - | CA-Bundle (optional) |
| `PORT` | 3000 / 443 | Server-Port (443 bei TLS) |
| `HOST` | 0.0.0.0 | Bind-Adresse |
| `FORCE_HTTPS` | false | HTTP→HTTPS Redirect erzwingen |
| `HSTS_MAX_AGE` | 31536000 | HSTS Header Dauer (Sekunden) |

## Zertifikat-Auflösung (Priorität)

1. **Explizit:** `TLS_CERT_PATH` + `TLS_KEY_PATH`
2. **Let's Encrypt:** `/etc/letsencrypt/live/{TLS_DOMAIN}/`
3. **Lokal:** `./certs/cert.pem` + `./certs/key.pem`
4. **Kein TLS:** Plain HTTP

## Sicherheits-Features

Bei aktivem TLS setzt der Server automatisch:

- `Strict-Transport-Security` (HSTS, 1 Jahr)
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: SAMEORIGIN`
- `Referrer-Policy: strict-origin-when-cross-origin`

## HTTP→HTTPS Redirect

Bei aktivem TLS startet automatisch ein HTTP-Server auf Port 80:

- Leitet alle Requests per 301 auf HTTPS um
- Serviert ACME Challenges für Let's Encrypt-Erneuerung
- Benötigt Root-Rechte oder `CAP_NET_BIND_SERVICE`

## WebSocket (WSS)

Der WebSocket-Client erkennt HTTPS automatisch und nutzt `wss://` statt `ws://`.
Keine manuelle Konfiguration nötig.

---

## Troubleshooting

**Zertifikat nicht gefunden:**
```
❌ TLS_CERT_PATH nicht gefunden: /path/to/cert.pem
```
→ Pfad prüfen, Dateirechte prüfen (`chmod 644 cert.pem`, `chmod 600 key.pem`)

**Port 80 belegt:**
```
⚠️ HTTP-Redirect Server (Port 80) konnte nicht gestartet werden
```
→ Anderen Webserver stoppen: `sudo systemctl stop nginx`  
→ Oder ohne Redirect: Nur Port 443 nutzen

**Let's Encrypt Challenge fehlgeschlagen:**
- DNS prüfen: `dig sim.example.com` → IP dieses Servers?
- Port 80 erreichbar? `curl -I http://sim.example.com/.well-known/acme-challenge/test`
- Firewall: `sudo ufw allow 80` / `sudo ufw allow 443`

**Zertifikat abgelaufen:**
```bash
sudo certbot renew --force-renewal
sudo systemctl restart synamo
```
