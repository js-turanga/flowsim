// ============================================================================
// Chart Colors – Zentrales Farbsystem für alle Analytics-Charts
// ============================================================================
// Alle ECharts-Konfigurationen verwenden diese Palette statt inline-Hex-Werte.
// Dark-Mode-Varianten werden automatisch über den Theme-Store gewählt.
// ============================================================================

/** Primary series colors (6 distinct hues, good contrast in both modes) */
export const SERIES_COLORS = [
	'#3b82f6', // Blue
	'#10b981', // Emerald
	'#f59e0b', // Amber
	'#ef4444', // Red
	'#8b5cf6', // Violet
	'#ec4899', // Pink
] as const;

/** Secondary series colors (when > 6 series needed) */
export const SERIES_COLORS_EXT = [
	'#6366f1', // Indigo
	'#14b8a6', // Teal
	'#f97316', // Orange
	'#e11d48', // Rose
	'#a855f7', // Purple
	'#06b6d4', // Cyan
] as const;

// ─── Semantic Colors ────────────────────────────────────────────────────

/** Utilization heatmap gradient: green → yellow → orange → red */
export const UTILIZATION_GRADIENT = ['#d1fae5', '#fef3c7', '#fee2e2', '#991b1b'] as const;

/** Utilization thresholds + colors for bar/gauge charts */
export function utilizationColor(percent: number): string {
	if (percent >= 90) return '#ef4444';
	if (percent >= 70) return '#f59e0b';
	return '#10b981';
}

/** Bottleneck score gradient (for ranked tables) */
export const BOTTLENECK_COLORS = ['#d4edda', '#ffeeba', '#f5c6cb', '#c0392b'] as const;

// ─── Percentile Lines ───────────────────────────────────────────────────

export const PERCENTILE_COLORS: Record<string, string> = {
	P50: '#3b82f6',
	P75: '#8b5cf6',
	P90: '#ef4444',
	P95: '#dc2626',
	P99: '#991b1b',
};

// ─── Entity Type Colors (SIM-014) ──────────────────────────────────────

export const ENTITY_TYPE_COLORS: Record<string, string> = {
	Feature: '#3b82f6',
	Bug: '#ef4444',
	Task: '#8b5cf6',
	TechDebt: '#f59e0b',
	Auftrag: '#06b6d4',
	Artikel: '#10b981',
	Eilauftrag: '#dc2626',
};

export function entityColor(type: string): string {
	return ENTITY_TYPE_COLORS[type] ?? '#64748b';
}

// ─── Sankey ─────────────────────────────────────────────────────────────

export const REWORK_COLOR = '#f59e0b';

// ─── ECharts Theme Helpers ──────────────────────────────────────────────

export function chartBackground(isDark: boolean): string {
	return isDark ? '#1a1d24' : '#ffffff';
}

export function chartTextColor(isDark: boolean): string {
	return isDark ? '#8b949e' : '#888888';
}
