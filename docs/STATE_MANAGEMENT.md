# SYNAMO Frontend – State Management

Dokumentation der reaktiven Store-Architektur, Datenflüsse, Undo/Redo-System und Persistenz-Kette.

**Stand:** Februar 2026 | **Framework:** Svelte Store API (`writable`, `derived`)

---

## Überblick

Das State Management basiert auf **4 Store-Modulen** (insgesamt 1.133 LOC) mit klarer Verantwortungstrennung:

```
┌─────────────────────────────────────────────────────────────┐
│                    Svelte Stores (Reactive)                   │
│                                                               │
│  ┌──────────────┐  ┌───────────────┐  ┌─────────────────┐  │
│  │  model.ts     │  │ simulation.ts │  │    ui.ts         │  │
│  │  606 LOC      │  │  251 LOC      │  │    118 LOC       │  │
│  │               │  │               │  │                   │  │
│  │  Prozessmodell│  │ Sim-State     │  │ Theme, Panels    │  │
│  │  Undo/Redo    │  │ Timeline      │  │ Clipboard        │  │
│  │  CRUD Actions │  │ Metriken      │  │ Toasts           │  │
│  │  Import/Export│  │ Szenarien     │  │ Shortcuts        │  │
│  └──────┬───────┘  └──────┬────────┘  └────────┬──────────┘  │
│         │                  │                     │             │
│  ┌──────┴──────────────────┴─────────────────────┴──────────┐ │
│  │            version-history.ts (158 LOC)                   │ │
│  │            Modell-Snapshots, Restore                      │ │
│  └───────────────────────────────────────────────────────────┘ │
└───────────────────────────┬───────────────────────────────────┘
                            │
                            ▼
         ┌─────────────────────────────────────┐
         │          Persistence Layer           │
         │  localStorage │ IndexedDB │ Server  │
         └─────────────────────────────────────┘
```

---

## 1. Model Store (`model.ts`, 606 LOC)

Zentraler Store für das gesamte Prozessmodell. Alle Mutationen laufen über Actions, die Undo/Redo unterstützen.

### Writable Stores

| Store | Typ | Beschreibung |
|-------|-----|-------------|
| `model` | `ProcessFlowModel` | Gesamtes Prozessmodell |
| `nodePositions` | `Map<string, NodePosition>` | Canvas-Positionen (nicht Teil des SYNAMO-Modells) |
| `selectedNodeId` | `string \| null` | Aktuell selektierter Node |
| `selectedFlowId` | `string \| null` | Aktuell selektierter Flow |
| `selectedResourceId` | `string \| null` | Aktuell selektierte Ressource |
| `selectedEntityIndex` | `number \| null` | Aktuell selektierter Entity-Typ (Index) |
| `canUndo` | `boolean` | Ob Undo möglich ist |
| `canRedo` | `boolean` | Ob Redo möglich ist |

### Derived Stores

| Store | Abgeleitet von | Beschreibung |
|-------|---------------|-------------|
| `nodes` | `model` | `$m.nodes` |
| `flows` | `model` | `$m.flows` |
| `resources` | `model` | `$m.resources` |
| `entities` | `model` | `$m.entities` |
| `selectedNode` | `model`, `selectedNodeId` | Aktueller Node-Config oder `null` |
| `selectedFlow` | `model`, `selectedFlowId` | Aktuelle Flow-Config oder `null` |
| `selectedResource` | `model`, `selectedResourceId` | Aktuelle Resource-Config oder `null` |
| `selectedEntity` | `model`, `selectedEntityIndex` | Aktueller Entity-Config oder `null` |
| `validationErrors` | `model` | Reaktive Validierung → `ValidationMessage[]` |
| `isModelValid` | `validationErrors` | `true` wenn keine Fehler (Warnungen OK) |
| `modelStats` | `model` | `{ nodeCount, flowCount, resourceCount, entityCount }` |

### Actions (CRUD)

Alle Actions erstellen intern einen Undo-Command auf dem Command-Stack:

**Node Actions:**

