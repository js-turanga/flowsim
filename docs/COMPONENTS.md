# SYNAMO Frontend – Komponenten-Referenz

Vollständige Referenz aller 51 Svelte-5-Komponenten mit Props, Verantwortlichkeiten und Zusammenspiel.

**Stand:** Februar 2026 | **Framework:** Svelte 5 (Runes-Syntax)

---

## Übersicht nach Gruppen

| Gruppe | Anzahl | Verzeichnis | Verantwortung |
|--------|--------|-------------|---------------|
| FlowEditor | 5 | `components/FlowEditor/` | Canvas, Nodes, Edges, Toolbar, Legende |
| Properties | 7 | `components/Properties/` | Konfigurations-Formulare |
| Sidebar | 8 | `components/Sidebar/` | Navigation, Paletten, Bibliotheken |
| Simulation | 3 | `components/Simulation/` | Live-Animation, KPI-Anzeige |
| Analytics | 14 | `components/Analytics/` | Dashboard, Charts, Vergleiche |
| Shared | 12 | `components/shared/` | Toast, Dialoge, Sparkline etc. |

---

## 1. FlowEditor-Komponenten

### FlowCanvas.svelte

| | |
|---|---|
| **Datei** | `components/FlowEditor/FlowCanvas.svelte` |
| **Zeilen** | 444 |
| **Verantwortung** | Haupt-Canvas mit SvelteFlow-Integration. Rendert alle Nodes/Edges, verarbeitet Interaktionen. |
| **Requirements** | ED-002 (Zoom/Pan), ED-003 (DnD + Quick-Add), ED-005 (Multi-Selektion), ED-006 (Edge-Erstellung) |

**Kernfunktionalität:**

- SvelteFlow-Instanz mit `fitView`, `zoomOnScroll`, `panOnDrag`
- `ondrop`-Handler für Drag & Drop aus Palette (wandelt `dataTransfer` in Node)
- Doppelklick auf leeren Canvas → Quick-Add-Dropdown an Mausposition mit allen Node-Typen
- `onconnect` → ruft `addFlow(from, to)` auf
- Rubber-Band-Selektion via `selectionOnDrag`
- Custom Node-Typen registriert: `stageNode` → `StageNode.svelte`
- Custom Edge-Typen registriert: `flowEdge` → `FlowEdge.svelte`
- Minimap (ein-/ausblendbar via `$showMiniMap`)
- Background-Grid (ein-/ausblendbar via `$showGrid`)

**Store-Anbindung:** `$model`, `$nodePositions`, `$selectedNodeId`, `$selectedFlowId`, `$editorMode`

---

### StageNode.svelte

| | |
|---|---|
| **Datei** | `components/FlowEditor/StageNode.svelte` |
| **Zeilen** | 505 |
| **Verantwortung** | Rendering eines einzelnen Nodes auf dem Canvas. Vier Node-Typen, zwei Betriebsmodi (Editor/Simulation). |
| **Requirements** | ED-030/031 (Lean-Farbcodierung), ED-020–022 (Composite), SIM-011/013 (Live-Metriken) |

**Props:**

- `data: UINodeData` – enthält `config` (FrontendNodeConfig) und optionales `snapshot` (NodeSnapshot)

**Visuelle Darstellung je Typ:**

| Typ | Icon | Hintergrund | Handles |
|-----|------|-------------|---------|
| `entry` | → | Grün-subtle | Nur Source |
| `atomic` | ⚙ | Weiß/Panel | Source + Target |
| `composite` | ◆ | Blau-subtle | Source + Target |
| `exit` | ■ | Rot-subtle | Nur Target |

**Editor-Modus:** Name, Typ-Badge, Lean-Kategorie-Rand (grün/rot/orange/grau), Queue-Strategie, WIP-Limit.

**Simulations-Modus (wenn `snapshot` vorhanden):**

- Utilization-Balken mit Farbverlauf (grün → gelb → rot)
- Queue-Füllstand als Zahl und Fortschrittsbalken
- WIP-Anzeige: aktuell / Limit
- Throughput-Wert
- Bottleneck-Badge mit pulsierendem rotem Rahmen (`⚠ Engpass`)
- Tooltip mit erweiterten Metriken (UX-012)

