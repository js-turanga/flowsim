<script lang="ts">
	import EChart from './EChart.svelte';
	import { SERIES_COLORS, BOTTLENECK_COLORS } from '$lib/analytics/chart-colors';
	import { timeline } from '$stores/simulation';
	import {
		buildUtilHeatmap,
		identifyBottlenecks,
		extractNodeComparison,
		extractQueueLengthSeries,
	} from '$lib/analytics/data-extractor';

	const BASE_TEXT_STYLE = { fontFamily: 'var(--font-body, sans-serif)', fontSize: 12 };

	// Heatmap: Node utilization × Time
	const heatmapOpts = $derived.by(() => {
		const snaps = $timeline;
		if (snaps.length === 0) return null;

		// Use resolution to keep heatmap cells reasonable
		const resolution = Math.max(1, Math.floor(snaps.length / 100));
		const { xLabels, yLabels, data } = buildUtilHeatmap(snaps, resolution);
		if (yLabels.length === 0) return null;

		return {
			title: { text: 'Auslastungs-Heatmap (Stages × Zeit)', textStyle: BASE_TEXT_STYLE },
			tooltip: {
				position: 'top',
				formatter: (p: { data: number[] }) =>
					`Intervall ${xLabels[p.data[0]]}, ${yLabels[p.data[1]]}: ${p.data[2]}%`,
			},
			grid: { left: 120, right: 60, bottom: 40, top: 50 },
			xAxis: {
				type: 'category',
				data: xLabels,
				name: 'Intervall',
				axisLabel: { fontSize: 10, interval: Math.max(0, Math.floor(xLabels.length / 10) - 1) },
			},
			yAxis: {
				type: 'category',
				data: yLabels,
				axisLabel: { fontSize: 11 },
			},
			visualMap: {
				min: 0,
				max: 100,
				calculable: true,
				orient: 'horizontal',
				left: 'center',
				bottom: 0,
				inRange: {
					color: [...BOTTLENECK_COLORS],
				},
				text: ['100%', '0%'],
				textStyle: { fontSize: 10 },
			},
			series: [
				{
					name: 'Auslastung',
					type: 'heatmap',
					data: data.map((d) => [d.x, d.y, d.value]),
					emphasis: {
						itemStyle: { shadowBlur: 6, shadowColor: 'rgba(0,0,0,0.25)' },
					},
				},
			],
		};
	});

	// Queue length over time
	const queueOpts = $derived.by(() => {
		const snaps = $timeline;
		if (snaps.length === 0) return null;
		const { labels, series } = extractQueueLengthSeries(snaps);
		if (series.length === 0) return null;

		const colors = [...SERIES_COLORS];
		return {
			title: { text: 'Warteschlangen-Längen über Zeit', textStyle: BASE_TEXT_STYLE },
			tooltip: { trigger: 'axis' },
			legend: { bottom: 0, textStyle: { fontSize: 11 } },
			grid: { left: 60, right: 20, bottom: 50, top: 50 },
			xAxis: { type: 'category', data: labels, name: 'Intervall' },
			yAxis: { type: 'value', name: 'Aufträge' },
			series: series.map((s, i) => ({
				name: s.name,
				type: 'line',
				data: s.data,
				smooth: true,
				lineStyle: { width: 2 },
				itemStyle: { color: colors[i % colors.length] },
				symbol: 'none',
				areaStyle: { opacity: 0.08 },
			})),
		};
	});

	// Bottleneck table
	const bottlenecks = $derived.by(() => {
		const snaps = $timeline;
		if (snaps.length === 0) return [];
		return identifyBottlenecks(snaps[snaps.length - 1], 50);
	});

	const allNodes = $derived.by(() => {
		const snaps = $timeline;
		if (snaps.length === 0) return [];
		return extractNodeComparison(snaps[snaps.length - 1]);
	});

	function utilClass(val: number): string {
		if (val >= 90) return 'crit';
		if (val >= 70) return 'warn';
		return 'ok';
	}
</script>

