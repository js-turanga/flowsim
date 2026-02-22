<script lang="ts">
	import { showMiniMap, showGrid, showLanes, layoutDirection, notationMode } from '$stores/ui';
	import { modelStats, isModelValid, lanes } from '$stores/model';

	type Props = {
		onAutoLayout: () => void;
		onFitView?: () => void;
	};

	let { onAutoLayout, onFitView }: Props = $props();
</script>

<div class="toolbar">
	<div class="toolbar-left">
		<button class="btn btn-sm" onclick={onAutoLayout} title="Knoten automatisch anordnen" aria-label="Auto-Layout">
			⊞ Auto-Layout
		</button>

		<button class="btn btn-sm btn-icon" onclick={() => onFitView?.()} title="Alle Knoten in Ansicht einpassen (Ctrl+0)" aria-label="Fit to View">
			⊡
		</button>

		<button
			class="btn btn-sm btn-icon"
			class:active={$layoutDirection === 'LR'}
			onclick={() => layoutDirection.set($layoutDirection === 'LR' ? 'TB' : 'LR')}
			title={$layoutDirection === 'LR' ? 'Wechsel zu Vertikal' : 'Wechsel zu Horizontal'}
			aria-label="Layout-Richtung wechseln"
		>
			{$layoutDirection === 'LR' ? '→' : '↓'}
		</button>

		<span class="toolbar-sep"></span>

		<button
			class="btn btn-sm btn-icon"
			class:active={$showGrid}
			onclick={() => showGrid.update(v => !v)}
			title="Raster ein-/ausblenden"
			aria-label="Raster ein-/ausblenden"
			aria-pressed={$showGrid}
		>
			▦
		</button>

		<button
			class="btn btn-sm btn-icon"
			class:active={$showMiniMap}
			onclick={() => showMiniMap.update(v => !v)}
			title="Minimap ein-/ausblenden"
			aria-label="Minimap ein-/ausblenden"
			aria-pressed={$showMiniMap}
		>
			◱
		</button>

		<!-- ED-053: Swimlane toggle -->
		{#if $lanes.length > 0}
			<button
				class="btn btn-sm btn-icon"
				class:active={$showLanes}
				onclick={() => showLanes.update(v => !v)}
				title="Swimlanes ein-/ausblenden"
				aria-label="Swimlanes ein-/ausblenden"
				aria-pressed={$showLanes}
			>
				🏊
			</button>
		{/if}

		<span class="toolbar-sep"></span>

		<!-- ED-050: Notation Mode -->
		<div class="notation-group">
			<button
				class="btn btn-xs"
				class:active={$notationMode === 'standard'}
				onclick={() => notationMode.set('standard')}
				title="Standard Flow-Darstellung"
			>Flow</button>
			<button
				class="btn btn-xs notation-disabled"
				disabled
				title="Value Stream Map (Geplant)"
			>VSM</button>
			<button
				class="btn btn-xs notation-disabled"
				disabled
				title="BPMN-Notation (Geplant)"
			>BPMN</button>
		</div>
	</div>

	<div class="toolbar-right">
		<span class="stat mono">
			{$modelStats.nodeCount} Schritte
		</span>
		<span class="stat mono">
			{$modelStats.flowCount} Flows
		</span>
		<span class="stat mono">
			{$modelStats.resourceCount} Res.
		</span>
		{#if $modelStats.entityCount > 0}
			<span class="stat mono">
				{$modelStats.entityCount} Aufträge
			</span>
		{/if}

		{#if !$isModelValid}
			<span class="badge badge-amber">Warnungen</span>
		{:else if $modelStats.nodeCount > 0}
			<span class="badge badge-green">Gültig</span>
		{/if}
	</div>
</div>

<style>
	.toolbar {
		height: var(--toolbar-height);
		border-bottom: 1px solid var(--border-color);
		background: var(--bg-panel);
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 0 var(--space-3);
		flex-shrink: 0;
	}

	.toolbar-left,
	.toolbar-right {
		display: flex;
		align-items: center;
		gap: var(--space-2);
	}

	.toolbar-sep {
		width: 1px;
		height: 16px;
		background: var(--border-color);
	}

	.active {
		background: var(--bg-blue-subtle);
		border-color: var(--border-blue-subtle);
		color: var(--blue-600);
	}

	.stat {
		font-size: var(--text-xs);
		color: var(--text-tertiary);
	}

	.notation-group {
		display: flex;
		gap: 2px;
	}

	.notation-disabled {
		opacity: 0.4;
		cursor: not-allowed !important;
	}
</style>
