// ============================================================================
// Server-Side SQLite Persistence Layer
// ============================================================================
// Uses better-sqlite3 for synchronous, ACID-compliant storage.
// This module runs ONLY on the server (SvelteKit server routes).
// ============================================================================

import Database from 'better-sqlite3';
import path from 'node:path';
import fs from 'node:fs';

// ---------------------------------------------------------------------------
// DB Initialization
// ---------------------------------------------------------------------------

const DB_PATH = process.env.SYNAMO_DB_PATH || path.resolve('data', 'synamo.db');

// Ensure data directory exists
const dbDir = path.dirname(DB_PATH);
if (!fs.existsSync(dbDir)) {
	fs.mkdirSync(dbDir, { recursive: true });
}

const db = new Database(DB_PATH, {
	// WAL mode for better concurrent read performance
	// verbose: console.log, // Uncomment for debugging
});

// Enable WAL mode and foreign keys
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// ---------------------------------------------------------------------------
// Schema Migrations
// ---------------------------------------------------------------------------

db.exec(`
	CREATE TABLE IF NOT EXISTS models (
		id            TEXT PRIMARY KEY,
		name          TEXT NOT NULL,
		description   TEXT DEFAULT '',
		model_json    TEXT NOT NULL,
		created_at    INTEGER NOT NULL,
		updated_at    INTEGER NOT NULL,
		version       INTEGER DEFAULT 1,
		sync_status   TEXT DEFAULT 'synced'
	);

	CREATE TABLE IF NOT EXISTS simulation_runs (
		id             TEXT PRIMARY KEY,
		model_id       TEXT NOT NULL,
		name           TEXT NOT NULL,
		config_json    TEXT DEFAULT '{}',
		metrics_json   TEXT DEFAULT '{}',
		snapshots_json TEXT DEFAULT '[]',
		snapshot_count INTEGER DEFAULT 0,
		duration_ms    INTEGER DEFAULT 0,
		created_at     INTEGER NOT NULL,
		FOREIGN KEY (model_id) REFERENCES models(id) ON DELETE CASCADE
	);

	CREATE INDEX IF NOT EXISTS idx_models_updated
		ON models(updated_at DESC);

	CREATE INDEX IF NOT EXISTS idx_runs_model
		ON simulation_runs(model_id, created_at DESC);
`);

// ---------------------------------------------------------------------------
// Type Definitions
// ---------------------------------------------------------------------------

export interface ModelRow {
	id: string;
	name: string;
	description: string;
	model_json: string;
	created_at: number;
	updated_at: number;
	version: number;
	sync_status: string;
}

export interface ModelSummary {
	id: string;
	name: string;
	description: string;
	created_at: number;
	updated_at: number;
	version: number;
}

export interface SimRunRow {
	id: string;
	model_id: string;
	name: string;
	config_json: string;
	metrics_json: string;
	snapshots_json: string;
	snapshot_count: number;
	duration_ms: number;
	created_at: number;
}

export interface SimRunSummary {
	id: string;
	model_id: string;
	name: string;
	snapshot_count: number;
	duration_ms: number;
	created_at: number;
}

// ---------------------------------------------------------------------------
// Models CRUD
// ---------------------------------------------------------------------------

const stmts = {
	// Models
	listModels: db.prepare(`
		SELECT id, name, description, created_at, updated_at, version
		FROM models
		ORDER BY updated_at DESC
	`),

	getModel: db.prepare(`
		SELECT * FROM models WHERE id = ?
	`),

	modelExists: db.prepare(`
		SELECT 1 FROM models WHERE id = ?
	`),

	insertModel: db.prepare(`
		INSERT INTO models (id, name, description, model_json, created_at, updated_at, version)
		VALUES (@id, @name, @description, @model_json, @created_at, @updated_at, @version)
	`),

	updateModel: db.prepare(`
		UPDATE models
		SET name = @name,
		    description = @description,
		    model_json = @model_json,
		    updated_at = @updated_at,
		    version = version + 1
		WHERE id = @id
	`),

	upsertModel: db.prepare(`
		INSERT INTO models (id, name, description, model_json, created_at, updated_at, version)
		VALUES (@id, @name, @description, @model_json, @created_at, @updated_at, @version)
		ON CONFLICT(id) DO UPDATE SET
		    name = excluded.name,
		    description = excluded.description,
		    model_json = excluded.model_json,
		    updated_at = excluded.updated_at,
		    version = excluded.version
	`),

	deleteModel: db.prepare(`
		DELETE FROM models WHERE id = ?
	`),

	// Simulation Runs
	listRuns: db.prepare(`
		SELECT id, model_id, name, snapshot_count, duration_ms, created_at
		FROM simulation_runs
		WHERE model_id = ?
		ORDER BY created_at DESC
	`),

	listAllRuns: db.prepare(`
		SELECT id, model_id, name, snapshot_count, duration_ms, created_at
		FROM simulation_runs
		ORDER BY created_at DESC
		LIMIT ?
	`),

	getRun: db.prepare(`
		SELECT * FROM simulation_runs WHERE id = ?
	`),

	insertRun: db.prepare(`
		INSERT INTO simulation_runs (id, model_id, name, config_json, metrics_json, snapshots_json, snapshot_count, duration_ms, created_at)
		VALUES (@id, @model_id, @name, @config_json, @metrics_json, @snapshots_json, @snapshot_count, @duration_ms, @created_at)
	`),

	deleteRun: db.prepare(`
		DELETE FROM simulation_runs WHERE id = ?
	`),

	deleteRunsForModel: db.prepare(`
		DELETE FROM simulation_runs WHERE model_id = ?
	`),
};

