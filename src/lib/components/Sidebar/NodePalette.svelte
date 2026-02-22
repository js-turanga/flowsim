<script lang="ts">
	import { NODE_VISUALS } from '$converters/model-converter';
	import { addNode } from '$stores/model';
	import type { NodeType } from '$lib/types';

	const nodeTypes: { type: NodeType; description: string }[] = [
		{ type: 'entry', description: 'Auftragseingang (Source) — erzeugt neue Aufträge' },
		{ type: 'atomic', description: 'Einzelner Prozessschritt — verarbeitet Aufträge' },
		{ type: 'composite', description: 'Sub-Prozess-Gruppe — enthält mehrere Schritte' },
		{ type: 'exit', description: 'Auftragsausgang (Sink) — sammelt fertige Aufträge' }
	];

	// Click to add (fallback)
	function handleAdd(type: NodeType) {
		const offset = Math.random() * 100;
		addNode(type, { x: 200 + offset, y: 150 + offset });
	}

	// Drag & Drop (ED-003)
	function handleDragStart(e: DragEvent, type: NodeType) {
		if (!e.dataTransfer) return;
		e.dataTransfer.setData('application/synamo-node-type', type);
		e.dataTransfer.effectAllowed = 'move';
	}
</script>

<div class="panel-section">
	<div class="panel-header">Prozessschritte</div>
	<p class="palette-hint">Auf Canvas ziehen oder klicken zum Hinzufügen</p>
	<div class="palette">
		{#each nodeTypes as { type, description }}
			{@const v = NODE_VISUALS[type]}
			<button
				class="palette-item"
				onclick={() => handleAdd(type)}
				title={description}
				draggable="true"
				ondragstart={(e) => handleDragStart(e, type)}
			>
				<span class="palette-icon" style:color={v.color}>{v.icon}</span>
				<span class="palette-label">{v.label}</span>
				<span class="palette-plus">+</span>
			</button>
		{/each}
	</div>
</div>

<style>
	.palette-hint {
		font-size: var(--text-xs);
		color: var(--text-tertiary);
		padding: 0 var(--space-3);
		margin: 0;
	}

	.palette {
		padding: var(--space-2) var(--space-3);
		display: flex;
		flex-direction: column;
		gap: 2px;
	}

	.palette-item {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		padding: 6px 8px;
		border: 1px solid transparent;
		border-radius: var(--radius-sm);
		background: transparent;
		font-family: var(--font-body);
		font-size: var(--text-sm);
		color: var(--text-primary);
		cursor: grab;
		transition: all 0.1s;
		text-align: left;
		width: 100%;
	}

	.palette-item:hover {
		background: var(--bg-hover);
		border-color: var(--border-color);
	}

	.palette-item:active {
		cursor: grabbing;
	}

	.palette-icon {
		font-size: 14px;
		width: 20px;
		text-align: center;
		flex-shrink: 0;
	}

	.palette-label {
		flex: 1;
		font-weight: 500;
	}

	.palette-plus {
		font-size: var(--text-lg);
		color: var(--text-tertiary);
		opacity: 0;
		transition: opacity 0.1s;
	}

	.palette-item:hover .palette-plus {
		opacity: 1;
	}
</style>