| Funktion | Parameter | Beschreibung |
|----------|-----------|-------------|
| `addNode(type, position?)` | NodeType, NodePosition | Erzeugt Node mit UUID, Default-Name, Default-Config |
| `addNodeFromTemplate(template, pos?)` | FrontendNodeConfig | Node aus Template mit neuer ID |
| `removeNode(id)` | string | Entfernt Node + zugehörige Flows + Selektion |
| `updateNode(id, updates)` | string, Partial | Merge-Update auf Node-Config |
| `updateNodePosition(id, position)` | string, NodePosition | Position in `nodePositions` Map |

**Flow Actions:**

| Funktion | Parameter | Beschreibung |
|----------|-----------|-------------|
| `addFlow(from, to)` | string, string | Erzeugt Flow mit UUID, Label „Neu" |
| `removeFlow(id)` | string | Entfernt Flow + Selektion |
| `updateFlow(id, updates)` | string, Partial | Merge-Update auf Flow-Config |

**Resource Actions:**

| Funktion | Parameter | Beschreibung |
|----------|-----------|-------------|
| `addResource(config?)` | Partial | Erzeugt Ressource mit UUID, Default-Werten |
| `removeResource(id)` | string | Entfernt Ressource + Selektion |
| `updateResource(id, updates)` | string, Partial | Merge-Update |

**Entity Actions:**

| Funktion | Parameter | Beschreibung |
|----------|-----------|-------------|
| `addEntity(config?)` | Partial | Fügt Entity-Typ am Ende der Liste an |
| `removeEntity(index)` | number | Entfernt Entity-Typ per Index |
| `updateEntity(index, updates)` | number, Partial | Merge-Update per Index |

**Model-Level Actions:**

| Funktion | Beschreibung |
|----------|-------------|
| `updateSimulationConfig(updates)` | Simulations-Parameter ändern |
| `loadModel(model)` | Vollständiges Modell laden (mit Undo-Snapshot) |
| `loadModelSilent(model)` | Modell laden ohne Undo-Eintrag (Restore) |
| `resetModel()` | Auf leeres Modell zurücksetzen |
| `loadExample(exampleId)` | Beispielmodell laden |
| `exportModelJSON()` | Modell als JSON-String exportieren |
| `importModelJSON(json)` | JSON validieren und importieren |
| `duplicateModel(suffix)` | Deep-Clone mit neuer UUID |

### Undo/Redo-System

```
Command Stack (max. 50 Einträge)
┌─────────────────────────────────────────────┐
│  undoStack: Command[]                        │
│  redoStack: Command[]                        │
│                                              │
│  Command = {                                 │
│    type: string,                             │
│    description: string,                      │
│    execute: () => void,                      │
│    undo: () => void                          │
│  }                                           │
└─────────────────────────────────────────────┘
```

**Ablauf:**

1. Jede Action erstellt ein `Command`-Objekt
2. `command.execute()` wird sofort aufgerufen
3. Command wird auf `undoStack` gepusht
4. `redoStack` wird geleert
5. `canUndo` / `canRedo` Stores werden aktualisiert

**Undo:** Pop vom `undoStack`, rufe `command.undo()` auf, push auf `redoStack`.

**Redo:** Pop vom `redoStack`, rufe `command.execute()` auf, push auf `undoStack`.

**Shortcuts:** `Cmd+Z` (Undo), `Cmd+Shift+Z` / `Cmd+Y` (Redo).

---

## 2. Simulation Store (`simulation.ts`, 251 LOC)

Verwaltet den gesamten Simulations-Zustand: Laufzeit, Timeline, Metriken und Szenarien.

### Writable Stores

| Store | Typ | Beschreibung |
|-------|-----|-------------|
| `simulationState` | `RunnerState` | 'idle' / 'configuring' / 'validating' / 'running' / 'paused' / 'completed' / 'error' |
| `currentSnapshot` | `Snapshot \| null` | Aktueller Simulations-Zustand |
| `timeline` | `Snapshot[]` | Alle gespeicherten Snapshots |
| `finalMetrics` | `SimulationMetrics \| null` | Endgültige Metriken nach Completion |
| `simulationError` | `string \| null` | Fehlermeldung |
| `speed` | `number` | Aktuelle Geschwindigkeit (0.5 – Max) |
| `totalSteps` | `number` | Konfigurierte Gesamtschritte |
| `simulationResults` | `SimulationResultsData \| null` | Entity-Metriken, Pfade, Utilization-Timeline |

