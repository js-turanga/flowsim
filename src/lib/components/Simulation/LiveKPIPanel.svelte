<script lang="ts">
	import {
		currentMetrics,
		currentStep,
		currentTime,
		nodeSnapshots,
		resourceSnapshots,
		timeline,
		progress
	} from '$stores/simulation';
	import { selectedNodeId } from '$stores/model';
	import Sparkline from '$lib/components/shared/Sparkline.svelte';
	import type { NodeSnapshot, ResourceSnapshot, SimulationMetrics } from '$lib/types';

	let showPanel = $state(true);

	// --- Trend calculation ---
	const TREND_WINDOW = 30;

	function getTrend(timeline: any[], metricPath: string): '↑' | '↓' | '→' {
		if (timeline.length < 3) return '→';
		const recent = timeline.slice(-TREND_WINDOW);
		if (recent.length < 2) return '→';
		const first = getNestedValue(recent[0]?.metrics, metricPath) ?? 0;
		const last = getNestedValue(recent[recent.length - 1]?.metrics, metricPath) ?? 0;
		const diff = last - first;
		if (Math.abs(diff) < 0.01) return '→';
		return diff > 0 ? '↑' : '↓';
	}

	function getNestedValue(obj: any, path: string): number | undefined {
		return path.split('.').reduce((o, k) => o?.[k], obj);
	}

	// --- Sparkline data ---
	function getSparkline(timeline: any[], metricPath: string, count = 30): number[] {
		const recent = timeline.slice(-count);
		return recent.map(s => getNestedValue(s?.metrics, metricPath) ?? 0);
	}

	// --- Bottleneck ---
	function findBottleneck(nodes: NodeSnapshot[]): NodeSnapshot | null {
		if (nodes.length === 0) return null;
		return nodes
			.filter(n => n.type === 'atomic')
			.sort((a, b) => b.processorUtilization - a.processorUtilization)[0] ?? null;
	}

	// --- Selected node detail ---
	let selectedSnapshot = $derived(
		$selectedNodeId
			? $nodeSnapshots.find((n: NodeSnapshot) => n.id === $selectedNodeId) ?? null
			: null
	);

	let bottleneck = $derived(findBottleneck($nodeSnapshots));

	// Sparkline data (SIM-023)
	let throughputSpark = $derived(getSparkline($timeline, 'throughput'));
	let wipSpark = $derived(getSparkline($timeline, 'entitiesInProcess'));
	let leadTimeSpark = $derived(getSparkline($timeline, 'avgLeadTime'));
	let flowEffSpark = $derived(getSparkline($timeline, 'flowEfficiency'));
	let waitTimeSpark = $derived(getSparkline($timeline, 'avgWaitTime'));
</script>

