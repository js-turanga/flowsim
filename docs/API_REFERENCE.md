# SYNAMO Frontend – API-Referenz

Vollständige Dokumentation aller REST-Endpunkte, des WebSocket-Protokolls und des Datenbank-Schemas.

**Stand:** Februar 2026 | **Server:** Bun + SvelteKit

---

## REST API

Alle Endpunkte sind SvelteKit API-Routes unter `src/routes/api/`. Content-Type: `application/json`. Fehler werden als JSON mit `message`-Feld und HTTP-Statuscode zurückgegeben.

### Basis-URL

| Umgebung | URL |
|----------|-----|
| Development | `http://localhost:5173/api` |
| Production | `http://localhost:3000/api` (oder `https://...` mit TLS) |

---

### Modelle

#### `GET /api/models`

Listet alle Modelle (nur Zusammenfassungen, ohne vollständiges `model_json`).

**Response 200:**

```json
{
  "models": [
    {
      "id": "uuid",
      "name": "Produktion mit Rework",
      "description": "Qualitätsprüfung mit Nacharbeitsschleife",
      "created_at": 1708500000000,
      "updated_at": 1708510000000,
      "version": 3
    }
  ]
}
```

---

#### `POST /api/models`

Erstellt ein neues Modell.

**Request Body:**

```json
{
  "id": "optional-uuid",
  "name": "Neues Modell",
  "description": "Optional",
  "model": { ... }
}
```

| Feld | Typ | Pflicht | Beschreibung |
|------|-----|---------|-------------|
| `name` | string | Ja | Modell-Name |
| `model` | ProcessFlowModel | Ja | Vollständiges Modell-Objekt |
| `id` | string | Nein | UUID (wird generiert falls fehlend) |
| `description` | string | Nein | Beschreibung |

**Response 201:** `{ id, name, created_at, updated_at, version }`

**Fehler 400:** Fehlende Pflichtfelder  
**Fehler 409:** Duplicate ID (UNIQUE constraint)

---

#### `PUT /api/models` (Batch-Upsert)

Synchronisiert mehrere Modelle gleichzeitig (Sync-Service).

**Request Body:**

```json
{
  "models": [
    { "id": "uuid", "name": "...", "model": { ... }, "version": 3 },
    { "id": "uuid2", "name": "...", "model": { ... } }
  ]
}
```

**Response 200:** `{ synced: 2 }`

---

#### `HEAD /api/models/:id`

Prüft ob ein Modell existiert (für Auto-Save Push).

**Response 200:** Existiert  
**Response 404:** Nicht gefunden

---

#### `GET /api/models/:id`

Gibt ein einzelnes Modell mit vollständigem JSON-Payload zurück.

**Response 200:**

```json
{
  "id": "uuid",
  "name": "Modell-Name",
  "description": "...",
  "model": {
    "id": "uuid",
    "name": "...",
    "simulationConfig": { ... },
    "nodes": [ ... ],
    "flows": [ ... ],
    "resources": [ ... ],
    "entities": [ ... ],
    "metadata": { ... }
  },
  "created_at": 1708500000000,
  "updated_at": 1708510000000,
  "version": 3
}
```

**Fehler 404:** Modell nicht gefunden

---

#### `PUT /api/models/:id`

Aktualisiert ein bestehendes Modell. Version wird automatisch inkrementiert.

**Request Body:**

```json
{
  "name": "Aktualisierter Name",
  "description": "Optional",
  "model": { ... }
}
```

**Response 200:** `{ id, name, updated_at, version }`

**Fehler 404:** Modell nicht gefunden

---

#### `DELETE /api/models/:id`

Löscht ein Modell und alle zugehörigen Simulations-Runs (Kaskade).

**Response 200:** `{ deleted: true }`

**Fehler 404:** Modell nicht gefunden

---

### Simulationen

#### `GET /api/simulations`

Listet Simulations-Runs. Optional nach Modell filtern.

**Query-Parameter:**

| Parameter | Typ | Default | Beschreibung |
|-----------|-----|---------|-------------|
| `model_id` | string | – | Filter nach Modell-ID |
| `limit` | number | 50 | Max. Anzahl Ergebnisse |

**Response 200:**

```json
{
  "runs": [
    {
      "id": "uuid",
      "model_id": "model-uuid",
      "name": "Baseline",
      "snapshot_count": 168,
      "duration_ms": 1200,
      "created_at": 1708510000000
    }
  ]
}
```

---

#### `POST /api/simulations`

Speichert einen abgeschlossenen Simulations-Run.

**Request Body:**

