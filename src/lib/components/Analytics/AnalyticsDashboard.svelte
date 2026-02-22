<script lang="ts">
	import { finalMetrics, timeline, simulationResults, scenarioStore, type SavedScenario } from '$stores/simulation';
	import { editorMode } from '$stores/ui';
	import { model } from '$stores/model';
	import AnalyticsSummary from './AnalyticsSummary.svelte';
	import RunHistoryPanel from './RunHistoryPanel.svelte';
	import ThroughputCharts from './ThroughputCharts.svelte';
	import LeadTimeCharts from './LeadTimeCharts.svelte';
	import ResourceCharts from './ResourceCharts.svelte';
	import BottleneckView from './BottleneckView.svelte';
	import SankeyChart from './SankeyChart.svelte';
	import FairnessView from './FairnessView.svelte';
	import UtilizationHeatmap from './UtilizationHeatmap.svelte';
	import FlowDiagrams from './FlowDiagrams.svelte';
	import ScenarioComparison from './ScenarioComparison.svelte';
	import {
		entityMetricsToCSV,
		timelineToCSV,
		nodeMetricsToCSV,
		downloadCSV,
	} from '$lib/analytics/csv-export';

	type TabId = 'overview' | 'throughput' | 'leadtime' | 'flow' | 'resources' | 'bottlenecks' | 'sankey' | 'fairness' | 'heatmap' | 'compare';
	let activeTab = $state<TabId>('overview');

	// ─── Run history / selection ───────────────────────────────────
	let showRunHistory = $state(false);

	function handleSelectRun(scenario: SavedScenario) {
		// Future: load specific run metrics into dashboard
		showRunHistory = false;
	}

	function handleCompareRuns(ids: string[]) {
		activeTab = 'compare';
		showRunHistory = false;
	}

	const tabs: { id: TabId; label: string; icon: string }[] = [
		{ id: 'overview', label: 'Übersicht', icon: '📊' },
		{ id: 'throughput', label: 'Durchsatz', icon: '📈' },
		{ id: 'leadtime', label: 'Durchlaufzeit', icon: '⏱' },
		{ id: 'flow', label: 'Flussanalyse', icon: '🌊' },
		{ id: 'resources', label: 'Ressourcen', icon: '👥' },
		{ id: 'bottlenecks', label: 'Engpässe', icon: '⚠' },
		{ id: 'sankey', label: 'Sankey', icon: '🔀' },
		{ id: 'heatmap', label: 'Heatmap', icon: '🗺' },
		{ id: 'fairness', label: 'Fairness', icon: '⚖' },
		{ id: 'compare', label: 'Vergleich', icon: '🔄' },
	];

	const hasData = $derived($finalMetrics !== null && $timeline.length > 0);
	const hasRuns = $derived($scenarioStore.length > 0);

	// ─── CSV Export ──────────────────────────────────────────────────
	let showExportMenu = $state(false);
	let exportRef: HTMLDivElement;

	function handleBodyClick(e: MouseEvent) {
		if (showExportMenu && exportRef && !exportRef.contains(e.target as Node)) {
			showExportMenu = false;
		}
	}

	function exportEntityCSV() {
		const results = $simulationResults;
		if (!results?.entityMetrics?.length) return;
		const csv = entityMetricsToCSV(results.entityMetrics);
		const slug = $model.name.toLowerCase().replace(/\s+/g, '-');
		downloadCSV(csv, `${slug}_auftraege.csv`);
		showExportMenu = false;
	}

	function exportTimelineCSV() {
		const tl = $timeline;
		if (tl.length === 0) return;
		const csv = timelineToCSV(tl);
		const slug = $model.name.toLowerCase().replace(/\s+/g, '-');
		downloadCSV(csv, `${slug}_zeitverlauf.csv`);
		showExportMenu = false;
	}

	function exportNodeCSV() {
		const tl = $timeline;
		if (tl.length === 0) return;
		const csv = nodeMetricsToCSV(tl[tl.length - 1]);
		const slug = $model.name.toLowerCase().replace(/\s+/g, '-');
		downloadCSV(csv, `${slug}_prozessschritte.csv`);
		showExportMenu = false;
	}

	// overviewCards replaced by AnalyticsSummary component
</script>

<svelte:window onclick={handleBodyClick} />

