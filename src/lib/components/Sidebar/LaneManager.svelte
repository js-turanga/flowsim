<!--
  ED-053: Lane Manager
  Sidebar panel for managing swimlanes – add, select, delete, toggle visibility.
-->
<script lang="ts">
	import { lanes, selectedLaneId, addLane, removeLane } from '$stores/model';
	import { showLanes, laneOrientation } from '$stores/ui';
	import type { SwimLane } from '$lib/types';

	const sortedLanes = $derived(
		[...$lanes].sort((a, b) => a.order - b.order)
	);

	function handleAddLane() {
		const id = addLane();
		showLanes.set(true);
	}

	function handleSelectLane(id: string) {
		selectedLaneId.set(id);
	}

	function handleToggleLanes() {
		showLanes.update(v => !v);
	}

	function handleOrientationToggle() {
		laneOrientation.update(v => v === 'horizontal' ? 'vertical' : 'horizontal');
	}
</script>

<div class="lane-manager">
	<div class="section-header">
		<h4>🏊 Swimlanes</h4>
		<div class="header-actions">
			<button
				class="btn btn-icon btn-xs"
				class:active={$showLanes}
				onclick={handleToggleLanes}
				title={$showLanes ? 'Lanes ausblenden' : 'Lanes einblenden'}
			>
				{$showLanes ? '👁' : '👁‍🗨'}
			</button>
			<button
				class="btn btn-icon btn-xs"
				onclick={handleOrientationToggle}
				title={$laneOrientation === 'horizontal' ? 'Zu vertikal wechseln' : 'Zu horizontal wechseln'}
			>
				{$laneOrientation === 'horizontal' ? '↔' : '↕'}
			</button>
		</div>
	</div>

	{#if sortedLanes.length > 0}
		<div class="lane-list">
			{#each sortedLanes as lane (lane.id)}
				<button
					class="lane-item"
					class:selected={$selectedLaneId === lane.id}
					onclick={() => handleSelectLane(lane.id)}
				>
					<span class="lane-swatch" style:background={lane.color}></span>
					<span class="lane-name">{lane.name}</span>
					<button
						class="btn btn-icon btn-xs remove-btn"
						onclick={(e) => { e.stopPropagation(); removeLane(lane.id); }}
						title="Lane löschen"
					>✕</button>
				</button>
			{/each}
		</div>
	{:else}
		<p class="empty-hint">
			Keine Lanes definiert. Lanes gruppieren Stages nach Verantwortungsbereich.
		</p>
	{/if}

	<button class="btn btn-sm add-lane-btn" onclick={handleAddLane}>
		+ Lane hinzufügen
	</button>
</div>

<style>
	.lane-manager {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}

	.section-header {
		display: flex;
		justify-content: space-between;
		align-items: center;
	}

	.section-header h4 {
		font-size: var(--text-sm);
		font-weight: 600;
		color: var(--text-primary);
		margin: 0;
	}

	.header-actions {
		display: flex;
		gap: 2px;
	}

	.header-actions .active {
		color: var(--blue-500);
	}

	.lane-list {
		display: flex;
		flex-direction: column;
		gap: 2px;
	}

	.lane-item {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 5px 8px;
		border: 1px solid transparent;
		border-radius: var(--radius-sm);
		background: transparent;
		cursor: pointer;
		font-size: var(--text-sm);
		color: var(--text-primary);
		text-align: left;
		width: 100%;
		transition: background 0.1s, border-color 0.1s;
	}

	.lane-item:hover {
		background: var(--bg-hover);
	}

	.lane-item.selected {
		background: var(--bg-selected, var(--bg-hover));
		border-color: var(--blue-400);
	}

	.lane-swatch {
		width: 12px;
		height: 12px;
		border-radius: 3px;
		flex-shrink: 0;
		border: 1px solid rgba(0, 0, 0, 0.1);
	}

	.lane-name {
		flex: 1;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.remove-btn {
		opacity: 0;
		color: var(--text-tertiary);
		transition: opacity 0.1s;
	}

	.lane-item:hover .remove-btn {
		opacity: 1;
	}

	.remove-btn:hover {
		color: var(--red-500) !important;
	}

	.empty-hint {
		font-size: var(--text-xs);
		color: var(--text-tertiary);
		margin: 0;
		line-height: 1.4;
	}

	.add-lane-btn {
		width: 100%;
		margin-top: 4px;
	}
</style>
