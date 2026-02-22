<script lang="ts">
	import {
		resources,
		addResource,
		removeResource,
		selectedResourceId
	} from '$stores/model';

	function handleAdd() {
		addResource();
	}
</script>

<div class="panel-section">
	<div class="panel-header">
		Ressourcen
		<button class="btn btn-sm btn-icon" onclick={handleAdd} title="Ressource hinzufügen">+</button>
	</div>
	<div class="resource-list">
		{#if $resources.length === 0}
			<p class="empty-hint">Keine Ressourcen. Fügen Sie Ressourcen hinzu, um sie Prozessschritten zuzuweisen.</p>
		{:else}
			{#each $resources as resource (resource.id)}
				<button
					class="list-item"
					class:selected={$selectedResourceId === resource.id}
					onclick={() => selectedResourceId.set(resource.id)}
				>
					<span class="item-icon">
						{resource.type === 'human' ? '👤' : resource.type === 'machine' ? '⚙' : '🖥'}
					</span>
					<span class="item-details">
						<span class="item-name">{resource.name}</span>
						{#if resource.group}
							<span class="item-group">{resource.group}</span>
						{/if}
					</span>
					<span class="item-count badge badge-blue">{resource.count}</span>
				</button>
			{/each}
		{/if}
	</div>
</div>

<style>
	.resource-list {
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
	.item-details { flex: 1; display: flex; flex-direction: column; min-width: 0; }
	.item-name { flex: 1; font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
	.item-group { font-size: 9px; color: var(--text-tertiary); line-height: 1.2; }
	.item-count { flex-shrink: 0; }
</style>
