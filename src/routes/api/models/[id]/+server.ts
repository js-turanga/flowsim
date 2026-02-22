// ============================================================================
// GET    /api/models/:id  → Get full model (incl. model_json)
// PUT    /api/models/:id  → Update model
// DELETE /api/models/:id  → Delete model (+ cascade runs)
// ============================================================================

import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import * as db from '$lib/server/db';

/** Check if model exists (HEAD — used by auto-save push) */
export const HEAD: RequestHandler = async ({ params }) => {
	const exists = db.modelExists(params.id);
	if (!exists) throw error(404, 'Modell nicht gefunden.');
	return new Response(null, { status: 200 });
};

/** Get a single model with full JSON payload */
export const GET: RequestHandler = async ({ params }) => {
	const row = db.getModel(params.id);
	if (!row) throw error(404, 'Modell nicht gefunden.');

	return json({
		id: row.id,
		name: row.name,
		description: row.description,
		model: JSON.parse(row.model_json),
		created_at: row.created_at,
		updated_at: row.updated_at,
		version: row.version,
	});
};

/** Update an existing model */
export const PUT: RequestHandler = async ({ params, request }) => {
	const body = await request.json();

	const updated = db.updateModel(params.id, {
		name: body.name,
		description: body.description,
		model: body.model,
	});

	if (!updated) throw error(404, 'Modell nicht gefunden.');

	return json({
		id: updated.id,
		name: updated.name,
		updated_at: updated.updated_at,
		version: updated.version,
	});
};

/** Delete a model and all associated simulation runs */
export const DELETE: RequestHandler = async ({ params }) => {
	const deleted = db.deleteModel(params.id);
	if (!deleted) throw error(404, 'Modell nicht gefunden.');
	return json({ deleted: true });
};