**Composite-Erweiterung:** ▶/▼ Toggle am Header. Expandiert zeigt geschachtelte Sub-Stage-Boxen.

---

### FlowEdge.svelte

| | |
|---|---|
| **Datei** | `components/FlowEditor/FlowEdge.svelte` |
| **Zeilen** | 193 |
| **Verantwortung** | Individuelle Edge-Darstellung mit Bézier-Pfad, Label und Animation. |
| **Requirements** | ED-043 (Auto-Label), ED-044 (Default-Badge) |

**Features:**

- Bézier-Kurve mit Pfeilmarkierung
- Condition-Label automatisch generiert: z.B. „Typ = Eilauftrag", „Prio > 3"
- Default-Edge: „⤷ Standard"-Badge in Blau
- Simulations-Modus: animierter Strich-Pfad (`strokeDasharray` Animation)
- Selektions-Highlight: blaue Umrandung bei Auswahl
- Delete-Button erscheint bei Hover (×-Icon in der Mitte)

---

### EditorToolbar.svelte

| | |
|---|---|
| **Datei** | `components/FlowEditor/EditorToolbar.svelte` |
| **Zeilen** | 149 |
| **Verantwortung** | Kontextuelle Toolbar über dem Canvas mit modellierungsspezifischen Aktionen. |

**Buttons:**

| Aktion | Shortcut | Beschreibung |
|--------|----------|-------------|
| Auto-Layout | – | Dagre LR/TB anwenden |
| Layout-Richtung | – | Toggle LR ↔ TB |
| Fit-to-View | Cmd+0 | Alle Nodes ins Sichtfeld |
| Minimap | – | Ein/Ausblenden |
| Grid | – | Hintergrund-Raster |
| Zoom-Level | – | Anzeige aktueller Zoom |

---

### CanvasLegend.svelte

| | |
|---|---|
| **Datei** | `components/FlowEditor/CanvasLegend.svelte` |
| **Zeilen** | 67 |
| **Verantwortung** | Legende am unteren Canvas-Rand zur Erklärung der Lean-Farbkodierung. |
| **Requirements** | ED-033 |

**Anzeige:** Vier Farbfelder: Value-Add (grün), Non-Value-Add (rot), Notwendig-Non-VA (orange), Nicht klassifiziert (grau). Nur im Editor-Modus sichtbar.

---

## 2. Properties-Komponenten

### PropertiesPanel.svelte

| | |
|---|---|
| **Zeilen** | 89 |
| **Verantwortung** | Container-Komponente, rendert je nach Selektion die richtige Detail-Ansicht. |

**Routing-Logik:**

| Selektion | Rendert |
|-----------|---------|
| Node selektiert | `NodeProperties` |
| Edge selektiert | `FlowProperties` |
| Ressource selektiert | `ResourceProperties` |
| Entity selektiert | `EntityProperties` |
| Nichts selektiert | Hinweistext |

Darunter immer: `ContextHelp` mit kontextsensitiver Dokumentation.

---

### NodeProperties.svelte

| | |
|---|---|
| **Zeilen** | 598 |
| **Verantwortung** | Vollständiges Konfigurations-Formular für Nodes (alle 5 Typen). |
| **Requirements** | ED-030–032, ED-060–063, RES-020–022 |

**Tab-Struktur:**

| Tab | Felder |
|-----|--------|
| **Allgemein** | Name, Beschreibung, Lean-Kategorie (Dropdown), Prozesszeit-Distribution (DistributionEditor), WIP-Limit, Batch-Größe, Rework-Rate |
| **Warteschlange** | Strategy (FIFO/LIFO/HPF/SJF/EDD), Kapazität, Overflow-Strategie (Blocking/Drop/Reroute). Visuelle Vorschau: Balken zeigt Füllung vs. Kapazität. |
| **Ressourcen** | Required Skills (Multi-Select aus verfügbaren Skills), Anzahl benötigter Ressourcen, Auto-Match-Anzeige: welche Ressourcen qualifiziert sind |
| **Erweitert** | Entry: Max Entities, Warm-up-Ausschluss. Exit: Erfolgstyp (Erfolg/Ausschuss/Storniert). Composite: Kind-Nodes. |

