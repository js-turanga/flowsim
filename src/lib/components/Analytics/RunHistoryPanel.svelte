<script lang="ts">
	import { scenarioStore, type SavedScenario } from '$stores/simulation';
	import { formatDate, formatSeconds } from '$utils/format';
	import Sparkline from '$components/shared/Sparkline.svelte';

	type Props = {
		onSelectRun?: (scenario: SavedScenario) => void;
		onCompare?: (ids: string[]) => void;
		selectedRunIds?: string[];
	};

	let { onSelectRun, onCompare, selectedRunIds = [] }: Props = $props();

	let compareMode = $state(false);
	let selectedForCompare = $state<Set<string>>(new Set());

	function formatDuration(metrics: SavedScenario['metrics']): string {
		if (!metrics) return '—';
		return formatSeconds(metrics.avgLeadTime);
	}

	function toggleCompareItem(id: string) {
		selectedForCompare = new Set(selectedForCompare);
		if (selectedForCompare.has(id)) {
			selectedForCompare.delete(id);
		} else if (selectedForCompare.size < 4) {
			selectedForCompare.add(id);
		}
	}

	function handleCompare() {
		if (selectedForCompare.size >= 2) {
			onCompare?.([...selectedForCompare]);
		}
	}

	function efficiencyColor(eff: number): string {
		if (eff >= 80) return 'var(--emerald-400)';
		if (eff >= 40) return 'var(--amber-400)';
		return 'var(--red-400)';
	}
</script>

