# SYNAMO Frontend – Test-Übersicht

**Stand:** 21. Februar 2026
**Testdateien:** 26
**Testfälle:** 567
**LOC (Tests):** 7.329 + 97 (Setup) = 7.426

---

## Ausführung

```bash
# Alle Tests
bun run test

# Nur Unit-Tests
bun run test:unit

# Nur Integration-Tests
bun run test:integration

# Nur Component-Tests
bun run test tests/component

# Watch-Modus (Entwicklung)
bun run test:watch

# Coverage-Report
bun run test:coverage
```

---

## Test-Übersicht nach Kategorie

### Unit Tests – Pure Functions (4 Dateien, 77 Tests)

| Datei | Tests | Modul | Beschreibung |
|-------|-------|-------|-------------|
| `format.test.ts` | 26 | `utils/format` | Datum, Relativ-Zeit, Sekunden, Effizienz, Prozent |
| `chart-colors.test.ts` | 26 | `analytics/chart-colors` | SERIES_COLORS, Utilization-/Entity-Farben, Themes |
| `csv-export.test.ts` | 16 | `analytics/csv-export` | Deutsches CSV (Semikolon, BOM), Entity/Timeline/Node |
| `dagre-layout.test.ts` | 9 | `layout/dagre-layout` | Auto-Layout Algorithmus, Richtung, Dimensionen |

### Unit Tests – Stores (4 Dateien, 151 Tests)

| Datei | Tests | Modul | Beschreibung |
|-------|-------|-------|-------------|
| `model-store.test.ts` | 65 | `stores/model` | Node/Flow/Resource/Entity CRUD, Undo/Redo, Export/Import |
| `simulation-store.test.ts` | 31 | `stores/simulation` | Lifecycle, Timeline, Seek, Derived Stores |
| `ui-store.test.ts` | 32 | `stores/ui` | Editor-Mode, Panels, Notation, Clipboard, Toasts |
| `version-history.test.ts` | 23 | `stores/version-history` | Snapshots, Kapazitätslimit, Label-Generierung |

### Unit Tests – Business Logic (6 Dateien, 130 Tests)

| Datei | Tests | Modul | Beschreibung |
|-------|-------|-------|-------------|
| `validation-comprehensive.test.ts` | 29 | Validation Rules | Alle Regeln (ED-042, UX-020–024, RES-022) |
| `validation.test.ts` | 13 | `converters/model-validator` | Basis-Validierung |
| `data-extractor.test.ts` | 27 | `analytics/data-extractor` | Histogramme, Perzentile, Bottlenecks, Heatmaps |
| `model-converter.test.ts` | 24 | `converters/model-converter` | Node/Edge-Konvertierung, Lean-Farben |
| `examples.test.ts` | 17 | `models/examples` | Beispiel-Modell-Integrität (3 Modelle) |
| `persistence-model-store.test.ts` | 20 | `persistence/model-store` | IndexedDB CRUD, Templates, Auto-Save |

### Unit Tests – Services (3 Dateien, 64 Tests)

| Datei | Tests | Modul | Beschreibung |
|-------|-------|-------|-------------|
| `api-client.test.ts` | 20 | `persistence/api-client` | REST API Wrapper (fetch Mock) |
| `sync-service.test.ts` | 26 | `services/sync-service` | IndexedDB ↔ SQLite Sync |
| `ws-simulation-client.test.ts` | 18 | `services/ws-simulation-client` | WebSocket, Commands, Reconnect |

### Integration Tests (2 Dateien, 24 Tests)

| Datei | Tests | Beschreibung |
|-------|-------|-------------|
| `simulation-runner.test.ts` | 12 | Frontend ↔ SYNAMO Engine Integration |
| `model-lifecycle.test.ts` | 12 | Build → Validate → Export → Import Pipeline |

### Component Tests (7 Dateien, 121 Tests)

| Datei | Tests | Komponente(n) | Requirements |
|-------|-------|---------------|-------------|
| `SharedComponents.test.ts` | 24 | SaveStatus, Sparkline, FieldHint | EXP-003, SIM-021/023, UX-010 |
| `DistributionEditor.test.ts` | 17 | DistributionEditor | Properties |
| `NodePalette.test.ts` | 14 | NodePalette | ED-003 (Drag & Drop) |
| `EditorToolbar.test.ts` | 22 | EditorToolbar | NAV-003, ED-009, ED-050 |
| `EntityList.test.ts` | 13 | EntityList | Sidebar Auftragstypen |
| `ConfirmDialogValidationBar.test.ts` | 20 | ConfirmDialog, ValidationBar | UX-020–024 |
| `ValidationPanel.test.ts` | 11 | ValidationPanel | UX-023 (Klick-Navigation) |

---

## Modul-Abdeckung

### ✅ Vollständig getestet (17/17 TS-Module)

- **Stores:** model, simulation, ui, version-history
- **Services:** api-client, simulation-runner, sync-service, ws-simulation-client
- **Utils:** format
- **Analytics:** chart-colors, csv-export, data-extractor
- **Converters:** model-converter, model-validator
- **Layout:** dagre-layout
- **Models:** examples
- **Persistence:** model-store

### ✅ Component Tests (10 Svelte-Komponenten getestet)

- SaveStatus, Sparkline, FieldHint (shared)
- DistributionEditor (Properties)
- NodePalette, EntityList (Sidebar)
- EditorToolbar (FlowEditor)
- ConfirmDialog, ValidationBar (shared)
- ValidationPanel (Properties)

---

## Requirement-Abdeckung durch Tests

| Requirement | Test-Datei(en) |
|------------|----------------|
| **ED-003** Drag & Drop | `NodePalette.test.ts` |
| **ED-009** Auto-Layout | `dagre-layout.test.ts`, `EditorToolbar.test.ts` |
| **ED-042** Routing exhaustiv | `validation-comprehensive.test.ts` |
| **ED-050** Notation-Modi | `EditorToolbar.test.ts` |
| **EXP-001/002** JSON Export/Import | `model-store.test.ts`, `model-lifecycle.test.ts` |
| **EXP-003** Auto-Save | `persistence-model-store.test.ts` |
| **EXP-004** Version History | `version-history.test.ts` |
| **NAV-003** Toolbar | `EditorToolbar.test.ts` |
| **NAV-005** Minimap Toggle | `EditorToolbar.test.ts` |
| **RES-022** Skill-Konflikte | `validation-comprehensive.test.ts` |
| **SIM-021** Trend-Indikatoren | `SharedComponents.test.ts` (Sparkline) |
| **UX-010/011** Field-Tooltips | `SharedComponents.test.ts` (FieldHint) |
| **UX-020–024** Modell-Validierung | `validation*.test.ts`, `ConfirmDialogValidationBar.test.ts`, `ValidationPanel.test.ts` |

---

## Nächste Schritte

1. **Weitere Component Tests** – StageNode, FlowCanvas, LiveKPIPanel, SimulationOverlay
2. **E2E Tests** – Playwright für komplette User-Flows (Modell erstellen → Simulieren → Analysieren)
3. **Performance Tests** – Canvas-Rendering mit 200+ Nodes validieren (PERF-001)
4. **Coverage Reporting** – `bun run test:coverage` für Lücken-Analyse
