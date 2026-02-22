<script lang="ts">
	import { entities, addEntity, selectedEntityIndex } from '$stores/model';

	function handleAdd() {
		addEntity();
	}
</script>

<div class="panel-section">
	<div class="panel-header">
		Auftragstypen
		<button class="btn btn-sm btn-icon" onclick={handleAdd} title="Auftragstyp hinzufügen">+</button>
	</div>
	<div class="entity-list">
		{#if $entities.length === 0}
			<p class="empty-hint">Keine Auftragstypen. Fügen Sie Aufträge hinzu, die durch Ihren Prozess fliessen.</p>
		{:else}
			{#each $entities as entity, i (entity.id ?? i)}
				<button
					class="list-item"
					class:selected={$selectedEntityIndex === i}
					onclick={() => selectedEntityIndex.set(i)}
				>
					<span class="item-icon">📦</span>
					<span class="item-name">{entity.type}</span>
					<span class="badge badge-blue mono">{entity.count}</span>
					<span class="item-prio" title="Priorität">{entity.priority ?? 50}</span>
				</button>
			{/each}
		{/if}
	</div>
</div>

<style>
	.entity-list {
		padding: var(--space-2) var(--space-3);
		display: flex;
		flex-direction: column;
		gap: 2px;
	}

	.empty-hint {
		font-size: var(--text-xs);
		color: var(--text-tertiary);
		padding: var(--space-2) var(--space-1);
		line-height: 1.4;
	}

	.list-item {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		padding: 5px 8px;
		border: 1px solid transparent;
		border-radius: var(--radius-sm);
		background: transparent;
		font-family: var(--font-body);
		font-size: var(--text-sm);
		color: var(--text-primary);
		cursor: pointer;
		width: 100%;
		text-align: left;
		transition: all 0.1s;
	}

	.list-item:hover {
		background: var(--bg-hover);
	}

	.list-item.selected {
		background: var(--bg-selected);
		border-color: var(--border-blue-subtle);
	}

	.item-icon { font-size: 13px; flex-shrink: 0; }
	.item-name { flex: 1; font-weight: 500; }
	.item-prio {
		font-size: 10px;
		color: var(--text-tertiary);
		font-family: var(--font-mono);
	}
</style>
