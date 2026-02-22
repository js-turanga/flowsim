<!--
  ED-053: Swimlane Properties
  Configuration panel for editing lane name, color, and node assignments.
-->
<script lang="ts">
	import FieldHint from '$lib/components/shared/FieldHint.svelte';
	import {
		selectedLaneId,
		selectedLane,
		lanes,
		nodes,
		updateLane,
		removeLane,
		assignNodeToLane,
		reorderLanes
	} from '$stores/model';
	import type { SwimLane } from '$lib/types';

	const lane = $derived($selectedLane);
	const allLanes = $derived($lanes);
	const allNodes = $derived($nodes);

	// Nodes assigned to this lane
	const assignedNodes = $derived(
		lane ? allNodes.filter(n => n.laneId === lane.id) : []
	);

	// Nodes NOT assigned to any lane (available for assignment)
	const unassignedNodes = $derived(
		allNodes.filter(n => !n.laneId)
	);

	// Preset colors
	const PRESET_COLORS = [
		'#dbeafe', '#bfdbfe', // blue
		'#fce7f3', '#fbcfe8', // pink
		'#d1fae5', '#a7f3d0', // emerald
		'#fef3c7', '#fde68a', // amber
		'#ede9fe', '#ddd6fe', // violet
		'#ccfbf1', '#99f6e4', // teal
		'#fee2e2', '#fecaca', // red
		'#e0e7ff', '#c7d2fe', // indigo
	];

	function handleNameChange(e: Event) {
		if (!lane) return;
		const val = (e.target as HTMLInputElement).value;
		updateLane(lane.id, { name: val });
	}

	function handleColorChange(color: string) {
		if (!lane) return;
		updateLane(lane.id, { color });
	}

	function handleDelete() {
		if (!lane) return;
		removeLane(lane.id);
	}

	function handleAssignNode(nodeId: string) {
		if (!lane) return;
		assignNodeToLane(nodeId, lane.id);
	}

	function handleUnassignNode(nodeId: string) {
		assignNodeToLane(nodeId, undefined);
	}

	// Move lane up/down in order
	function handleMoveUp() {
		if (!lane || lane.order === 0) return;
		const sorted = [...allLanes].sort((a, b) => a.order - b.order);
		const idx = sorted.findIndex(l => l.id === lane.id);
		if (idx <= 0) return;
		const ids = sorted.map(l => l.id);
		[ids[idx - 1], ids[idx]] = [ids[idx], ids[idx - 1]];
		reorderLanes(ids);
	}

	function handleMoveDown() {
		if (!lane) return;
		const sorted = [...allLanes].sort((a, b) => a.order - b.order);
		const idx = sorted.findIndex(l => l.id === lane.id);
		if (idx >= sorted.length - 1) return;
		const ids = sorted.map(l => l.id);
		[ids[idx], ids[idx + 1]] = [ids[idx + 1], ids[idx]];
		reorderLanes(ids);
	}
</script>

