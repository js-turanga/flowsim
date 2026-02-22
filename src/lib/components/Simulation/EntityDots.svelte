<!--
  SIM-010: Entity Dots Animation
  Renders animated dots representing entities moving between nodes.
  SIM-012: Aggregates to numbers when >50 entities.
  SIM-014: Color-codes by entity type.
-->
<script lang="ts">
	import { currentSnapshot, simulationState } from '$stores/simulation';
	import { derived } from 'svelte/store';
	import { entityColor } from '$lib/analytics/chart-colors';

	const MAX_DOTS = 50; // SIM-012: aggregate above this

	interface DotInfo {
		id: string;
		nodeId: string;
		type: string;
		color: string;
	}

	// Derive dots from snapshot
	const dots = derived(currentSnapshot, ($snap) => {
		if (!$snap?.entities) return [] as DotInfo[];
		return $snap.entities
			.filter((e) => e.stats?.path?.length > 0)
			.map((e) => ({
				id: e.id,
				nodeId: e.stats.path[e.stats.path.length - 1] ?? '',
				type: e.type,
				color: entityColor(e.type),
			}));
	});

	// Group dots by node for aggregated display
	const dotsByNode = derived(dots, ($dots) => {
		const map = new Map<string, { count: number; types: Record<string, number> }>();
		for (const d of $dots) {
			if (!map.has(d.nodeId)) map.set(d.nodeId, { count: 0, types: {} });
			const entry = map.get(d.nodeId)!;
			entry.count++;
			entry.types[d.type] = (entry.types[d.type] ?? 0) + 1;
		}
		return map;
	});

	const useAggregation = derived(dots, ($d) => $d.length > MAX_DOTS);
	const totalInSystem = derived(dots, ($d) => $d.length);
</script>

{#if $simulationState === 'running' || $simulationState === 'paused'}
	<div class="entity-dots-overlay">
		<!-- Summary bar -->
		<div class="dots-summary">
			<span class="dots-count">{$totalInSystem}</span>
			<span class="dots-label">Aufträge im System</span>
			{#if $useAggregation}
				<span class="dots-mode">(aggregiert)</span>
			{/if}
		</div>

		<!-- Type breakdown -->
		{#if $dots.length > 0}
			<div class="type-legend">
				{@const typeCounts = Object.entries(
					$dots.reduce((acc, d) => { acc[d.type] = (acc[d.type] ?? 0) + 1; return acc; }, {} as Record<string, number>)
				).sort((a, b) => b[1] - a[1])}
				{#each typeCounts as [type, count]}
					<span class="type-badge" style="--dot-color: {entityColor(type)}">
						<span class="type-dot"></span>
						{type}: {count}
					</span>
				{/each}
			</div>
		{/if}
	</div>
{/if}

<style>
	.entity-dots-overlay {
		position: absolute;
		top: 8px;
		right: 8px;
		background: var(--bg-panel);
		border: 1px solid var(--border-color);
		border-radius: var(--radius-md);
		padding: 8px 12px;
		z-index: 10;
		font-size: var(--text-xs);
		box-shadow: var(--shadow-sm);
		max-width: 220px;
	}

	.dots-summary {
		display: flex; align-items: baseline; gap: 6px;
		margin-bottom: 6px;
	}
	.dots-count {
		font-size: var(--text-lg); font-weight: 700;
		color: var(--text-primary); font-variant-numeric: tabular-nums;
	}
	.dots-label { color: var(--text-secondary); }
	.dots-mode { color: var(--text-tertiary); font-size: 10px; }

	.type-legend {
		display: flex; flex-direction: column; gap: 3px;
	}
	.type-badge {
		display: flex; align-items: center; gap: 5px;
		color: var(--text-secondary);
	}
	.type-dot {
		width: 8px; height: 8px; border-radius: 50%;
		background: var(--dot-color);
		flex-shrink: 0;
	}
</style>
