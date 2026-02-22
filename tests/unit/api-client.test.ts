// ============================================================================
// Tests: API Client
// ============================================================================
// Tests the typed fetch wrapper for /api/* routes.
// Uses vi.fn() to mock global fetch.
// ============================================================================

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// ---------------------------------------------------------------------------
// Mock fetch globally
// ---------------------------------------------------------------------------

const mockFetch = vi.fn();
vi.stubGlobal('fetch', mockFetch);

import {
	listModels,
	getModel,
	createModel,
	updateModel,
	deleteModel,
	syncModels,
	listSimulationRuns,
	getSimulationRun,
	saveSimulationRun,
	deleteSimulationRun,
	isServerAvailable,
	ApiError,
} from '$lib/services/api-client';
import type { ProcessFlowModel } from '$lib/types';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function jsonResponse(data: unknown, status = 200) {
	return Promise.resolve({
		ok: status >= 200 && status < 300,
		status,
		statusText: status === 200 ? 'OK' : 'Error',
		json: () => Promise.resolve(data),
		headers: new Headers(),
	});
}

function errorResponse(status: number, body?: { message: string }) {
	return Promise.resolve({
		ok: false,
		status,
		statusText: 'Error',
		json: () => Promise.resolve(body ?? { message: 'Error' }),
		headers: new Headers(),
	});
}