### Derived Stores

| Store | Abgeleitet von | Beschreibung |
|-------|---------------|-------------|
| `isRunning` | `simulationState` | `$s === 'running'` |
| `isPaused` | `simulationState` | `$s === 'paused'` |
| `isCompleted` | `simulationState` | `$s === 'completed'` |
| `isIdle` | `simulationState` | `$s === 'idle'` |
| `hasError` | `simulationState` | `$s === 'error'` |
| `canStart` | `simulationState` | `$s === 'idle' \|\| $s === 'completed' \|\| $s === 'error'` |
| `canPause` | `simulationState` | `$s === 'running'` |
| `canResume` | `simulationState` | `$s === 'paused'` |
| `currentStep` | `currentSnapshot` | `$snap?.interval ?? 0` |
| `currentTime` | `currentSnapshot` | `$snap?.currentTime ?? 0` |
| `currentMetrics` | `currentSnapshot` | `$snap?.metrics ?? null` |
| `nodeSnapshots` | `currentSnapshot` | `$snap?.nodes ?? []` |
| `resourceSnapshots` | `currentSnapshot` | `$snap?.resources ?? []` |
| `entitySnapshots` | `currentSnapshot` | `$snap?.entities ?? []` |
| `progress` | `currentStep`, `totalSteps` | `currentStep / totalSteps` (0–1) |

### Funktionen

| Funktion | Beschreibung |
|----------|-------------|
| `appendSnapshot(snapshot)` | Fügt Snapshot zur Timeline + setzt `currentSnapshot` |
| `setFinalMetrics(metrics)` | Speichert Endmetriken |
| `setSimulationError(error)` | Setzt Fehler-State |
| `setSpeed(speed)` | Geschwindigkeit ändern |
| `resetSimulation()` | Alle Stores auf Initial-Werte |
| `seekToStep(step)` | Springt in der Timeline zu einem bestimmten Schritt |
| `setSimulationResults(data)` | Speichert detaillierte Ergebnisse für Analytics |

### Szenario-Management (`scenarioStore`)

Custom Store mit `localStorage`-Persistenz und Server-Sync:

| Methode | Beschreibung |
|---------|-------------|
| `save(name, description?, config?, modelId?)` | Speichert aktuelles Szenario (max. 20) |
| `remove(id)` | Löscht Szenario lokal + Server |
| `loadFromServer(modelId)` | Lädt Szenarien-Liste vom Server |
| `loadRunDetail(id)` | Lädt vollständige Run-Daten |

**SavedScenario Interface:**

```typescript
interface SavedScenario {
  id: string;
  name: string;
  description?: string;
  createdAt: number;
  config: Record<string, unknown>;     // Simulations-Parameter
  metrics: SimulationMetrics | null;
  entityMetrics?: EntityMetricData[];   // Für Szenario-Vergleich
}
```

---

## 3. UI Store (`ui.ts`, 118 LOC)

Verwaltet UI-Zustand: Theme, Panel-Sichtbarkeit, Clipboard, Toasts.

### Stores mit localStorage-Persistenz

Alle über `stored<T>(key, default)` Utility:

| Store | Typ | Default | localStorage-Key |
|-------|-----|---------|-----------------|
| `showSidebar` | boolean | `true` | `synamo:showSidebar` |
| `showProperties` | boolean | `true` | `synamo:showProperties` |
| `showMiniMap` | boolean | `true` | `synamo:showMiniMap` |
| `showGrid` | boolean | `true` | `synamo:showGrid` |
| `showValidation` | boolean | `false` | `synamo:showValidation` |
| `layoutDirection` | 'LR' / 'TB' | `'LR'` | `synamo:layoutDirection` |
| `sidebarWidth` | number | `240` | `synamo:sidebarWidth` |
| `propertiesWidth` | number | `300` | `synamo:propertiesWidth` |
| `notationMode` | 'standard' / 'vsm' / 'bpmn' | `'standard'` | `synamo:notationMode` |

### Theme Store

Spezieller Store mit `toggle()`-Methode:

