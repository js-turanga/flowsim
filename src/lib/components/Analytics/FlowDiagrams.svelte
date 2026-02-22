<script lang="ts">
	import EChart from './EChart.svelte';
	import { SERIES_COLORS, SERIES_COLORS_EXT } from '$lib/analytics/chart-colors';
	import { timeline } from '$stores/simulation';
	import {
		extractCFDSeries,
		extractWIPPerStageSeries,
		extractFlowEfficiencyTimeSeries,
	} from '$lib/analytics/data-extractor';

	const BASE_TEXT_STYLE = { fontFamily: 'var(--font-body, sans-serif)', fontSize: 12 };

	// ─── CFD (Cumulative Flow Diagram) ─────────────────────────────────
	const cfdOpts = $derived.by(() => {
		const snaps = $timeline;
		if (snaps.length === 0) return null;
		const { labels, series } = extractCFDSeries(snaps);
		if (series.length === 0) return null;

		const cfdColors = ['#10b981', '#3b82f6', '#f59e0b'];
		return {
			title: { text: 'Kumulatives Flussdiagramm (CFD)', textStyle: BASE_TEXT_STYLE },
			tooltip: {
				trigger: 'axis',
				axisPointer: { type: 'cross' },
			},
			legend: { bottom: 0, textStyle: { fontSize: 11 } },
			grid: { left: 60, right: 20, bottom: 50, top: 50 },
			xAxis: { type: 'category', data: labels, name: 'Intervall', boundaryGap: false },
			yAxis: { type: 'value', name: 'Aufträge' },
			series: series.map((s, i) => ({
				name: s.name,
				type: 'line',
				stack: 'cfd',
				areaStyle: { opacity: 0.45 },
				lineStyle: { width: 1.5 },
				itemStyle: { color: cfdColors[i % cfdColors.length] },
				data: s.data,
				symbol: 'none',
				smooth: true,
			})),
		};
	});

	// ─── WIP per Stage (stacked area) ─────────────────────────────────
	const wipPerStageOpts = $derived.by(() => {
		const snaps = $timeline;
		if (snaps.length === 0) return null;
		const { labels, series } = extractWIPPerStageSeries(snaps);
		if (series.length === 0) return null;

		const colors = [...SERIES_COLORS, ...SERIES_COLORS_EXT];
		return {
			title: { text: 'WIP pro Prozessschritt über Zeit', textStyle: BASE_TEXT_STYLE },
			tooltip: {
				trigger: 'axis',
				axisPointer: { type: 'cross' },
			},
			legend: { bottom: 0, textStyle: { fontSize: 11 } },
			grid: { left: 60, right: 20, bottom: 50, top: 50 },
			xAxis: { type: 'category', data: labels, name: 'Intervall', boundaryGap: false },
			yAxis: { type: 'value', name: 'Aufträge' },
			series: series.map((s, i) => ({
				name: s.name,
				type: 'line',
				stack: 'wip',
				areaStyle: { opacity: 0.35 },
				lineStyle: { width: 1.5 },
				itemStyle: { color: colors[i % colors.length] },
				data: s.data,
				symbol: 'none',
				smooth: true,
			})),
		};
	});

	// ─── Flow Efficiency over time ────────────────────────────────────
	const flowEffOpts = $derived.by(() => {
		const snaps = $timeline;
		if (snaps.length === 0) return null;
		const data = extractFlowEfficiencyTimeSeries(snaps);
		if (data.length === 0) return null;

		return {
			title: { text: 'Flow-Effizienz über Zeit', textStyle: BASE_TEXT_STYLE },
			tooltip: {
				trigger: 'axis',
				valueFormatter: (v: number) => `${v.toFixed(1)}%`,
			},
			grid: { left: 60, right: 20, bottom: 30, top: 50 },
			xAxis: { type: 'category', data: data.map(d => d.interval), name: 'Intervall', boundaryGap: false },
			yAxis: { type: 'value', name: '%', max: 100, min: 0 },
			series: [{
				name: 'Flow-Effizienz',
				type: 'line',
				data: data.map(d => +d.value.toFixed(1)),
				smooth: true,
				symbol: 'none',
				lineStyle: { width: 2, color: '#10b981' },
				areaStyle: {
					color: {
						type: 'linear', x: 0, y: 0, x2: 0, y2: 1,
						colorStops: [
							{ offset: 0, color: 'rgba(16,185,129,0.3)' },
							{ offset: 1, color: 'rgba(16,185,129,0.02)' },
						],
					},
				},
				markLine: {
					silent: true,
					data: [
						{ yAxis: 40, label: { formatter: '40%', fontSize: 10 }, lineStyle: { color: '#f59e0b', type: 'dashed', width: 1 } },
						{ yAxis: 80, label: { formatter: '80%', fontSize: 10 }, lineStyle: { color: '#10b981', type: 'dashed', width: 1 } },
					],
				},
			}],
		};
	});
</script>

<div class="flow-diagrams">
	{#if cfdOpts}
		<div class="chart-card wide">
			<EChart options={cfdOpts} height="320px" />
			<p class="chart-hint">
				Die Fläche zwischen "Abgeschlossen" und der Gesamtlinie zeigt den aktuellen Work-in-Process.
				Eine konstante Breite deutet auf einen stabilen Durchsatz hin.
			</p>
		</div>
	{/if}

	{#if wipPerStageOpts}
		<div class="chart-card wide">
			<EChart options={wipPerStageOpts} height="300px" />
		</div>
	{/if}

	{#if flowEffOpts}
		<div class="chart-card wide">
			<EChart options={flowEffOpts} height="260px" />
			<p class="chart-hint">
				Zielbereich: ≥40% (gut), ≥80% (exzellent).
				Niedrige Effizienz deutet auf lange Wartezeiten in Queues hin.
			</p>
		</div>
	{/if}

	{#if !cfdOpts && !wipPerStageOpts && !flowEffOpts}
		<div class="empty-hint">
			<p>Keine Daten verfügbar. Starten Sie zuerst eine Simulation.</p>
		</div>
	{/if}
</div>

<style>
	.flow-diagrams {
		display: flex;
		flex-direction: column;
		gap: var(--space-4);
	}

	.chart-card {
		background: var(--bg-panel);
		border: 1px solid var(--border-color);
		border-radius: var(--radius-lg);
		padding: var(--space-4);
	}
	.chart-card.wide { width: 100%; }

	.chart-hint {
		font-size: var(--text-xs);
		color: var(--text-tertiary);
		text-align: center;
		margin-top: var(--space-2);
		line-height: 1.5;
	}

	.empty-hint {
		text-align: center;
		color: var(--text-tertiary);
		padding: var(--space-8);
		font-size: var(--text-sm);
	}
</style>
