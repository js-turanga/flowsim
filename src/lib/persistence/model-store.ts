// ============================================================================
// Model Persistence – IndexedDB client-side storage
// ============================================================================
// Uses the 'idb' library for a clean async wrapper around IndexedDB.
// Provides: save, load, list, delete, auto-save debounce.
// ============================================================================

import type { ProcessFlowModel, ModelMetadata } from '$lib/types';

// ---------------------------------------------------------------------------
// DB Schema
// ---------------------------------------------------------------------------

interface ModelEntry {
  id: string;
  name: string;
  model: ProcessFlowModel;
  createdAt: number;
  updatedAt: number;
  version: number;
  thumbnail?: string; // Base64 canvas snapshot (future)
}

interface SimulationRunEntry {
  id: string;
  modelId: string;
  name: string;
  metrics: Record<string, unknown>;
  snapshotCount: number;
  createdAt: number;
}

// ---------------------------------------------------------------------------
// IndexedDB wrapper (no external dependency for MVP)
// ---------------------------------------------------------------------------

const DB_NAME = 'synamo-frontend';
const DB_VERSION = 3;
const MODELS_STORE = 'models';
const RUNS_STORE = 'simulation-runs';
const HISTORY_STORE = 'model-history';
const TEMPLATES_STORE = 'stage-templates';
const MAX_HISTORY = 20;

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      // v1 stores
      if (!db.objectStoreNames.contains(MODELS_STORE)) {
        const store = db.createObjectStore(MODELS_STORE, { keyPath: 'id' });
        store.createIndex('by-updated', 'updatedAt');
        store.createIndex('by-name', 'name');
      }
      if (!db.objectStoreNames.contains(RUNS_STORE)) {
        const store = db.createObjectStore(RUNS_STORE, { keyPath: 'id' });
        store.createIndex('by-model', 'modelId');
        store.createIndex('by-created', 'createdAt');
      }
      // v2: version history
      if (!db.objectStoreNames.contains(HISTORY_STORE)) {
        const store = db.createObjectStore(HISTORY_STORE, { keyPath: 'id' });
        store.createIndex('by-model-time', ['modelId', 'savedAt']);
      }
      // v3: stage templates
      if (!db.objectStoreNames.contains(TEMPLATES_STORE)) {
        const store = db.createObjectStore(TEMPLATES_STORE, { keyPath: 'id' });
        store.createIndex('by-name', 'name');
        store.createIndex('by-updated', 'updatedAt');
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function txGet<T>(storeName: string, key: string): Promise<T | undefined> {
  return openDB().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, 'readonly');
        const store = tx.objectStore(storeName);
        const req = store.get(key);
        req.onsuccess = () => resolve(req.result as T | undefined);
        req.onerror = () => reject(req.error);
      })
  );
}

function txPut<T>(storeName: string, value: T): Promise<void> {
  return openDB().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, 'readwrite');
        const store = tx.objectStore(storeName);
        const req = store.put(value);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      })
  );
}

function txDelete(storeName: string, key: string): Promise<void> {
  return openDB().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, 'readwrite');
        const store = tx.objectStore(storeName);
        const req = store.delete(key);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      })
  );
}

function txGetAll<T>(storeName: string): Promise<T[]> {
  return openDB().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, 'readonly');
        const store = tx.objectStore(storeName);
        const req = store.getAll();
        req.onsuccess = () => resolve(req.result as T[]);
        req.onerror = () => reject(req.error);
      })
  );
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export async function saveModel(model: ProcessFlowModel): Promise<void> {
  const entry: ModelEntry = {
    id: model.id,
    name: model.name,
    model,
    createdAt: model.metadata.createdAt,
    updatedAt: Date.now(),
    version: model.metadata.version,
  };
  await txPut(MODELS_STORE, entry);
}

export async function loadModel(id: string): Promise<ProcessFlowModel | null> {
  const entry = await txGet<ModelEntry>(MODELS_STORE, id);
  return entry?.model ?? null;
}

