// ============================================================================
// Formatierungs-Utilities – Gemeinsame Formatter für alle Components
// ============================================================================

/**
 * Format timestamp as German date string (dd.mm.yy, HH:MM)
 * Used by: ModelLibrary, VersionHistory, RunHistory
 */
export function formatDate(ts: number, includeYear = true): string {
	const opts: Intl.DateTimeFormatOptions = {
		day: '2-digit',
		month: '2-digit',
		hour: '2-digit',
		minute: '2-digit',
	};
	if (includeYear) opts.year = '2-digit';
	return new Date(ts).toLocaleString('de-DE', opts);
}

/**
 * Format timestamp as relative string ("vor 5 Min", "gerade eben")
 * Used by: VersionHistory
 */
export function formatRelative(ts: number): string {
	const diff = Date.now() - ts;
	const mins = Math.floor(diff / 60_000);
	if (mins < 1) return 'gerade eben';
	if (mins < 60) return `vor ${mins} Min`;
	const hrs = Math.floor(mins / 60);
	if (hrs < 24) return `vor ${hrs} Std`;
	const days = Math.floor(hrs / 24);
	return `vor ${days} Tag${days > 1 ? 'en' : ''}`;
}

/**
 * Format seconds into human-readable German time string
 * Used by: AnalyticsSummary, BottleneckView, FairnessView
 */
export function formatSeconds(seconds: number): string {
	if (seconds < 60) return `${seconds.toFixed(0)}s`;
	if (seconds < 3600) return `${(seconds / 60).toFixed(1)} Min`;
	if (seconds < 86400) return `${(seconds / 3600).toFixed(1)} Std`;
	return `${(seconds / 86400).toFixed(1)} Tage`;
}

/**
 * Rate flow efficiency into a labeled grade with semantic color
 * Used by: AnalyticsSummary
 */
export function efficiencyGrade(eff: number): { label: string; color: string } {
	if (eff >= 80) return { label: 'Exzellent', color: 'var(--emerald-400)' };
	if (eff >= 60) return { label: 'Gut', color: 'var(--emerald-500)' };
	if (eff >= 40) return { label: 'Mittel', color: 'var(--amber-400)' };
	if (eff >= 20) return { label: 'Schlecht', color: 'var(--red-400)' };
	return { label: 'Kritisch', color: 'var(--red-500)' };
}

/**
 * Format a number as percentage string
 */
export function formatPercent(value: number, decimals = 1): string {
	return `${value.toFixed(decimals)}%`;
}