<div class="dashboard">
	{#if !hasData && activeTab !== 'compare'}
		<div class="empty-state">
			<div class="empty-icon">📊</div>
			<p class="empty-title">Keine Simulationsergebnisse</p>
			<p class="empty-desc">Starten Sie zuerst eine Simulation, dann wechseln Sie zur Analyse.</p>
			<div class="empty-actions">
				<button class="btn btn-primary" onclick={() => editorMode.set('simulation')}>
					Zur Simulation
				</button>
				<button class="btn" onclick={() => activeTab = 'compare'}>
					Szenarien vergleichen
				</button>
			</div>
		</div>
	{:else}
		<div class="tab-bar">
			{#each tabs as tab}
				<button
					class="tab"
					class:active={activeTab === tab.id}
					onclick={() => (activeTab = tab.id)}
				>
					<span class="tab-icon">{tab.icon}</span>
					{tab.label}
				</button>
			{/each}
			<div class="tab-bar-spacer"></div>
			{#if hasRuns}
				<button
					class="btn btn-sm"
					class:active={showRunHistory}
					onclick={() => showRunHistory = !showRunHistory}
					title="Simulations-Runs anzeigen"
				>
					📋 Runs ({$scenarioStore.length})
				</button>
			{/if}
			{#if hasData}
				<div class="export-dropdown" bind:this={exportRef}>
					<button class="btn btn-sm export-btn" onclick={() => showExportMenu = !showExportMenu}>
						📥 CSV Export
					</button>
					{#if showExportMenu}
						<div class="export-menu">
							<button class="export-menu-item" onclick={exportEntityCSV}>
								Aufträge (Entity-Metriken)
							</button>
							<button class="export-menu-item" onclick={exportTimelineCSV}>
								Zeitverlauf (pro Intervall)
							</button>
							<button class="export-menu-item" onclick={exportNodeCSV}>
								Prozessschritte (Endwerte)
							</button>
						</div>
					{/if}
				</div>
			{/if}
		</div>

		{#if showRunHistory}
			<div class="run-history-section">
				<RunHistoryPanel
					onSelectRun={handleSelectRun}
					onCompare={handleCompareRuns}
				/>
			</div>
		{/if}

		<div class="tab-content">
			{#if activeTab === 'overview'}
				<AnalyticsSummary metrics={$finalMetrics} runName={$model.name} />
				<div class="overview-charts">
					<ThroughputCharts />
				</div>
			{:else if activeTab === 'throughput'}
				<ThroughputCharts />
			{:else if activeTab === 'leadtime'}
				<LeadTimeCharts />
			{:else if activeTab === 'flow'}
				<FlowDiagrams />
			{:else if activeTab === 'resources'}
				<ResourceCharts />
			{:else if activeTab === 'bottlenecks'}
				<BottleneckView />
			{:else if activeTab === 'sankey'}
				<SankeyChart />
			{:else if activeTab === 'heatmap'}
				<UtilizationHeatmap />
			{:else if activeTab === 'fairness'}
				<FairnessView />
			{:else if activeTab === 'compare'}
				<ScenarioComparison />
			{/if}
		</div>
	{/if}
</div>

<style>
	.dashboard { height: 100%; overflow-y: auto; background: var(--bg-app); }

	/* .empty-state/.empty-icon/.empty-title/.empty-desc base → app.css; local overrides: */
	.empty-state {
		display: flex; flex-direction: column; align-items: center; justify-content: center;
		height: 100%; gap: var(--space-3); padding: var(--space-8);
	}
	.empty-icon { font-size: 48px; }
	.empty-title { font-size: var(--text-xl); }
	.empty-actions { display: flex; gap: var(--space-2); }

	.tab-bar {
		display: flex; gap: 0; border-bottom: 1px solid var(--border-color);
		background: var(--bg-panel); padding: 0 var(--space-4);
		position: sticky; top: 0; z-index: 5;
		overflow-x: auto; align-items: center;
	}
	.tab-bar-spacer { flex: 1; }
	.tab {
		display: flex; align-items: center; gap: var(--space-1);
		padding: var(--space-3) var(--space-3); border: none;
		border-bottom: 2px solid transparent;
		background: transparent; font-family: var(--font-body);
		font-size: var(--text-sm); font-weight: 500;
		color: var(--text-secondary); cursor: pointer; transition: all 0.12s;
		white-space: nowrap; flex-shrink: 0;
	}
	.tab:hover { color: var(--text-primary); }
	.tab.active { color: var(--blue-600); border-bottom-color: var(--blue-600); }
	.tab-icon { font-size: 14px; }

	.tab-content { padding: var(--space-6); }

	.run-history-section {
		padding: var(--space-4) var(--space-6);
		border-bottom: 1px solid var(--border-color);
		background: var(--bg-secondary);
		max-height: 350px;
		overflow-y: auto;
	}

	.overview-charts { margin-top: var(--space-4); }

	/* ─── Export Dropdown ──────────────────────────────────────── */
	.export-dropdown {
		position: relative;
		flex-shrink: 0;
		margin-left: var(--space-2);
	}
	.export-btn {
		white-space: nowrap;
	}
	.export-menu {
		position: absolute;
		right: 0;
		top: 100%;
		background: var(--bg-panel);
		border: 1px solid var(--border-color);
		border-radius: var(--radius-md);
		box-shadow: var(--shadow-md);
		z-index: 20;
		min-width: 200px;
		padding: var(--space-1);
	}
	.export-menu-item {
		display: block;
		width: 100%;
		text-align: left;
		padding: var(--space-2) var(--space-3);
		border: none;
		background: transparent;
		font-family: var(--font-body);
		font-size: var(--text-sm);
		color: var(--text-primary);
		cursor: pointer;
		border-radius: var(--radius-sm);
	}
	.export-menu-item:hover {
		background: var(--bg-hover);
	}
</style>
