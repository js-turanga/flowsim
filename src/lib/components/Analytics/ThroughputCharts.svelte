<script lang="ts">
	import EChart from './EChart.svelte';
	import { SERIES_COLORS } from '$lib/analytics/chart-colors';
	import { timeline } from '$stores/simulation';
	import {
		extractThroughputTimeSeries,
		extractCumulativeCompleted,
		extractWIPTimeSeries,
	} from '$lib/analytics/data-extractor';

	const BASE_TEXT_STYLE = { fontFamily: 'var(--font-body, sans-serif)', fontSize: 12 };

	const throughputOpts = $derived.by(() => {
		const snaps = $timeline;
		if (snaps.length === 0) return null;
		const tp = extractThroughputTimeSeries(snaps);
		return {
			title: { text: 'Durchsatz pro Intervall', textStyle: BASE_TEXT_STYLE },
			tooltip: { trigger: 'axis' },
			grid: { left: 60, right: 20, bottom: 40, top: 50 },
			xAxis: { type: 'category', data: tp.map((p) => p.interval), name: 'Intervall' },
			yAxis: { type: 'value', name: 'Aufträge' },
			series: [
				{
					name: 'Durchsatz',
					type: 'line',
					data: tp.map((p) => p.value),
					smooth: true,
					areaStyle: { opacity: 0.15 },
					lineStyle: { width: 2 },
					itemStyle: { color: SERIES_COLORS[0] },
				},
			],
		};
	});

	const cumulativeOpts = $derived.by(() => {
		const snaps = $timeline;
		if (snaps.length === 0) return null;
		const cc = extractCumulativeCompleted(snaps);
		return {
			title: { text: 'Abgeschlossene Aufträge (kumulativ)', textStyle: BASE_TEXT_STYLE },
			tooltip: { trigger: 'axis' },
			grid: { left: 60, right: 20, bottom: 40, top: 50 },
			xAxis: { type: 'category', data: cc.map((p) => p.interval), name: 'Intervall' },
			yAxis: { type: 'value', name: 'Aufträge' },
			series: [
				{
					name: 'Abgeschlossen',
					type: 'line',
					data: cc.map((p) => p.value),
					smooth: true,
					areaStyle: { opacity: 0.1 },
					lineStyle: { width: 2 },
					itemStyle: { color: SERIES_COLORS[1] },
				},
			],
		};
	});

	const wipOpts = $derived.by(() => {
		const snaps = $timeline;
		if (snaps.length === 0) return null;
		const wip = extractWIPTimeSeries(snaps);
		return {
			title: { text: 'Work-in-Process (WIP)', textStyle: BASE_TEXT_STYLE },
			tooltip: { trigger: 'axis' },
			grid: { left: 60, right: 20, bottom: 40, top: 50 },
			xAxis: { type: 'category', data: wip.map((p) => p.interval), name: 'Intervall' },
			yAxis: { type: 'value', name: 'Aufträge' },
			series: [
				{
					name: 'WIP',
					type: 'line',
					data: wip.map((p) => p.value),
					smooth: true,
					areaStyle: { opacity: 0.12 },
					lineStyle: { width: 2 },
					itemStyle: { color: SERIES_COLORS[2] },
				},
			],
		};
	});
</script>

<div class="chart-grid">
	{#if throughputOpts}
		<div class="chart-card">
			<EChart options={throughputOpts} height="280px" />
		</div>
	{/if}
	{#if cumulativeOpts}
		<div class="chart-card">
			<EChart options={cumulativeOpts} height="280px" />
		</div>
	{/if}
	{#if wipOpts}
		<div class="chart-card">
			<EChart options={wipOpts} height="280px" />
		</div>
	{/if}
</div>

<style>
	.chart-grid {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: var(--space-4);
	}
	.chart-card {
		background: var(--bg-panel);
		border: 1px solid var(--border-color);
		border-radius: var(--radius-lg);
		padding: var(--space-4);
	}
	/* Let the single chart span full width */
	.chart-card:last-child:nth-child(odd) {
		grid-column: 1 / -1;
	}
</style>
