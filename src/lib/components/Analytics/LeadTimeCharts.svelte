<script lang="ts">
	import EChart from './EChart.svelte';
	import { SERIES_COLORS_EXT, PERCENTILE_COLORS } from '$lib/analytics/chart-colors';
	import { timeline, finalMetrics } from '$stores/simulation';
	import { buildHistogram, calcPercentiles } from '$lib/analytics/data-extractor';
	import type { Snapshot } from '$lib/types';

	const BASE_TEXT_STYLE = { fontFamily: 'var(--font-body, sans-serif)', fontSize: 12 };

	// Extract entity lead times from the last snapshot's entities
	function getEntityTimes(snaps: Snapshot[]): { leadTimes: number[]; cycleTimes: number[]; waitTimes: number[] } {
		if (snaps.length === 0) return { leadTimes: [], cycleTimes: [], waitTimes: [] };
		const last = snaps[snaps.length - 1];
		const entities = last?.entities ?? [];
		const completed = entities.filter((e) => e.stats?.completedAt != null);

		return {
			leadTimes: completed.map((e) => e.stats.leadTime ?? 0).filter((v) => v > 0),
			cycleTimes: completed.map((e) => e.stats.cycleTime ?? 0).filter((v) => v > 0),
			waitTimes: completed.map((e) => e.stats.waitTime ?? 0).filter((v) => v >= 0),
		};
	}

	const times = $derived(getEntityTimes($timeline));
	const ltPercentiles = $derived(calcPercentiles(times.leadTimes));

	const leadTimeHistOpts = $derived.by(() => {
		if (times.leadTimes.length === 0) return null;
		const bins = buildHistogram(times.leadTimes, 20);
		const pLines = Object.entries(ltPercentiles).map(([label, val]) => ({
			name: label,
			type: 'line' as const,
			xAxisIndex: 0,
			yAxisIndex: 0,
			markLine: {
				silent: true,
				symbol: 'none',
				lineStyle: { type: 'dashed', width: 1.5, color: PERCENTILE_COLORS[label] ?? '#6b7280' },
				data: [{ xAxis: val, label: { formatter: `${label}: ${val.toFixed(1)}` } }],
			},
			data: [],
		}));

		return {
			title: { text: 'Durchlaufzeit-Verteilung', textStyle: BASE_TEXT_STYLE },
			tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
			grid: { left: 60, right: 20, bottom: 60, top: 50 },
			xAxis: { type: 'category', data: bins.map((b) => b.label), axisLabel: { rotate: 45, fontSize: 10 }, name: 'Durchlaufzeit' },
			yAxis: { type: 'value', name: 'Anzahl' },
			series: [
				{
					name: 'Häufigkeit',
					type: 'bar',
					data: bins.map((b) => b.count),
					itemStyle: { color: SERIES_COLORS_EXT[0], borderRadius: [3, 3, 0, 0] },
				},
				...pLines,
			],
		};
	});

	const wtPercentiles = $derived(calcPercentiles(times.waitTimes));

	const waitTimeHistOpts = $derived.by(() => {
		if (times.waitTimes.length === 0) return null;
		const bins = buildHistogram(times.waitTimes, 15);
		const pLines = Object.entries(wtPercentiles).map(([label, val]) => ({
			name: label,
			type: 'line' as const,
			xAxisIndex: 0,
			yAxisIndex: 0,
			markLine: {
				silent: true,
				symbol: 'none',
				lineStyle: { type: 'dashed', width: 1.5, color: PERCENTILE_COLORS[label] ?? '#6b7280' },
				data: [{ xAxis: val, label: { formatter: `${label}: ${val.toFixed(1)}` } }],
			},
			data: [],
		}));
		return {
			title: { text: 'Wartezeit-Verteilung', textStyle: BASE_TEXT_STYLE },
			tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
			grid: { left: 60, right: 20, bottom: 60, top: 50 },
			xAxis: { type: 'category', data: bins.map((b) => b.label), axisLabel: { rotate: 45, fontSize: 10 }, name: 'Wartezeit' },
			yAxis: { type: 'value', name: 'Anzahl' },
			series: [
				{
					name: 'Häufigkeit',
					type: 'bar',
					data: bins.map((b) => b.count),
					itemStyle: { color: SERIES_COLORS_EXT[2], borderRadius: [3, 3, 0, 0] },
				},
				...pLines,
			],
		};
	});

	// Percentile summary table
	const pRows = $derived(
		Object.entries(ltPercentiles).map(([label, val]) => ({ label, value: val.toFixed(1) }))
	);
	const wtPRows = $derived(
		Object.entries(wtPercentiles).map(([label, val]) => ({ label, value: val.toFixed(1) }))
	);
</script>

<div class="chart-grid">
	{#if leadTimeHistOpts}
		<div class="chart-card wide">
			<EChart options={leadTimeHistOpts} height="320px" />
		</div>
	{/if}

	{#if waitTimeHistOpts}
		<div class="chart-card wide">
			<EChart options={waitTimeHistOpts} height="320px" />
		</div>
	{/if}

	{#if pRows.length > 0}
		<div class="chart-card percentile-card">
			<h4 class="card-title">Perzentile (Durchlaufzeit)</h4>
			<table class="ptable">
				<thead>
					<tr><th>Perzentil</th><th>Wert</th></tr>
				</thead>
				<tbody>
					{#each pRows as row}
						<tr>
							<td class="mono">{row.label}</td>
							<td class="mono">{row.value}</td>
						</tr>
					{/each}
				</tbody>
			</table>
			{#if $finalMetrics}
				<div class="efficiency-badge">
					<span class="ef-label">Flow-Effizienz</span>
					<span class="ef-value">{($finalMetrics.flowEfficiency * 100).toFixed(1)}%</span>
				</div>
			{/if}
		</div>
	{/if}

	{#if wtPRows.length > 0}
		<div class="chart-card percentile-card">
			<h4 class="card-title">Perzentile (Wartezeit)</h4>
			<table class="ptable">
				<thead>
					<tr><th>Perzentil</th><th>Wert</th></tr>
				</thead>
				<tbody>
					{#each wtPRows as row}
						<tr>
							<td class="mono">{row.label}</td>
							<td class="mono">{row.value}</td>
						</tr>
					{/each}
				</tbody>
			</table>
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
	.chart-card.wide { grid-column: 1 / -1; }

	.card-title {
		font-size: var(--text-sm);
		font-weight: 600;
		color: var(--text-secondary);
		margin-bottom: var(--space-3);
	}
	.ptable {
		width: 100%;
		border-collapse: collapse;
		font-size: var(--text-sm);
	}
	.ptable th {
		text-align: left;
		padding: var(--space-2);
		border-bottom: 1px solid var(--border-color);
		color: var(--text-tertiary);
		font-weight: 500;
		font-size: var(--text-xs);
		text-transform: uppercase;
		letter-spacing: 0.04em;
	}
	.ptable td {
		padding: var(--space-2);
		border-bottom: 1px solid var(--border-subtle);
	}
	.efficiency-badge {
		margin-top: var(--space-4);
		padding: var(--space-3);
		background: var(--bg-input);
		border-radius: var(--radius-md);
		display: flex;
		justify-content: space-between;
		align-items: center;
	}
	.ef-label { font-size: var(--text-sm); color: var(--text-secondary); }
	.ef-value { font-size: var(--text-lg); font-weight: 700; color: var(--green-600); font-family: var(--font-mono); }
</style>
