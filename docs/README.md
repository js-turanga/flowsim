# SYNAMO Frontend – Dokumentation

Umfassende technische Dokumentation der SYNAMO Prozess-Modellierungs & Simulations-Plattform.

---

## Dokumentenübersicht

| Dokument | Inhalt |
|----------|--------|
| [FEATURE_REGISTER.md](./FEATURE_REGISTER.md) | Vollständiges Register aller 102 UX-, UI- und Funktionalitäts-Features |
| [ARCHITECTURE.md](./ARCHITECTURE.md) | Systemarchitektur, Schichten, Datenfluss, Kommunikation |
| [COMPONENTS.md](./COMPONENTS.md) | Referenz aller 51 Svelte-Komponenten mit Props und Verantwortlichkeiten |
| [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md) | Design-Token, Typografie, Farbpalette, Dark Mode, CSS-Architektur |
| [STATE_MANAGEMENT.md](./STATE_MANAGEMENT.md) | Reactive Stores, Datenfluss, Undo/Redo, Persistenz-Kette |
| [API_REFERENCE.md](./API_REFERENCE.md) | REST-Endpunkte, WebSocket-Protokoll, Datenbank-Schema |
| [DEPLOYMENT.md](./DEPLOYMENT.md) | Installation, Build, Produktion, HTTPS, Systemd |
| [HTTPS_SETUP.md](./HTTPS_SETUP.md) | TLS-Konfiguration, Let's Encrypt, Self-Signed Zertifikate |
| [ADR.md](./ADR.md) | Architecture Decision Records |

---

## Projekt auf einen Blick

| Kennzahl | Wert |
|----------|------|
| Svelte-Komponenten | 51 |
| TypeScript-Module | 24 |
| Gesamtumfang | ~17.500 LOC |
| Requirements-Abdeckung | 102 / 106 (96 %) |
| Sprache UI | Deutsch (Lean-Terminologie) |
| Dark / Light Mode | Vollständig |
| Offline-Fähigkeit | IndexedDB + Auto-Save |
| Zertifikat-Optionen | Let's Encrypt · Self-Signed · Custom |

---

## Quick Start

```bash
bun install
bun run dev:full    # Vite + WebSocket-Server parallel
# → http://localhost:5173
```

**Produktion:**
```bash
bun run start       # Build + Bun-Server
# → http://localhost:3000  (oder https://... mit TLS)
```
