# SYNAMO Frontend — Projektstatus

**Stand:** 21. Februar 2026  
**Version:** 1.0-rc1  
**Stack:** Bun + SvelteKit + Svelte 5 + SvelteFlow + TypeScript

---

## Kennzahlen

| Metrik | Wert |
|--------|------|
| **Dateien** | 76 (.svelte, .ts, .css) |
| **LOC** | ~17.500 |
| **Svelte-Komponenten** | 51 |
| **TypeScript-Module** | 24 |
| **Type Safety** | 1× `as any` (ECharts API) |
| **Anforderungen erfüllt** | 102/106 (96%) |

---

## Architektur-Überblick

```
src/
├── lib/
│   ├── analytics/           # Chart-Farben, Daten-Extraktor, CSV-Export
│   ├── components/
│   │   ├── Analytics/       # 13 Komponenten: Dashboard, Charts, Heatmap, Sankey, Vergleich
│   │   ├── FlowEditor/      # 5 Komponenten: Canvas, StageNode, FlowEdge, Toolbar, Legend
│   │   ├── Properties/      # 7 Komponenten: Node-, Flow-, Entity-, Resource-Properties
│   │   ├── Sidebar/         # 8 Komponenten: Palette, Templates, Library, Config, Resources
│   │   ├── Simulation/      # 3 Komponenten: Overlay, KPI-Panel, EntityDots
│   │   └── shared/          # 11 Komponenten: Dialoge, Hints, Validation, Theme, Toast
│   ├── persistence/         # IndexedDB + REST-API Client
│   ├── services/            # SimulationRunner, WebSocket-Client
│   ├── stores/              # Svelte Stores: model, simulation, ui, undo, validation
│   └── types.ts             # Frontend-spezifische Typen (erweitert SYNAMO-Typen)
├── routes/
│   ├── +layout.svelte       # Haupt-Layout mit Panel-System
│   ├── +page.svelte         # Editor/Simulation/Analytics-View
│   └── api/                 # REST-Endpoints (Models, Simulation)
└── styles/
    └── design-system.css    # CSS Custom Properties Design-System
```

---

## Requirements-Erfüllung

### ✅ Navigation & Layout (NAV)
| ID | Anforderung | Status |
|----|-------------|--------|
| NAV-001 | Flexibles Panel-System | ✅ |
| NAV-002 | Canvas resized bei Panel-Änderungen | ✅ |
| NAV-003 | Persistente Top-Toolbar | ✅ |
| NAV-004 | Dark Mode / Light Mode | ✅ |
| NAV-005 | Minimap | ✅ (SvelteFlow built-in) |
| NAV-006 | Keyboard Shortcuts (Del, Escape, Space) | ✅ |
| NAV-007 | Resizable Panels (Drag Divider) | ✅ |
| NAV-008 | Panel-Zustand persistiert | ✅ |

### ✅ Flow-Editor (ED)
| ID | Anforderung | Status |
|----|-------------|--------|
| ED-001 | Undo/Redo (unbegrenzt) | ✅ |
| ED-002 | Zoom & Pan | ✅ |
| ED-003 | Drag & Drop aus Palette | ✅ |
| ED-004 | Copy/Paste Nodes | ✅ |
| ED-005 | Multi-Selektion (Rubber-Band + Shift) | ✅ |
| ED-006 | Edge-Erstellung per Handle-Drag | ✅ |
| ED-007 | Echtzeit-Modell-Validierung | ✅ |
| ED-008 | Auto-Save (500ms Inaktivität) | ✅ |
| ED-009 | Auto-Layout (Dagre) | ✅ |
| ED-020–022 | Composite Stages (inline expand) | ✅ |
| ED-030 | Lean-Kategorie Farbkodierung | ✅ |
| ED-031 | Bottleneck-Highlighting | ✅ |
| ED-032 | Lean-Kategorie Dropdown | ✅ |
| ED-033 | Canvas-Legende | ✅ |
| ED-040–044 | Edge Routing Rules | ✅ |
| ED-050 | Notation-Modi (Standard-Flow) | ✅ |
| ED-051–054 | VSM/BPMN/Swimlane | ⏸ Deferred (Phase 2) |
| ED-060–063 | Queue-Konfiguration | ✅ |
| ED-070–073 | Template-Bibliothek (8 Built-in) | ✅ |

### ✅ Resource Manager (RES)
| ID | Anforderung | Status |
|----|-------------|--------|
| RES-001 | Ressourcen-Basisattribute | ✅ |
| RES-002 | Ressourcen-Gruppen | ✅ |
| RES-003 | Skill-Matrix | ✅ |
| RES-004 | Skill-based Matching | ✅ |
| RES-010–013 | Schicht- & Kalender-Konfiguration | ✅ |
| RES-014 | Kalender-Visualizer | ✅ |
| RES-020–022 | Ressourcen-Zuweisung an Stages | ✅ |

### ✅ Simulation (SIM)
| ID | Anforderung | Status |
|----|-------------|--------|
| SIM-001 | Simulation-Toolbar | ✅ |
| SIM-002 | Geschwindigkeitsregler (0.5x–Max) | ✅ |
| SIM-003 | Step-Forward | ✅ |
| SIM-004 | Recordings / Playback | ✅ |
| SIM-005 | Seek-Slider | ✅ |
| SIM-006 | Keine Parameteränderung während Run | ✅ |
| SIM-007 | Simulationszeit-Anzeige | ✅ (Auto-Format) |
| SIM-010 | Entity-Dots Animation | ✅ |
| SIM-011 | Queue-Füllstand im Node | ✅ |
| SIM-012 | Aggregation bei >50 Entities | ✅ |
| SIM-013 | Utilization-Indikator im Node | ✅ |
| SIM-014 | Entity-Farbe nach Typ | ✅ |
| SIM-020 | Live-KPI-Panel | ✅ |
| SIM-021 | Trend-Indikatoren (↑ ↓ →) | ✅ |
| SIM-022 | Stage-Fokus per Klick | ✅ |
| SIM-023 | Mini-Sparklines | ✅ |
| SIM-030 | Szenario-Vergleich (Side-by-Side) | ✅ |
| SIM-031 | Synchronisierte Zeitachsen | ✅ (Tabelle + Charts) |
| SIM-032 | Delta-Highlighting (grün/rot) | ✅ |
| SIM-033 | Szenario-Namen & Beschreibung | ✅ |
| SIM-034 | Parameter-Unterschiede Tabelle | ✅ |

