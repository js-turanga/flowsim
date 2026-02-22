<script lang="ts">
	import NodePalette from './NodePalette.svelte';
	import ResourceList from './ResourceList.svelte';
	import EntityList from './EntityList.svelte';
	import SimConfigPanel from './SimConfigPanel.svelte';
	import ModelLibrary from './ModelLibrary.svelte';
	import TemplateLibrary from './TemplateLibrary.svelte';
	import VersionHistoryPanel from './VersionHistoryPanel.svelte';
	import LaneManager from './LaneManager.svelte';
	import { editorMode } from '$stores/ui';
	import { simulationState, finalMetrics, currentMetrics } from '$stores/simulation';

	let activeSection = $state<'palette' | 'library' | 'templates'>('palette');

	// Use final metrics when available (complete), else current snapshot metrics
	const metrics = $derived($finalMetrics ?? $currentMetrics);
</script>

<div class="sidebar">
	{#if $editorMode === 'modeling'}
		<div class="sidebar-tabs">
			<button class="stab" class:active={activeSection === 'palette'} onclick={() => activeSection = 'palette'}>
				Bausteine
			</button>
			<button class="stab" class:active={activeSection === 'templates'} onclick={() => activeSection = 'templates'}>
				Vorlagen
			</button>
			<button class="stab" class:active={activeSection === 'library'} onclick={() => activeSection = 'library'}>
				Bibliothek
			</button>
		</div>
		{#if activeSection === 'palette'}
			<NodePalette />
			<ResourceList />
			<EntityList />
			<LaneManager />
			<SimConfigPanel />
		{:else if activeSection === 'templates'}
			<TemplateLibrary />
		{:else}
			<ModelLibrary />
			<VersionHistoryPanel />
		{/if}
	{:else if $editorMode === 'simulation'}
		<div class="panel-section">
			<div class="panel-header">Simulation</div>
			<div class="panel-body">
				{#if $simulationState === 'idle'}
					<p class="text-sm text-secondary">
						Modell konfigurieren und Play drücken um zu starten.
					</p>
				{:else if $simulationState === 'running'}
					<p class="text-sm text-secondary">
						Simulation läuft...
					</p>
				{:else if $simulationState === 'paused'}
					<p class="text-sm text-secondary">
						Simulation pausiert.
					</p>
				{:else if $simulationState === 'completed'}
					<p class="text-sm text-secondary" style="margin-bottom: var(--space-3)">
						Simulation abgeschlossen.
					</p>
					{#if metrics}
						<div class="sim-summary">
							<div class="summary-row">
								<span class="summary-label">Abgeschlossen</span>
								<span class="summary-value mono">{metrics.entitiesCompleted ?? '–'}</span>
							</div>
							<div class="summary-row">
								<span class="summary-label">Durchsatz</span>
								<span class="summary-value mono">{(metrics.throughput ?? 0).toFixed(2)} /Tick</span>
							</div>
							<div class="summary-row">
								<span class="summary-label">Ø Lead Time</span>
								<span class="summary-value mono">{(metrics.avgLeadTime ?? 0).toFixed(1)} h</span>
							</div>
							<div class="summary-row">
								<span class="summary-label">Ø Wartezeit</span>
								<span class="summary-value mono">{(metrics.avgWaitTime ?? 0).toFixed(1)} h</span>
							</div>
							<div class="summary-row">
								<span class="summary-label">Flow-Effizienz</span>
								<span class="summary-value mono">{((metrics.flowEfficiency ?? 0) * 100).toFixed(1)}%</span>
							</div>
						</div>
					{/if}
					<button
						class="btn btn-sm"
						style="margin-top: var(--space-3); width: 100%;"
						onclick={() => editorMode.set('analysis')}
					>
						→ Zur Analyse wechseln
					</button>
				{:else if $simulationState === 'error'}
					<p class="text-sm text-danger">
						Fehler bei der Simulation. Prüfen Sie die Modell-Validierung.
					</p>
				{/if}
			</div>
		</div>
	{/if}
</div>

<style>
	.sidebar {
		height: 100%;
		overflow-y: auto;
	}
	.sidebar-tabs {
		display: flex;
		border-bottom: 1px solid var(--border-color);
	}
	.stab {
		flex: 1;
		padding: var(--space-2) var(--space-3);
		border: none;
		border-bottom: 2px solid transparent;
		background: transparent;
		font-family: var(--font-body);
		font-size: var(--text-xs);
		font-weight: 500;
		color: var(--text-tertiary);
		cursor: pointer;
		transition: all 0.12s;
	}
	.stab:hover { color: var(--text-secondary); }
	.stab.active {
		color: var(--blue-600);
		border-bottom-color: var(--blue-600);
	}

	.sim-summary {
		display: flex;
		flex-direction: column;
		gap: 4px;
		padding: var(--space-2) var(--space-3);
		background: var(--bg-inset);
		border-radius: var(--radius-sm);
		border: 1px solid var(--border-subtle);
	}

	.summary-row {
		display: flex;
		justify-content: space-between;
		align-items: center;
		font-size: var(--text-xs);
	}

	.summary-label {
		color: var(--text-tertiary);
	}

	.summary-value {
		color: var(--text-primary);
		font-weight: 500;
	}

	.text-danger {
		color: var(--red-600);
	}
</style>