Alle Felder haben `FieldHint`-Tooltips mit Lean-Terminologie.

**Typ-spezifische Sichtbarkeit:** Fields werden per `{#if node.type === ...}` dynamisch ein-/ausgeblendet.

---

### FlowProperties.svelte

| | |
|---|---|
| **Zeilen** | 295 |
| **Verantwortung** | Edge-Konfiguration mit Rule-Builder für Routing-Bedingungen. |
| **Requirements** | ED-040–044 |

**Felder:**

- Quell-Node und Ziel-Node (schreibgeschützt)
- Transport-Zeit (numerisch oder Time-String)
- Probability (0–100 %, visuelles Display)
- Default-Edge Toggle
- **Condition-Builder:** Visueller Editor mit Dropdown für Attribut, Operator-Auswahl (=, !=, >, <, >=, <=, in, contains), Wert-Eingabe. AND/OR-Verknüpfung für Compound-Bedingungen.

**Label-Preview:** Zeigt generiertes Label in Echtzeit.

---

### ResourceProperties.svelte

| | |
|---|---|
| **Zeilen** | 696 |
| **Verantwortung** | Umfassendes Formular für Ressourcen-Konfiguration inkl. Schichtpläne und Kalender. |
| **Requirements** | RES-001–004, RES-010–014 |

**Sektionen:**

| Sektion | Felder |
|---------|--------|
| **Basis** | Name, Typ (Mensch/Maschine/System), Anzahl, Kosten/h, Team/Gruppe |
| **Skills** | Frei definierbar, Add/Remove Interface. Skills werden für Matching in Stage-Properties verwendet. |
| **Arbeitszeit** | Schedule-Template (Vollzeit, Frühschicht, Spätschicht, 24/7, Custom). Custom: Wochenplan-Editor mit Zeitfenstern pro Tag. |
| **Kalender** | `CalendarVisualizer` eingebettet. Ausnahmen: Feiertage, Wartungen, Abwesenheiten. Typ + Datum + Beschreibung. |

---

### EntityProperties.svelte

| | |
|---|---|
| **Zeilen** | 120 |
| **Verantwortung** | Konfiguration eines Auftragstyps (Entity). |

**Felder:** Typ-Name, Anzahl, Priorität (0–100 Slider), Komplexität, Ankunfts-Distribution (DistributionEditor), Custom Attributes (Key-Value).

---

### DistributionEditor.svelte

| | |
|---|---|
| **Zeilen** | 235 |
| **Verantwortung** | Wiederverwendbarer Editor für statistische Verteilungen mit Vorschau-Kurve. |

**Unterstützte Verteilungen:**

| Typ | Parameter | Vorschau |
|-----|-----------|----------|
| Konstant | value | Linie |
| Gleichförmig | min, max | Rechteck |
| Exponential | λ (lambda) | Abfallende Kurve |
| Normal | mean, stdDev | Glockenkurve |
| Dreieck | min, mode, max | Dreieck |

**Vorschau:** Canvas-basierte SVG-Kurve, 200×80 px, aktualisiert in Echtzeit.

**Inline-Warnung:** Gelbes Badge wenn Distribution fehlt (Entity-Konfiguration).

---

### ValidationPanel.svelte

| | |
|---|---|
| **Zeilen** | 86 |
| **Verantwortung** | Aufklappbares Panel mit detaillierter Validierungs-Fehler-Liste. |

Doppelte Rolle: Wird in FlowProperties als Inline-Info und als separates Panel in der Sidebar genutzt.

---

### CalendarVisualizer.svelte

| | |
|---|---|
| **Zeilen** | 191 |
| **Verantwortung** | Monatsansicht der Ressourcen-Verfügbarkeit mit farbcodierten Tagen. |
| **Requirements** | RES-014 |