export async function listModels(): Promise<
  { id: string; name: string; updatedAt: number; version: number }[]
> {
  const entries = await txGetAll<ModelEntry>(MODELS_STORE);
  return entries
    .map((e) => ({
      id: e.id,
      name: e.name,
      updatedAt: e.updatedAt,
      version: e.version,
    }))
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function deleteModel(id: string): Promise<void> {
  await txDelete(MODELS_STORE, id);
}

export async function saveSimulationRun(
  modelId: string,
  name: string,
  metrics: Record<string, unknown>,
  snapshotCount: number
): Promise<string> {
  const id = crypto.randomUUID();
  const entry: SimulationRunEntry = {
    id,
    modelId,
    name,
    metrics,
    snapshotCount,
    createdAt: Date.now(),
  };
  await txPut(RUNS_STORE, entry);
  return id;
}

export async function listSimulationRuns(
  modelId: string
): Promise<SimulationRunEntry[]> {
  const all = await txGetAll<SimulationRunEntry>(RUNS_STORE);
  return all
    .filter((r) => r.modelId === modelId)
    .sort((a, b) => b.createdAt - a.createdAt);
}

// ---------------------------------------------------------------------------
// Server-Side Model Operations
// ---------------------------------------------------------------------------

export interface ServerModelSummary {
  id: string;
  name: string;
  description: string;
  created_at: number;
  updated_at: number;
  version: number;
}

/** List models from the server (SQLite) */
export async function listServerModels(): Promise<ServerModelSummary[]> {
  try {
    const res = await fetch('/api/models');
    if (!res.ok) return [];
    const data = await res.json();
    return data.models ?? [];
  } catch {
    return [];
  }
}

/** Load a model from the server into IndexedDB and return it */
export async function loadModelFromServer(id: string): Promise<ProcessFlowModel | null> {
  try {
    const res = await fetch(`/api/models/${id}`);
    if (!res.ok) return null;
    const data = await res.json();
    const model = data.model as ProcessFlowModel;
    // Also cache in IndexedDB
    await saveModel(model);
    return model;
  } catch {
    return null;
  }
}

/** Delete a model from the server */
export async function deleteServerModel(id: string): Promise<boolean> {
  try {
    const res = await fetch(`/api/models/${id}`, { method: 'DELETE' });
    return res.ok;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Server-Side Simulation Run Operations
// ---------------------------------------------------------------------------

export interface ServerRunSummary {
  id: string;
  model_id: string;
  name: string;
  snapshot_count: number;
  duration_ms: number;
  created_at: number;
}

interface ServerRunDetail extends ServerRunSummary {
  config: Record<string, unknown>;
  metrics: Record<string, unknown>;
  snapshots: unknown[];
}

/** Save a simulation run to the server */
export async function saveSimulationRunToServer(data: {
  modelId: string;
  name: string;
  config?: unknown;
  metrics?: unknown;
  snapshots?: unknown[];
  durationMs?: number;
}): Promise<boolean> {
  try {
    const res = await fetch('/api/simulations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model_id: data.modelId,
        name: data.name,
        config: data.config,
        metrics: data.metrics,
        snapshots: data.snapshots,
        duration_ms: data.durationMs,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/** List simulation runs from the server */
export async function listServerSimulationRuns(modelId?: string): Promise<ServerRunSummary[]> {
  try {
    const query = modelId ? `?model_id=${modelId}` : '';
    const res = await fetch(`/api/simulations${query}`);
    if (!res.ok) return [];
    const data = await res.json();
    return data.runs ?? [];
  } catch {
    return [];
  }
}

/** Load full simulation run data from server */
export async function loadServerSimulationRun(id: string): Promise<ServerRunDetail | null> {
  try {
    const res = await fetch(`/api/simulations/${id}`);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// JSON Export / Import
// ---------------------------------------------------------------------------

/** Export model as downloadable JSON file */
export function exportModelAsJSON(model: ProcessFlowModel): void {
  const json = JSON.stringify(model, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);

  const a = document.createElement('a');
  a.href = url;
  a.download = `${sanitizeFilename(model.name)}.synamo.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/** Import model from JSON file */
export function importModelFromJSON(
  file: File
): Promise<ProcessFlowModel> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const model = JSON.parse(reader.result as string) as ProcessFlowModel;
        // Basic validation
        if (!model.id || !model.name || !model.nodes || !model.flows) {
          reject(new Error('Ungültiges Synamo-Modell: Pflichtfelder fehlen.'));
          return;
        }
        // Assign new ID to avoid overwriting existing models
        model.id = crypto.randomUUID();
        model.metadata = {
          ...model.metadata,
          createdAt: Date.now(),
          updatedAt: Date.now(),
          version: 1,
        };
        resolve(model);
      } catch (err) {
        reject(new Error('Datei konnte nicht gelesen werden. Ist es eine gültige JSON-Datei?'));
      }
    };
    reader.onerror = () => reject(new Error('Fehler beim Lesen der Datei.'));
    reader.readAsText(file);
  });
}

function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9äöüÄÖÜß _-]/g, '').replace(/\s+/g, '_');
}

// ---------------------------------------------------------------------------
// Version History (EXP-004)
// ---------------------------------------------------------------------------

interface HistoryEntry {
  id: string;
  modelId: string;
  name: string;
  model: ProcessFlowModel;
  savedAt: number;
}

/**
 * Save a version snapshot for history.
 * Keeps only the last MAX_HISTORY entries per model.
 */
export async function saveVersionSnapshot(model: ProcessFlowModel): Promise<void> {
  try {
    const db = await openDB();
    const tx = db.transaction(HISTORY_STORE, 'readwrite');
    const store = tx.objectStore(HISTORY_STORE);

    const entry: HistoryEntry = {
      id: `${model.id}-${Date.now()}`,
      modelId: model.id,
      name: model.name,
      model: structuredClone(model),
      savedAt: Date.now(),
    };
    store.put(entry);

    // Prune old entries for this model
    const idx = store.index('by-model-time');
    const range = IDBKeyRange.bound([model.id, 0], [model.id, Infinity]);
    const req = idx.getAll(range);
    req.onsuccess = () => {
      const entries = req.result as HistoryEntry[];
      if (entries.length > MAX_HISTORY) {
        const toDelete = entries
          .sort((a, b) => a.savedAt - b.savedAt)
          .slice(0, entries.length - MAX_HISTORY);
        for (const old of toDelete) {
          store.delete(old.id);
        }
      }
    };
  } catch {
    // Silent fail – history is non-critical
  }
}

/**
 * Get version history for a model (newest first).
 */
export async function getVersionHistory(
  modelId: string
): Promise<{ id: string; name: string; savedAt: number }[]> {
  try {
    const all = await txGetAll<HistoryEntry>(HISTORY_STORE);
    return all
      .filter((h) => h.modelId === modelId)
      .sort((a, b) => b.savedAt - a.savedAt)
      .slice(0, MAX_HISTORY)
      .map((h) => ({ id: h.id, name: h.name, savedAt: h.savedAt }));
  } catch {
    return [];
  }
}

/**
 * Restore a specific version snapshot.
 */
export async function restoreVersion(historyId: string): Promise<ProcessFlowModel | null> {
  try {
    const entry = await txGet<HistoryEntry>(HISTORY_STORE, historyId);
    return entry?.model ?? null;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Stage Template Library (ED-070–073)
// ---------------------------------------------------------------------------

export interface StageTemplate {
  id: string;
  name: string;
  tags: string[];
  node: import('$lib/types').FrontendNodeConfig;
  createdAt: number;
  updatedAt: number;
  isBuiltIn?: boolean;
}

/** Save a node as a reusable template */
export async function saveTemplate(template: StageTemplate): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(TEMPLATES_STORE, 'readwrite');
    const store = tx.objectStore(TEMPLATES_STORE);
    const req = store.put(template);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

/** List all templates sorted by name */
export async function listTemplates(): Promise<StageTemplate[]> {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(TEMPLATES_STORE, 'readonly');
      const store = tx.objectStore(TEMPLATES_STORE);
      const req = store.getAll();
      req.onsuccess = () => {
        const items = (req.result as StageTemplate[]).sort((a, b) => a.name.localeCompare(b.name));
        resolve(items);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

/** Delete a template */
export async function deleteTemplate(id: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(TEMPLATES_STORE, 'readwrite');
    const store = tx.objectStore(TEMPLATES_STORE);
    const req = store.delete(id);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

/** Seed built-in example templates if they don't exist yet */
export async function seedBuiltInTemplates(): Promise<void> {
  const existing = await listTemplates();
  const existingIds = new Set(existing.map(t => t.id));

  const builtIns: StageTemplate[] = [
    {
      id: 'tpl-quality-rework',
      name: 'Qualitätsprüfung mit Rework',
      tags: ['Qualität', 'Rework', 'Prüfung'],
      isBuiltIn: true,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      node: {
        id: '', name: 'Qualitätsprüfung', type: 'atomic',
        leanCategory: 'necessary-nva',
        processingDistribution: { type: 'normal', mean: 2, stdDev: 0.5 },
        reworkRate: 15,
        processor: { resourceIds: [], wipLimit: 3 },
        inputQueue: { strategy: 'FIFO', capacity: 20 },
      }
    },
    {
      id: 'tpl-assembly-dual',
      name: 'Montage-Station (Dual-Resource)',
      tags: ['Montage', 'Produktion'],
      isBuiltIn: true,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      node: {
        id: '', name: 'Montage', type: 'atomic',
        leanCategory: 'value-add',
        processingDistribution: { type: 'triangular', min: 3, mode: 5, max: 8 },
        processor: { resourceIds: [], wipLimit: 2 },
        inputQueue: { strategy: 'FIFO', capacity: 30 },
      }
    },
    {
      id: 'tpl-batch-production',
      name: 'Batch-Produktionsschritt',
      tags: ['Batch', 'Produktion'],
      isBuiltIn: true,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      node: {
        id: '', name: 'Batch-Verarbeitung', type: 'atomic',
        leanCategory: 'value-add',
        processingDistribution: { type: 'constant', value: 4 },
        processor: { resourceIds: [], wipLimit: 10, batchProcessing: { minBatchSize: 5, maxWaitTime: 14400 } },
        inputQueue: { strategy: 'FIFO', capacity: 50 },
      }
    },
    {
      id: 'tpl-kanban-station',
      name: 'Kanban-Station (WIP-limitiert)',
      tags: ['Kanban', 'Lean', 'WIP-Limit'],
      isBuiltIn: true,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      node: {
        id: '', name: 'Kanban-Station', type: 'atomic',
        leanCategory: 'value-add',
        processingDistribution: { type: 'normal', mean: 4, stdDev: 1 },
        processor: { resourceIds: [], wipLimit: 3 },
        inputQueue: { strategy: 'FIFO', capacity: 6 },
      }
    },
    {
      id: 'tpl-express-priority',
      name: 'Express-Station (Priorität)',
      tags: ['Express', 'Priorität', 'HPF'],
      isBuiltIn: true,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      node: {
        id: '', name: 'Express-Bearbeitung', type: 'atomic',
        leanCategory: 'value-add',
        processingDistribution: { type: 'normal', mean: 2, stdDev: 0.3 },
        processor: { resourceIds: [], wipLimit: 2 },
        inputQueue: { strategy: 'HPF', capacity: 10 },
      }
    },
    {
      id: 'tpl-setup-station',
      name: 'Rüst-Station (Setup + Verarbeitung)',
      tags: ['Rüsten', 'Setup', 'Maschine'],
      isBuiltIn: true,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      node: {
        id: '', name: 'Rüst-Station', type: 'atomic',
        leanCategory: 'necessary-nva',
        description: 'Station mit Rüstzeit – Batch-Modus empfohlen um Rüstaufwand zu minimieren',
        processingDistribution: { type: 'triangular', min: 2, mode: 3, max: 6 },
        processor: { resourceIds: [], wipLimit: 1, batchProcessing: { minBatchSize: 3, maxWaitTime: 10800 } },
        inputQueue: { strategy: 'SJF', capacity: 25 },
      }
    },
    {
      id: 'tpl-manual-inspection',
      name: 'Manuelle Sichtprüfung',
      tags: ['Prüfung', 'Manuell', 'Qualität'],
      isBuiltIn: true,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      node: {
        id: '', name: 'Sichtprüfung', type: 'atomic',
        leanCategory: 'necessary-nva',
        processingDistribution: { type: 'uniform', min: 0.5, max: 2 },
        processor: { resourceIds: [], wipLimit: 1 },
        inputQueue: { strategy: 'FIFO', capacity: 15 },
      }
    },
    {
      id: 'tpl-automated-machine',
      name: 'Automatisierte Maschine',
      tags: ['Maschine', 'Automatisiert', 'Produktion'],
      isBuiltIn: true,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      node: {
        id: '', name: 'CNC-Bearbeitung', type: 'atomic',
        leanCategory: 'value-add',
        processingDistribution: { type: 'constant', value: 3 },
        processor: { resourceIds: [], wipLimit: 1 },
        inputQueue: { strategy: 'FIFO', capacity: 20 },
      }
    },
  ];

  // Only seed templates that don't already exist
  for (const tpl of builtIns) {
    if (!existingIds.has(tpl.id)) {
      await saveTemplate(tpl);
    }
  }
}

// ---------------------------------------------------------------------------
// Auto-Save Helper
// ---------------------------------------------------------------------------

let autoSaveTimer: ReturnType<typeof setTimeout> | null = null;
let autoSaveStatus: 'idle' | 'saving' | 'saved' | 'error' = 'idle';
let lastVersionSnapshot = 0;
let lastServerPush = 0;
const AUTO_SAVE_DELAY = 500; // ms after last change
const VERSION_SNAPSHOT_INTERVAL = 60_000; // At most one snapshot per 60s
const SERVER_PUSH_INTERVAL = 5_000; // Push to server at most every 5s

export type SaveStatus = typeof autoSaveStatus;

export function scheduleAutoSave(
  model: ProcessFlowModel,
  onStatusChange?: (status: SaveStatus) => void
): void {
  if (autoSaveTimer) clearTimeout(autoSaveTimer);

  autoSaveTimer = setTimeout(async () => {
    autoSaveStatus = 'saving';
    onStatusChange?.('saving');
    try {
      // 1. Save to IndexedDB (always, instant)
      await saveModel(model);

      // 2. EXP-004: Save version snapshot (throttled, non-blocking)
      const now = Date.now();
      if (now - lastVersionSnapshot >= VERSION_SNAPSHOT_INTERVAL) {
        lastVersionSnapshot = now;
        saveVersionSnapshot(model).catch(() => {});
      }

      // 3. Push to server (throttled, non-blocking)
      if (now - lastServerPush >= SERVER_PUSH_INTERVAL) {
        lastServerPush = now;
        pushToServer(model).catch(() => {});
      }

      autoSaveStatus = 'saved';
      onStatusChange?.('saved');
    } catch {
      autoSaveStatus = 'error';
      onStatusChange?.('error');
    }
  }, AUTO_SAVE_DELAY);
}

/** Non-blocking push to server API */
async function pushToServer(model: ProcessFlowModel): Promise<void> {
  try {
    const res = await fetch(`/api/models/${model.id}`, { method: 'HEAD' });
    if (res.ok) {
      // Update existing
      await fetch(`/api/models/${model.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: model.name, description: model.description, model }),
      });
    } else {
      // Create new
      await fetch('/api/models', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: model.id, name: model.name, description: model.description, model }),
      });
    }
  } catch {
    // Server unreachable – offline mode, will sync later
  }
}

export function cancelAutoSave(): void {
  if (autoSaveTimer) {
    clearTimeout(autoSaveTimer);
    autoSaveTimer = null;
  }
}
