<script lang="ts">
	import { BaseEdge, getBezierPath, type EdgeProps } from '@xyflow/svelte';
	import type { UIEdgeData } from '$lib/types';

	type Props = EdgeProps<UIEdgeData>;

	let {
		id,
		sourceX,
		sourceY,
		targetX,
		targetY,
		sourcePosition,
		targetPosition,
		data,
		selected,
		animated
	}: Props = $props();

	const [path, labelX, labelY] = $derived(
		getBezierPath({
			sourceX, sourceY,
			targetX, targetY,
			sourcePosition,
			targetPosition
		})
	);

	const probability = $derived(data?.config?.probability);
	const condLabel = $derived(data?.config?.label);

	// ED-043: Auto-generate compact label from condition when no manual label set
	const autoConditionLabel = $derived((() => {
		if (condLabel) return null; // manual label takes priority
		const cond = data?.config?.condition;
		if (!cond?.attribute) return null;
		const opSymbols: Record<string, string> = {
			'=': '=', '!=': '≠', '>': '>', '<': '<', '>=': '≥', '<=': '≤',
			'in': '∈', 'contains': '∋'
		};
		const op = opSymbols[cond.operator] ?? cond.operator;
		return `${cond.attribute} ${op} ${cond.value}`;
	})());

	// Multi-condition compact label (ED-041)
	const autoGroupLabel = $derived((() => {
		if (condLabel || autoConditionLabel) return null;
		const group = data?.config?.conditions;
		if (!group?.conditions?.length) return null;
		const parts = group.conditions.map(c => {
			const opSymbols: Record<string, string> = {
				'=': '=', '!=': '≠', '>': '>', '<': '<', '>=': '≥', '<=': '≤',
				'in': '∈', 'contains': '∋'
			};
			return `${c.attribute} ${opSymbols[c.operator] ?? c.operator} ${c.value}`;
		});
		return parts.join(` ${group.logic} `);
	})());

	const hasLabel = $derived(
		(probability != null && probability < 1) || !!condLabel || !!data?.config?.isDefault || !!autoConditionLabel || !!autoGroupLabel
	);

	const labelText = $derived(
		condLabel ? condLabel :
		autoConditionLabel ? autoConditionLabel :
		autoGroupLabel ? autoGroupLabel :
		data?.config?.isDefault ? 'default' :
		probability != null ? `${(probability * 100).toFixed(0)}%` : ''
	);

	// Dynamic label width based on text length
	const labelWidth = $derived(Math.max(56, Math.min(160, (labelText?.length ?? 0) * 7 + 16)));

	// Entity count for animation (SIM-010, SIM-012)
	const entityCount = $derived(data?.entityCount ?? 0);
	const showDots = $derived(animated && entityCount > 0 && entityCount <= 50);
	const showCount = $derived(animated && entityCount > 50);
	const dotColor = $derived(data?.entityDotColor ?? 'var(--blue-500)');

	// Generate dot offsets (spread along path)
	const dotCount = $derived(Math.min(entityCount, 8));
	const dotOffsets = $derived(
		Array.from({ length: dotCount }, (_, i) => ((i / dotCount) * 100).toFixed(0))
	);
</script>

<!-- Main edge path -->
<BaseEdge
	{id}
	{path}
	style="stroke: {selected ? 'var(--blue-500)' : 'var(--gray-400)'}; stroke-width: {selected ? 2.5 : 2};"
	class:animated
/>

<!-- Entity dots (SIM-010, SIM-014): small moving circles on the path -->
{#if showDots}
	{#each dotOffsets as offset, i}
		<circle r="3" fill={dotColor} opacity="0.85">
			<animateMotion
				dur="{1.5 + i * 0.2}s"
				repeatCount="indefinite"
				path={path}
				begin="{i * 0.3}s"
			/>
		</circle>
	{/each}
{/if}

<!-- Aggregated count badge (SIM-012) -->
{#if showCount}
	<foreignObject
		x={labelX - 14}
		y={labelY - 20}
		width="28"
		height="18"
		class="entity-count-wrapper"
	>
		<div class="entity-count-badge">
			{entityCount}
		</div>
	</foreignObject>
{/if}

<!-- Edge label (probability / condition / default) (ED-043) -->
{#if hasLabel}
	<foreignObject
		x={labelX - labelWidth / 2}
		y={labelY - 10}
		width={labelWidth}
		height="20"
		class="edge-label-wrapper"
	>
		<div
			class="edge-label mono"
			class:default-label={data?.config?.isDefault}
			class:condition-label={!!autoConditionLabel || !!autoGroupLabel}
			title={labelText}
		>
			{labelText}
		</div>
	</foreignObject>
{/if}

<style>
	.edge-label-wrapper,
	.entity-count-wrapper {
		overflow: visible;
		pointer-events: none;
	}

	.edge-label {
		display: flex;
		align-items: center;
		justify-content: center;
		background: var(--bg-panel);
		border: 1px solid var(--border-color);
		border-radius: 3px;
		font-size: 9px;
		font-weight: 500;
		color: var(--text-secondary);
		padding: 1px 4px;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
		max-width: 100%;
	}

	.edge-label.default-label {
		font-style: italic;
		color: var(--text-tertiary);
	}

	.edge-label.condition-label {
		background: color-mix(in srgb, var(--blue-500) 8%, var(--bg-panel));
		border-color: var(--border-blue-subtle, var(--border-color));
		color: var(--blue-700, var(--text-secondary));
	}

	.entity-count-badge {
		display: flex;
		align-items: center;
		justify-content: center;
		background: var(--blue-500);
		color: white;
		border-radius: 9px;
		font-size: 9px;
		font-weight: 700;
		font-family: var(--font-mono);
		padding: 1px 5px;
		min-width: 18px;
	}
</style>