**Farben:** Verfügbar (grün), Abwesend (rot), Schicht-Übergang (blau). Navigation: Monat vor/zurück. Klick auf Tag öffnet Exception-Editor.

---

## 3. Sidebar-Komponenten

### Sidebar.svelte

| | |
|---|---|
| **Zeilen** | 160 |
| **Verantwortung** | Container für alle Sidebar-Sektionen. Tab-basierte Navigation je nach Editor-Modus. |

**Tabs im Editor-Modus:**

| Tab | Komponente |
|-----|-----------|
| Palette | `NodePalette` |
| Modelle | `ModelLibrary` |
| Ressourcen | `ResourceList` |
| Aufträge | `EntityList` |
| Vorlagen | `TemplateLibrary` |
| Verlauf | `VersionHistoryPanel` |

**Tabs im Simulations-Modus:** `SimConfigPanel`

---

### NodePalette.svelte

| | |
|---|---|
| **Zeilen** | 98 |
| **Verantwortung** | DnD-fähige Liste aller Node-Typen für den Canvas. |
| **Requirements** | ED-003 |

**Einträge:** Eingang (entry), Prozessschritt (atomic), Sub-Prozess (composite), Ausgang (exit). Jeder Eintrag ist `draggable` mit `ondragstart` Event.

---

### ModelLibrary.svelte

| | |
|---|---|
| **Zeilen** | 428 |
| **Verantwortung** | Verwaltung gespeicherter Modelle (CRUD), Import/Export, Beispielmodelle. |
| **Requirements** | EXP-001–003, UX-031–032 |

**Features:**

- Liste aller Modelle aus IndexedDB + Server (via SyncService)
- Erstellen, Öffnen, Umbenennen, Duplizieren, Löschen
- JSON-Import: Datei-Dialog, Validierung, Fehleranzeige
- JSON-Export: `exportModelJSON()` → Download als `.json`
- Beispielmodelle (3): Einfache Linie, Rework-Loop, Komplexer Value Stream
- Sortierung nach Datum, Suche nach Name
- Lösch-Bestätigung via `ConfirmDialog`

---

### ResourceList.svelte

| | |
|---|---|
| **Zeilen** | 140 |
| **Verantwortung** | Auflistung aller Ressourcen mit Add/Remove, Klick → ResourceProperties. |
| **Requirements** | RES-001 |

**Anzeige pro Ressource:** Name, Typ-Icon (👤/🔧/💻), Anzahl, Skills als Badges. Selektion setzt `$selectedResourceId`.

---

### EntityList.svelte

| | |
|---|---|
| **Zeilen** | 135 |
| **Verantwortung** | Liste aller Auftragstypen mit Add/Remove, Klick → EntityProperties. |

**Anzeige pro Entity:** Typ-Name, Anzahl, Priorität-Badge, Distribution-Typ. Inline-Warnung bei fehlender Distribution.

---

### TemplateLibrary.svelte

| | |
|---|---|
| **Zeilen** | 267 |
| **Verantwortung** | Persönliche + Built-in Templates. DnD auf Canvas, Verwaltung. |
| **Requirements** | ED-070–073 |

**8 Built-in Templates:**

| Template | Beschreibung |
|----------|-------------|
| Qualitätsprüfung mit Rework | Inspection mit 15% Rework-Rate |
| Montage-Station (Dual-Resource) | Benötigt 2 Ressourcen gleichzeitig |
| Batch-Produktionsschritt | Batch-Size 5, MaxWaitTime |
| Kanban-Station (WIP-limitiert) | WIP-Limit 3 |
| Express-Station (Priorität) | HPF-Queue, hohe Priorität |
| Rüst-Station | Setup-Zeit, Triangular-Distribution |
| Sichtprüfung | Kurze Konstant-Zeit, Non-VA |
| Automatisierte Maschine | Maschinen-Ressource, 24/7 |

**Verwaltung:** Speichern (inkl. aller Properties), Benennen, Löschen, Tag-Kategorisierung. Persistenz in IndexedDB.

---

### SimConfigPanel.svelte

