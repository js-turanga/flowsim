<script lang="ts">
	import EChart from './EChart.svelte';
	import { SERIES_COLORS, SERIES_COLORS_EXT, utilizationColor } from '$lib/analytics/chart-colors';
	import { timeline } from '$stores/simulation';
	import {
		extractResourceUtilSeries,
		extractNodeUtilSeries,
		extractResourceComparison,
	} from '$lib/analytics/data-extractor';

	const BASE_TEXT_STYLE = { fontFamily: 'var(--font-body, sans-serif)', fontSize: 12 };

	// Resource utilization over time (line chart)
	const resUtilOpts = $derived.by(() => {
		const snaps = $timeline;
		if (snaps.length === 0) return null;
		const { labels, series } = extractResourceUtilSeries(snaps);
		if (series.length === 0) return null;

		const colors = SERIES_COLORS;
		return {
			title: { text: 'Ressourcen-Auslastung über Zeit', textStyle: BASE_TEXT_STYLE },
			tooltip: { trigger: 'axis', valueFormatter: (v: number) => `${v.toFixed(1)}%` },
			legend: { bottom: 0, textStyle: { fontSize: 11 } },
			grid: { left: 60, right: 20, bottom: 50, top: 50 },
			xAxis: { type: 'category', data: labels, name: 'Intervall' },
			yAxis: { type: 'value', name: '%', max: 100 },
			series: series.map((s, i) => ({
				name: s.name,
				type: 'line',
				data: s.data,
				smooth: true,
				lineStyle: { width: 2 },
				itemStyle: { color: colors[i % colors.length] },
				symbol: 'none',
			})),
		};
	});

	// Node utilization over time (line chart)
	const nodeUtilOpts = $derived.by(() => {
		const snaps = $timeline;
		if (snaps.length === 0) return null;
		const { labels, series } = extractNodeUtilSeries(snaps);
		if (series.length === 0) return null;

		const colors = SERIES_COLORS_EXT;
		return {
			title: { text: 'Prozessschritt-Auslastung über Zeit', textStyle: BASE_TEXT_STYLE },
			tooltip: { trigger: 'axis', valueFormatter: (v: number) => `${v.toFixed(1)}%` },
			legend: { bottom: 0, textStyle: { fontSize: 11 } },
			grid: { left: 60, right: 20, bottom: 50, top: 50 },
			xAxis: { type: 'category', data: labels, name: 'Intervall' },
			yAxis: { type: 'value', name: '%', max: 100 },
			series: series.map((s, i) => ({
				name: s.name,
				type: 'line',
				data: s.data,
				smooth: true,
				lineStyle: { width: 2 },
				itemStyle: { color: colors[i % colors.length] },
				symbol: 'none',
			})),
		};
	});

	// Resource comparison bar chart (final values)
	const resBarOpts = $derived.by(() => {
		const snaps = $timeline;
		if (snaps.length === 0) return null;
		const last = snaps[snaps.length - 1];
		const rows = extractResourceComparison(last);
		if (rows.length === 0) return null;

		return {
			title: { text: 'Ressourcen-Vergleich (Endwert)', textStyle: BASE_TEXT_STYLE },
			tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
			grid: { left: 120, right: 30, bottom: 30, top: 50 },
			xAxis: { type: 'value', name: '%', max: 100 },
			yAxis: {
				type: 'category',
				data: rows.map((r) => r.name),
				axisLabel: { fontSize: 11 },
			},
			series: [
				{
					name: 'Ø Auslastung',
					type: 'bar',
					data: rows.map((r) => r.avgUtilization),
					itemStyle: {
						color: (params: { dataIndex: number }) => {
							return utilizationColor(rows[params.dataIndex].avgUtilization);
						},
						borderRadius: [0, 4, 4, 0],
					},
					label: {
						show: true,
						position: 'right',
						formatter: '{c}%',
						fontSize: 11,
					},
				},
			],
		};
	});
</script>

<div class="chart-grid">
	{#if resUtilOpts}
		<div class="chart-card wide">
			<EChart options={resUtilOpts} height="300px" />
		</div>
	{/if}
	{#if nodeUtilOpts}
		<div class="chart-card wide">
			<EChart options={nodeUtilOpts} height="300px" />
		</div>
	{/if}
	{#if resBarOpts}
		<div class="chart-card wide">
			<EChart options={resBarOpts} height="260px" />
		</div>
	{/if}
</div>

{#if !resUtilOpts && !nodeUtilOpts}
	<div class="empty-hint">
		<p>Keine Ressourcen-Daten verfügbar. Stellen Sie sicher, dass Ihr Modell Ressourcen enthält.</p>
	</div>
{/if}

<style>
	.chart-grid {
		display: grid;
		grid-template-columns: 1fr;
		gap: var(--space-4);
	}
	.chart-card {
		background: var(--bg-panel);
		border: 1px solid var(--border-color);
		border-radius: var(--radius-lg);
		padding: var(--space-4);
	}
	.chart-card.wide { grid-column: 1 / -1; }
	.empty-hint {
		text-align: center;
		color: var(--text-tertiary);
		padding: var(--space-8);
		font-size: var(--text-sm);
	}
</style>
