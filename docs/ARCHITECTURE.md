# SYNAMO Frontend – Architektur

Technische Architektur-Dokumentation des SYNAMO Prozess-Modellierungs & Simulations-Frontends.

---

## Systemübersicht

```
┌──────────────────────────────────────────────────────────────────────┐
│                        Browser (Client)                              │
│                                                                      │
│  ┌─────────────┐  ┌────────────────┐  ┌───────────────────────────┐ │
│  │  SvelteFlow  │  │  Svelte 5 UI   │  │      ECharts (lazy)       │ │
│  │  Canvas +    │  │  Components    │  │      Analytics Charts     │ │
│  │  Node/Edge   │  │  51 .svelte    │  │                           │ │
│  └──────┬───────┘  └───────┬────────┘  └───────────┬───────────────┘ │
│         │                  │                       │                 │
│  ┌──────┴──────────────────┴───────────────────────┴───────────────┐ │
│  │                    Svelte Stores (Reactive State)                │ │
│  │  model.ts │ simulation.ts │ ui.ts │ version-history.ts          │ │
│  └──────────────────────┬──────────────────────────────────────────┘ │
│                         │                                            │
│  ┌──────────────────────┴──────────────────────────────────────────┐ │
│  │              Services & Persistence Layer                        │ │
│  │  SimulationRunner │ WSClient │ APIClient │ IndexedDB │ Sync     │ │
│  └──────────┬─────────────┬──────────────────────────────────────┘  │
│             │             │                                          │
└─────────────┼─────────────┼──────────────────────────────────────────┘
              │ REST        │ WebSocket
              ▼             ▼
┌─────────────────────────────────────────────────────────────────────┐
│                     Bun Server (server.ts)                           │
│                                                                      │
│  ┌───────────────────┐  ┌──────────────────┐  ┌──────────────────┐ │
│  │   SvelteKit SSR   │  │  WebSocket /ws/   │  │  TLS / HTTPS     │ │
│  │   + API Routes    │  │  simulation      │  │  + ACME          │ │
│  └─────────┬─────────┘  └────────┬─────────┘  └──────────────────┘ │
│            │                     │                                   │
│  ┌─────────┴─────────┐  ┌───────┴──────────┐                       │
│  │   SQLite (DB)      │  │   SYNAMO Engine  │                       │
│  │   better-sqlite3   │  │   Discrete Event │                       │
│  │                    │  │   Simulation     │                       │
│  └────────────────────┘  └──────────────────┘                       │
└─────────────────────────────────────────────────────────────────────┘
```

---

## Verzeichnisstruktur

```
synamo-frontend/
├── server.ts                    # Bun Production Server (HTTPS + WS)
├── dev-ws-server.ts             # Standalone WS Server für Entwicklung
├── package.json
├── svelte.config.js             # adapter-node Konfiguration
├── vite.config.ts               # Vite + SvelteKit + Alias-Konfiguration
├── tsconfig.json
├── .env.example                 # Umgebungsvariablen-Referenz
├── .gitignore
│
├── src/
│   ├── app.css                  # Design-System (CSS Custom Properties)
│   ├── app.html                 # HTML-Template
│   ├── routes/
│   │   ├── +layout.svelte       # Haupt-Layout (Toolbar + Panels + Canvas)
│   │   ├── +page.svelte         # Routing-Stub
│   │   └── api/                 # SvelteKit API-Routes
│   │       ├── models/          # CRUD für Modelle
│   │       ├── simulations/     # CRUD für Simulation-Runs
│   │       └── stats/           # Statistiken
│   │
│   └── lib/
│       ├── types/
│       │   └── index.ts         # Typ-Definitionen (re-export SYNAMO + Frontend)
│       │
│       ├── stores/              # Reactive State Management
│       │   ├── model.ts         # Prozessmodell-State + Undo/Redo
│       │   ├── simulation.ts    # Simulations-State + Szenarien
│       │   ├── ui.ts            # UI-State (Theme, Panels, Clipboard)
│       │   └── version-history.ts  # Modell-Snapshots
│       │
│       ├── services/            # Business Logic & I/O
│       │   ├── simulation-runner.ts  # SYNAMO-Engine Wrapper
│       │   ├── ws-simulation-client.ts  # WebSocket Client
│       │   ├── api-client.ts    # REST API Client
│       │   └── sync-service.ts  # IndexedDB ↔ Server Sync
│       │
│       ├── components/          # 51 Svelte-Komponenten
│       │   ├── FlowEditor/      # Canvas, Nodes, Edges, Toolbar, Legend
│       │   ├── Properties/      # Konfigurations-Panels
│       │   ├── Sidebar/         # Navigation, Palette, Bibliothek
│       │   ├── Simulation/      # Overlay, EntityDots, LiveKPI
│       │   ├── Analytics/       # Dashboard, Charts, Sankey, Heatmap
│       │   └── shared/          # Toast, Dialoge, Sparkline, Validierung
│       │
│       ├── analytics/           # Chart-Hilfsfunktionen
│       │   ├── chart-colors.ts  # Zentrales Farbsystem
│       │   ├── data-extractor.ts  # Daten-Aufbereitung für Charts
│       │   └── csv-export.ts    # CSV-Export-Logik
│       │
│       ├── converters/          # Model ↔ SYNAMO Konvertierung
│       │   ├── model-converter.ts  # Frontend → SYNAMO Config
│       │   └── model-validator.ts  # Modell-Validierung
│       │
│       ├── layout/
│       │   └── dagre-layout.ts  # Auto-Layout Algorithmus
│       │
│       ├── persistence/
│       │   └── model-store.ts   # IndexedDB Wrapper (idb)
│       │
│       ├── models/
│       │   └── examples.ts      # 3 Beispiel-Modelle + 8 Templates
│       │
│       └── server/              # Server-seitige Module
│           ├── db.ts            # SQLite Datenbankschicht
│           ├── ws-simulation.ts # WebSocket Session Manager
│           ├── tls-config.ts    # TLS/HTTPS Konfiguration
│           └── acme.ts          # Let's Encrypt ACME Handler
│
├── scripts/
│   ├── generate-self-signed.sh  # Self-Signed Zertifikat
│   ├── setup-letsencrypt.sh     # Let's Encrypt Setup
│   └── synamo.service           # Systemd Unit
│
├── docs/                        # Dokumentation
│   ├── FEATURE_REGISTER.md      # Feature-Verzeichnis
│   ├── ARCHITECTURE.md          # Dieses Dokument
│   ├── COMPONENT_REFERENCE.md   # Komponenten-Referenz
│   ├── STATE_MANAGEMENT.md      # Store-Architektur
│   ├── API_REFERENCE.md         # REST & WebSocket API
│   ├── DESIGN_SYSTEM.md         # CSS Design-System
│   ├── HTTPS_SETUP.md           # TLS/HTTPS Anleitung
│   └── ADR.md                   # Architecture Decision Records
│
└── tests/                       # Vitest Test-Suite
    ├── setup.ts                 # Browser-API Mocks
    └── unit/                    # Unit Tests
```