| | |
|---|---|
| **Zeilen** | 118 |
| **Verantwortung** | Simulations-Parameter-Konfiguration in der Sidebar. |

**Felder:** Intervall (Time-String), Schritte (Time-String oder Zahl), Warmup-Phase (Time-String), Start-Tag (Dropdown Montag–Sonntag), Start-Zeit (HH:MM), Seed (optional).

---

### VersionHistoryPanel.svelte

| | |
|---|---|
| **Zeilen** | 264 |
| **Verantwortung** | Anzeige und Wiederherstellung vergangener Modell-Versionen. |
| **Requirements** | EXP-004 |

**Features:** Letzte 20 Auto-Save-Snapshots. Pro Eintrag: Zeitstempel, Version, Änderungsbeschreibung. Vorschau auf Klick. „Wiederherstellen"-Button mit Bestätigung.

---

## 4. Simulation-Komponenten

### SimulationOverlay.svelte

| | |
|---|---|
| **Zeilen** | 588 |
| **Verantwortung** | Haupt-Controller für den Simulations-Modus. Toolbar + Steuerung + WebSocket-Anbindung. |
| **Requirements** | SIM-001–007 |

**Steuerelemente:**

| Button | Funktion | Shortcut |
|--------|----------|----------|
| ▶ Start | Simulation starten | – |
| ⏸ Pause | Simulation pausieren | – |
| ⏹ Stop | Simulation stoppen | – |
| ⏭ Step | Ein Tick vorwärts | – |
| Speed-Slider | 0.5×, 1×, 2×, 5×, 10×, 50×, Max | – |

**Anzeige:**

- Aktuelle Simulations-Zeit (auto-formatiert: Minuten/Stunden/Tage/Wochen je nach Wert)
- Progress-Bar: aktueller Schritt / Gesamtschritte
- State-Badge: Bereit / Läuft / Pausiert / Abgeschlossen / Fehler
- Szenario-Speicher-Dialog: Name + Beschreibung
- Playback-Slider: Seek zu beliebigem Zeitpunkt (nach Completion)

**WebSocket-Flow:** connect → configure → start → snapshot-stream → complete → disconnect

---

### EntityDots.svelte

| | |
|---|---|
| **Zeilen** | 120 |
| **Verantwortung** | Animation beweglicher Entity-Punkte auf den Canvas-Edges. |
| **Requirements** | SIM-010, SIM-012, SIM-014 |

**Rendering:** 8–16 px kreisförmige Dots entlang der Edge-Pfade. Farbkodierung nach Entity-Typ oder Priorität (konfigurierbar). Geschwindigkeit proportional zur Simulations-Geschwindigkeit.

**Aggregation:** Ab > 50 gleichzeitigen Entities: automatischer Wechsel zu numerischer Anzeige statt individueller Dots (Performance-Optimierung).

---

### LiveKPIPanel.svelte

| | |
|---|---|
| **Zeilen** | 426 |
| **Verantwortung** | Echtzeit-KPI-Dashboard mit Trend-Indikatoren und Sparklines. |
| **Requirements** | SIM-020–023 |

**Metriken:**

| Metrik | Anzeige | Trend |
|--------|---------|-------|
| WIP gesamt | Zahl + Sparkline | ↑↓→ |
| WIP pro Stage | Klappbare Liste | – |
| Queue-Länge (Ø/Max) | Zahl pro Stage | ↑↓→ |
| Throughput | Gleitender Durchschnitt | ↑↓→ |
| Cycle Time (Ø) | Time-String | ↑↓→ |
| Lead Time (Ø) | Time-String | ↑↓→ |
| Resource Utilization | %-Balken pro Ressource | – |
| Bottleneck | Stage-Name mit ⚠ Badge | – |
| Flow Efficiency | Prozent | ↑↓→ |

**Trend-Berechnung:** Gleitender Durchschnitt der letzten 30 Ticks. Pfeil-Symbole: ↑ steigend (grün bei positiv), ↓ sinkend, → stabil.

**Sparklines:** 80×30 px Mini-Liniendiagramme (Sparkline.svelte) neben kritischen KPIs.