```json
{
  "id": "optional-uuid",
  "model_id": "model-uuid",
  "name": "Baseline",
  "config": { ... },
  "metrics": {
    "entitiesCreated": 100,
    "entitiesCompleted": 87,
    "avgLeadTime": 14400,
    "flowEfficiency": 0.65,
    "throughput": 2.1
  },
  "snapshots": [ ... ],
  "duration_ms": 1200
}
```

| Feld | Typ | Pflicht | Beschreibung |
|------|-----|---------|-------------|
| `model_id` | string | Ja | Referenz auf Modell |
| `name` | string | Ja | Szenario-Name |
| `config` | object | Nein | Simulations-Konfiguration |
| `metrics` | SimulationMetrics | Nein | Endmetriken |
| `snapshots` | array | Nein | Detaildaten |
| `duration_ms` | number | Nein | Ausführungszeit |

**Response 201:** `{ id, model_id, name, snapshot_count, duration_ms, created_at }`

**Fehler 404:** Referenziertes Modell nicht gefunden

---

#### `GET /api/simulations/:id`

Gibt vollständige Run-Daten mit Metriken und Snapshots zurück.

**Response 200:**

```json
{
  "id": "uuid",
  "model_id": "model-uuid",
  "name": "Baseline",
  "config": { ... },
  "metrics": { ... },
  "snapshots": [ ... ],
  "snapshot_count": 168,
  "duration_ms": 1200,
  "created_at": 1708510000000
}
```

---

#### `DELETE /api/simulations/:id`

Löscht einen Simulations-Run.

**Response 200:** `{ deleted: true }`

---

### Statistiken

#### `GET /api/stats`

Gibt Datenbank-Statistiken zurück.

**Response 200:**

```json
{
  "model_count": 5,
  "run_count": 12,
  "db_size_bytes": 524288
}
```

---

## WebSocket-Protokoll

### Verbindungsaufbau

**Endpunkt:** `ws://localhost:3001/ws/simulation` (Dev) oder `wss://localhost:3000/ws/simulation` (Prod mit TLS)

**Protokoll-Erkennung:** Client erkennt automatisch WS vs. WSS:

```typescript
const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
```

**Reconnect-Logik:** Exponential Backoff (1s, 2s, 4s, 8s, max 30s). Max. 10 Versuche.

---

### Client → Server Nachrichten

#### `configure`

Sendet Simulations-Konfiguration (muss vor `start` kommen).

```json
{
  "type": "configure",
  "config": {
    "simulation": { "id": "sim-1", "name": "Test", "interval": "1h", "steps": "7d", "warmup": "1d", "start": { "day": "Monday", "time": "09:00" } },
    "nodes": [ ... ],
    "flows": [ ... ],
    "resources": [ ... ],
    "entities": [ ... ]
  }
}
```

#### `start`

Startet die Simulation.

```json
{ "type": "start" }
```

#### `pause`

Pausiert die laufende Simulation.

```json
{ "type": "pause" }
```

#### `resume`

Setzt eine pausierte Simulation fort.

```json
{ "type": "resume" }
```

#### `stop`

Stoppt die Simulation vollständig.

```json
{ "type": "stop" }
```

#### `step`

Führt genau einen Simulations-Tick aus (Debugging).

```json
{ "type": "step" }
```

#### `speed`

Ändert die Simulations-Geschwindigkeit.

```json
{ "type": "speed", "value": 5.0 }
```

Erlaubte Werte: 0.5, 1, 2, 5, 10, 50, 9999 (Max)

#### `seek`

Springt zu einem bestimmten Intervall (nach Completion).

```json
{ "type": "seek", "interval": 50 }
```

---

### Server → Client Nachrichten

#### `state`

State-Wechsel der Simulation.

```json
{ "type": "state", "state": "running" }
```

Mögliche Werte: `idle`, `configuring`, `validating`, `running`, `paused`, `completed`, `error`

#### `snapshot`

Simulations-Snapshot (pro Intervall).

```json
{
  "type": "snapshot",
  "snapshot": {
    "interval": 42,
    "currentTime": 151200,
    "metrics": {
      "entitiesCreated": 45,
      "entitiesCompleted": 38,
      "entitiesInProcess": 7,
      "avgLeadTime": 14400,
      "avgCycleTime": 14400,
      "avgProcessingTime": 7200,
      "avgWaitTime": 5400,
      "flowEfficiency": 0.5,
      "throughput": 2.1
    },
    "nodes": [
      {
        "id": "dev",
        "name": "Development",
        "processorUtilization": 0.85,
        "entitiesInProcess": 4,
        "entitiesInQueue": 3,
        "totalProcessed": 38,
        "averageWaitTime": 3600
      }
    ],
    "resources": [
      {
        "id": "dev-team",
        "name": "Development Team",
        "utilization": 0.85,
        "allocated": 5,
        "total": 6
      }
    ],
    "entities": [ ... ]
  }
}
```