---

## Schichtenarchitektur

### 1. Presentation Layer (Svelte Components)

51 Svelte-5-Komponenten, organisiert in 6 Gruppen:

| Gruppe | Komponenten | Verantwortung |
|--------|-------------|---------------|
| FlowEditor (5) | FlowCanvas, StageNode, FlowEdge, EditorToolbar, CanvasLegend | Canvas-Rendering, Node/Edge-Darstellung |
| Properties (7) | NodeProperties, FlowProperties, ResourceProperties, EntityProperties, DistributionEditor, ValidationPanel, CalendarVisualizer | Konfigurations-Formulare |
| Sidebar (7) | Sidebar, NodePalette, ModelLibrary, ResourceList, EntityList, TemplateLibrary, SimConfigPanel, VersionHistoryPanel | Navigation, Bibliotheken |
| Simulation (3) | SimulationOverlay, EntityDots, LiveKPIPanel | Live-Animation, KPI-Anzeige |
| Analytics (12) | AnalyticsDashboard, AnalyticsSummary, ThroughputCharts, LeadTimeCharts, ResourceCharts, BottleneckView, FairnessView, FlowDiagrams, SankeyChart, UtilizationHeatmap, ScenarioComparison, RunHistoryPanel, EChart | Charts und Analysen |
| Shared (10) | ToastContainer, FieldHint, ValidationBar, SaveStatus, ContextHelp, Welcome, WelcomeScreen, Sparkline, ConfirmDialog, PanelDivider, SyncStatus, KeyboardShortcutsHelp | Wiederverwendbare UI-Elemente |

### 2. State Management Layer (Svelte Stores)

4 Store-Module mit `writable` und `derived` Stores:

| Store | Zeilen | Verantwortung |
|-------|--------|---------------|
| `model.ts` | 606 | Prozessmodell, Undo/Redo, CRUD-Aktionen, Import/Export |
| `simulation.ts` | 251 | Simulations-State, Timeline, Metriken, Szenario-Management |
| `ui.ts` | 118 | Theme, Panel-State, Clipboard, Toasts, Shortcuts |
| `version-history.ts` | 158 | Modell-Snapshots, Restore-Funktionalität |

### 3. Service Layer

| Service | Zeilen | Verantwortung |
|---------|--------|---------------|
| `simulation-runner.ts` | 586 | SYNAMO-Engine Wrapper, Modell-Konvertierung, Validierung |
| `ws-simulation-client.ts` | 295 | WebSocket-Verbindung, Reconnect-Logik, Dual-Transport |
| `api-client.ts` | 180 | REST-API Wrapper (fetch-basiert) |
| `sync-service.ts` | 279 | IndexedDB ↔ Server Synchronisation |

### 4. Persistence Layer

| Speicher | Technologie | Daten |
|----------|-------------|-------|
| IndexedDB | idb Wrapper | Modelle, Drafts, Templates, UI-State |
| SQLite | better-sqlite3 | Modelle, Simulation-Runs, Ergebnisse |
| localStorage | Native API | Theme, Panel-Zustände, Szenarien |

