<script lang="ts">
	import EChart from './EChart.svelte';
	import { UTILIZATION_GRADIENT } from '$lib/analytics/chart-colors';
	import { nodes } from '$stores/model';
	import { simulationResults, timeline } from '$stores/simulation';

	type TimeResolution = 'hour' | 'shift' | 'day';
	let resolution = $state<TimeResolution>('hour');

	// ANA-032: Selected cell detail
	let selectedCell = $state<{ stage: string; time: string; util: number; timeIdx: number } | null>(null);

	const heatmapData = $derived((() => {
		const results = $simulationResults;
		if (!results?.utilizationTimeline?.length) return null;

		const stageNames = $nodes
			.filter(n => n.type === 'atomic' || n.type === 'composite')
			.map(n => n.name);

		// Group utilization data by time resolution
		const utilTimeline = results.utilizationTimeline;
		let bucketSize = 1;
		if (resolution === 'shift') bucketSize = 8;
		if (resolution === 'day') bucketSize = 24;

		const numBuckets = Math.ceil(utilTimeline.length / bucketSize);
		const timeLabels: string[] = [];
		const data: [number, number, number][] = []; // [timeIdx, stageIdx, value]

		for (let t = 0; t < numBuckets; t++) {
			if (resolution === 'hour') timeLabels.push(`${t}h`);
			else if (resolution === 'shift') timeLabels.push(`S${t + 1}`);
			else timeLabels.push(`Tag ${t + 1}`);

			for (let s = 0; s < stageNames.length; s++) {
				let sum = 0;
				let count = 0;
				for (let b = 0; b < bucketSize; b++) {
					const idx = t * bucketSize + b;
					if (idx < utilTimeline.length) {
						const val = utilTimeline[idx]?.[stageNames[s]];
						if (val != null) {
							sum += val;
							count++;
						}
					}
				}
				const avgUtil = count > 0 ? +(sum / count * 100).toFixed(0) : 0;
				data.push([t, s, avgUtil]);
			}
		}

		return { stageNames, timeLabels, data, bucketSize };
	})());

	// Cell detail: WIP and queue data from timeline snapshots
	const cellDetail = $derived((() => {
		if (!selectedCell || !$timeline.length) return null;
		const bucketSize = heatmapData?.bucketSize ?? 1;
		const snapIdx = selectedCell.timeIdx * bucketSize;
		const snap = $timeline[Math.min(snapIdx, $timeline.length - 1)];
		if (!snap?.nodes) return null;

		const nodeSnap = snap.nodes.find((n: any) => n.name === selectedCell!.stage || n.id === selectedCell!.stage);
		if (!nodeSnap) return null;

		return {
			wip: nodeSnap.entitiesInProcess ?? 0,
			queue: nodeSnap.inputQueueLength ?? 0,
			throughput: nodeSnap.metrics?.entitiesProcessed ?? 0,
			utilization: selectedCell.util
		};
	})());

	function handleChartClick(params: any) {
		if (params?.value && heatmapData) {
			const [timeIdx, stageIdx, util] = params.value;
			selectedCell = {
				stage: heatmapData.stageNames[stageIdx],
				time: heatmapData.timeLabels[timeIdx],
				util,
				timeIdx
			};
		}
	}

	const chartOptions = $derived((() => {
		if (!heatmapData) return null;
		return {
			tooltip: {
				position: 'top',
				formatter: (params: any) => {
					return `${heatmapData.stageNames[params.value[1]]} — ${heatmapData.timeLabels[params.value[0]]}<br/>Auslastung: <b>${params.value[2]}%</b><br/><i style="font-size:10px;color:#888">Klicken für Details</i>`;
				}
			},
			grid: { left: 120, right: 40, top: 10, bottom: 40 },
			xAxis: {
				type: 'category',
				data: heatmapData.timeLabels,
				splitArea: { show: true }
			},
			yAxis: {
				type: 'category',
				data: heatmapData.stageNames,
				splitArea: { show: true }
			},
			visualMap: {
				min: 0,
				max: 100,
				calculable: true,
				orient: 'horizontal',
				left: 'center',
				bottom: 0,
				inRange: {
					color: [...UTILIZATION_GRADIENT]
				},
				text: ['100%', '0%'],
				textStyle: { fontSize: 10 }
			},
			series: [{
				type: 'heatmap',
				data: heatmapData.data,
				label: {
					show: true,
					fontSize: 9,
					formatter: (p: any) => `${p.value[2]}`,
				},
				emphasis: {
					itemStyle: { shadowBlur: 10, shadowColor: 'rgba(0, 0, 0, 0.3)' }
				}
			}]
		};
	})());

	const resolutionLabels: Record<TimeResolution, string> = {
		hour: 'Pro Stunde',
		shift: 'Pro Schicht',
		day: 'Pro Tag'
	};
