// ============================================================================
// Tests: Sync Service
// ============================================================================
// Tests bidirectional sync between IndexedDB (client) and SQLite (server).
// Mocks both the API client and the IDB persistence layer.
// ============================================================================

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// ---------------------------------------------------------------------------
// Mock dependencies BEFORE importing sync-service
// ---------------------------------------------------------------------------

// Mock api-client
vi.mock('$services/api-client', () => ({
	updateModel: vi.fn(),
	createModel: vi.fn(),
	getModel: vi.fn(),
	listModels: vi.fn(),
	syncModels: vi.fn(),
	listSimulationRuns: vi.fn(),
	getSimulationRun: vi.fn(),
	saveSimulationRun: vi.fn(),
	isServerAvailable: vi.fn(),
	ApiError: class ApiError extends Error {
		constructor(public status: number, message: string) {
			super(message);
			this.name = 'ApiError';
		}
	},
}));

// Mock persistence/model-store
vi.mock('$lib/persistence/model-store', () => ({
	saveModel: vi.fn(() => Promise.resolve()),
	loadModel: vi.fn(() => Promise.resolve(null)),
	listModels: vi.fn(() => Promise.resolve([])),
	saveSimulationRun: vi.fn(() => Promise.resolve('local-run-1')),
	listSimulationRuns: vi.fn(() => Promise.resolve([])),
}));

import * as api from '$services/api-client';
import * as idb from '$lib/persistence/model-store';
import {
	pushModel,
	pullModel,
	pullAllModels,
	pushAllModels,
	saveSimulationRun,
	loadSimulationRuns,
	loadSimulationRun,
	syncAll,
	startAutoSync,
	stopAutoSync,
	triggerSync,
	getSyncStatus,
	onSyncStatusChange,
} from '$lib/services/sync-service';
import type { ProcessFlowModel } from '$lib/types';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeModel(id = 'model-1', name = 'Test'): ProcessFlowModel {
	return {
		id,
		name,
		simulationConfig: {} as any,
		nodes: [],
		flows: [],
		resources: [],
		entities: [],
		lanes: [],
		metadata: {} as any,
	};
}

// Typed mocks
const apiMock = api as unknown as {
	updateModel: ReturnType<typeof vi.fn>;
	createModel: ReturnType<typeof vi.fn>;
	getModel: ReturnType<typeof vi.fn>;
	listModels: ReturnType<typeof vi.fn>;
	syncModels: ReturnType<typeof vi.fn>;
	listSimulationRuns: ReturnType<typeof vi.fn>;
	getSimulationRun: ReturnType<typeof vi.fn>;
	saveSimulationRun: ReturnType<typeof vi.fn>;
	isServerAvailable: ReturnType<typeof vi.fn>;
	ApiError: typeof api.ApiError;
};

