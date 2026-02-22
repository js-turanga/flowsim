# Feature-Register

Vollständiges Verzeichnis aller UX-, UI- und Funktionalitäts-Features der SYNAMO-Plattform mit detaillierter Beschreibung der technischen Umsetzung.

**Version:** 1.0 | **Stand:** Februar 2026 | **Abdeckung:** 102 / 106 Requirements (96 %)

---

## Inhaltsverzeichnis

1. [Navigation & Layout](#1-navigation--layout)
2. [Flow-Editor & Modellierung](#2-flow-editor--modellierung)
3. [Stage-Typen & Konfiguration](#3-stage-typen--konfiguration)
4. [Edges & Routing](#4-edges--routing)
5. [Queue-Konfiguration](#5-queue-konfiguration)
6. [Lean-Klassifizierung & Annotation](#6-lean-klassifizierung--annotation)
7. [Resource Manager](#7-resource-manager)
8. [Simulation & Live-Animation](#8-simulation--live-animation)
9. [KPI-Dashboard & Echtzeit-Metriken](#9-kpi-dashboard--echtzeit-metriken)
10. [Szenario-Vergleich](#10-szenario-vergleich)
11. [Analytics-Dashboard](#11-analytics-dashboard)
12. [Persistenz & Export](#12-persistenz--export)
13. [Design-System & Theming](#13-design-system--theming)
14. [Barrierefreiheit & Tooltips](#14-barrierefreiheit--tooltips)
15. [Modell-Validierung](#15-modell-validierung)
16. [Onboarding & Beispielmodelle](#16-onboarding--beispielmodelle)
17. [Performance & Optimierung](#17-performance--optimierung)
18. [Server & Netzwerk](#18-server--netzwerk)
19. [Nicht umgesetzte Features (Phase 2)](#19-nicht-umgesetzte-features-phase-2)

---

## 1. Navigation & Layout

### NAV-001 – Flexibles Panel-System

| | |
|---|---|
| **Beschreibung** | Drei-Panel-Layout: Sidebar (links), Canvas (mitte), Properties (rechts). Beide Seitenpanels unabhängig ein-/ausblendbar über Toolbar-Toggles. |
| **Umsetzung** | `+layout.svelte` – CSS Flexbox mit `flex: 1` für den Canvas. Toggle-Buttons setzen `$showSidebar` / `$showProperties` Stores. Panels werden per `{#if}` gerendert. |
| **Dateien** | `src/routes/+layout.svelte`, `src/lib/stores/ui.ts` |

### NAV-002 – Canvas-Resize ohne Seiteneffekte

| | |
|---|---|
| **Beschreibung** | Beim Toggle der Panels resized der Canvas ohne Positionsverlust der Nodes. |
| **Umsetzung** | SvelteFlow nutzt intern `ResizeObserver`. Node-Positionen liegen in einer eigenen `nodePositions`-Map im Model-Store und sind Viewport-unabhängig. |

### NAV-003 – Persistente Top-Toolbar

| | |
|---|---|
| **Beschreibung** | Fixierte Toolbar mit Modus-Wechsel (Modellierung / Simulation / Analyse), globalen Aktionen (Speichern, Undo/Redo, Import, Export), Panel-Toggles, Theme-Toggle. |
| **Umsetzung** | `<header class="top-bar">` in `+layout.svelte`. Drei Modus-Buttons setzen `$editorMode` auf `'modeling'` / `'simulation'` / `'analysis'`. Modus-Wechsel ist verlustfrei – der gesamte State bleibt erhalten. |

### NAV-004 – Dark Mode & Light Mode

| | |
|---|---|
| **Beschreibung** | Vollständiger Dark/Light Mode per Toggle. Respektiert `prefers-color-scheme` beim Erststart. WCAG AA Kontrast ≥ 4.5:1. |
| **Umsetzung** | `createThemeStore()` in `ui.ts` → setzt `data-theme` Attribut auf `<html>`. 38 CSS Custom Properties werden in `[data-theme="dark"]` überschrieben. ECharts reagiert via `$theme` Subscription. |
| **Dateien** | `src/lib/stores/ui.ts` (Store), `src/app.css` (Variablen) |

### NAV-005 – Minimap

| | |
|---|---|
| **Beschreibung** | Interaktive Minimap am unteren rechten Canvas-Rand, ein-/ausblendbar. Navigation per Klick/Drag. |
| **Umsetzung** | SvelteFlow `<MiniMap>` Komponente. Toggle via `$showMiniMap` Store und EditorToolbar-Button. |

### NAV-006 – Keyboard-Shortcuts

| | |
|---|---|
| **Beschreibung** | Del/Backspace löscht Selektion, Escape hebt auf, Leertaste = Pan, Cmd+0 = Fit-to-View. |
| **Umsetzung** | `<svelte:window onkeydown>` Handler in `+layout.svelte`. Input-Felder sind ausgenommen (`e.target.tagName === 'INPUT'`). |

### NAV-007 – Resizable Panel-Dividers

| | |
|---|---|
| **Beschreibung** | Panel-Breiten per Drag veränderbar (180–480 px). |
| **Umsetzung** | `PanelDivider.svelte` (86 Zeilen) – Pointer-Events für flüssiges Resizing. `$sidebarWidth` / `$propertiesWidth` Stores in `localStorage`. |

### NAV-008 – Panel-Zustand persistieren

| | |
|---|---|
| **Beschreibung** | Offen/geschlossen und Breite aller Panels werden in localStorage gespeichert und beim Start wiederhergestellt. |
| **Umsetzung** | Utility `stored<T>(key, default)` in `ui.ts` – Wrapper um `writable()` mit automatischem `localStorage.setItem()` bei Änderung. |

---

## 2. Flow-Editor & Modellierung

### ED-001 – Unbegrenztes Undo/Redo

| | |
|---|---|
| **Beschreibung** | Jede Aktion (Node/Edge add/remove/update, Position, Properties) ist ein Undo-Schritt. Max. 50 Schritte. |
| **Umsetzung** | `undo()` / `redo()` in `model.ts`. Command-Stack speichert Modell-Snapshots. `$canUndo` / `$canRedo` Stores steuern Toolbar-States. Shortcuts: Cmd+Z, Cmd+Shift+Z, Cmd+Y. |

### ED-002 – Zoom & Pan

| | |
|---|---|
| **Beschreibung** | Mausrad-Zoom, Pinch, Toolbar-Buttons, Pan per Drag. Bereich: 20–200 %. Cmd+0 = Fit-to-View. |
| **Umsetzung** | SvelteFlow Props: `zoomOnScroll`, `panOnDrag`, `fitView`. Fit-to-View über `useSvelteFlow().fitView()`. |

### ED-003 – Drag & Drop aus Palette + Quick-Add

| | |
|---|---|
| **Beschreibung** | Nodes per DnD aus der Sidebar-Palette auf den Canvas. Doppelklick auf leeren Canvas öffnet Quick-Add-Dropdown an Mausposition. |
| **Umsetzung** | **Palette:** `NodePalette.svelte` – `ondragstart` setzt `dataTransfer` mit Node-Typ. **Canvas:** `ondrop` in `FlowCanvas.svelte` erzeugt Node. **Quick-Add:** `onpaneclick` (Doppelklick) zeigt positioniertes Dropdown mit allen 4 Node-Typen. |

### ED-004 – Copy & Paste

| | |
|---|---|
| **Beschreibung** | Cmd+C kopiert selektierte Node, Cmd+V fügt versetztes Duplikat mit neuer ID ein. |
| **Umsetzung** | `clipboard` Store in `ui.ts`. Copy serialisiert Config + Position. Paste generiert `crypto.randomUUID()`, versetzt +30 px X/Y. Alle Properties (Queue, Processor, Lean-Kategorie) werden übernommen. Toast: „Stage eingefügt". |

### ED-005 – Multi-Selektion

| | |
|---|---|
| **Beschreibung** | Rubber-Band und Shift+Click. Gemeinsames Verschieben/Löschen. |
| **Umsetzung** | SvelteFlow `selectionOnDrag`, `multiSelectionKeyCode`. Delete iteriert über alle selektierten Nodes/Edges. |

### ED-006 – Edge-Erstellung per Drag

| | |
|---|---|
| **Beschreibung** | Edges entstehen durch Drag von Source-Handle zu Target-Handle (gerichtet). |
| **Umsetzung** | SvelteFlow `onconnect` → `addFlow()`. Custom Edge-Rendering in `FlowEdge.svelte` mit Bézier-Pfad, animiertem Pfeil und Condition-Label. |

### ED-007 – Echtzeit-Modell-Validierung

| | |
|---|---|
| **Beschreibung** | Ungültige Zustände werden visuell markiert (roter Rand, Badge) ohne den Nutzer zu blockieren. Simulation ist bei Fehlern blockiert. |
| **Umsetzung** | `validationErrors = derived(model, validateModel)` – reaktiv bei jeder Änderung. 17 Regeln in `validateModel()` (siehe Abschnitt 15). `ValidationBar.svelte` am unteren Rand zeigt Fehler/Warnungen. Klick → navigiert zum betroffenen Element. |

### ED-008 – Auto-Save

| | |
|---|---|
| **Beschreibung** | Speichert nach 500 ms Inaktivität in IndexedDB. Status-Indikator: „Gespeichert ✓" / „Speichert…" / „Nicht gespeichert ●". |
| **Umsetzung** | `scheduleAutoSave()` in `model-store.ts` – Debounce 500 ms. `SaveStatus.svelte` zeigt Live-Status in der Toolbar. |

### ED-009 – Auto-Layout (Dagre)

| | |
|---|---|
| **Beschreibung** | Toolbar-Button ordnet Nodes hierarchisch an. < 100 ms für < 100 Nodes. Richtung LR/TB umschaltbar. |
| **Umsetzung** | `dagre-layout.ts` (83 Zeilen) – Dagre mit `rankdir`, `nodesep: 50`, `ranksep: 100`. Aktualisiert SvelteFlow-Nodes und Model-Store. Layout-Richtung via `$layoutDirection` Store. |

---

## 3. Stage-Typen & Konfiguration

### Atomic Stage (Prozessschritt)

| | |
|---|---|
| **Beschreibung** | Zentrale Modellierungseinheit für Aktivitäten. Konfigurierbar: Name, Lean-Kategorie, Prozesszeit-Distribution, WIP-Limit, Batch-Größe, Ressourcen, Rework-Rate, Beschreibung. |
| **Rendering** | `StageNode.svelte` (505 Zeilen) – abgerundetes Rechteck mit farbigem linkem Rand (Lean), Header (Icon + Name), Metrics (WIP, Queue, Utilization im Sim-Modus). |
| **Properties** | `NodeProperties.svelte` (598 Zeilen) – Tabs: Allgemein, Warteschlange, Ressourcen, Erweitert. Alle Felder mit `FieldHint` Tooltips. |

### Entry-Node (Auftragseingang)

| | |
|---|---|
| **Beschreibung** | Erzeugt Entities. Konfiguration: Ankunfts-Distribution, Batch-Ankunft, Entity-Typ, Maximalmenge. |
| **Umsetzung** | Grüner Hintergrund, →-Icon. Nur Source-Handle. Entry-spezifische Properties dynamisch eingeblendet. |

### Exit-Node (Auftragsausgang)

| | |
|---|---|
| **Beschreibung** | Absorbiert fertige Entities. Konfiguration: Name, Erfolgstyp (Erfolg/Ausschuss/Storniert). |
| **Umsetzung** | Roter Hintergrund, ■-Icon. Nur Target-Handle. Im Sim-Modus: Zähler abgeschlossener Entities. |

### ED-020–022 – Composite Stage (Sub-Prozesse)

| | |
|---|---|
| **Beschreibung** | Inline expandierbar. ▶/▼ Toggle am Header. Im kollabierten Zustand: aggregierte Metriken. Sub-Stages haben identische Konfiguration. |
| **Umsetzung** | `$expandedComposites` Set in `ui.ts`. `StageNode.svelte` rendert Sub-Stages als geschachtelte Boxen. `childNodeIds` Array im Config. |

### Distribution-Editor

| | |
|---|---|
| **Beschreibung** | Eigenständige Komponente für Prozesszeit- und Ankunfts-Distributionen mit Vorschau-Kurve. |
| **Umsetzung** | `DistributionEditor.svelte` (235 Zeilen) – 5 Typen: Konstant, Gleichverteilt, Exponential, Normalverteilt, Dreiecksverteilt. Jeder Typ mit erklärendem Hint. SVG-Vorschau-Kurve zeigt Verteilungsform. |

---

## 4. Edges & Routing

### ED-040–041 – Regelbasierter Condition-Builder

| | |
|---|---|
| **Beschreibung** | Visueller Rule-Editor in Edge-Properties. Bedingungen auf Entity-Attribute. 8 Operatoren: `= ≠ > ≥ < ≤ in ∋`. Verknüpfung mit AND/OR. |
| **Umsetzung** | `FlowProperties.svelte` (295 Zeilen). Einfache Bedingung: `{ attribute, operator, value }`. Erweitert: `FrontendConditionGroup[]` mit `logic: 'AND' | 'OR'`. Toggle zwischen einfach/erweitert. |

### ED-043 – Auto-generierte Edge-Labels

| | |
|---|---|
| **Beschreibung** | Labels zeigen Regel kompakt an: „Prio > 50", „Typ = Eilauftrag". Default-Flow: „Standard". |
| **Umsetzung** | `FlowEdge.svelte` – `buildConditionLabel()` generiert Kurztext. Gruppen: „(A UND B)". Hover expandiert zu lange Labels. |

### ED-044 – Default-Flows

| | |
|---|---|
| **Beschreibung** | Fallback-Route wenn keine Regel zutrifft. Max. eine Default-Edge pro Stage. |
| **Umsetzung** | Checkbox „Standard-Route" in Properties. Gestrichelte Linie. Validierung prüft Eindeutigkeit. |

---

## 5. Queue-Konfiguration

### ED-060–062 – Queue-Disziplinen & Kapazität

| | |
|---|---|
| **Beschreibung** | 6 Strategien: FIFO, LIFO, Höchste Priorität (HPF), Niedrigste Priorität (LPF), Kürzester Auftrag (SJF), Früheste Fälligkeit (EDD). Kapazität konfigurierbar. Overflow: Blocking / Drop / Reroute. |
| **Umsetzung** | Tab „Warteschlange" in `NodeProperties.svelte`. Jede Strategie mit erklärendem Tooltip in Lean-Sprache. Default: FIFO, unbegrenzte Kapazität. |

### ED-063 – Visuelle Queue-Füllung

| | |
|---|---|
| **Beschreibung** | Fortschrittsbalken im Node: Grün (0–70 %), Gelb (70–90 %), Rot (>90 %). Numerisch: „5/20". |
| **Umsetzung** | `StageNode.svelte` – sichtbar nur im Simulations-Modus wenn Snapshot-Daten vorhanden. |

---

## 6. Lean-Klassifizierung & Annotation

### ED-030–032 – Lean-Kategorie Farbkodierung

| | |
|---|---|
| **Beschreibung** | Jede Stage farbkodiert: Value-Add (grün), Non-Value-Add (rot), Notwendig-NVA (orange), Nicht klassifiziert (grau). Dark-Mode-kompatibel. |
| **Umsetzung** | CSS-Variablen: `--lean-value-add`, `--lean-non-value-add`, `--lean-necessary-nva`, `--lean-unclassified`. Farbiger 3px linker Rand am Node. Dropdown in Properties. |

### ED-033 – Canvas-Legende

| | |
|---|---|
| **Beschreibung** | Einblendbare Legende am unteren linken Canvas-Rand mit allen Farbkodierungen. |
| **Umsetzung** | `CanvasLegend.svelte` (128 Zeilen) – Lean-Kategorien, Node-Typen, Simulations-Indikatoren. Kollabierbar. |

### ED-031 – Bottleneck-Highlighting

| | |
|---|---|
| **Beschreibung** | Automatische Erkennung: höchste Queue-Länge + Utilization >90 %. Pulsierender roter Rahmen + „⚠ Engpass" Badge. |
| **Umsetzung** | `StageNode.svelte` – `@keyframes bottleneck-pulse`. `BottleneckView.svelte` mit Rankings in Analytics. |

---

## 7. Resource Manager

### RES-001 – Ressourcen-Definition

| | |
|---|---|
| **Beschreibung** | Name, Typ (👤 Mensch / ⚙ Maschine / 🖥 System), Kapazität, Skills, Kosten/Stunde. |
| **Umsetzung** | `ResourceProperties.svelte` (696 Zeilen) + `ResourceList.svelte` (91 Zeilen). Skills als Tag-basierte Freitext-Liste (Eingabe + Enter → Tag). |

### RES-003 – Skill-Matrix

| | |
|---|---|
| **Beschreibung** | Frei definierbare Skills pro Ressource. Stages referenzieren über `processor.resourceIds`. |
| **Umsetzung** | Validierung warnt bei fehlenden Skills. Checkbox-Liste der Ressourcen in Node-Properties. |

### RES-010–011 – Schicht-Templates

| | |
|---|---|
| **Beschreibung** | Wochenpläne: 24/7, Vollzeit (Mo–Fr 8–17), Frühschicht (6–14), Spätschicht (14–22), Benutzerdefiniert. |
| **Umsetzung** | Tab „Arbeitszeiten" in `ResourceProperties.svelte`. Custom: 7-Tage-Grid mit Start-/Endzeit pro Tag. |

### RES-012 – Kalender-Ausnahmen

| | |
|---|---|
| **Beschreibung** | Feiertage, Wartungen, Abwesenheiten als Ausnahmen. |
| **Umsetzung** | `ResourceException = { date, type: 'holiday' | 'maintenance' | 'absence', description }`. Formular + Lösch-Liste. |

### RES-014 – Kalender-Visualizer

| | |
|---|---|
| **Beschreibung** | Monatsansicht: Grün = verfügbar, Rot = Ausnahme, Blau = Schicht, Grau = frei. |
| **Umsetzung** | `CalendarVisualizer.svelte` (191 Zeilen) – Kompakter Monatskalender. Deutsche Wochen-/Monatsnamen. Tooltips pro Tag. Monat navigierbar. |

### RES-020–022 – Skills-basierte Zuweisung

| | |
|---|---|
| **Beschreibung** | Stages → Ressourcen über Skill-Anforderungen. Warnung bei fehlenden Skills. |
| **Umsetzung** | „Ressourcen"-Tab in `NodeProperties.svelte`. Checkbox-Liste + Validierung. |

---

## 8. Simulation & Live-Animation

### SIM-001–002 – Simulation-Toolbar & Speed

| | |
|---|---|
| **Beschreibung** | Start, Pause, Stop, Step-Forward. Geschwindigkeit: 0.5x, 1x, 2x, 5x, 10x, 50x, Max. |
| **Umsetzung** | `SimulationOverlay.svelte` (588 Zeilen). Button-States via `$simulationState`. Slider mit diskreten Stufen. WebSocket-Commands: `start`, `pause`, `resume`, `stop`, `step`, `speed`. |

### Architektur – WebSocket-Streaming

| | |
|---|---|
| **Beschreibung** | SYNAMO-Engine läuft serverseitig. Snapshots per WebSocket an Frontend gestreamt. Browser ist reiner Renderer. |
| **Umsetzung** | **Client:** `ws-simulation-client.ts` (295 Zeilen) – Auto-Discovery, WSS-Erkennung, Auto-Reconnect (3 Versuche, exponential backoff). **Server:** `ws-simulation.ts` (435 Zeilen) – Session-Management, Model-Konvertierung Frontend→SYNAMO, Snapshot-Streaming. |

### SIM-003 – Step-Forward

| | |
|---|---|
| **Beschreibung** | Ein Tick vorwärts, dann Pause. |
| **Umsetzung** | WS-Command `{ type: 'step' }`. Server: ein `sim.step()` Aufruf → Snapshot → Pause. |

### SIM-004–005 – Recording & Playback

| | |
|---|---|
| **Beschreibung** | Runs automatisch gespeichert. Playback mit Start/Pause/Stop/Speed + Seek-Slider. |
| **Umsetzung** | `$timeline` Store speichert alle Snapshots. Seek via `{ type: 'seek', interval }`. Gespeicherte Runs in `scenarioStore`. |

### SIM-007 – Simulationszeit-Anzeige

| | |
|---|---|
| **Beschreibung** | Automatische Einheit: <24h → Stunden, <7d → Tage+Std, sonst → Wochen+Tage. Progress-Bar. |
| **Umsetzung** | `formatSimTime()` in `SimulationOverlay.svelte`. Progress = currentStep / totalSteps. |

### SIM-010–014 – Entity-Animation

| | |
|---|---|
| **Beschreibung** | Dots (8–16 px) auf Edges, farbkodiert nach Entity-Typ. >50 Entities → aggregierte Zahlen statt Dots. Utilization-Farbverlauf pro Node (grün→gelb→rot). |
| **Umsetzung** | `EntityDots.svelte` (116 Zeilen). Farben aus `ENTITY_TYPE_COLORS`. Aggregation ab Threshold. `getUtilizationState()` in `model-converter.ts`: >90 % = critical, >70 % = warning. CSS-Klassen `.util-critical`, `.util-warning`. |

---

## 9. KPI-Dashboard & Echtzeit-Metriken

### SIM-020 – Live-KPI-Panel

| | |
|---|---|
| **Beschreibung** | Echtzeit-Metriken: WIP gesamt + pro Stage, Queue-Länge (aktuell/Ø/Max), Throughput, Cycle Time, Lead Time, Utilization pro Ressource, Bottleneck-Indikator. |
| **Umsetzung** | `LiveKPIPanel.svelte` (426 Zeilen). Drei Tabs: Übersicht, Stages, Ressourcen. Daten aus `$currentMetrics`, `$nodeSnapshots`, `$resourceSnapshots`. |

### SIM-021 – Trend-Indikatoren

| | |
|---|---|
| **Beschreibung** | ↑↓→ basierend auf gleitendem Durchschnitt der letzten 30 Ticks. |
| **Umsetzung** | Trend-Berechnung: Vergleich aktuelle Metrik vs. Ø 30 Ticks. Schwelle: ±5 %. CSS: `.trend-up`, `.trend-down`, `.trend-stable`. |

### SIM-022 – Stage-Detail-Focus

| | |
|---|---|
| **Beschreibung** | Klick auf Stage → KPI-Panel fokussiert auf deren Detailansicht. |
| **Umsetzung** | Reagiert auf `$selectedNodeId`. Detail: Queue-Inhalt, Utilization, Ressourcen-Status. |

### SIM-023 – Sparklines

| | |
|---|---|
| **Beschreibung** | Mini-Liniendiagramme (80×30 px) neben kritischen KPIs. |
| **Umsetzung** | `Sparkline.svelte` (96 Zeilen) – SVG-basiert, kein Chart-Library-Bedarf. Konfigurierbare Größe, Farbe, Datenpunkte. |

---

## 10. Szenario-Vergleich

### SIM-030–031 – Side-by-Side-Vergleich

| | |
|---|---|
| **Beschreibung** | 2–4 Runs nebeneinander. Synchronisierte Zeitachsen. |
| **Umsetzung** | `ScenarioComparison.svelte` (660 Zeilen). Multi-Select aus `scenarioStore` + Server-Runs. KPI-Tabelle + synchronisierte Charts. |

### SIM-032 – Delta-Highlighting

| | |
|---|---|
| **Beschreibung** | Besser/Schlechter vs. Referenz-Szenario grün/rot hervorgehoben. |
| **Umsetzung** | Delta: `(value - ref) / ref * 100`. Invertierte Logik für „weniger = besser" (Lead Time, Wait Time). CSS: `.delta-positive`, `.delta-negative`. |

### SIM-034 – Parameter-Unterschiede

| | |
|---|---|
| **Beschreibung** | Automatische Diff-Tabelle der Konfigurationsunterschiede. |
| **Umsetzung** | `computeDifferences()` vergleicht Sim-Config, Node-Configs, Ressourcen, Entities. Tabellarisch: Parameter ‖ Szenario A ‖ Szenario B ‖ Delta. |

### ANA-012 – Überlagerte Histogramme

| | |
|---|---|
| **Beschreibung** | Halbtransparente Balken überlagert für Lead-/Wait-/Cycle-Time-Vergleich. |
| **Umsetzung** | ECharts `barGap: '-100%'`, `opacity: 0.55`. Konsistente Bin-Ranges. Legende pro Szenario. |

### ANA-040–041 – Entity-Typ-Aufschlüsselung

| | |
|---|---|
| **Beschreibung** | Stacked-Bar-Charts: Metriken pro Entity-Typ und Szenario. |
| **Umsetzung** | Gruppierung nach `type`. Drei Charts: Lead Time, Wait Time, Count. |

---

## 11. Analytics-Dashboard

### ANA-001–003 – Dashboard-Framework

| | |
|---|---|
| **Beschreibung** | Eigenständiger Analyse-Modus. 5 Tabs: Übersicht, Durchsatz, Flussanalyse, Ressourcen, Engpässe. ECharts lazy-geladen. |
| **Umsetzung** | `AnalyticsDashboard.svelte` (276 Zeilen). Tab-Leiste + CSV-Export-Dropdown. ECharts via `import('echarts')` in `EChart.svelte`. |

### ANA-010–011 – Histogramme mit Perzentilen

| | |
|---|---|
| **Beschreibung** | Histogramme für Cycle/Lead/Wait Time. P50, P75, P90, P95 als gestrichelte Linien mit Tooltip. |
| **Umsetzung** | `LeadTimeCharts.svelte` (215 Zeilen). `buildHistogram()` + `calcPercentiles()` in `data-extractor.ts`. ECharts `markLine` für Perzentile. |

### ANA-020–023 – Sankey-Diagramm

| | |
|---|---|
| **Beschreibung** | Entity-Flows. Flussbreite = Entity-Anzahl. Rework orange. Source-Tracking per Toggle: Gradient vs. Entity-Typ-Farbe. Hover zeigt Anzahl + Prozent. |
| **Umsetzung** | `SankeyChart.svelte` (240 Zeilen). Rework-Detection: Flows zurück zu früheren Nodes → `REWORK_COLOR`. Toggle `ColorMode = 'gradient' | 'entity-type'`. |

### ANA-030–032 – Utilization-Heatmap

| | |
|---|---|
| **Beschreibung** | Heatmap (Stage × Zeit). Grün→Gelb→Rot. Zeitauflösung: Stunde/Schicht/Tag. Zell-Klick → Detail. |
| **Umsetzung** | `UtilizationHeatmap.svelte` (269 Zeilen). `buildUtilHeatmap()` aggregiert Timeline. ECharts Heatmap mit `UTILIZATION_GRADIENT`. |

### Cumulative Flow Diagram (CFD)

| | |
|---|---|
| **Beschreibung** | Gestapeltes Flächendiagramm: Created / In Queue / Processing / Completed über Zeit. Zusätzlich: WIP pro Stage, Flow-Effizienz über Zeit. |
| **Umsetzung** | `FlowDiagrams.svelte` (184 Zeilen). `extractCFDSeries()`, `extractWIPPerStageSeries()`, `extractFlowEfficiencyTimeSeries()`. |

### Throughput-Charts

| | |
|---|---|
| **Umsetzung** | `ThroughputCharts.svelte` (120 Zeilen) – Throughput/Interval, Kumulativ, WIP-Verlauf. |

### Ressourcen-Charts

| | |
|---|---|
| **Umsetzung** | `ResourceCharts.svelte` (151 Zeilen) – Utilization-Verlauf, Vergleichs-Balken, Node-Utilization. |

### Fairness & Source-Tracking

| | |
|---|---|
| **Umsetzung** | `FairnessView.svelte` (193 Zeilen) – Avg Lead/Wait Time + Count pro Entity-Typ. |

### EChart-Wrapper

| | |
|---|---|
| **Umsetzung** | `EChart.svelte` (144 Zeilen) – Lazy-Load, Theme-Integration, Resize-Observer, auto `dispose()`, PNG-Export-Button. |

### Run-Historie

| | |
|---|---|
| **Umsetzung** | `RunHistoryPanel.svelte` (249 Zeilen) – Gespeicherte Runs (lokal + Server) mit Sparkline-Vorschau, Multi-Select für Vergleich. |

---

## 12. Persistenz & Export

### IndexedDB Client-Persistenz

| | |
|---|---|
| **Beschreibung** | Offline-First: Modelle, Templates, UI-State, Sim-Ergebnisse, Version-History. |
| **Umsetzung** | `model-store.ts` (729 Zeilen). `idb` Library. Stores: `models`, `simulations`, `templates`, `version-history`. Auto-Migrations. |

### SQLite Server-Persistenz

| | |
|---|---|
| **Beschreibung** | Zentrale Persistenz. ACID-Transaktionen. WAL-Modus. |
| **Umsetzung** | `db.ts` (347 Zeilen). `better-sqlite3`. Tabellen: `models`, `simulation_runs`. File: `data/synamo.db`. |

### Background-Sync

| | |
|---|---|
| **Beschreibung** | Periodische IndexedDB→SQLite Synchronisation (30 s). Last-Write-Wins. |
| **Umsetzung** | `sync-service.ts` (279 Zeilen). Health-Check auf `/api/stats`. `SyncStatus.svelte` zeigt Online/Offline/Syncing. |

### EXP-001–002 – JSON Import/Export

| | |
|---|---|
| **Beschreibung** | Vollständiges Modell als JSON. Import mit Validierung. Shortcuts: Cmd+E / Cmd+I. |
| **Umsetzung** | `exportModelAsJSON()` → Download-Blob. `importModelFromJSON()` → File lesen, Struktur validieren, in Store laden. |

### CSV-Export

| | |
|---|---|
| **Beschreibung** | Entity-Metriken, Timeline, Node-Metriken als CSV. |
| **Umsetzung** | `csv-export.ts` (111 Zeilen). Dropdown in Analytics: `entityMetricsToCSV()`, `timelineToCSV()`, `nodeMetricsToCSV()`. |

### EXP-010–011 – PNG-Chart-Export

| | |
|---|---|
| **Beschreibung** | Jeder Chart: „Export als PNG" Button. Retina 2x. Mit Titel + Datum. |
| **Umsetzung** | ECharts `getDataURL()`. 2x pixelRatio. Automatischer Dateiname. |

### EXP-004 – Versions-History

| | |
|---|---|
| **Beschreibung** | Letzte 20 Modell-Snapshots abrufbar. |
| **Umsetzung** | `version-history.ts` (158 Zeilen) + `VersionHistoryPanel.svelte` (264 Zeilen). Klick → Vorschau + „Wiederherstellen". In IndexedDB. |

### ED-070–073 – Template-Bibliothek

| | |
|---|---|
| **Beschreibung** | Persönliche Templates + 8 Built-in. Per DnD auf Canvas. Tag-Kategorisierung. |
| **Umsetzung** | `TemplateLibrary.svelte` (267 Zeilen). Built-in: Qualitätsprüfung mit Rework, Montage-Station (Dual-Resource), Batch-Produktionsschritt, Kanban-Station (WIP-limitiert), Express-Station (Priorität), Rüst-Station, Sichtprüfung, Automatisierte Maschine. |

### Modell-Duplikation

| | |
|---|---|
| **Umsetzung** | `duplicateModel()` – Deep-Clone mit neuer UUID. Name: „[Original] (Kopie)". |

---

## 13. Design-System & Theming

### CSS Custom Properties

| | |
|---|---|
| **Beschreibung** | Vollständiges Token-basiertes Design-System in `app.css` (437 Zeilen). ~80 Properties Light, ~38 Overrides Dark. |
| **Kategorien** | Typografie, Farben (Neutral 11-stufig, Semantisch), Surfaces, Borders, Text, Shadows, Spacing (8 Stufen), Layout, Lean-Farben, Danger/Blue-Subtle. |

### Typografie

| | |
|---|---|
| **Fonts** | Display/Body: „Instrument Sans" (Google). Mono: „JetBrains Mono". |
| **Skala** | 7 Stufen: `--text-xs` (11 px) bis `--text-2xl` (24 px). |

### Utility-Klassen

| | |
|---|---|
| **Buttons** | `.btn`, `.btn-sm`, `.btn-icon`, `.btn-primary`, `.btn-danger` |
| **Inputs** | `.input`, `.select`, `.label`, `.hint` |
| **Panels** | `.panel`, `.panel-header`, `.panel-body`, `.panel-section` |
| **Badges** | `.badge`, `.badge-blue`, `.badge-green`, `.badge-amber`, `.badge-red` |
| **Animation** | `.fade-in`, `.slide-in` |

### SvelteFlow-Overrides

| | |
|---|---|
| **Umsetzung** | Canvas-Hintergrund, Edge-Farben, Handle-Größen, Selektions-Highlight über CSS-Selektoren in `app.css`. |

---

## 14. Barrierefreiheit & Tooltips

### UX-010–011 – Feld-Tooltips (Lean-Sprache)

| | |
|---|---|
| **Umsetzung** | `FieldHint.svelte` (113 Zeilen) – (?)-Button neben Labels. Popover: Beschreibung, sinnvolle Werte, Lean-Erklärung. Auto-Positionierung. |

### UX-012 – Node-Hover-Info

| | |
|---|---|
| **Umsetzung** | Erweitertes Tooltip im Sim-Modus: Utilization, Queue-Länge, WIP, Throughput. |

### UX-013 – Kontext-Hilfe

| | |
|---|---|
| **Umsetzung** | `ContextHelp.svelte` (130 Zeilen) – Unter Properties bei selektiertem Element. Inhalt abhängig vom Node-Typ. |

### Tastenkürzel-Dialog

| | |
|---|---|
| **Umsetzung** | `KeyboardShortcutsHelp.svelte` (195 Zeilen) – Trigger: `?` Taste. 3 Sektionen (Allgemein, Canvas, Simulation). Mac-aware (⌘ vs. Ctrl). |

---

## 15. Modell-Validierung

### UX-020–024 – Echtzeit-Validierung

| | |
|---|---|
| **Umsetzung** | `validateModel()` in `simulation-runner.ts` – 17 Regeln, reaktiv als `derived` Store. `ValidationBar.svelte` (141 Zeilen) am unteren Rand. |

**Fehler (blockieren Simulation):**

| Regel | Beschreibung |
|-------|-------------|
| Keine Nodes | Modell hat keine Prozessschritte |
| Kein Entry | Kein Eingangs-Node definiert |
| Kein Exit | Kein Ausgangs-Node definiert |
| Keine Entities | Keine Aufträge definiert |
| Fehlende Verbindung | Stage ohne ein-/ausgehende Edge |
| Ungültige Flow-Referenz | Flow verweist auf unbekannten Node |
| Entity ohne Distribution | Auftragstyp ohne Ankunftsverteilung |
| Entity Count ≤ 0 | Ungültige Anzahl |

**Warnungen (blockieren nicht):**

| Regel | Beschreibung |
|-------|-------------|
| Ohne Ressourcen | Stage ohne Ressourcen-Zuweisung |
| Inline-Warnung | Entity ohne Distribution → gelbes Badge |

---

## 16. Onboarding & Beispielmodelle

### UX-030 – Willkommens-Bildschirm

| | |
|---|---|
| **Umsetzung** | `WelcomeScreen.svelte` (317 Zeilen). Prüft `localStorage('synamo:welcome-dismissed')`. 3 Schritte (Modellieren → Simulieren → Analysieren). Quick-Start-Buttons. |

### UX-031–032 – Beispielmodelle

| | |
|---|---|
| **Umsetzung** | `examples.ts` (285 Zeilen). 3 Modelle: **Einfache Produktionslinie** (5 Stages linear), **Produktion mit Rework** (Qualitäts-Loop + Ausschuss), **Komplexer Value Stream** (parallele Pfade, Prioritäts-Routing). Alle vollständig konfiguriert und simulationsfertig. |

---

## 17. Performance & Optimierung

| Anforderung | Ziel | Umsetzung |
|-------------|------|-----------|
| PERF-001 | 200 Stages + 300 Edges < 16 ms | SvelteFlow Canvas-Rendering |
| PERF-002 | Dagre < 100 Nodes in < 100 ms | `dagre-layout.ts` |
| PERF-003 | 500 Entities > 30 fps | `EntityDots.svelte` → Aggregation ab 50 |
| PERF-004 | WS-Latenz < 50 ms | Bun-native WebSocket |
| PERF-005 | Bundle < 150 KB gzip | Critical: ~120 KB. ECharts lazy |
| PERF-006 | TTI < 2 s | Svelte Compiler, kein Runtime-Overhead |

---

## 18. Server & Netzwerk

### HTTPS/TLS

| | |
|---|---|
| **Umsetzung** | `tls-config.ts` (145 Zeilen). 3 Methoden: Self-Signed, Let's Encrypt, Custom. Auto-Erkennung. Certificate-Watcher. |

### ACME Challenge Handler

| | |
|---|---|
| **Umsetzung** | `acme.ts` (98 Zeilen). HTTP-01 Validation. HTTP→HTTPS Redirect auf Port 80. |

### Security Headers

| Header | Wert |
|--------|------|
| Strict-Transport-Security | max-age=31536000; includeSubDomains |
| X-Content-Type-Options | nosniff |
| X-Frame-Options | SAMEORIGIN |
| Referrer-Policy | strict-origin-when-cross-origin |

### Offline-Modus (TECH-003)

| | |
|---|---|
| **Umsetzung** | Alle Dependencies lokal. IndexedDB für Persistenz. Sync-Service queued Änderungen bei Offline. |

---

## 19. Nicht umgesetzte Features (Phase 2)

| Req-ID | Feature | Begründung |
|--------|---------|-----------|
| ED-051 | VSM-Notation (Toyota-Standard) | Komplexes Rendering, Phase 2 |
| ED-052 | BPMN 2.0 Notation | Komplexes Rendering, Phase 2 |
| ED-053 | Swimlane-Container | Layout-Engine benötigt, Phase 2 |
| ED-054 | Modus-Wechsel-Vorschau | Nice-to-have, Phase 2 |

**Gesamt: 102 / 106 Requirements implementiert (96 %).**