**Detail-Fokus (SIM-022):** Klick auf Stage im Canvas → Panel scrollt zur Stage-Detailansicht.

---

## 5. Analytics-Komponenten

### AnalyticsDashboard.svelte

| | |
|---|---|
| **Zeilen** | 276 |
| **Verantwortung** | Container und Tab-Router für alle Analytics-Ansichten. |
| **Requirements** | ANA-001–003 |

**Tabs:**

| Tab | Komponente(n) | Beschreibung |
|-----|--------------|-------------|
| Übersicht | `AnalyticsSummary` | KPI-Karten mit Gesamtmetriken |
| Durchsatz | `ThroughputCharts` | Throughput-Zeitreihen |
| Durchlaufzeit | `LeadTimeCharts` | Lead/Cycle Time Histogramme + Perzentile |
| Ressourcen | `ResourceCharts` | Utilization-Charts |
| Engpässe | `BottleneckView` | Bottleneck-Ranking |
| Fairness | `FairnessView` | Entity-Typ-Vergleich |
| Flussanalyse | `FlowDiagrams` + `SankeyChart` | CFD + Sankey |
| Heatmap | `UtilizationHeatmap` | Stage × Zeit Heatmap |
| Szenarien | `ScenarioComparison` | Side-by-Side-Vergleich |
| Verlauf | `RunHistoryPanel` | Gespeicherte Runs |

**Lazy-Loading:** ECharts wird per `dynamic import()` geladen. Initial-Bundle bleibt unverändert.

**Export-Dropdown:** CSV (Entity-Metriken, Timeline, Node-Metriken) + PNG pro Chart.

---

### AnalyticsSummary.svelte

| | |
|---|---|
| **Zeilen** | 204 |
| **Verantwortung** | KPI-Karten-Grid mit den wichtigsten Simulationsmetriken. |

**Karten:** Entities erzeugt, Entities abgeschlossen, Entities in Arbeit, Ø Lead Time, Ø Cycle Time, Ø Wartezeit, Ø Bearbeitungszeit, Flow Efficiency, Throughput.

---

### ThroughputCharts.svelte

| | |
|---|---|
| **Zeilen** | 140 |
| **Verantwortung** | Zeitreihen-Diagramme für Throughput und WIP über Simulationszeit. |

**Charts:** Throughput pro Intervall (Linie), kumulativer Throughput (Fläche), WIP über Zeit (Linie).

---

### LeadTimeCharts.svelte

| | |
|---|---|
| **Zeilen** | 215 |
| **Verantwortung** | Histogramme für Lead Time und Cycle Time mit Perzentillinien. |
| **Requirements** | ANA-010–012 |

**Features:** Histogramm-Bins automatisch berechnet. Vertikale gestrichelte Linien für P50, P75, P90, P95. Tooltip mit Bin-Bereich und Häufigkeit. Bei Szenario-Vergleich: überlagerte semi-transparente Balken mit Legende.

---

### ResourceCharts.svelte

| | |
|---|---|
| **Zeilen** | 151 |
| **Verantwortung** | Balken- und Linien-Charts für Ressourcen-Auslastung. |

**Charts:** Utilization pro Ressource (horizontale Balken, %-Achse), Utilization über Zeit (Linien pro Ressource).

---

### BottleneckView.svelte

| | |
|---|---|
| **Zeilen** | 224 |
| **Verantwortung** | Ranking aller Stages nach Engpass-Kriterien. |

**Ranking-Kriterien:** Ø Queue-Länge (absteigend), Utilization (absteigend), Ø Wartezeit (absteigend). Gestapeltes Balkendiagramm. Top-3 rot hervorgehoben mit „⚠ Engpass"-Badge.

---

### FairnessView.svelte

| | |
|---|---|
| **Zeilen** | 193 |
| **Verantwortung** | Vergleich von Wartezeiten und Lead Times nach Entity-Typ. |
| **Requirements** | ANA-040–041 |

