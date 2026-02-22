// ============================================================================
// GET    /api/simulations/:id  → Get full run (incl. metrics + snapshots)
// DELETE /api/simulations/:id  → Delete a run
// ============================================================================

import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import * as db from '$lib/server/db';

/** Get a single simulation run with full data */
export const GET: RequestHandler = async ({ params }) => {
	const row = db.getRun(params.id);
	if (!row) throw error(404, 'Simulationslauf nicht gefunden.');

	return json({
		id: row.id,
		model_id: row.model_id,
		name: row.name,
		config: JSON.parse(row.config_json),
		metrics: JSON.parse(row.metrics_json),
		snapshots: JSON.parse(row.snapshots_json),
		snapshot_count: row.snapshot_count,
		duration_ms: row.duration_ms,
		created_at: row.created_at,
	});
};

/** Delete a simulation run */
export const DELETE: RequestHandler = async ({ params }) => {
	const deleted = db.deleteRun(params.id);
	if (!deleted) throw error(404, 'Simulationslauf nicht gefunden.');
	return json({ deleted: true });
};