const idbMock = idb as unknown as {
	saveModel: ReturnType<typeof vi.fn>;
	loadModel: ReturnType<typeof vi.fn>;
	listModels: ReturnType<typeof vi.fn>;
	saveSimulationRun: ReturnType<typeof vi.fn>;
	listSimulationRuns: ReturnType<typeof vi.fn>;
};

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('Sync Service', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.useFakeTimers();
	});

	afterEach(() => {
		stopAutoSync();
		vi.useRealTimers();
	});

	// ─── pushModel ───────────────────────────────────────────────

	describe('pushModel', () => {
		it('updates model on server (PUT first)', async () => {
			apiMock.updateModel.mockResolvedValueOnce({ id: 'model-1' });
			const model = makeModel();

			const result = await pushModel(model);

			expect(result).toBe(true);
			expect(apiMock.updateModel).toHaveBeenCalledWith('model-1', {
				name: 'Test',
				model,
			});
		});

		it('creates model if update returns 404', async () => {
			apiMock.updateModel.mockRejectedValueOnce(new api.ApiError(404, 'Not found'));
			apiMock.createModel.mockResolvedValueOnce({ id: 'model-1' });
			const model = makeModel();

			const result = await pushModel(model);

			expect(result).toBe(true);
			expect(apiMock.createModel).toHaveBeenCalledWith(model);
		});

		it('returns false on network error', async () => {
			apiMock.updateModel.mockRejectedValueOnce(new Error('Network error'));
			const model = makeModel();

			const result = await pushModel(model);

			expect(result).toBe(false);
		});

		it('propagates non-404 API errors as failure', async () => {
			apiMock.updateModel.mockRejectedValueOnce(new api.ApiError(500, 'Server error'));
			const model = makeModel();

			const result = await pushModel(model);

			expect(result).toBe(false);
			expect(apiMock.createModel).not.toHaveBeenCalled(); // should not create
		});
	});

	// ─── pullModel ───────────────────────────────────────────────

	describe('pullModel', () => {
		it('fetches from server and saves to IDB', async () => {
			const model = makeModel();
			apiMock.getModel.mockResolvedValueOnce({ id: 'model-1', model });

			const result = await pullModel('model-1');

			expect(result).toBe(model);
			expect(idbMock.saveModel).toHaveBeenCalledWith(model);
		});

		it('returns null on error', async () => {
			apiMock.getModel.mockRejectedValueOnce(new Error('Offline'));

			const result = await pullModel('model-1');

			expect(result).toBeNull();
		});
	});

	// ─── pullAllModels ───────────────────────────────────────────

	describe('pullAllModels', () => {
		it('pulls each server model into IDB', async () => {
			const model1 = makeModel('m1', 'Model 1');
			const model2 = makeModel('m2', 'Model 2');

			apiMock.listModels.mockResolvedValueOnce([
				{ id: 'm1', name: 'Model 1' },
				{ id: 'm2', name: 'Model 2' },
			]);
			apiMock.getModel
				.mockResolvedValueOnce({ id: 'm1', model: model1 })
				.mockResolvedValueOnce({ id: 'm2', model: model2 });

			const result = await pullAllModels();

			expect(result.pulled).toBe(2);
			expect(result.failed).toBe(0);
			expect(idbMock.saveModel).toHaveBeenCalledTimes(2);
		});

		it('counts failures when individual pulls fail', async () => {
			apiMock.listModels.mockResolvedValueOnce([
				{ id: 'm1' },
				{ id: 'm2' },
			]);
			apiMock.getModel
				.mockResolvedValueOnce({ id: 'm1', model: makeModel('m1') })
				.mockRejectedValueOnce(new Error('fail'));

			const result = await pullAllModels();

			expect(result.pulled).toBe(1);
			expect(result.failed).toBe(1);
		});
	});

	// ─── pushAllModels ───────────────────────────────────────────

	describe('pushAllModels', () => {
		it('batch syncs all local models to server', async () => {
			idbMock.listModels.mockResolvedValueOnce([
				{ id: 'm1', name: 'Model 1' },
				{ id: 'm2', name: 'Model 2' },
			]);
			idbMock.loadModel
				.mockResolvedValueOnce(makeModel('m1', 'Model 1'))
				.mockResolvedValueOnce(makeModel('m2', 'Model 2'));
			apiMock.syncModels.mockResolvedValueOnce({ synced: 2 });

			const result = await pushAllModels();

			expect(result.pushed).toBe(2);
			expect(result.failed).toBe(0);
			expect(apiMock.syncModels).toHaveBeenCalledWith(expect.arrayContaining([
				expect.objectContaining({ id: 'm1' }),
				expect.objectContaining({ id: 'm2' }),
			]));
		});

		it('returns pushed=0 when no local models', async () => {
			idbMock.listModels.mockResolvedValueOnce([]);

			const result = await pushAllModels();

			expect(result.pushed).toBe(0);
			expect(apiMock.syncModels).not.toHaveBeenCalled();
		});
	});

	// ─── Simulation Run Sync ─────────────────────────────────────

	describe('saveSimulationRun', () => {
		it('saves to IndexedDB first (offline-first)', async () => {
			idbMock.saveSimulationRun.mockResolvedValueOnce('local-run-id');
			apiMock.saveSimulationRun.mockResolvedValueOnce({ id: 'server-run-id' });

			const id = await saveSimulationRun({
				modelId: 'm1',
				name: 'Baseline',
				metrics: { throughput: 5 },
				snapshotCount: 100,
			});

			expect(id).toBe('local-run-id');
			expect(idbMock.saveSimulationRun).toHaveBeenCalledWith('m1', 'Baseline', { throughput: 5 }, 100);
			expect(apiMock.saveSimulationRun).toHaveBeenCalled();
		});

		it('returns local ID even when server push fails', async () => {
			idbMock.saveSimulationRun.mockResolvedValueOnce('local-id');
			apiMock.saveSimulationRun.mockRejectedValueOnce(new Error('Offline'));

			const id = await saveSimulationRun({
				modelId: 'm1',
				name: 'Test',
				metrics: {},
				snapshotCount: 0,
			});

			expect(id).toBe('local-id'); // doesn't throw
		});
	});

	describe('loadSimulationRuns', () => {
		it('loads from server when available', async () => {
			const runs = [{ id: 'r1', name: 'Run 1' }];
			apiMock.listSimulationRuns.mockResolvedValueOnce(runs);

			const result = await loadSimulationRuns('m1');

			expect(result).toEqual(runs);
		});

		it('falls back to local runs when server unavailable', async () => {
			apiMock.listSimulationRuns.mockRejectedValueOnce(new Error('Offline'));
			idbMock.listSimulationRuns.mockResolvedValueOnce([
				{ id: 'local-1', modelId: 'm1', name: 'Local Run', snapshotCount: 50, createdAt: 1000 },
			]);

			const result = await loadSimulationRuns('m1');

			expect(result).toHaveLength(1);
			expect(result[0].id).toBe('local-1');
			expect(result[0].name).toBe('Local Run');
		});
	});

	describe('loadSimulationRun', () => {
		it('returns run detail from server', async () => {
			const detail = { id: 'r1', metrics: {}, snapshots: [] };
			apiMock.getSimulationRun.mockResolvedValueOnce(detail);

			const result = await loadSimulationRun('r1');

			expect(result).toEqual(detail);
		});

		it('returns null on error', async () => {
			apiMock.getSimulationRun.mockRejectedValueOnce(new Error('Not found'));

			const result = await loadSimulationRun('r1');

			expect(result).toBeNull();
		});
	});

	// ─── Sync Status ─────────────────────────────────────────────

	describe('sync status', () => {
		it('starts as idle', () => {
			expect(getSyncStatus()).toBe('idle');
		});

		it('sets status to offline when server unavailable', async () => {
			apiMock.isServerAvailable.mockResolvedValueOnce(false);

			await syncAll();

			expect(getSyncStatus()).toBe('offline');
		});

		it('sets status to synced after successful full sync', async () => {
			apiMock.isServerAvailable.mockResolvedValueOnce(true);
			apiMock.listModels.mockResolvedValueOnce([]);
			idbMock.listModels.mockResolvedValueOnce([]);

			await syncAll();

			expect(getSyncStatus()).toBe('synced');
		});

		it('sets status to error on sync failure', async () => {
			apiMock.isServerAvailable.mockResolvedValueOnce(true);
			apiMock.listModels.mockRejectedValueOnce(new Error('Server crash'));

			await syncAll();

			expect(getSyncStatus()).toBe('error');
		});

		it('notifies listeners on status change', async () => {
			const statuses: string[] = [];
			const unsub = onSyncStatusChange(s => statuses.push(s));

			apiMock.isServerAvailable.mockResolvedValueOnce(false);
			await syncAll();

			expect(statuses).toContain('offline');
			unsub(); // cleanup
		});

		it('unsubscribe stops notifications', async () => {
			const statuses: string[] = [];
			const unsub = onSyncStatusChange(s => statuses.push(s));
			unsub();

			apiMock.isServerAvailable.mockResolvedValueOnce(false);
			await syncAll();

			expect(statuses).toHaveLength(0);
		});
	});

	// ─── Auto-Sync ───────────────────────────────────────────────

	describe('auto-sync', () => {
		it('triggers initial sync and sets interval', async () => {
			apiMock.isServerAvailable.mockResolvedValue(false);

			startAutoSync(5000);

			// Initial sync fires immediately
			await vi.advanceTimersByTimeAsync(0);
			expect(apiMock.isServerAvailable).toHaveBeenCalledTimes(1);

			// Next tick after 5s
			await vi.advanceTimersByTimeAsync(5100);
			expect(apiMock.isServerAvailable).toHaveBeenCalledTimes(2);
		});

		it('stopAutoSync clears interval', async () => {
			apiMock.isServerAvailable.mockResolvedValue(false);

			startAutoSync(5000);
			await vi.advanceTimersByTimeAsync(0);
			stopAutoSync();

			const callCount = apiMock.isServerAvailable.mock.calls.length;
			await vi.advanceTimersByTimeAsync(10000);
			expect(apiMock.isServerAvailable.mock.calls.length).toBe(callCount);
		});

		it('triggerSync is equivalent to syncAll', async () => {
			apiMock.isServerAvailable.mockResolvedValueOnce(false);

			await triggerSync();

			expect(getSyncStatus()).toBe('offline');
		});
	});

	// ─── syncAll full cycle ──────────────────────────────────────

	describe('syncAll', () => {
		it('pulls then pushes when server available', async () => {
			apiMock.isServerAvailable.mockResolvedValueOnce(true);
			apiMock.listModels.mockResolvedValueOnce([]); // pull
			idbMock.listModels.mockResolvedValueOnce([]); // push

			await syncAll();

			expect(apiMock.listModels).toHaveBeenCalled(); // pull phase
			expect(idbMock.listModels).toHaveBeenCalled(); // push phase
			expect(getSyncStatus()).toBe('synced');
		});
	});
});
