// ============================================================================
// GET  /api/simulations         → List runs (optional ?model_id= filter)
// POST /api/simulations         → Save a completed simulation run
// ============================================================================

import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import * as db from '$lib/server/db';

/** List simulation runs — optionally filtered by model_id */
export const GET: RequestHandler = async ({ url }) => {
	const modelId = url.searchParams.get('model_id');
	const limit = parseInt(url.searchParams.get('limit') ?? '50', 10);

	const runs = modelId
		? db.getRunsForModel(modelId)
		: db.getAllRuns(limit);

	return json({ runs });
};

/** Save a completed simulation run */
export const POST: RequestHandler = async ({ request }) => {
	const body = await request.json();

	if (!body.model_id || !body.name) {
		throw error(400, 'Felder "model_id" und "name" sind erforderlich.');
	}

	// Verify the model exists (soft check - run save may still fail on FK)
	if (!db.modelExists(body.model_id)) {
		// Model not yet synced to server — return 404 so client can push model first
		throw error(404, `Modell "${body.model_id}" nicht gefunden. Bitte zuerst das Modell synchronisieren.`);
	}

	const id = body.id ?? crypto.randomUUID();

	const row = db.createRun({
		id,
		modelId: body.model_id,
		name: body.name,
		config: body.config,
		metrics: body.metrics,
		snapshots: body.snapshots,
		durationMs: body.duration_ms,
	});

	return json(
		{
			id: row.id,
			model_id: row.model_id,
			name: row.name,
			snapshot_count: row.snapshot_count,
			duration_ms: row.duration_ms,
			created_at: row.created_at,
		},
		{ status: 201 }
	);
};
