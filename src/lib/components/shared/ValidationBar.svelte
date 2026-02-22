<!--
  UX-020-024: Bottom Validation Bar
  Shows real-time model validation errors/warnings.
  Click navigates to the affected element.
-->
<script lang="ts">
	import { validationErrors } from '$stores/model';
	import type { ValidationMessage } from '$lib/types';

	type Props = {
		visible?: boolean;
		onToggle?: () => void;
		onNavigate?: (nodeId: string) => void;
	};

	let { visible = true, onToggle, onNavigate }: Props = $props();

	const errors = $derived($validationErrors.filter(v => v.level === 'error'));
	const warnings = $derived($validationErrors.filter(v => v.level === 'warning'));
	const totalCount = $derived(errors.length + warnings.length);

	let expandedView = $state(false);

	function handleNavigate(msg: ValidationMessage) {
		if (msg.nodeId && onNavigate) {
			onNavigate(msg.nodeId);
		}
	}

	function getIcon(level: string) {
		return level === 'error' ? '⛔' : '⚠️';
	}
</script>

{#if totalCount > 0}
	<div class="validation-bar" class:expanded={expandedView}>
		<!-- Summary row (always visible) -->
		<div class="bar-summary">
			<button class="bar-toggle" onclick={() => { expandedView = !expandedView; }}>
				{expandedView ? '▼' : '▲'}
			</button>
			<div class="bar-counts">
				{#if errors.length > 0}
					<span class="count-badge error">⛔ {errors.length} {errors.length === 1 ? 'Fehler' : 'Fehler'}</span>
				{/if}
				{#if warnings.length > 0}
					<span class="count-badge warning">⚠️ {warnings.length} {warnings.length === 1 ? 'Warnung' : 'Warnungen'}</span>
				{/if}
			</div>
			{#if errors.length > 0}
				<span class="bar-hint">Simulation blockiert</span>
			{/if}
		</div>

		<!-- Expanded detail list -->
		{#if expandedView}
			<div class="bar-details">
				{#each [...errors, ...warnings] as msg}
					<button
						class="validation-item {msg.level}"
						onclick={() => handleNavigate(msg)}
						disabled={!msg.nodeId}
						title={msg.nodeId ? `Navigieren zu: ${msg.nodeId}` : ''}
					>
						<span class="item-icon">{getIcon(msg.level)}</span>
						<span class="item-text">{msg.message}</span>
						{#if msg.nodeId}
							<span class="item-nav">→</span>
						{/if}
					</button>
				{/each}
			</div>
		{/if}
	</div>
{/if}

<style>
	.validation-bar {
		position: fixed;
		bottom: 0;
		left: 0;
		right: 0;
		background: var(--bg-panel);
		border-top: 2px solid var(--border-color);
		z-index: 100;
		font-size: var(--text-xs);
		box-shadow: 0 -2px 8px rgba(0,0,0,0.08);
	}
	.validation-bar.expanded {
		max-height: 40vh;
		overflow-y: auto;
	}

	.bar-summary {
		display: flex; align-items: center; gap: 8px;
		padding: 6px 12px;
		background: var(--bg-secondary);
	}
	.bar-toggle {
		background: none; border: none; cursor: pointer;
		font-size: 10px; color: var(--text-secondary);
		padding: 2px 4px;
	}
	.bar-toggle:hover { color: var(--text-primary); }

	.bar-counts { display: flex; gap: 8px; }

	.count-badge {
		padding: 2px 8px; border-radius: 10px;
		font-weight: 600; font-size: 11px;
	}
	.count-badge.error { background: var(--bg-danger-subtle); color: var(--red-600); }
	.count-badge.warning { background: color-mix(in srgb, var(--amber-500) 10%, transparent); color: var(--lean-necessary-nva); }

	.bar-hint {
		margin-left: auto; color: var(--red-600); font-weight: 500;
	}

	.bar-details {
		display: flex; flex-direction: column;
		max-height: 30vh; overflow-y: auto;
	}

	.validation-item {
		display: flex; align-items: center; gap: 8px;
		padding: 6px 12px 6px 32px;
		background: none; border: none; border-bottom: 1px solid var(--border-color);
		text-align: left; cursor: pointer;
		font-family: var(--font-body); font-size: var(--text-xs);
		color: var(--text-primary);
		transition: background 0.1s;
	}
	.validation-item:hover:not(:disabled) { background: var(--bg-hover); }
	.validation-item:disabled { cursor: default; opacity: 0.7; }

	.validation-item.error .item-icon { color: var(--red-600); }
	.validation-item.warning .item-icon { color: var(--lean-necessary-nva); }

	.item-text { flex: 1; }
	.item-nav { color: var(--text-tertiary); font-size: 14px; }
</style>
