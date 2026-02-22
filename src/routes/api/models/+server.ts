// ============================================================================
// GET  /api/models       → List all models (summary)
// POST /api/models       → Create a new model
// PUT  /api/models       → Batch upsert (sync from client)
// ============================================================================

import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import * as db from '$lib/server/db';

/** List all models (summaries only, no full model_json) */
export const GET: RequestHandler = async () => {
	const models = db.getAllModels();
	return json({ models });
};

/** Create a new model */
export const POST: RequestHandler = async ({ request }) => {
	const body = await request.json();

	if (!body.name || !body.model) {
		throw error(400, 'Felder "name" und "model" sind erforderlich.');
	}

	const id = body.id ?? crypto.randomUUID();

	try {
		const row = db.createModel({
			id,
			name: body.name,
			description: body.description,
			model: body.model,
		});

		return json(
			{
				id: row.id,
				name: row.name,
				created_at: row.created_at,
				updated_at: row.updated_at,
				version: row.version,
			},
			{ status: 201 }
		);
	} catch (err: unknown) {
		// Duplicate ID → conflict
		if (err instanceof Error && err.message.includes('UNIQUE constraint')) {
			throw error(409, `Modell mit ID "${id}" existiert bereits.`);
		}
		throw err;
	}
};

/** Batch upsert — used by sync service to push multiple models at once */
export const PUT: RequestHandler = async ({ request }) => {
	const body = await request.json();

	if (!Array.isArray(body.models)) {
		throw error(400, 'Feld "models" muss ein Array sein.');
	}

	const items = body.models.map((m: Record<string, unknown>) => ({
		id: (m.id as string) ?? crypto.randomUUID(),
		name: (m.name as string) ?? 'Unbenannt',
		description: m.description as string | undefined,
		model: m.model,
		version: m.version as number | undefined,
	}));

	db.batchUpsertModels(items);

	return json({ synced: items.length });
};