<div class="bottleneck-layout">
	{#if heatmapOpts}
		<div class="chart-card wide">
			<EChart options={heatmapOpts} height="280px" />
		</div>
	{/if}

	{#if queueOpts}
		<div class="chart-card wide">
			<EChart options={queueOpts} height="280px" />
		</div>
	{/if}

	{#if allNodes.length > 0}
		<div class="chart-card wide">
			<h4 class="card-title">Prozessschritt-Vergleich</h4>
			<div class="table-wrap">
				<table class="comp-table">
					<thead>
						<tr>
							<th>Prozessschritt</th>
							<th>Ø Auslastung</th>
							<th>Ø Warteschlange</th>
							<th>Max Warteschlange</th>
							<th>Durchsatz</th>
							<th>Ø Wartezeit</th>
						</tr>
					</thead>
					<tbody>
						{#each allNodes as row}
							<tr class:bottleneck={row.avgUtilization >= 80}>
								<td class="node-name">
									{row.name}
									{#if row.avgUtilization >= 80}
										<span class="badge-bn" title="Engpass">⚠</span>
									{/if}
								</td>
								<td class="mono {utilClass(row.avgUtilization)}">{row.avgUtilization.toFixed(1)}%</td>
								<td class="mono">{row.avgQueueLength.toFixed(1)}</td>
								<td class="mono">{row.maxQueueLength}</td>
								<td class="mono">{row.throughput.toFixed(2)}</td>
								<td class="mono">{row.avgWaitTime.toFixed(1)}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</div>
	{/if}

	{#if bottlenecks.length > 0}
		<div class="chart-card wide bn-summary">
			<h4 class="card-title">Erkannte Engpässe</h4>
			<div class="bn-list">
				{#each bottlenecks as bn}
					<div class="bn-item">
						<span class="bn-icon">⚠</span>
						<span class="bn-name">{bn.name}</span>
						<span class="bn-detail">Auslastung {bn.avgUtilization.toFixed(0)}% · Ø Queue {bn.avgQueueLength.toFixed(1)}</span>
					</div>
				{/each}
			</div>
		</div>
	{/if}
</div>

<style>
	.bottleneck-layout { display: flex; flex-direction: column; gap: var(--space-4); }
	.chart-card {
		background: var(--bg-panel);
		border: 1px solid var(--border-color);
		border-radius: var(--radius-lg);
		padding: var(--space-4);
	}
	.chart-card.wide { width: 100%; }
	.card-title {
		font-size: var(--text-sm); font-weight: 600;
		color: var(--text-secondary); margin-bottom: var(--space-3);
	}
	.table-wrap { overflow-x: auto; }
	.comp-table {
		width: 100%; border-collapse: collapse; font-size: var(--text-sm);
	}
	.comp-table th {
		text-align: left; padding: var(--space-2) var(--space-3);
		border-bottom: 2px solid var(--border-color);
		color: var(--text-tertiary); font-weight: 500;
		font-size: var(--text-xs); text-transform: uppercase;
		letter-spacing: 0.04em; white-space: nowrap;
	}
	.comp-table td {
		padding: var(--space-2) var(--space-3);
		border-bottom: 1px solid var(--border-subtle);
	}
	.comp-table tr.bottleneck { background: color-mix(in srgb, var(--red-600) 6%, transparent); }
	.node-name { font-weight: 500; }
	.badge-bn { color: var(--red-600); margin-left: var(--space-1); }
	td.crit { color: var(--red-600); font-weight: 600; }
	td.warn { color: var(--yellow-600); font-weight: 600; }
	td.ok { color: var(--green-600); }

	.bn-summary { border-left: 3px solid var(--red-600); }
	.bn-list { display: flex; flex-direction: column; gap: var(--space-2); }
	.bn-item { display: flex; align-items: center; gap: var(--space-2); font-size: var(--text-sm); }
	.bn-icon { color: var(--red-600); }
	.bn-name { font-weight: 600; }
	.bn-detail { color: var(--text-tertiary); }
</style>