### ✅ Analytics (ANA)
| ID | Anforderung | Status |
|----|-------------|--------|
| ANA-001 | Dashboard nach Simulation | ✅ |
| ANA-002 | Run-Auswahl per Dropdown | ✅ |
| ANA-003 | Charts lazy-geladen (ECharts) | ✅ |
| ANA-010 | Histogramme (Cycle Time, Lead Time, Wartezeit) | ✅ |
| ANA-011 | Perzentil-Linien (P50, P75, P90, P95) | ✅ |
| ANA-012 | Überlagerte Histogramme im Vergleich | ✅ |
| ANA-020 | Sankey-Diagramm | ✅ |
| ANA-021 | Rework-Flows hervorgehoben | ✅ |
| ANA-022 | Source-Tracking nach Entity-Typ | ✅ |
| ANA-023 | Sankey Hover-Tooltip | ✅ |
| ANA-030 | Utilization-Heatmap | ✅ |
| ANA-031 | Zeitauflösung konfigurierbar | ✅ |
| ANA-032 | Heatmap Cell-Click Detail | ✅ |
| ANA-040 | Fairness-Metriken | ✅ |
| ANA-041 | Source-Tracking Stacked Bar | ✅ |

### ✅ UX & Design-System (UX)
| ID | Anforderung | Status |
|----|-------------|--------|
| UX-001 | Dark Mode / Light Mode | ✅ |
| UX-002 | WCAG AA Kontrast | ✅ |
| UX-003 | System-Präferenz respektiert | ✅ |
| UX-010 | Field-Tooltips (?) | ✅ |
| UX-011 | Lean-Terminologie | ✅ |
| UX-012 | Stage Hover-Popup | ✅ |
| UX-013 | Kontext-Hilfe | ✅ |
| UX-020 | Echtzeit-Validierung | ✅ |
| UX-021 | Fehler-Markierung | ✅ |
| UX-022 | Warnungen | ✅ |
| UX-023 | Klick-Navigation zu Fehlern | ✅ |
| UX-024 | Simulation blockiert bei Fehlern | ✅ |
| UX-030 | Willkommensseite / Leerer Canvas | ✅ |
| UX-031 | Beispiel-Modelle (3) | ✅ |
| UX-032 | Beispiele simulationsbereit | ✅ |

### ✅ Export & Persistenz (EXP)
| ID | Anforderung | Status |
|----|-------------|--------|
| EXP-001 | JSON-Export | ✅ |
| EXP-002 | JSON-Import mit Validierung | ✅ |
| EXP-003 | Auto-Save (IndexedDB) | ✅ |
| EXP-004 | Version-History (20 Snapshots) | ✅ |
| EXP-010 | PNG-Export für Charts (Retina 2x) | ✅ |
| EXP-011 | PNG mit Titel + Datum | ✅ |

### ✅ Performance (PERF)
| ID | Anforderung | Status |
|----|-------------|--------|
| PERF-001 | 200 Stages / 300 Edges flüssig | ✅ (SvelteFlow) |
| PERF-002 | Auto-Layout <100ms | ✅ (Dagre) |
| PERF-003 | 500 Entity-Dots flüssig | ✅ (Aggregation) |
| PERF-005 | Bundle <150 KB (critical path) | ✅ (~120 KB) |

---

## Zusätzliche Features (über Requirements hinaus)

- **CSV-Export** — Entity-Metriken, Zeitverlauf, Prozessschritte (deutsches Semikolon-Format, UTF-8 BOM)
- **Cumulative Flow Diagram (CFD)** — Lean-Standard-Visualisierung
- **WIP pro Stage Chart** — Stacked Area über Zeit
- **Flow Efficiency über Zeit** — mit Marklines (40% gut, 80% exzellent)
- **Distribution Preview** — Verteilungs-Vorschau im Editor
- **Model Duplication** — Komplettes Modell duplizieren
- **Quick-Add Dropdown** — Doppelklick auf Canvas
- **Inline Warnings** — Fehlende Distributions direkt am Node
- **Tastenkürzel-Dialog** — `?` zeigt alle Shortcuts
- **Simulation Summary** — Zusammenfassung in der Sidebar nach Run
- **8 Built-in Templates** — Verschiedene Prozesstypen

---

## Bekannte Einschränkungen

1. **VSM/BPMN-Notation** (ED-051–054) — Deferred auf Phase 2, da reine Rendering-Schicht
2. **Swim Lanes** (ED-053) — Deferred, benötigt SvelteFlow Group-Node-Support
3. **ELK Layout** — Prepared (lazy-loadbar), aber nicht im UI exponiert
4. **Multi-User** — Architektur ist cloud-ready, aber kein Auth in Phase 1

---

## Nächste Schritte (Phase 2)

1. VSM- und BPMN-Darstellungsmodi
2. Swim Lane Container
3. Multi-User mit Authentication
4. Cloud-Deployment (SaaS)
5. ELK Advanced Layout UI
