<script lang="ts">
	import { selectedNodeId, selectedFlowId, selectedResourceId } from '$stores/model';
	import type { ValidationMessage } from '$lib/types';

	type Props = { errors: ValidationMessage[] };
	let { errors }: Props = $props();

	const icons = { error: '✕', warning: '⚠', info: 'ℹ' };
	const colors = { error: 'var(--red-500)', warning: 'var(--amber-500)', info: 'var(--blue-500)' };

	function handleClick(err: ValidationMessage) {
		if (err.nodeId) selectedNodeId.set(err.nodeId);
		else if (err.flowId) selectedFlowId.set(err.flowId);
		else if (err.resourceId) selectedResourceId.set(err.resourceId);
	}
</script>

<div class="panel-section">
	<div class="panel-header">Validation</div>
	<div class="validation-list">
		{#each errors as err}
			<button class="validation-item" onclick={() => handleClick(err)}>
				<span class="val-icon" style:color={colors[err.level]}>{icons[err.level]}</span>
				<span class="val-msg">{err.message}</span>
			</button>
		{/each}
	</div>
</div>

<style>
	.validation-list { padding: var(--space-2) var(--space-3); display: flex; flex-direction: column; gap: 2px; }
	.validation-item {
		display: flex; align-items: flex-start; gap: var(--space-2);
		padding: 4px 6px; border: none; border-radius: var(--radius-sm);
		background: transparent; cursor: pointer; text-align: left;
		font-family: var(--font-body); font-size: var(--text-xs);
		color: var(--text-secondary); width: 100%; transition: background 0.1s;
	}
	.validation-item:hover { background: var(--bg-hover); }
	.val-icon { flex-shrink: 0; font-size: 11px; margin-top: 1px; }
	.val-msg { line-height: 1.3; }
</style>