**Charts:** Grouped Bar Chart: Ø Wartezeit pro Entity-Typ. Stacked Bar Chart: Aufteilung der Gesamtdurchlaufzeit nach Entity-Typ (Bearbeitungszeit vs. Wartezeit). Tabelle mit Detailwerten.

---

### FlowDiagrams.svelte

| | |
|---|---|
| **Zeilen** | 184 |
| **Verantwortung** | Cumulative Flow Diagram (CFD) und Flow-Efficiency-Chart. |

**Charts:** CFD mit gestapelten Flächen (WIP pro Stage über Zeit). Flow Efficiency über Zeit (Linie). WIP pro Stage als Tortendiagramm.

---

### SankeyChart.svelte

| | |
|---|---|
| **Zeilen** | 240 |
| **Verantwortung** | Sankey-Diagramm der Entity-Flüsse durch den Prozess. |
| **Requirements** | ANA-020–023 |

**Features:** Flussbreite = Anzahl Entities. Rework-Flows orange/gestrichelt hervorgehoben. Source-Tracking: Einfärbung nach Entity-Typ (Stacked Sankey). Hover: Tooltip mit Anzahl + Prozent. PNG-Export.

---

### UtilizationHeatmap.svelte

| | |
|---|---|
| **Zeilen** | 269 |
| **Verantwortung** | Matrix-Heatmap (Stage × Zeit) der Ressourcen-Auslastung. |
| **Requirements** | ANA-030–032 |

**Achsen:** Y = Stages, X = Zeitabschnitte (konfigurierbar: Stunde/Schicht/Tag). Farbe: Grün (0%) → Gelb (70%) → Rot (100%). Klick auf Zelle: Detailansicht mit Entities + Ressourcen-Status.

---

### ScenarioComparison.svelte

| | |
|---|---|
| **Zeilen** | 660 |
| **Verantwortung** | Side-by-Side-Vergleich von 2–4 Szenarien mit Delta-Highlighting. |
| **Requirements** | SIM-030–034 |

**Features:**