```typescript
// Initialisierung:
1. localStorage('synamo:theme') prüfen
2. Fallback: prefers-color-scheme Media-Query
3. Default: 'light'

// Bei Änderung:
document.documentElement.setAttribute('data-theme', theme);
document.documentElement.classList.toggle('dark', isDark);
localStorage.setItem('synamo:theme', JSON.stringify(theme));
```

### Weitere Stores

| Store | Typ | Beschreibung |
|-------|-----|-------------|
| `editorMode` | `EditorMode` | 'modeling' / 'simulation' / 'analysis' |
| `clipboard` | `ClipboardContent \| null` | Copy/Paste-Buffer (Nodes + Flows) |
| `toasts` | `Toast[]` | Aktive Toast-Benachrichtigungen |
| `showShortcuts` | boolean | Shortcut-Dialog offen/geschlossen |
| `expandedComposites` | `Set<string>` | IDs expandierter Composite-Nodes |

### Toast-System

```typescript
addToast('success', 'Stage eingefügt', 3000);  // Auto-dismiss nach 3s
addToast('error', 'Import fehlgeschlagen', 0);  // Kein Auto-dismiss
removeToast(id);
```

---

## 4. Version History Store (`version-history.ts`, 158 LOC)

Automatische Modell-Snapshots für Versionswiederherstellung.

### Funktionalität

| Funktion | Beschreibung |
|----------|-------------|
| `captureSnapshot(model)` | Speichert Deep-Clone mit Zeitstempel + Version |
| `restoreSnapshot(index)` | Stellt Modell aus Snapshot wieder her |
| `getSnapshots()` | Gibt alle Snapshots zurück |
| `clearHistory()` | Löscht alle Snapshots |

**Limits:** Max. 20 Snapshots. FIFO – ältester wird verworfen. Persistiert in IndexedDB.

**Trigger:** Automatisch bei `loadModel()` (außer bei Restore-Vorgängen via `skipCapture`-Flag).

---

## Datenflüsse

### Modellierung: User-Interaktion → Persistenz

```
User-Aktion (z.B. Node hinzufügen)
    │
    ▼
model.ts Action: addNode(type, position)
    │
    ├──→ Command erstellt + auf undoStack gepusht
    ├──→ model.update() → neuer Node in $model.nodes
    ├──→ nodePositions.update() → Position gesetzt
    │
    ▼
Derived Stores reagieren:
    ├──→ $nodes → NodePalette, FlowCanvas re-rendern
    ├──→ $validationErrors → ValidationBar aktualisiert
    ├──→ $modelStats → Sidebar-Counter aktualisiert
    │
    ▼
Auto-Save (500ms Debounce):
    ├──→ IndexedDB: model-store.ts → saveModel()
    ├──→ Version History: captureSnapshot()
    │
    ▼
Background Sync (30s):
    └──→ Server: sync-service.ts → PUT /api/models/:id
```

### Simulation: Start → Snapshot-Stream → Completion

```
User klickt Start
    │
    ▼
SimulationOverlay → WSClient.connect()
    │
    ▼
WebSocket öffnet zu /ws/simulation
    ├──→ Client sendet: { type: 'configure', config }
    ├──→ Client sendet: { type: 'start' }
    │
    ▼
Server: SYNAMO Engine verarbeitet Intervalle
    │
    ├──→ Pro Intervall: { type: 'snapshot', snapshot }
    │       │
    │       ▼
    │   appendSnapshot(snapshot)
    │       ├──→ $currentSnapshot → gesetzt
    │       ├──→ $nodeSnapshots → StageNode zeigt Metriken
    │       ├──→ $resourceSnapshots → LiveKPI zeigt Utilization
    │       ├──→ $entitySnapshots → EntityDots animiert
    │       ├──→ $currentStep → Progress-Bar aktualisiert
    │       └──→ $progress → Prozent berechnet
    │
    ▼
Server sendet: { type: 'complete', metrics }
    ├──→ setFinalMetrics(metrics)
    ├──→ setSimulationResults(detailData)
    ├──→ simulationState → 'completed'
    └──→ scenarioStore.save() optional
```

### Analytics: Daten → Charts