</script>

<div class="heatmap-section">
	{#if chartOptions}
		<div class="heatmap-controls">
			<span class="label">Zeitauflösung:</span>
			{#each (['hour', 'shift', 'day'] as const) as res}
				<button
					class="btn btn-sm"
					class:active={resolution === res}
					onclick={() => { resolution = res; selectedCell = null; }}
				>
					{resolutionLabels[res]}
				</button>
			{/each}
		</div>
		<EChart options={chartOptions} height="360px" title="Auslastungs-Heatmap (Stage × Zeit)" onclick={handleChartClick} />

		<!-- ANA-032: Cell detail panel -->
		{#if selectedCell}
			<div class="cell-detail">
				<div class="cell-detail-header">
					<strong>{selectedCell.stage}</strong> — {selectedCell.time}
					<button class="btn btn-xs btn-icon" onclick={() => selectedCell = null} aria-label="Schliessen">✕</button>
				</div>
				<div class="cell-detail-grid">
					<div class="cell-metric">
						<span class="cell-metric-label">Auslastung</span>
						<span class="cell-metric-value" class:critical={selectedCell.util > 90} class:warning={selectedCell.util > 70 && selectedCell.util <= 90}>{selectedCell.util}%</span>
					</div>
					{#if cellDetail}
						<div class="cell-metric">
							<span class="cell-metric-label">WIP</span>
							<span class="cell-metric-value">{cellDetail.wip}</span>
						</div>
						<div class="cell-metric">
							<span class="cell-metric-label">Warteschlange</span>
							<span class="cell-metric-value">{cellDetail.queue}</span>
						</div>
						<div class="cell-metric">
							<span class="cell-metric-label">Durchsatz</span>
							<span class="cell-metric-value">{cellDetail.throughput}</span>
						</div>
					{/if}
				</div>
			</div>
		{/if}
	{:else}
		<div class="empty-state">
			<p>Heatmap wird nach Abschluss einer Simulation mit Utilization-Tracking angezeigt.</p>
		</div>
	{/if}
</div>

<style>
	.heatmap-section {
		padding: var(--space-3);
	}

	.heatmap-controls {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		margin-bottom: var(--space-3);
	}

	.heatmap-controls .label {
		font-size: var(--text-xs);
		color: var(--text-secondary);
		font-weight: 600;
	}

	.heatmap-controls .active {
		background: var(--bg-blue-subtle);
		border-color: var(--border-blue-subtle);
		color: var(--blue-600);
	}

	/* .empty-state → now in app.css (global) */

	/* ─── ANA-032: Cell Detail ──────────────────────────────── */
	.cell-detail {
		margin-top: var(--space-3);
		border: 1px solid var(--border-blue-subtle, var(--border-color));
		border-radius: var(--radius-md);
		background: var(--bg-blue-subtle, var(--bg-panel));
		padding: var(--space-3);
	}
	.cell-detail-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		font-size: var(--text-sm);
		margin-bottom: var(--space-2);
		color: var(--text-primary);
	}
	.cell-detail-grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(90px, 1fr));
		gap: var(--space-2);
	}
	.cell-metric {
		display: flex;
		flex-direction: column;
		align-items: center;
		padding: var(--space-2);
		background: var(--bg-panel);
		border-radius: var(--radius-sm);
	}
	.cell-metric-label {
		font-size: 9px;
		text-transform: uppercase;
		letter-spacing: 0.04em;
		color: var(--text-tertiary);
	}
	.cell-metric-value {
		font-family: var(--font-mono);
		font-size: var(--text-base);
		font-weight: 700;
		color: var(--text-primary);
	}
	.cell-metric-value.warning { color: var(--amber-600); }
	.cell-metric-value.critical { color: var(--red-600); }
</style>