- Szenario-Auswahl per Multi-Select-Dropdown (max. 4)
- Synchronisierte Zeitachsen-Scrubbing
- Metriken-Tabelle mit Delta-Werten (grün = besser, rot = schlechter)
- Konfigurierbare Referenz-Szenario
- Parameter-Unterschiede automatisch identifiziert („Differences"-Tabelle)
- Overlaid Histogramme für Lead Time / Cycle Time
- Entity-Typ-Breakdown pro Szenario

---

### RunHistoryPanel.svelte

| | |
|---|---|
| **Zeilen** | 249 |
| **Verantwortung** | Liste gespeicherter Simulation-Runs mit Laden/Löschen. |

**Anzeige:** Name, Datum, Beschreibung, Kennzahlen-Vorschau. Klick lädt Run in Analytics.

---

### EChart.svelte

| | |
|---|---|
| **Zeilen** | 79 |
| **Verantwortung** | Generische ECharts-Wrapper-Komponente mit Theme-Anbindung und Resize-Handling. |

**Props:** `options: EChartsOption`, `height: string` (default: 400px).

**Features:** Lazy-loaded via `import('echarts')`. Theme-Switch-Reaktion (Dark/Light). `ResizeObserver` für responsives Resize. PNG-Export-Methode exponiert.

---

## 6. Shared-Komponenten

### ToastContainer.svelte

| | |
|---|---|
| **Zeilen** | 48 |
| **Verantwortung** | Toast-Benachrichtigungen am oberen rechten Bildschirmrand. |

**Typen:** success (grün), error (rot), warning (amber), info (blau). Auto-Dismiss nach konfigurierbarer Dauer (Standard: 3s). Fade-In/Out-Animation.

---

### FieldHint.svelte

| | |
|---|---|
| **Zeilen** | 113 |
| **Verantwortung** | (?)-Tooltip-Button neben Formularfeldern mit Lean-Terminologie-Erklärung. |
| **Requirements** | UX-010–011 |

**Props:** `title: string`, `description: string`, `values?: string` (sinnvolle Werte).

**Verhalten:** Klick öffnet Popover. Auto-Positionierung (oben/unten/links/rechts) je nach verfügbarem Platz. Click-Outside schließt.

---

### ValidationBar.svelte

| | |
|---|---|
| **Zeilen** | 141 |
| **Verantwortung** | Kompakte Validierungs-Leiste am unteren Canvas-Rand. |
| **Requirements** | UX-020–024 |

**Anzeige:** Fehler-Count (rot) + Warning-Count (orange). Expandierbar zu Liste. Klick auf Eintrag → Canvas scrollt zum betroffenen Element und selektiert es. Badge bei 0 Fehlern: „✓ Gültig" (grün).

---

### SaveStatus.svelte

| | |
|---|---|
| **Zeilen** | 48 |
| **Verantwortung** | Auto-Save-Status-Indikator in der Toolbar. |
| **Requirements** | ED-008 |

**Zustände:** „Gespeichert ✓" (grün), „Speichert…" (blau, animiert), „Nicht gespeichert ●" (rot).

---

### Sparkline.svelte

| | |
|---|---|
| **Zeilen** | 56 |
| **Verantwortung** | Mini-Liniendiagramm (80×30 px) für Trend-Visualisierung. |
| **Requirements** | SIM-023 |

**Props:** `values: number[]`, `color?: string`, `width?: number`, `height?: number`.

**Rendering:** SVG-Polyline mit Gradient-Fill. Letzter Punkt hervorgehoben.

---

### ConfirmDialog.svelte

| | |
|---|---|
| **Zeilen** | 158 |
| **Verantwortung** | Modaler Bestätigungs-Dialog für destruktive Aktionen. |

**Props:** `title`, `message`, `confirmLabel`, `cancelLabel`, `variant: 'danger' | 'default'`. Fokus-Trap. Escape zum Abbrechen.

---

### ContextHelp.svelte

| | |
|---|---|
| **Zeilen** | 130 |
| **Verantwortung** | Kontextsensitive Hilfe-Sektion unter den Properties. |
| **Requirements** | UX-013 |

**Inhalt:** Abhängig vom selektierten Node-Typ. Best Practices, Empfohlene Konfiguration, Lean-Tipps. Einklappbar.

---

### KeyboardShortcutsHelp.svelte

| | |
|---|---|
| **Zeilen** | 195 |
| **Verantwortung** | Overlay-Dialog mit allen verfügbaren Tastenkombinationen. |

**Trigger:** `?`-Taste. 3 Sektionen: Allgemein (Undo/Redo/Save/Delete), Canvas (Zoom/Pan/Fit), Simulation (Start/Pause/Step). Mac-aware: zeigt ⌘ statt Ctrl.

---

### WelcomeScreen.svelte

| | |
|---|---|
| **Zeilen** | 317 |
| **Verantwortung** | Willkommens-Bildschirm beim ersten Start. |
| **Requirements** | UX-030 |

**Inhalt:** 3-Schritte-Anleitung (Modellieren → Simulieren → Analysieren). Quick-Start-Buttons: „Leeres Modell", „Beispiel laden". Checkbox „Nicht mehr anzeigen".

---

### Welcome.svelte

| | |
|---|---|
| **Zeilen** | 146 |
| **Verantwortung** | Kompakter Willkommens-Hinweis für leeren Canvas. |

**Anzeige:** Hinweistext + Quick-Add-Buttons wenn Canvas leer ist.

---

### PanelDivider.svelte

| | |
|---|---|
| **Zeilen** | 86 |
| **Verantwortung** | Draggable Trennlinie zwischen Canvas und Panels. |
| **Requirements** | NAV-007 |

**Verhalten:** Pointer-Events für flüssiges Resizing. Min 180 px, Max 480 px. Cursor: `col-resize`. Position wird in localStorage persistiert.

---

### SyncStatus.svelte

| | |
|---|---|
| **Zeilen** | 42 |
| **Verantwortung** | Online/Offline-Status und Sync-Indikator. |

**Zustände:** Online + Synced (grün), Online + Syncing (blau, animiert), Offline (grau), Sync-Fehler (rot).