```
User wechselt zu Analytics-Tab
    │
    ▼
$simulationResults Store → Daten vorhanden?
    │
    ├──→ Ja: data-extractor.ts verarbeitet:
    │       ├──→ extractHistogram() → LeadTimeCharts
    │       ├──→ extractTimeSeries() → ThroughputCharts
    │       ├──→ extractSankeyData() → SankeyChart
    │       ├──→ extractHeatmapData() → UtilizationHeatmap
    │       └──→ extractFairnessData() → FairnessView
    │
    ├──→ ECharts lazy-loaded via import('echarts')
    │
    └──→ Charts rendern mit $theme-Subscription
```

---

## Persistenz-Kette

### Drei Ebenen

```
                   Read                     Write
                    ↓                        ↑
┌─────────────────────────────────────────────────────┐
│            localStorage (Synchron)                   │
│                                                      │
│  synamo:theme        → Theme-Präferenz               │
│  synamo:showSidebar  → Panel-State                   │
│  synamo:sidebarWidth → Panel-Breite                  │
│  synamo:scenarios    → Szenarien-Liste               │
│  synamo:layoutDirection → Auto-Layout-Richtung       │
│  synamo:welcome-dismissed → Onboarding-Flag          │
│  ...weitere UI-Präferenzen                           │
└─────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────┐
│            IndexedDB (Asynchron, Offline-First)      │
│                                                      │
│  process-flow-models (Object Store):                 │
│  ├── id (UUID, Primary Key)                          │
│  ├── name (String)                                   │
│  ├── model (ProcessFlowModel, JSON)                  │
│  ├── createdAt (Timestamp)                           │
│  ├── updatedAt (Timestamp)                           │
│  ├── syncStatus ('local' | 'synced' | 'conflict')   │
│  │                                                   │
│  Indexes:                                            │
│  ├── by-updated (updatedAt)                          │
│  └── by-sync-status (syncStatus)                     │
│                                                      │
│  Version: 1                                          │
└─────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────┐
│            SQLite Server (Persistent, Multi-User)    │
│                                                      │
│  models:                                             │
│  ├── id TEXT PK                                      │
│  ├── name TEXT                                       │
│  ├── model_json TEXT                                 │
│  ├── created_at INTEGER                              │
│  ├── updated_at INTEGER                              │
│  └── version INTEGER                                 │
│                                                      │
│  simulations:                                        │
│  ├── id TEXT PK                                      │
│  ├── model_id TEXT FK                                │
│  ├── name TEXT                                       │
│  ├── config_json TEXT                                │
│  ├── metrics_json TEXT                               │
│  ├── snapshots_json TEXT                             │
│  ├── duration_ms INTEGER                             │
│  └── created_at INTEGER                              │
└─────────────────────────────────────────────────────┘
```

### Sync-Strategie

```
IndexedDB ──(Background Sync 30s)──→ SQLite Server
                  │
                  ├── Prüfe syncStatus === 'local'
                  ├── HEAD /api/models/:id → existiert?
                  │     ├── Ja → PUT (Update)
                  │     └── Nein → POST (Create)
                  ├── Bei Erfolg → markSynced(id)
                  └── Bei Fehler → bleibe 'local' (nächster Versuch)
```

**Conflict Resolution:** Last-Write-Wins (Phase 1). Erweiterte Strategien für Phase 2 vorgesehen.

---

## Typ-Sicherheit

### Design-Prinzipien

1. **Keine `any`-Typen** – 1× `as any` im gesamten Codebase (ECharts API)
2. **Re-Export** – SYNAMO-Typen per `export type` in `types/index.ts`
3. **Frontend-Extensions** – `FrontendNodeConfig` extends SYNAMO `NodeConfig` mit `position`, `leanCategory` etc.
4. **Strict Mode** – `noImplicitAny`, `strictNullChecks` in `tsconfig.json`
5. **Path-Aliases** – `$lib`, `$stores`, `$components`, `$types`, `$services`, `$converters`

### Konvertierung Frontend → SYNAMO

`model-converter.ts` (198 LOC) transformiert beim Simulations-Start:

```typescript
FrontendNodeConfig   → NodeConfig      (entfernt position, leanCategory)
FrontendFlowConfig   → FlowConfig      (konvertiert conditions)
FrontendResourceConfig → ResourceConfig (baut availability-Array)
FrontendEntityConfig → EntityTypeConfig (entfernt id)
FrontendSimulationConfig → SimulationConfig (fügt id, name, start hinzu)
```
