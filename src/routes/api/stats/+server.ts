// GET /api/stats → Database stats (model count, run count, DB size)

import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import * as db from '$lib/server/db';

export const GET: RequestHandler = async () => {
	const stats = db.getStats();
	return json(stats);
};