{#if lane}
<div class="lane-properties">
	<div class="prop-header">
		<h3>🏊 Swimlane</h3>
		<button class="btn btn-icon btn-sm danger" onclick={handleDelete} title="Lane löschen">✕</button>
	</div>

	<!-- Name -->
	<div class="prop-section">
		<label class="label">
			Name
			<FieldHint text="Bezeichnung der Swimlane (z.B. Abteilung, Verantwortungsbereich, System)." />
		</label>
		<input
			class="input"
			type="text"
			value={lane.name}
			onchange={handleNameChange}
			placeholder="Lane-Name"
		/>
	</div>

	<!-- Color -->
	<div class="prop-section">
		<label class="label">
			Farbe
			<FieldHint text="Hintergrundfarbe der Lane im Canvas." />
		</label>
		<div class="color-grid">
			{#each PRESET_COLORS as color}
				<button
					class="color-swatch"
					class:active={lane.color === color}
					style:background={color}
					onclick={() => handleColorChange(color)}
					title={color}
				></button>
			{/each}
		</div>
	</div>

	<!-- Order -->
	<div class="prop-section">
		<label class="label">
			Reihenfolge
			<FieldHint text="Position der Lane im Canvas. Lanes werden von oben nach unten (horizontal) oder links nach rechts (vertikal) sortiert." />
		</label>
		<div class="order-controls">
			<button class="btn btn-sm" onclick={handleMoveUp} disabled={lane.order === 0}>↑ Hoch</button>
			<span class="order-pos">Position {lane.order + 1} / {allLanes.length}</span>
			<button class="btn btn-sm" onclick={handleMoveDown} disabled={lane.order >= allLanes.length - 1}>↓ Runter</button>
		</div>
	</div>

	<!-- Assigned Nodes -->
	<div class="prop-section">
		<label class="label">
			Zugewiesene Prozessschritte ({assignedNodes.length})
			<FieldHint text="Stages die dieser Lane zugeordnet sind. Alternativ: Nodes per Drag in die Lane ziehen." />
		</label>
		{#if assignedNodes.length > 0}
			<div class="node-list">
				{#each assignedNodes as node}
					<div class="node-item">
						<span class="node-icon">
							{node.type === 'entry' ? '▶' : node.type === 'exit' ? '⏹' : '⚙'}
						</span>
						<span class="node-name">{node.name}</span>
						<button
							class="btn btn-icon btn-xs"
							onclick={() => handleUnassignNode(node.id)}
							title="Aus Lane entfernen"
						>✕</button>
					</div>
				{/each}
			</div>
		{:else}
			<p class="hint">Keine Stages zugewiesen. Ziehe Nodes in die Lane oder weise sie hier zu.</p>
		{/if}
	</div>

	<!-- Add unassigned nodes -->
	{#if unassignedNodes.length > 0}
		<div class="prop-section">
			<label class="label">Verfügbare Stages</label>
			<div class="node-list available">
				{#each unassignedNodes as node}
					<button class="node-item clickable" onclick={() => handleAssignNode(node.id)}>
						<span class="node-icon">
							{node.type === 'entry' ? '▶' : node.type === 'exit' ? '⏹' : '⚙'}
						</span>
						<span class="node-name">{node.name}</span>
						<span class="add-icon">+</span>
					</button>
				{/each}
			</div>
		</div>
	{/if}
</div>
{/if}

<style>
	.lane-properties {
		padding: 12px;
		display: flex;
		flex-direction: column;
		gap: 16px;
	}

	.prop-header {
		display: flex;
		justify-content: space-between;
		align-items: center;
	}

	.prop-header h3 {
		font-size: var(--text-base);
		font-weight: 600;
		color: var(--text-primary);
		margin: 0;
	}

	.prop-section {
		display: flex;
		flex-direction: column;
		gap: 6px;
	}

	.color-grid {
		display: grid;
		grid-template-columns: repeat(8, 1fr);
		gap: 4px;
	}

	.color-swatch {
		width: 100%;
		aspect-ratio: 1;
		border: 2px solid transparent;
		border-radius: 4px;
		cursor: pointer;
		transition: border-color 0.1s, transform 0.1s;
	}

	.color-swatch:hover {
		transform: scale(1.15);
	}

	.color-swatch.active {
		border-color: var(--text-primary);
		box-shadow: 0 0 0 1px var(--bg-panel);
	}

	.order-controls {
		display: flex;
		align-items: center;
		gap: 8px;
	}

	.order-pos {
		flex: 1;
		text-align: center;
		font-size: var(--text-sm);
		color: var(--text-secondary);
	}

	.node-list {
		display: flex;
		flex-direction: column;
		gap: 2px;
	}

	.node-item {
		display: flex;
		align-items: center;
		gap: 6px;
		padding: 4px 8px;
		border-radius: var(--radius-sm);
		font-size: var(--text-sm);
		background: var(--bg-input);
		border: none;
		color: var(--text-primary);
		text-align: left;
		width: 100%;
	}

	.node-item.clickable {
		cursor: pointer;
		background: transparent;
		border: 1px dashed var(--border-color);
	}

	.node-item.clickable:hover {
		background: var(--bg-hover);
		border-color: var(--blue-400);
	}

	.node-icon {
		flex-shrink: 0;
		font-size: 12px;
	}

	.node-name {
		flex: 1;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.add-icon {
		color: var(--blue-500);
		font-weight: 600;
	}

	.hint {
		font-size: var(--text-xs);
		color: var(--text-tertiary);
		font-style: italic;
		margin: 0;
	}

	.danger {
		color: var(--red-500);
	}
</style>