// ---------------------------------------------------------------------------
// Models API
// ---------------------------------------------------------------------------

export function getAllModels(): ModelSummary[] {
	return stmts.listModels.all() as ModelSummary[];
}

export function getModel(id: string): ModelRow | undefined {
	return stmts.getModel.get(id) as ModelRow | undefined;
}

export function modelExists(id: string): boolean {
	return stmts.modelExists.get(id) !== undefined;
}

export function createModel(data: {
	id: string;
	name: string;
	description?: string;
	model: unknown;
}): ModelRow {
	const now = Date.now();
	const params = {
		id: data.id,
		name: data.name,
		description: data.description ?? '',
		model_json: JSON.stringify(data.model),
		created_at: now,
		updated_at: now,
		version: 1,
	};
	stmts.insertModel.run(params);
	return stmts.getModel.get(data.id) as ModelRow;
}

export function updateModel(
	id: string,
	data: { name?: string; description?: string; model?: unknown }
): ModelRow | undefined {
	const existing = stmts.getModel.get(id) as ModelRow | undefined;
	if (!existing) return undefined;

	const params = {
		id,
		name: data.name ?? existing.name,
		description: data.description ?? existing.description,
		model_json: data.model ? JSON.stringify(data.model) : existing.model_json,
		updated_at: Date.now(),
	};
	stmts.updateModel.run(params);
	return stmts.getModel.get(id) as ModelRow;
}

export function upsertModel(data: {
	id: string;
	name: string;
	description?: string;
	model: unknown;
	version?: number;
}): void {
	const now = Date.now();
	stmts.upsertModel.run({
		id: data.id,
		name: data.name,
		description: data.description ?? '',
		model_json: JSON.stringify(data.model),
		created_at: now,
		updated_at: now,
		version: data.version ?? 1,
	});
}

export function deleteModel(id: string): boolean {
	const result = stmts.deleteModel.run(id);
	return result.changes > 0;
}

// ---------------------------------------------------------------------------
// Simulation Runs API
// ---------------------------------------------------------------------------

export function getRunsForModel(modelId: string): SimRunSummary[] {
	return stmts.listRuns.all(modelId) as SimRunSummary[];
}

export function getAllRuns(limit = 50): SimRunSummary[] {
	return stmts.listAllRuns.all(limit) as SimRunSummary[];
}

export function getRun(id: string): SimRunRow | undefined {
	return stmts.getRun.get(id) as SimRunRow | undefined;
}

export function createRun(data: {
	id: string;
	modelId: string;
	name: string;
	config?: unknown;
	metrics?: unknown;
	snapshots?: unknown[];
	durationMs?: number;
}): SimRunRow {
	const params = {
		id: data.id,
		model_id: data.modelId,
		name: data.name,
		config_json: JSON.stringify(data.config ?? {}),
		metrics_json: JSON.stringify(data.metrics ?? {}),
		snapshots_json: JSON.stringify(data.snapshots ?? []),
		snapshot_count: data.snapshots?.length ?? 0,
		duration_ms: data.durationMs ?? 0,
		created_at: Date.now(),
	};
	stmts.insertRun.run(params);
	return stmts.getRun.get(data.id) as SimRunRow;
}

export function deleteRun(id: string): boolean {
	const result = stmts.deleteRun.run(id);
	return result.changes > 0;
}

// ---------------------------------------------------------------------------
// Batch Sync (for IndexedDB → Server sync)
// ---------------------------------------------------------------------------

export const batchUpsertModels = db.transaction(
	(models: { id: string; name: string; description?: string; model: unknown; version?: number }[]) => {
		for (const m of models) {
			upsertModel(m);
		}
	}
);

// ---------------------------------------------------------------------------
// Stats
// ---------------------------------------------------------------------------

export function getStats(): { modelCount: number; runCount: number; dbSizeBytes: number } {
	const modelCount = (db.prepare('SELECT COUNT(*) as c FROM models').get() as { c: number }).c;
	const runCount = (db.prepare('SELECT COUNT(*) as c FROM simulation_runs').get() as { c: number }).c;

	let dbSizeBytes = 0;
	try {
		const stat = fs.statSync(DB_PATH);
		dbSizeBytes = stat.size;
	} catch { /* ignore */ }

	return { modelCount, runCount, dbSizeBytes };
}
