// ============================================================================
// API Client – Frontend ↔ Backend Communication
// ============================================================================
// Typed fetch wrapper for all /api/* routes.
// Used by stores and sync service.
// ============================================================================

import type { ProcessFlowModel } from '$lib/types';

const BASE = '/api';

// ---------------------------------------------------------------------------
// Generic helpers
// ---------------------------------------------------------------------------

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
	const res = await fetch(`${BASE}${path}`, {
		headers: { 'Content-Type': 'application/json', ...init?.headers },
		...init,
	});

	if (!res.ok) {
		const body = await res.json().catch(() => ({ message: res.statusText }));
		throw new ApiError(res.status, body?.message ?? res.statusText);
	}

	return res.json();
}

export class ApiError extends Error {
	constructor(
		public status: number,
		message: string
	) {
		super(message);
		this.name = 'ApiError';
	}
}

// ---------------------------------------------------------------------------
// Models
// ---------------------------------------------------------------------------

export interface ModelSummary {
	id: string;
	name: string;
	description: string;
	created_at: number;
	updated_at: number;
	version: number;
}

interface ModelDetail extends ModelSummary {
	model: ProcessFlowModel;
}

/** List all models (summaries only) */
export async function listModels(): Promise<ModelSummary[]> {
	const data = await apiFetch<{ models: ModelSummary[] }>('/models');
	return data.models;
}

/** Get a single model with full data */
export async function getModel(id: string): Promise<ModelDetail> {
	return apiFetch<ModelDetail>(`/models/${id}`);
}

/** Create a new model on the server */
export async function createModel(
	model: ProcessFlowModel,
	description?: string
): Promise<ModelSummary> {
	return apiFetch<ModelSummary>('/models', {
		method: 'POST',
		body: JSON.stringify({
			id: model.id,
			name: model.name,
			description,
			model,
		}),
	});
}

/** Update an existing model */
export async function updateModel(
	id: string,
	data: { name?: string; description?: string; model?: ProcessFlowModel }
): Promise<ModelSummary> {
	return apiFetch<ModelSummary>(`/models/${id}`, {
		method: 'PUT',
		body: JSON.stringify(data),
	});
}

/** Delete a model and its runs */
export async function deleteModel(id: string): Promise<void> {
	await apiFetch(`/models/${id}`, { method: 'DELETE' });
}

/** Batch upsert models (sync from IndexedDB → Server) */
export async function syncModels(
	models: { id: string; name: string; description?: string; model: unknown; version?: number }[]
): Promise<{ synced: number }> {
	return apiFetch<{ synced: number }>('/models', {
		method: 'PUT',
		body: JSON.stringify({ models }),
	});
}

// ---------------------------------------------------------------------------
// Simulation Runs
// ---------------------------------------------------------------------------

export interface SimRunSummary {
	id: string;
	model_id: string;
	name: string;
	snapshot_count: number;
	duration_ms: number;
	created_at: number;
}

export interface SimRunDetail extends SimRunSummary {
	config: Record<string, unknown>;
	metrics: Record<string, unknown>;
	snapshots: unknown[];
}

/** List simulation runs (optionally filtered by model) */
export async function listSimulationRuns(modelId?: string): Promise<SimRunSummary[]> {
	const query = modelId ? `?model_id=${modelId}` : '';
	const data = await apiFetch<{ runs: SimRunSummary[] }>(`/simulations${query}`);
	return data.runs;
}

/** Get a single run with full data (metrics + snapshots) */
export async function getSimulationRun(id: string): Promise<SimRunDetail> {
	return apiFetch<SimRunDetail>(`/simulations/${id}`);
}

/** Save a completed simulation run */
export async function saveSimulationRun(data: {
	modelId: string;
	name: string;
	config?: unknown;
	metrics?: unknown;
	snapshots?: unknown[];
	durationMs?: number;
}): Promise<SimRunSummary> {
	return apiFetch<SimRunSummary>('/simulations', {
		method: 'POST',
		body: JSON.stringify({
			model_id: data.modelId,
			name: data.name,
			config: data.config,
			metrics: data.metrics,
			snapshots: data.snapshots,
			duration_ms: data.durationMs,
		}),
	});
}

/** Delete a simulation run */
export async function deleteSimulationRun(id: string): Promise<void> {
	await apiFetch(`/simulations/${id}`, { method: 'DELETE' });
}

// ---------------------------------------------------------------------------
// Health / Stats
// ---------------------------------------------------------------------------

/** Check if the backend API is reachable */
export async function isServerAvailable(): Promise<boolean> {
	try {
		await fetch(`${BASE}/models`, { method: 'HEAD' });
		return true;
	} catch {
		return false;
	}
}