function makeModel(): ProcessFlowModel {
	return {
		id: 'model-1',
		name: 'Test Model',
		simulationConfig: {} as any,
		nodes: [],
		flows: [],
		resources: [],
		entities: [],
		lanes: [],
		metadata: {} as any,
	};
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('API Client', () => {
	beforeEach(() => {
		mockFetch.mockReset();
	});

	// ─── ApiError ─────────────────────────────────────────────────

	describe('ApiError', () => {
		it('creates an error with status and message', () => {
			const err = new ApiError(404, 'Not found');
			expect(err).toBeInstanceOf(Error);
			expect(err.name).toBe('ApiError');
			expect(err.status).toBe(404);
			expect(err.message).toBe('Not found');
		});
	});

	// ─── Models CRUD ──────────────────────────────────────────────

	describe('listModels', () => {
		it('GET /api/models and returns model summaries', async () => {
			const models = [{ id: 'm1', name: 'Model 1', version: 1 }];
			mockFetch.mockReturnValueOnce(jsonResponse({ models }));

			const result = await listModels();

			expect(mockFetch).toHaveBeenCalledWith('/api/models', expect.objectContaining({
				headers: expect.objectContaining({ 'Content-Type': 'application/json' }),
			}));
			expect(result).toEqual(models);
		});

		it('throws ApiError on server error', async () => {
			mockFetch.mockReturnValueOnce(errorResponse(500, { message: 'Internal error' }));

			await expect(listModels()).rejects.toThrow(ApiError);
			await expect(listModels()).rejects.toThrow();
		});
	});

	describe('getModel', () => {
		it('GET /api/models/:id and returns full model', async () => {
			const detail = { id: 'm1', name: 'Model 1', model: makeModel() };
			mockFetch.mockReturnValueOnce(jsonResponse(detail));

			const result = await getModel('m1');

			expect(mockFetch).toHaveBeenCalledWith('/api/models/m1', expect.anything());
			expect(result.model.id).toBe('model-1');
		});

		it('throws ApiError on 404', async () => {
			mockFetch.mockReturnValueOnce(errorResponse(404, { message: 'Not found' }));

			await expect(getModel('non-existent')).rejects.toThrow(ApiError);
			try {
				await getModel('non-existent');
			} catch (e) {
				expect((e as ApiError).status).toBe(404);
			}
		});
	});

	describe('createModel', () => {
		it('POST /api/models with serialized model', async () => {
			const model = makeModel();
			const created = { id: 'model-1', name: 'Test Model', version: 1 };
			mockFetch.mockReturnValueOnce(jsonResponse(created));

			const result = await createModel(model, 'A description');

			expect(mockFetch).toHaveBeenCalledWith('/api/models', expect.objectContaining({
				method: 'POST',
				body: expect.any(String),
			}));

			const body = JSON.parse(mockFetch.mock.calls[0][1].body);
			expect(body.id).toBe('model-1');
			expect(body.name).toBe('Test Model');
			expect(body.description).toBe('A description');
			expect(body.model).toBeDefined();
			expect(result).toEqual(created);
		});
	});

	describe('updateModel', () => {
		it('PUT /api/models/:id with partial data', async () => {
			const updated = { id: 'm1', name: 'Updated', version: 2 };
			mockFetch.mockReturnValueOnce(jsonResponse(updated));

			const result = await updateModel('m1', { name: 'Updated' });

			expect(mockFetch).toHaveBeenCalledWith('/api/models/m1', expect.objectContaining({
				method: 'PUT',
			}));
			expect(result.name).toBe('Updated');
		});
	});

	describe('deleteModel', () => {
		it('DELETE /api/models/:id', async () => {
			mockFetch.mockReturnValueOnce(jsonResponse({}));

			await deleteModel('m1');

			expect(mockFetch).toHaveBeenCalledWith('/api/models/m1', expect.objectContaining({
				method: 'DELETE',
			}));
		});

		it('throws on 404', async () => {
			mockFetch.mockReturnValueOnce(errorResponse(404));
			await expect(deleteModel('fake')).rejects.toThrow(ApiError);
		});
	});

	describe('syncModels', () => {
		it('PUT /api/models with batch of models', async () => {
			mockFetch.mockReturnValueOnce(jsonResponse({ synced: 3 }));

			const result = await syncModels([
				{ id: 'm1', name: 'M1', model: {} },
				{ id: 'm2', name: 'M2', model: {} },
				{ id: 'm3', name: 'M3', model: {} },
			]);

			expect(result.synced).toBe(3);
			const body = JSON.parse(mockFetch.mock.calls[0][1].body);
			expect(body.models).toHaveLength(3);
		});
	});

	// ─── Simulation Runs ──────────────────────────────────────────

	describe('listSimulationRuns', () => {
		it('GET /api/simulations returns run list', async () => {
			const runs = [{ id: 'r1', name: 'Run 1' }];
			mockFetch.mockReturnValueOnce(jsonResponse({ runs }));

			const result = await listSimulationRuns();

			expect(mockFetch).toHaveBeenCalledWith('/api/simulations', expect.anything());
			expect(result).toEqual(runs);
		});

		it('appends model_id query when provided', async () => {
			mockFetch.mockReturnValueOnce(jsonResponse({ runs: [] }));

			await listSimulationRuns('model-1');

			expect(mockFetch).toHaveBeenCalledWith(
				'/api/simulations?model_id=model-1',
				expect.anything()
			);
		});
	});

	describe('getSimulationRun', () => {
		it('GET /api/simulations/:id returns full run', async () => {
			const detail = { id: 'r1', name: 'Run', snapshots: [{}], metrics: {} };
			mockFetch.mockReturnValueOnce(jsonResponse(detail));

			const result = await getSimulationRun('r1');

			expect(result.id).toBe('r1');
			expect(result.snapshots).toHaveLength(1);
		});
	});

	describe('saveSimulationRun', () => {
		it('POST /api/simulations with run data', async () => {
			const created = { id: 'r1', name: 'Baseline' };
			mockFetch.mockReturnValueOnce(jsonResponse(created));

			const result = await saveSimulationRun({
				modelId: 'model-1',
				name: 'Baseline',
				config: { steps: 100 },
				metrics: { throughput: 5.2 },
				snapshots: [{}, {}],
				durationMs: 1234,
			});

			const body = JSON.parse(mockFetch.mock.calls[0][1].body);
			expect(body.model_id).toBe('model-1');
			expect(body.name).toBe('Baseline');
			expect(body.duration_ms).toBe(1234);
			expect(result.id).toBe('r1');
		});
	});

	describe('deleteSimulationRun', () => {
		it('DELETE /api/simulations/:id', async () => {
			mockFetch.mockReturnValueOnce(jsonResponse({}));

			await deleteSimulationRun('r1');

			expect(mockFetch).toHaveBeenCalledWith('/api/simulations/r1', expect.objectContaining({
				method: 'DELETE',
			}));
		});
	});

	// ─── Health Check ─────────────────────────────────────────────

	describe('isServerAvailable', () => {
		it('returns true when HEAD /api/models succeeds', async () => {
			mockFetch.mockReturnValueOnce(Promise.resolve({ ok: true }));

			const available = await isServerAvailable();
			expect(available).toBe(true);
		});

		it('returns false when fetch throws (network error)', async () => {
			mockFetch.mockReturnValueOnce(Promise.reject(new Error('Network error')));

			const available = await isServerAvailable();
			expect(available).toBe(false);
		});

		it('uses HEAD method for efficiency', async () => {
			mockFetch.mockReturnValueOnce(Promise.resolve({ ok: true }));

			await isServerAvailable();

			expect(mockFetch).toHaveBeenCalledWith('/api/models', { method: 'HEAD' });
		});
	});

	// ─── Error handling edge cases ────────────────────────────────

	describe('error handling', () => {
		it('uses statusText as fallback when json parsing fails', async () => {
			mockFetch.mockReturnValueOnce(Promise.resolve({
				ok: false,
				status: 502,
				statusText: 'Bad Gateway',
				json: () => Promise.reject(new Error('not json')),
			}));

			try {
				await listModels();
				expect.unreachable('Should have thrown');
			} catch (e) {
				expect(e).toBeInstanceOf(ApiError);
				expect((e as ApiError).status).toBe(502);
				expect((e as ApiError).message).toBe('Bad Gateway');
			}
		});

		it('sends Content-Type: application/json on all requests', async () => {
			mockFetch.mockReturnValueOnce(jsonResponse({ models: [] }));

			await listModels();

			const headers = mockFetch.mock.calls[0][1].headers;
			expect(headers['Content-Type']).toBe('application/json');
		});
	});
});