#### `complete`

Simulation abgeschlossen mit finalen Metriken.

```json
{
  "type": "complete",
  "metrics": {
    "entitiesCreated": 100,
    "entitiesCompleted": 87,
    "entitiesInProcess": 13,
    "avgLeadTime": 14400,
    "avgCycleTime": 14400,
    "avgProcessingTime": 7200,
    "avgWaitTime": 5400,
    "flowEfficiency": 0.5,
    "throughput": 2.1
  },
  "results": {
    "entityMetrics": [ ... ],
    "entityPaths": [ ... ],
    "utilizationTimeline": [ ... ]
  }
}
```

#### `error`

Fehlermeldung.

```json
{
  "type": "error",
  "message": "Simulations-Fehler: Division by zero in Processor"
}
```

---

### Nachrichten-Sequenz

```
Client                          Server
  │                               │
  │ ──── WS Connect ──────────→ │
  │ ←── { state: 'idle' } ────── │
  │                               │
  │ ──── configure(config) ────→ │
  │ ←── { state: 'configuring' }  │
  │ ←── { state: 'validating' }   │
  │                               │
  │ ──── start ────────────────→ │
  │ ←── { state: 'running' } ──── │
  │ ←── snapshot(interval=0) ──── │
  │ ←── snapshot(interval=1) ──── │
  │ ←── snapshot(interval=2) ──── │
  │ ...                           │
  │                               │
  │ ──── pause ────────────────→ │  (optional)
  │ ←── { state: 'paused' } ───── │
  │ ──── resume ───────────────→ │
  │ ←── { state: 'running' } ──── │
  │ ...                           │
  │                               │
  │ ←── { state: 'completed' } ── │
  │ ←── complete(metrics, results) │
  │                               │
  │ ──── WS Close ─────────────→ │
```

---

## Datenbank-Schema (SQLite)

### Tabelle: `models`

```sql
CREATE TABLE models (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  description TEXT DEFAULT '',
  model_json  TEXT NOT NULL,
  created_at  INTEGER NOT NULL,
  updated_at  INTEGER NOT NULL,
  version     INTEGER DEFAULT 1
);

CREATE INDEX idx_models_updated ON models(updated_at DESC);
```

### Tabelle: `simulations`

```sql
CREATE TABLE simulations (
  id             TEXT PRIMARY KEY,
  model_id       TEXT NOT NULL REFERENCES models(id) ON DELETE CASCADE,
  name           TEXT NOT NULL DEFAULT 'Unnamed Run',
  config_json    TEXT NOT NULL DEFAULT '{}',
  metrics_json   TEXT NOT NULL DEFAULT '{}',
  snapshots_json TEXT NOT NULL DEFAULT '[]',
  snapshot_count INTEGER DEFAULT 0,
  duration_ms    INTEGER DEFAULT 0,
  created_at     INTEGER NOT NULL
);

CREATE INDEX idx_sims_model ON simulations(model_id);
CREATE INDEX idx_sims_created ON simulations(created_at DESC);
```

### Datenbank-Funktionen (`db.ts`, 320 LOC)

| Funktion | Beschreibung |
|----------|-------------|
| `initDb()` | Erstellt Schema falls nicht vorhanden |
| `getAllModels()` | SELECT ohne model_json |
| `getModel(id)` | SELECT mit model_json |
| `createModel(data)` | INSERT mit Timestamp |
| `updateModel(id, data)` | UPDATE + version++ |
| `deleteModel(id)` | DELETE + Kaskade auf simulations |
| `modelExists(id)` | SELECT 1 für Existenz-Check |
| `batchUpsertModels(items)` | INSERT OR REPLACE in Transaktion |
| `getAllRuns(limit)` | SELECT ohne snapshots_json |
| `getRunsForModel(modelId)` | SELECT gefiltert |
| `getRun(id)` | SELECT mit allen Feldern |
| `createRun(data)` | INSERT mit Snapshot-Count-Berechnung |
| `deleteRun(id)` | DELETE einzelner Run |
| `getStats()` | COUNT + Datenbankgröße |

### Datenbank-Datei

- **Pfad:** `data/models.db` (konfigurierbar via `DB_PATH` Env-Variable)
- **WAL-Modus:** Aktiviert für bessere Concurrent-Reads
- **Busy-Timeout:** 5000 ms
- **Journal-Mode:** WAL (Write-Ahead Logging)
