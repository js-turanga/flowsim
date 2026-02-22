<script lang="ts">
	import EChart from './EChart.svelte';
	import { SERIES_COLORS, SERIES_COLORS_EXT } from '$lib/analytics/chart-colors';
	import { simulationResults } from '$stores/simulation';

	// Group metrics by entity type
	const fairnessData = $derived((() => {
		const results = $simulationResults;
		if (!results?.entityMetrics?.length) return null;

		const grouped = new Map<string, {
			type: string;
			count: number;
			avgWaitTime: number;
			avgLeadTime: number;
			avgCycleTime: number;
			avgFlowEfficiency: number;
			totalWait: number;
			totalLead: number;
			totalCycle: number;
			totalEfficiency: number;
		}>();

		for (const e of results.entityMetrics) {
			const group = grouped.get(e.type) ?? {
				type: e.type,
				count: 0,
				avgWaitTime: 0,
				avgLeadTime: 0,
				avgCycleTime: 0,
				avgFlowEfficiency: 0,
				totalWait: 0,
				totalLead: 0,
				totalCycle: 0,
				totalEfficiency: 0,
			};
			group.count++;
			group.totalWait += e.waitTime ?? 0;
			group.totalLead += e.leadTime ?? 0;
			group.totalCycle += e.cycleTime ?? 0;
			group.totalEfficiency += e.flowEfficiency ?? 0;
			grouped.set(e.type, group);
		}

		return Array.from(grouped.values()).map(g => ({
			...g,
			avgWaitTime: g.totalWait / g.count,
			avgLeadTime: g.totalLead / g.count,
			avgCycleTime: g.totalCycle / g.count,
			avgFlowEfficiency: g.totalEfficiency / g.count,
		}));
	})());

	// Stacked bar chart: wait time + processing time by type
	const stackedOptions = $derived((() => {
		if (!fairnessData) return null;
		const types = fairnessData.map(d => d.type);
		const waitTimes = fairnessData.map(d => +(d.avgWaitTime).toFixed(1));
		const processingTimes = fairnessData.map(d => +((d.avgCycleTime - d.avgWaitTime)).toFixed(1));
		return {
			tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
			legend: { data: ['Wartezeit (Ø)', 'Bearbeitungszeit (Ø)'] },
			xAxis: { type: 'category', data: types },
			yAxis: { type: 'value', name: 'Zeiteinheiten' },
			series: [
				{
					name: 'Wartezeit (Ø)',
					type: 'bar',
					stack: 'total',
					data: waitTimes,
					itemStyle: { color: SERIES_COLORS[2] },
				},
				{
					name: 'Bearbeitungszeit (Ø)',
					type: 'bar',
					stack: 'total',
					data: processingTimes,
					itemStyle: { color: SERIES_COLORS[0] },
				}
			]
		};
	})());

	// Lead time comparison bar chart
	const leadTimeOptions = $derived((() => {
		if (!fairnessData) return null;
		const types = fairnessData.map(d => d.type);
		const colors = [...SERIES_COLORS_EXT];
		return {
			tooltip: { trigger: 'axis' },
			xAxis: { type: 'category', data: types },
			yAxis: { type: 'value', name: 'Lead Time (Ø)' },
			series: [{
				type: 'bar',
				data: fairnessData.map((d, i) => ({
					value: +d.avgLeadTime.toFixed(1),
					itemStyle: { color: colors[i % colors.length], borderRadius: [4, 4, 0, 0] }
				})),
				barMaxWidth: 40,
			}]
		};
	})());
</script>

<div class="fairness-section">
	{#if fairnessData && fairnessData.length > 0}
		<!-- Summary table -->
		<div class="fairness-table-wrap">
			<h4 class="section-title">Fairness-Vergleich nach Auftragstyp</h4>
			<table class="fairness-table">
				<thead>
					<tr>
						<th>Typ</th>
						<th>Anzahl</th>
						<th>Ø Wartezeit</th>
						<th>Ø Lead Time</th>
						<th>Ø Flow Efficiency</th>
					</tr>
				</thead>
				<tbody>
					{#each fairnessData as row}
						<tr>
							<td class="mono">{row.type}</td>
							<td class="mono">{row.count}</td>
							<td class="mono">{row.avgWaitTime.toFixed(1)}</td>
							<td class="mono">{row.avgLeadTime.toFixed(1)}</td>
							<td class="mono">{row.avgFlowEfficiency.toFixed(1)}%</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>

		{#if stackedOptions}
			<EChart options={stackedOptions} height="300px" title="Zeitaufteilung nach Auftragstyp (ANA-041)" />
		{/if}
		{#if leadTimeOptions}
			<EChart options={leadTimeOptions} height="280px" title="Lead Time Vergleich (ANA-040)" />
		{/if}
	{:else}
		<div class="empty-state">
			<p>Fairness-Metriken werden nach Abschluss einer Simulation mit mehreren Auftragstypen verfügbar.</p>
		</div>
	{/if}
</div>

<style>
	.fairness-section {
		display: flex;
		flex-direction: column;
		gap: var(--space-4);
		padding: var(--space-3);
	}

	.section-title {
		font-size: var(--text-sm);
		font-weight: 600;
		color: var(--text-primary);
		margin: 0 0 var(--space-2);
	}

	.fairness-table-wrap {
		overflow-x: auto;
	}

	.fairness-table {
		width: 100%;
		border-collapse: collapse;
		font-size: var(--text-sm);
	}

	.fairness-table th,
	.fairness-table td {
		padding: 6px 10px;
		text-align: left;
		border-bottom: 1px solid var(--border-color);
	}

	.fairness-table th {
		font-weight: 600;
		color: var(--text-secondary);
		font-size: var(--text-xs);
		text-transform: uppercase;
		letter-spacing: 0.03em;
	}

	/* .empty-state → now in app.css (global) */
</style>