### 5. Server Layer

| Modul | Verantwortung |
|-------|---------------|
| `server.ts` | Bun HTTP/HTTPS Server + WebSocket |
| `db.ts` | SQLite Schema + Queries |
| `ws-simulation.ts` | SYNAMO-Engine Session-Management |
| `tls-config.ts` | TLS-Zertifikat-Auflösung |
| `acme.ts` | Let's Encrypt HTTP-01 Challenges |

---

## Datenflüsse

### Modellierung (Editor-Modus)

```
User Interaction
    → SvelteFlow Event (onconnect, ondrop, etc.)
    → model.ts Action (addNode, updateFlow, etc.)
    → Command pushed to Undo-Stack
    → model Store updated (writable.set)
    → derived Stores recalculate (validationErrors, nodes, etc.)
    → Components re-render (reactive)
    → Auto-Save debounce (500ms)
    → IndexedDB persist
    → Background Sync to Server (30s)
```

### Simulation (Live-Modus)

```
User clicks Start
    → SimulationOverlay → WSClient.connect()
    → WebSocket opens to /ws/simulation
    → Client sends 'configure' + model config
    → Server creates SYNAMO Simulation instance
    → Client sends 'start'
    → Server runs step-by-step
    → Server sends 'snapshot' per interval → WebSocket
    → Client receives → simulation.appendSnapshot()
    → currentSnapshot Store updated
    → derived stores update (nodeSnapshots, entitySnapshots, etc.)
    → EntityDots animate, StageNode metrics update, LiveKPI refreshes
    → Server sends 'complete' with final metrics
    → Client saves scenario to scenarioStore + Server
```

### Analytics (Analyse-Modus)

```
User switches to Analytics tab
    → simulationResults Store provides data
    → data-extractor.ts processes raw data
        → extractHistogram() for distributions
        → extractTimeSeries() for throughput
        → extractSankeyData() for flow diagrams
        → extractHeatmapData() for utilization
    → ECharts (lazy-loaded) renders charts
    → User can export as CSV or PNG
```

---

## Typ-System

### Frontend-SYNAMO Brücke

```
SYNAMO Types (synamo package)          Frontend Extensions
─────────────────────────              ────────────────────
SimulationConfig                       FrontendSimulationConfig
NodeConfig                      →      FrontendNodeConfig + position, leanCategory
FlowConfig                      →      FrontendFlowConfig + conditions, probability
ResourceConfig                  →      FrontendResourceConfig + skills, group, exceptions
EntityTypeConfig                →      FrontendEntityConfig + id
Snapshot, NodeSnapshot etc.            (used directly)
```

Die `model-converter.ts` transformiert Frontend-Typen in SYNAMO-kompatible Konfigurationen beim Simulations-Start.

### Type Safety

- 1× `as any` im gesamten Codebase (ECharts API in `EChart.svelte`)
- Alle SYNAMO-Types per `export type` re-exportiert
- Strict TypeScript: `noImplicitAny`, `strictNullChecks`
- Path-Aliases: `$lib`, `$stores`, `$components`, `$types`, `$services`, `$converters`

---

## Kommunikationsprotokolle

### WebSocket-Protokoll

```
Client → Server:
  { type: 'configure', config: SimulationConfig }
  { type: 'start' }
  { type: 'pause' }
  { type: 'resume' }
  { type: 'stop' }
  { type: 'step' }
  { type: 'speed', value: number }
  { type: 'seek', interval: number }

Server → Client:
  { type: 'state', state: RunnerState }
  { type: 'snapshot', snapshot: Snapshot }
  { type: 'complete', metrics: SimulationMetrics }
  { type: 'error', message: string }
```

### REST API

```
GET    /api/models              → { models: ModelSummary[] }
POST   /api/models              → { id, name, createdAt }
GET    /api/models/:id          → { id, name, model, createdAt, updatedAt }
PUT    /api/models/:id          → { success: true }
HEAD   /api/models/:id          → 200 | 404
DELETE /api/models/:id          → { success: true }

GET    /api/simulations?model_id=X  → { runs: RunSummary[] }
POST   /api/simulations         → { id, createdAt }
GET    /api/simulations/:id     → { id, config, metrics, snapshots }
DELETE /api/simulations/:id     → { success: true }
```

---

## Build & Deployment

### Development

```bash
bun run dev          # Vite dev server (HMR, Port 5173)
bun run dev:ws       # WebSocket server (Port 3001)
bun run dev:full     # Beide parallel
```

### Production

```bash
bun run build        # Vite build → /build
bun run start        # Build + Server (Port 3000)
```

### Production mit HTTPS

```bash
bun run certs:self-signed                    # Self-Signed
TLS_DOMAIN=sim.example.com bun run start     # Let's Encrypt
```

### Systemd

```bash
sudo cp scripts/synamo.service /etc/systemd/system/
sudo systemctl enable --now synamo
```