{#if showPanel}
<div class="kpi-panel">
	<div class="kpi-header">
		<span class="kpi-title">Live-KPIs</span>
		<div class="kpi-header-right">
			<span class="kpi-step mono">{$currentStep ?? 0}</span>
			<span class="kpi-progress mono">{$progress.toFixed(0)}%</span>
			<button class="btn btn-xs btn-icon" onclick={() => showPanel = false} title="Ausblenden">✕</button>
		</div>
	</div>

	{#if $currentMetrics}
		{@const m = $currentMetrics}
		<!-- Primary Metrics -->
		<div class="kpi-grid">
			<div class="kpi-card">
				<div class="kpi-label">Durchsatz</div>
				<div class="kpi-row">
					<span class="kpi-value mono">{m.throughput.toFixed(2)}</span>
					<span class="kpi-trend" class:up={getTrend($timeline, 'throughput') === '↑'} class:down={getTrend($timeline, 'throughput') === '↓'}>
						{getTrend($timeline, 'throughput')}
					</span>
				</div>
				<Sparkline data={throughputSpark} color="var(--blue-400)" />
			</div>

			<div class="kpi-card">
				<div class="kpi-label">WIP</div>
				<div class="kpi-row">
					<span class="kpi-value mono">{m.entitiesInProcess}</span>
					<span class="kpi-trend" class:up={getTrend($timeline, 'entitiesInProcess') === '↑'} class:down={getTrend($timeline, 'entitiesInProcess') === '↓'}>
						{getTrend($timeline, 'entitiesInProcess')}
					</span>
				</div>
				<Sparkline data={wipSpark} color="var(--amber-400)" />
			</div>

			<div class="kpi-card">
				<div class="kpi-label">Ø Durchlaufzeit</div>
				<div class="kpi-row">
					<span class="kpi-value mono">{m.avgLeadTime.toFixed(1)}</span>
					<span class="kpi-unit">Intervalle</span>
				</div>
				<Sparkline data={leadTimeSpark} color="var(--purple-400, #a78bfa)" />
			</div>

			<div class="kpi-card">
				<div class="kpi-label">Flow-Effizienz</div>
				<div class="kpi-row">
					<span class="kpi-value mono">{(m.flowEfficiency * 100).toFixed(0)}%</span>
					<span class="kpi-trend" class:up={getTrend($timeline, 'flowEfficiency') === '↑'} class:down={getTrend($timeline, 'flowEfficiency') === '↓'}>
						{getTrend($timeline, 'flowEfficiency')}
					</span>
				</div>
				<Sparkline data={flowEffSpark} color="var(--emerald-400, #34d399)" />
			</div>

			<div class="kpi-card">
				<div class="kpi-label">Erstellt / Fertig</div>
				<div class="kpi-row">
					<span class="kpi-value mono">{m.entitiesCreated} / {m.entitiesCompleted}</span>
				</div>
			</div>

			<div class="kpi-card">
				<div class="kpi-label">Ø Wartezeit</div>
				<div class="kpi-row">
					<span class="kpi-value mono">{m.avgWaitTime.toFixed(1)}</span>
					<span class="kpi-unit">Intervalle</span>
				</div>
				<Sparkline data={waitTimeSpark} color="var(--red-400, #f87171)" />
			</div>
		</div>

		<!-- Bottleneck -->
		{#if bottleneck}
			<div class="kpi-section">
				<div class="kpi-section-title">⚠ Engpass</div>
				<div class="bottleneck-card">
					<span class="bn-name">{bottleneck.name}</span>
					<span class="bn-util mono">{(bottleneck.processorUtilization * 100).toFixed(0)}%</span>
					<span class="bn-queue mono">Queue: {bottleneck.inputQueueLength}</span>
				</div>
			</div>
		{/if}

		<!-- Node Details (when selected) -->
		{#if selectedSnapshot}
			<div class="kpi-section">
				<div class="kpi-section-title">📍 {selectedSnapshot.name}</div>
				<div class="detail-grid">
					<div class="detail-item">
						<span class="detail-label">Auslastung</span>
						<span class="detail-value mono">{(selectedSnapshot.processorUtilization * 100).toFixed(0)}%</span>
					</div>
					<div class="detail-item">
						<span class="detail-label">In Bearbeitung</span>
						<span class="detail-value mono">{selectedSnapshot.entitiesInProcess}</span>
					</div>
					<div class="detail-item">
						<span class="detail-label">Eingangs-Queue</span>
						<span class="detail-value mono">{selectedSnapshot.inputQueueLength}</span>
					</div>
					<div class="detail-item">
						<span class="detail-label">Ausgangs-Queue</span>
						<span class="detail-value mono">{selectedSnapshot.outputQueueLength}</span>
					</div>
					<div class="detail-item">
						<span class="detail-label">Ø Wartezeit</span>
						<span class="detail-value mono">{selectedSnapshot.metrics.avgWaitTime.toFixed(1)}</span>
					</div>
					<div class="detail-item">
						<span class="detail-label">Durchsatz</span>
						<span class="detail-value mono">{selectedSnapshot.metrics.throughput.toFixed(2)}</span>
					</div>
				</div>
			</div>
		{/if}

		<!-- Resource Overview -->
		{#if $resourceSnapshots.length > 0}
			<div class="kpi-section">
				<div class="kpi-section-title">Ressourcen</div>
				{#each $resourceSnapshots as res (res.id)}
					<div class="resource-row">
						<span class="res-name">{res.name}</span>
						<div class="util-bar-container">
							<div
								class="util-bar"
								class:low={res.utilization < 0.5}
								class:mid={res.utilization >= 0.5 && res.utilization < 0.85}
								class:high={res.utilization >= 0.85}
								style:width="{Math.min(res.utilization * 100, 100)}%"
							></div>
						</div>
						<span class="res-util mono">{(res.utilization * 100).toFixed(0)}%</span>
					</div>
				{/each}
			</div>
		{/if}
	{:else}
		<div class="kpi-empty">
			<p>Simulation starten um Live-KPIs zu sehen.</p>
		</div>
	{/if}
</div>
{:else}
	<button class="kpi-toggle" onclick={() => showPanel = true} title="KPI-Panel anzeigen">
		📊
	</button>
{/if}

<style>
	.kpi-panel {
		position: absolute;
		top: 0;
		right: 0;
		width: 260px;
		max-height: 100%;
		overflow-y: auto;
		background: var(--bg-panel);
		border-left: 1px solid var(--border-color);
		z-index: 50;
		font-size: var(--text-xs);
	}

	.kpi-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: var(--space-2) var(--space-3);
		border-bottom: 1px solid var(--border-color);
		position: sticky;
		top: 0;
		background: var(--bg-panel);
		z-index: 1;
	}

	.kpi-title {
		font-weight: 600;
		font-size: var(--text-sm);
	}

	.kpi-header-right {
		display: flex;
		align-items: center;
		gap: var(--space-2);
	}

	.kpi-step { font-size: 11px; color: var(--text-tertiary); }
	.kpi-progress { font-size: 11px; color: var(--blue-500); font-weight: 600; }

	/* Grid */
	.kpi-grid {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 1px;
		background: var(--border-color);
		border-bottom: 1px solid var(--border-color);
	}

	.kpi-card {
		padding: var(--space-2) var(--space-3);
		background: var(--bg-panel);
		display: flex;
		flex-direction: column;
		gap: 2px;
	}

	.kpi-label {
		font-size: 10px;
		color: var(--text-tertiary);
		text-transform: uppercase;
		letter-spacing: 0.04em;
	}

	.kpi-row {
		display: flex;
		align-items: baseline;
		gap: var(--space-1);
	}

	.kpi-value {
		font-size: var(--text-lg);
		font-weight: 700;
		color: var(--text-primary);
		line-height: 1;
	}

	.kpi-unit {
		font-size: 10px;
		color: var(--text-tertiary);
	}

	.kpi-trend {
		font-size: 12px;
		color: var(--text-tertiary);
	}
	.kpi-trend.up { color: var(--green-500); }
	.kpi-trend.down { color: var(--red-500); }

	/* Sections */
	.kpi-section {
		padding: var(--space-2) var(--space-3);
		border-bottom: 1px solid var(--border-color);
	}

	.kpi-section-title {
		font-size: 11px;
		font-weight: 600;
		color: var(--text-secondary);
		margin-bottom: var(--space-2);
	}

	/* Bottleneck */
	.bottleneck-card {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		padding: var(--space-1) var(--space-2);
		background: var(--bg-danger-subtle);
		border: 1px solid var(--red-300);
		border-radius: var(--radius-sm);
		font-size: 11px;
	}
	.bn-name { flex: 1; font-weight: 500; color: var(--red-700, #991b1b); }
	.bn-util { color: var(--red-500); font-weight: 700; }
	.bn-queue { color: var(--red-700, #991b1b); }

	/* Detail Grid */
	.detail-grid {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: var(--space-1);
	}

	.detail-item {
		display: flex;
		flex-direction: column;
		gap: 1px;
	}

	.detail-label {
		font-size: 10px;
		color: var(--text-tertiary);
	}

	.detail-value {
		font-size: var(--text-sm);
		font-weight: 600;
		color: var(--text-primary);
	}

	/* Resource Rows */
	.resource-row {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		padding: 2px 0;
	}

	.res-name {
		flex: 0 0 80px;
		font-size: 11px;
		font-weight: 500;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.util-bar-container {
		flex: 1;
		height: 6px;
		background: var(--gray-100);
		border-radius: 3px;
		overflow: hidden;
	}

	.util-bar {
		height: 100%;
		border-radius: 3px;
		transition: width 0.3s ease;
	}
	.util-bar.low { background: var(--green-400); }
	.util-bar.mid { background: var(--amber-400); }
	.util-bar.high { background: var(--red-400); }

	.res-util {
		flex: 0 0 30px;
		text-align: right;
		font-size: 11px;
		color: var(--text-secondary);
	}

	/* Empty / Toggle */
	.kpi-empty {
		padding: var(--space-4);
		text-align: center;
		color: var(--text-tertiary);
		font-size: var(--text-sm);
	}

	.kpi-toggle {
		position: absolute;
		top: var(--space-2);
		right: var(--space-2);
		z-index: 50;
		width: 32px;
		height: 32px;
		border-radius: var(--radius-sm);
		border: 1px solid var(--border-color);
		background: var(--bg-panel);
		cursor: pointer;
		display: flex;
		align-items: center;
		justify-content: center;
		font-size: 16px;
		box-shadow: var(--shadow-sm);
	}
	.kpi-toggle:hover { background: var(--bg-hover); }
</style>