<div class="run-history">
	<div class="rh-header">
		<h3 class="rh-title">Simulations-Runs</h3>
		<div class="rh-actions">
			{#if $scenarioStore.length >= 2}
				<button
					class="btn btn-sm"
					class:active={compareMode}
					onclick={() => { compareMode = !compareMode; selectedForCompare.clear(); }}
				>
					{compareMode ? '✕ Abbrechen' : '⚖ Vergleichen'}
				</button>
			{/if}
		</div>
	</div>

	{#if compareMode && selectedForCompare.size >= 2}
		<div class="compare-bar">
			<span class="compare-count">{selectedForCompare.size} ausgewählt</span>
			<button class="btn btn-sm btn-primary" onclick={handleCompare}>
				Vergleich starten →
			</button>
		</div>
	{/if}

	{#if $scenarioStore.length === 0}
		<div class="rh-empty">
			<span class="rh-empty-icon">📊</span>
			<p>Noch keine Simulation durchgeführt.</p>
			<p class="rh-empty-hint">Wechseln Sie in den Simulation-Modus und starten Sie einen Run.</p>
		</div>
	{:else}
		<div class="run-list">
			{#each $scenarioStore as run (run.id)}
				{@const isSelected = selectedRunIds.includes(run.id)}
				{@const isCompareSelected = selectedForCompare.has(run.id)}
				<button
					class="run-card"
					class:selected={isSelected}
					class:compare-selected={isCompareSelected}
					onclick={() => {
						if (compareMode) {
							toggleCompareItem(run.id);
						} else {
							onSelectRun?.(run);
						}
					}}
				>
					{#if compareMode}
						<div class="compare-check" class:checked={isCompareSelected}>
							{isCompareSelected ? '✓' : ''}
						</div>
					{/if}

					<div class="run-info">
						<div class="run-top">
							<span class="run-name">{run.name}</span>
							<span class="run-date">{formatDate(run.timestamp, false)}</span>
						</div>
						{#if run.description}
							<span class="run-desc">{run.description}</span>
						{/if}
					</div>

					{#if run.metrics}
						<div class="run-metrics">
							<div class="rm-cell">
								<span class="rm-label">Abgeschlossen</span>
								<span class="rm-value">{run.metrics.entitiesCompleted}</span>
							</div>
							<div class="rm-cell">
								<span class="rm-label">Ø Lead Time</span>
								<span class="rm-value">{formatDuration(run.metrics)}</span>
							</div>
							<div class="rm-cell">
								<span class="rm-label">Throughput/h</span>
								<span class="rm-value">{run.metrics.throughput.toFixed(1)}</span>
							</div>
							<div class="rm-cell">
								<span class="rm-label">Flow Eff.</span>
								<span class="rm-value" style:color={efficiencyColor(run.metrics.flowEfficiency * 100)}>
									{(run.metrics.flowEfficiency * 100).toFixed(0)}%
								</span>
							</div>
						</div>
					{/if}
				</button>
			{/each}
		</div>
	{/if}
</div>

<style>
	.run-history {
		background: var(--bg-panel);
		border: 1px solid var(--border-color);
		border-radius: var(--radius-lg);
		overflow: hidden;
	}

	.rh-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 12px 16px 8px;
	}

	.rh-title {
		font-size: var(--text-sm);
		font-weight: 600;
		color: var(--text-primary);
		margin: 0;
	}

	.rh-actions { display: flex; gap: 4px; }
	.rh-actions .active { color: var(--blue-400); border-color: var(--blue-500); }

	.compare-bar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 6px 16px;
		background: var(--bg-blue-subtle, rgba(59,130,246,0.06));
		border-top: 1px solid var(--border-blue-subtle, rgba(56,139,253,0.2));
		border-bottom: 1px solid var(--border-blue-subtle, rgba(56,139,253,0.2));
	}
	.compare-count {
		font-size: var(--text-xs);
		color: var(--blue-400);
		font-weight: 500;
	}

	.rh-empty {
		padding: 32px 16px;
		text-align: center;
	}
	.rh-empty-icon { font-size: 32px; display: block; margin-bottom: 8px; }
	.rh-empty p { font-size: var(--text-sm); color: var(--text-secondary); margin: 0 0 4px; }
	.rh-empty-hint { font-size: var(--text-xs); color: var(--text-tertiary); }

	.run-list {
		display: flex;
		flex-direction: column;
		gap: 1px;
		background: var(--border-color);
	}

	.run-card {
		display: flex;
		flex-direction: column;
		gap: 6px;
		padding: 10px 16px;
		background: var(--bg-panel);
		border: none;
		cursor: pointer;
		text-align: left;
		font-family: var(--font-sans);
		transition: background 0.12s;
		width: 100%;
	}
	.run-card:hover { background: var(--bg-hover); }
	.run-card.selected { background: var(--bg-active); box-shadow: inset 3px 0 0 var(--blue-500); }
	.run-card.compare-selected { box-shadow: inset 3px 0 0 var(--blue-400); background: var(--bg-blue-subtle, rgba(59,130,246,0.04)); }

	.compare-check {
		width: 18px; height: 18px;
		border: 2px solid var(--border-strong);
		border-radius: 4px;
		display: flex; align-items: center; justify-content: center;
		font-size: 11px; font-weight: 700;
		color: transparent;
		flex-shrink: 0;
		transition: all 0.1s;
		position: absolute;
		left: 4px;
		top: 10px;
	}
	.compare-check.checked {
		background: var(--blue-500);
		border-color: var(--blue-500);
		color: #fff;
	}

	.run-info { display: flex; flex-direction: column; gap: 2px; }
	.run-top { display: flex; justify-content: space-between; align-items: baseline; }
	.run-name { font-size: var(--text-sm); font-weight: 600; color: var(--text-primary); }
	.run-date { font-size: 10px; color: var(--text-tertiary); font-family: var(--font-mono); }
	.run-desc { font-size: var(--text-xs); color: var(--text-tertiary); }

	.run-metrics {
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		gap: 4px;
	}
	.rm-cell { display: flex; flex-direction: column; gap: 1px; }
	.rm-label { font-size: 9px; color: var(--text-tertiary); }
	.rm-value { font-size: 12px; font-family: var(--font-mono); font-weight: 600; color: var(--text-primary); }
</style>
