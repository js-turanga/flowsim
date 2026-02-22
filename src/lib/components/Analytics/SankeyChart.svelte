<script lang="ts">
	import EChart from './EChart.svelte';
	import { REWORK_COLOR, entityColor } from '$lib/analytics/chart-colors';
	import { nodes } from '$stores/model';
	import { simulationResults } from '$stores/simulation';

	// ANA-022: Source-tracking toggle
	type ColorMode = 'gradient' | 'entity-type';
	let colorMode = $state<ColorMode>('gradient');

	// Discover entity types from results
	const entityTypes = $derived((() => {
		const results = $simulationResults;
		if (!results?.entityMetrics?.length) return [];
		return [...new Set(results.entityMetrics.map(e => e.type))];
	})());

	// Build Sankey data from simulation results
	const sankeyData = $derived((() => {
		const results = $simulationResults;
		if (!results?.entityMetrics?.length && !results?.entityPaths?.length) return null;

		const nodeList = $nodes;

		// Build node names
		const sankeyNodes = nodeList.map(n => ({ name: n.name }));

		if (colorMode === 'entity-type' && results.entityMetrics?.length) {
			// ─── ANA-022: Source-tracking mode ─────────────────────────
			// Build per-type link volumes
			const linkMap = new Map<string, { source: string; target: string; value: number; isRework: boolean; entityType: string }>();

			for (const entity of results.entityMetrics) {
				const path = entity.path;
				if (!path?.length) continue;
				for (let i = 0; i < path.length - 1; i++) {
					const fromNode = nodeList.find(n => n.id === path[i]);
					const toNode = nodeList.find(n => n.id === path[i + 1]);
					if (!fromNode || !toNode) continue;
					const key = `${entity.type}::${fromNode.name}→${toNode.name}`;
					const isRework = path.slice(0, i).includes(path[i + 1]);
					const existing = linkMap.get(key);
					if (existing) {
						existing.value++;
						if (isRework) existing.isRework = true;
					} else {
						linkMap.set(key, { source: fromNode.name, target: toNode.name, value: 1, isRework, entityType: entity.type });
					}
				}
			}

			const links = Array.from(linkMap.values()).map(l => ({
				source: l.source,
				target: l.target,
				value: l.value,
				entityType: l.entityType,
				lineStyle: {
					color: l.isRework ? REWORK_COLOR : entityColor(l.entityType),
					opacity: l.isRework ? 0.5 : 0.35,
					type: l.isRework ? ('dashed' as const) : undefined,
				},
			}));

			return { nodes: sankeyNodes, links, mode: 'entity-type' as const };
		} else {
			// ─── Default gradient mode ─────────────────────────────────
			const paths = results.entityPaths ?? results.entityMetrics?.map(e => e.path) ?? [];
			const linkMap = new Map<string, { source: string; target: string; value: number; isRework: boolean }>();

			for (const path of paths) {
				if (!path?.length) continue;
				for (let i = 0; i < path.length - 1; i++) {
					const fromNode = nodeList.find(n => n.id === path[i]);
					const toNode = nodeList.find(n => n.id === path[i + 1]);
					if (!fromNode || !toNode) continue;
					const key = `${fromNode.name}→${toNode.name}`;
					const isRework = path.slice(0, i).includes(path[i + 1]);
					const existing = linkMap.get(key);
					if (existing) {
						existing.value++;
						if (isRework) existing.isRework = true;
					} else {
						linkMap.set(key, { source: fromNode.name, target: toNode.name, value: 1, isRework });
					}
				}
			}

			const links = Array.from(linkMap.values()).map(l => ({
				source: l.source,
				target: l.target,
				value: l.value,
				lineStyle: l.isRework ? {
					color: REWORK_COLOR,
					opacity: 0.6,
					type: 'dashed' as const,
				} : undefined,
			}));

			return { nodes: sankeyNodes, links, mode: 'gradient' as const };
		}
	})());

	const totalLinks = $derived(sankeyData?.links?.reduce((s, l) => s + l.value, 0) ?? 0);

	const chartOptions = $derived((() => {
		if (!sankeyData) return null;
		return {
			tooltip: {
				trigger: 'item',
				triggerOn: 'mousemove',
				formatter: (params: any) => {
					if (params.dataType === 'edge') {
						const pct = ((params.value / totalLinks) * 100).toFixed(1);
						const typePart = params.data.entityType ? `<br/>Typ: <b>${params.data.entityType}</b>` : '';
						return `${params.data.source} → ${params.data.target}<br/>Aufträge: <b>${params.value}</b> (${pct}%)${typePart}`;
					}
					return `${params.name}<br/>Aufträge: <b>${params.value}</b>`;
				}
			},
			series: [{
				type: 'sankey',
				data: sankeyData.nodes,
				links: sankeyData.links,
				emphasis: { focus: 'adjacency' },
				orient: 'horizontal',
				label: {
					fontSize: 11,
					fontWeight: 500,
				},
				lineStyle: colorMode === 'gradient' ? {
					color: 'gradient',
					curveness: 0.5,
				} : {
					curveness: 0.5,
				},
				itemStyle: {
					borderWidth: 1,
				}
			}]
		};
	})());
</script>

<div class="sankey-section">
	{#if chartOptions}
		<div class="sankey-controls">
			<span class="label">Einfärbung:</span>
			<button class="btn btn-sm" class:active={colorMode === 'gradient'} onclick={() => colorMode = 'gradient'}>
				Verlauf
			</button>
			<button class="btn btn-sm" class:active={colorMode === 'entity-type'} onclick={() => colorMode = 'entity-type'} disabled={entityTypes.length === 0}>
				Nach Auftragstyp
			</button>
		</div>
		<EChart options={chartOptions} height="400px" title="Entity-Flow (Sankey)" />
		<div class="sankey-legend">
			{#if colorMode === 'entity-type' && entityTypes.length > 0}
				{#each entityTypes as type}
					<span class="legend-item">
						<span class="legend-swatch" style:background={entityColor(type)}></span>
						{type}
					</span>
				{/each}
			{/if}
			<span class="legend-item"><span class="legend-line dashed"></span> Rework / Nacharbeit</span>
		</div>
	{:else}
		<div class="empty-state">
			<p>Sankey-Diagramm verfügbar nach Simulation-Run mit Entity-Pfad-Tracking.</p>
		</div>
	{/if}
</div>

<style>
	.sankey-section {
		padding: var(--space-3);
	}

	.sankey-controls {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		margin-bottom: var(--space-3);
	}

	.sankey-controls .label {
		font-size: var(--text-xs);
		color: var(--text-secondary);
		font-weight: 600;
	}

	.sankey-controls .active {
		background: var(--bg-blue-subtle);
		border-color: var(--border-blue-subtle);
		color: var(--blue-600);
	}

	.sankey-legend {
		display: flex;
		gap: var(--space-4);
		justify-content: center;
		flex-wrap: wrap;
		font-size: var(--text-xs);
		color: var(--text-secondary);
		margin-top: var(--space-2);
	}

	.legend-item {
		display: flex;
		align-items: center;
		gap: var(--space-1);
	}

	.legend-swatch {
		display: inline-block;
		width: 12px;
		height: 12px;
		border-radius: 2px;
		opacity: 0.8;
	}

	.legend-line {
		display: inline-block;
		width: 20px;
		height: 0;
		border-top: 2px solid var(--text-tertiary);
	}

	.legend-line.dashed {
		border-top-style: dashed;
		border-color: var(--amber-500);
	}

	/* .empty-state → now in app.css (global) */
</style>
