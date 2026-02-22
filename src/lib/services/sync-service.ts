// ============================================================================
// Sync Service – IndexedDB (Client) ↔ SQLite (Server)
// ============================================================================
// STATUS: Phase 2 (Cloud SaaS) – Not yet wired into UI components.
// All functions are tested and ready for integration when multi-user
// sync is enabled. See FRONTEND_REQUIREMENTS §2.1 Phase 2.
// ============================================================================

import * as api from '$services/api-client';
import {
	saveModel as saveToIDB,
	loadModel as loadFromIDB,
	listModels as listFromIDB,
	saveSimulationRun as saveRunToIDB,
	listSimulationRuns as listRunsFromIDB,
} from '$lib/persistence/model-store';
import type { ProcessFlowModel } from '$lib/types';

// ---------------------------------------------------------------------------
// Sync State
// ---------------------------------------------------------------------------

export type SyncStatus = 'idle' | 'syncing' | 'synced' | 'error' | 'offline';

let syncStatus: SyncStatus = 'idle';
let syncInterval: ReturnType<typeof setInterval> | null = null;
let listeners: ((status: SyncStatus) => void)[] = [];

export function onSyncStatusChange(fn: (status: SyncStatus) => void): () => void {
	listeners.push(fn);
	return () => { listeners = listeners.filter(l => l !== fn); };
}

function setStatus(s: SyncStatus) {
	syncStatus = s;
	listeners.forEach(fn => fn(s));
}

export function getSyncStatus(): SyncStatus {
	return syncStatus;
}

// ---------------------------------------------------------------------------
// Model Sync
// ---------------------------------------------------------------------------

/** Push a single model to the server (after local save) */
export async function pushModel(model: ProcessFlowModel): Promise<boolean> {
	try {
		// Try update first, then create
		try {
			await api.updateModel(model.id, {
				name: model.name,
				model,
			});
		} catch (err) {
			if (err instanceof api.ApiError && err.status === 404) {
				await api.createModel(model);
			} else {
				throw err;
			}
		}
		return true;
	} catch (err) {
		console.warn('[Sync] Failed to push model:', err);
		return false;
	}
}

/** Pull a single model from the server into IndexedDB */
export async function pullModel(id: string): Promise<ProcessFlowModel | null> {
	try {
		const detail = await api.getModel(id);
		// Save to IndexedDB
		await saveToIDB(detail.model);
		return detail.model;
	} catch {
		return null;
	}
}

/** Pull all models from server, merge with local */
export async function pullAllModels(): Promise<{
	pulled: number;
	local: number;
	conflicts: string[];
}> {
	const result = { pulled: 0, local: 0, conflicts: [] as string[] };

	try {
		const serverModels = await api.listModels();
		const localModels = await listFromIDB();

		const localMap = new Map(localModels.map(m => [m.id, m]));

		for (const serverEntry of serverModels) {
			const local = localMap.get(serverEntry.id);

			if (!local) {
				// Server has model we don't have locally → pull
				const full = await api.getModel(serverEntry.id);
				await saveToIDB(full.model);
				result.pulled++;
			} else if (serverEntry.updated_at > local.updatedAt) {
				// Server is newer → pull (last-write-wins)
				const full = await api.getModel(serverEntry.id);
				await saveToIDB(full.model);
				result.pulled++;
			} else if (serverEntry.updated_at < local.updatedAt) {
				// Local is newer → will be pushed in pushAllModels
				result.local++;
			}
			// else: same timestamp → already in sync
		}

		return result;
	} catch {
		return result;
	}
}

/** Push all local models to server */
export async function pushAllModels(): Promise<{ pushed: number; failed: number }> {
	const result = { pushed: 0, failed: 0 };

	try {
		const localModels = await listFromIDB();

		// Batch upsert for efficiency
		const modelsToSync: { id: string; name: string; model: unknown; version?: number }[] = [];

		for (const entry of localModels) {
			const model = await loadFromIDB(entry.id);
			if (model) {
				modelsToSync.push({
					id: model.id,
					name: model.name,
					model,
					version: model.metadata?.version,
				});
			}
		}

		if (modelsToSync.length > 0) {
			const { synced } = await api.syncModels(modelsToSync);
			result.pushed = synced;
		}
	} catch {
		result.failed++;
	}

	return result;
}

// ---------------------------------------------------------------------------
// Simulation Run Sync
// ---------------------------------------------------------------------------

/** Save a simulation run to both IndexedDB and server */
export async function saveSimulationRun(data: {
	modelId: string;
	name: string;
	config?: unknown;
	metrics: Record<string, unknown>;
	snapshots?: unknown[];
	snapshotCount: number;
	durationMs?: number;
}): Promise<string> {
	// 1. Save to IndexedDB first (offline-first)
	const localId = await saveRunToIDB(
		data.modelId,
		data.name,
		data.metrics,
		data.snapshotCount
	);

	// 2. Try to push to server (non-blocking)
	try {
		await api.saveSimulationRun({
			modelId: data.modelId,
			name: data.name,
			config: data.config,
			metrics: data.metrics,
			snapshots: data.snapshots,
			durationMs: data.durationMs,
		});
	} catch {
		console.warn('[Sync] Failed to push simulation run to server');
	}

	return localId;
}

/** Load simulation runs from server for a model */
export async function loadSimulationRuns(modelId: string): Promise<api.SimRunSummary[]> {
	try {
		return await api.listSimulationRuns(modelId);
	} catch {
		// Fallback to local runs
		const local = await listRunsFromIDB(modelId);
		return local.map(r => ({
			id: r.id,
			model_id: r.modelId,
			name: r.name,
			snapshot_count: r.snapshotCount,
			duration_ms: 0,
			created_at: r.createdAt,
		}));
	}
}

/** Load full simulation run data from server */
export async function loadSimulationRun(id: string): Promise<api.SimRunDetail | null> {
	try {
		return await api.getSimulationRun(id);
	} catch {
		return null;
	}
}

// ---------------------------------------------------------------------------
// Full Sync Cycle
// ---------------------------------------------------------------------------

/** Run a complete bidirectional sync cycle */
export async function syncAll(): Promise<void> {
	const online = await api.isServerAvailable();
	if (!online) {
		setStatus('offline');
		return;
	}

	setStatus('syncing');

	try {
		// 1. Pull new/updated models from server
		await pullAllModels();

		// 2. Push local models to server
		await pushAllModels();

		setStatus('synced');
	} catch (err) {
		console.error('[Sync] Full sync failed:', err);
		setStatus('error');
	}
}

// ---------------------------------------------------------------------------
// Auto-Sync (Background)
// ---------------------------------------------------------------------------

const DEFAULT_INTERVAL_MS = 30_000; // 30 seconds

/** Start periodic background sync */
export function startAutoSync(intervalMs = DEFAULT_INTERVAL_MS): void {
	stopAutoSync();

	// Initial sync
	syncAll();

	syncInterval = setInterval(() => {
		syncAll();
	}, intervalMs);
}

/** Stop background sync */
export function stopAutoSync(): void {
	if (syncInterval) {
		clearInterval(syncInterval);
		syncInterval = null;
	}
}

/** Manual trigger for immediate sync */
export async function triggerSync(): Promise<void> {
	return syncAll();
}
