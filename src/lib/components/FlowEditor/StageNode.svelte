<script lang="ts">
	import { Handle, Position } from '@xyflow/svelte';
	import { NODE_VISUALS, getUtilizationState } from '$converters/model-converter';
	import { expandedComposites, toggleCompositeExpanded } from '$stores/ui';
	import { nodes as allNodes } from '$stores/model';
	import type { UINodeData, NodeType } from '$lib/types';

	type Props = {
		data: UINodeData;
		selected?: boolean;
	};

	let { data, selected = false }: Props = $props();

	// ─── Composite expand state (ED-020–022) ──────────────────────
	const isComposite = $derived(data.config.type === 'composite');
	const isExpanded = $derived(isComposite && $expandedComposites.has(data.config.id));
	const childNodes = $derived(
		isComposite && data.config.childNodeIds
			? $allNodes.filter(n => data.config.childNodeIds!.includes(n.id))
			: []
	);

	const visuals = $derived(NODE_VISUALS[data.config.type]);
	const snapshot = $derived(data.snapshot);
	const utilState = $derived(
		snapshot ? getUtilizationState(snapshot.processorUtilization) : 'normal'
	);

	// ─── Lean Category Color (ED-030) ─────────────────────────────
	const leanColor = $derived((() => {
		switch (data.config.leanCategory) {
			case 'value-add': return 'var(--lean-value-add)';
			case 'non-value-add': return 'var(--lean-non-value-add)';
			case 'necessary-nva': return 'var(--lean-necessary-nva)';
			default: return 'transparent';
		}
	})());

	// ─── Border color: Simulation utilization > lean > selection ──
	const borderColor = $derived(
		utilState === 'critical' ? 'var(--red-500)' :
		utilState === 'warning' ? 'var(--amber-500)' :
		selected ? visuals.borderColor :
		'var(--border-strong)'
	);

	const showLeftHandle = $derived(data.config.type !== 'entry');
	const showRightHandle = $derived(data.config.type !== 'exit');

	const queueLabel = $derived(
		data.config.inputQueue
			? `${data.config.inputQueue.strategy}${data.config.inputQueue.capacity ? ` (${data.config.inputQueue.capacity})` : ''}`
			: null
	);

	// ─── Queue fill for visual indicator (ED-063, SIM-011) ────────
	const queueFill = $derived((() => {
		if (!snapshot) return null;
		const len = snapshot.inputQueueLength ?? 0;
		const cap = data.config.inputQueue?.capacity;
		if (!cap || cap < 0) return { current: len, max: null, pct: 0 };
		return { current: len, max: cap, pct: Math.min(100, (len / cap) * 100) };
	})());

	const isBottleneck = $derived(
		snapshot?.processorUtilization != null && snapshot.processorUtilization > 0.9
	);

	// ─── Hover tooltip text (UX-012) ──────────────────────────────
	const tooltipText = $derived((() => {
		const parts: string[] = [data.config.name, `Typ: ${visuals.label}`];
		if (data.config.leanCategory && data.config.leanCategory !== 'unclassified') {
			const labels: Record<string, string> = {
				'value-add': 'Wertschöpfend',
				'non-value-add': 'Nicht-Wertschöpfend',
				'necessary-nva': 'Notwendig, nicht wertschöpfend'
			};
			parts.push(`Kategorie: ${labels[data.config.leanCategory] ?? data.config.leanCategory}`);
		}
		if (queueLabel) parts.push(`Queue: ${queueLabel}`);
		if (snapshot) {
			parts.push('─── Live ───');
			parts.push(`Auslastung: ${(snapshot.processorUtilization * 100).toFixed(0)}%`);
			parts.push(`WIP: ${snapshot.entitiesInProcess}`);
			parts.push(`Eingangs-Queue: ${snapshot.inputQueueLength}`);
			if (snapshot.outputQueueLength > 0) {
				parts.push(`Ausgangs-Queue: ${snapshot.outputQueueLength}`);
			}
			if (snapshot.metrics?.avgWaitTime > 0) {
				parts.push(`Ø Wartezeit: ${snapshot.metrics.avgWaitTime.toFixed(1)}`);
			}
			if (snapshot.metrics?.throughput > 0) {
				parts.push(`Durchsatz: ${snapshot.metrics.throughput.toFixed(2)}/Intervall`);
			}
		}
		return parts.join('\n');
	})());
</script>

<div
	class="stage-node"
	class:selected
	class:bottleneck={isBottleneck}
	style:--node-border={borderColor}
	style:--node-bg={selected ? visuals.bgColor : 'var(--bg-panel)'}
	style:--node-accent={visuals.color}
	style:--lean-border={leanColor}
	title={tooltipText}
>
	<!-- Lean category indicator (ED-030) — left color bar -->
	{#if leanColor !== 'transparent'}
		<div class="lean-indicator" style:background={leanColor}></div>
	{/if}

	<!-- Left handle (target) -->
	{#if showLeftHandle}
		<Handle type="target" position={Position.Left} />
	{/if}

	<!-- Header -->
	<div class="node-header">
		<span class="node-icon">{visuals.icon}</span>
		{#if isComposite}
			<button
				class="composite-toggle"
				onclick={(e) => { e.stopPropagation(); toggleCompositeExpanded(data.config.id); }}
				title={isExpanded ? 'Einklappen' : 'Ausklappen'}
			>{isExpanded ? '▾' : '▸'}</button>
		{/if}
		<span class="node-name">{data.config.name}</span>
		{#if isBottleneck}
			<span class="bottleneck-badge" title="Engpass erkannt">⚠</span>
		{/if}
		<span class="node-type-badge">{visuals.label}</span>
	</div>

	<!-- Body - only for atomic/composite nodes -->
	{#if data.config.type === 'atomic' || data.config.type === 'composite'}
		<div class="node-body">
			{#if queueLabel}
				<div class="node-field">
					<span class="field-label">Queue</span>
					<span class="field-value mono">{queueLabel}</span>
				</div>
			{/if}

			{#if data.config.processor?.resourceIds.length}
				<div class="node-field">
					<span class="field-label">Ressourcen</span>
					<span class="field-value mono">{data.config.processor.resourceIds.length}</span>
				</div>
			{/if}

			{#if data.config.processingDistribution}
				<div class="node-field">
					<span class="field-label">Prozesszeit</span>
					<span class="field-value mono">
						{#if data.config.processingDistribution.type === 'constant'}
							{data.config.processingDistribution.value}
						{:else}
							{data.config.processingDistribution.type}
						{/if}
					</span>
				</div>
			{/if}
		</div>

		<!-- Queue fill bar (ED-063, SIM-011) -->
		{#if queueFill && snapshot}
			<div class="queue-bar-wrap">
				<div class="queue-bar">
					<div
						class="queue-bar-fill"
						class:overflow={queueFill.pct > 90}
						style:width="{queueFill.pct}%"
					></div>
				</div>
				<span class="queue-label">{queueFill.current}{queueFill.max ? `/${queueFill.max}` : ''}</span>
			</div>
		{/if}

		<!-- Live metrics (during simulation) -->
		{#if snapshot}
			<div class="node-metrics">
				<div class="metric">
					<span class="metric-label">Queue</span>
					<span class="metric-value">{snapshot.inputQueueLength}</span>
				</div>
				<div class="metric">
					<span class="metric-label">WIP</span>
					<span class="metric-value">{snapshot.entitiesInProcess}</span>
				</div>
				<div class="metric">
					<span class="metric-label">Done</span>
					<span class="metric-value">{snapshot.metrics.entitiesProcessed}</span>
				</div>
			</div>

			<!-- Utilization bar -->
			<div class="utilization-bar">
				<div
					class="utilization-fill"
					class:warning={utilState === 'warning'}
					class:critical={utilState === 'critical'}
					style:width="{(snapshot.processorUtilization * 100).toFixed(0)}%"
				></div>
			</div>
		{/if}
	{/if}

	<!-- Composite children (ED-020–022) -->
	{#if isComposite && isExpanded && childNodes.length > 0}
		<div class="composite-children">
			<div class="composite-divider">Sub-Prozesse</div>
			{#each childNodes as child (child.id)}
				<div class="child-node" class:va={child.leanCategory === 'value-add'} class:nva={child.leanCategory === 'non-value-add'} class:nnva={child.leanCategory === 'necessary-nva'}>
					<span class="child-icon">{NODE_VISUALS[child.type]?.icon ?? '⚙️'}</span>
					<span class="child-name">{child.name}</span>
					{#if child.processor?.wipLimit}
						<span class="child-badge">WIP {child.processor.wipLimit}</span>
					{/if}
				</div>
			{/each}
		</div>
	{:else if isComposite && !isExpanded && childNodes.length > 0}
		<div class="composite-summary">
			<span class="text-xs text-tertiary">{childNodes.length} Sub-Schritte</span>
		</div>
	{/if}

	<!-- Right handle (source) -->
	{#if showRightHandle}
		<Handle type="source" position={Position.Right} />
	{/if}
</div>

<style>
	.stage-node {
		min-width: 180px;
		max-width: 240px;
		background: var(--node-bg);
		border: 2px solid var(--node-border);
		border-radius: var(--radius-lg);
		font-family: var(--font-body);
		box-shadow: var(--shadow-sm);
		transition: border-color 0.15s, box-shadow 0.15s;
		overflow: hidden;
		position: relative;
	}

	.stage-node:hover {
		box-shadow: var(--shadow-md);
	}

	.stage-node.selected {
		box-shadow: 0 0 0 2px rgba(59, 130, 246, 0.2), var(--shadow-md);
	}

	.stage-node.bottleneck {
		animation: pulse-border 1.5s ease-in-out infinite;
	}

	@keyframes pulse-border {
		0%, 100% { border-color: var(--red-500); }
		50% { border-color: var(--red-300); }
	}

	/* ─── Lean category left bar (ED-030) ────────────────────────── */

	.lean-indicator {
		position: absolute;
		left: 0;
		top: 0;
		bottom: 0;
		width: 4px;
		border-radius: var(--radius-lg) 0 0 var(--radius-lg);
	}

	/* ─── Header ─────────────────────────────────────────────────── */

	.node-header {
		display: flex;
		align-items: center;
		gap: 6px;
		padding: 8px 10px;
		border-bottom: 1px solid var(--border-color);
	}

	.node-icon {
		font-size: 14px;
		width: 20px;
		text-align: center;
		flex-shrink: 0;
	}

	.node-name {
		flex: 1;
		font-size: var(--text-sm);
		font-weight: 600;
		color: var(--text-primary);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.bottleneck-badge {
		font-size: 12px;
		color: var(--red-500);
		flex-shrink: 0;
		animation: pulse-opacity 1.5s ease-in-out infinite;
	}

	@keyframes pulse-opacity {
		0%, 100% { opacity: 1; }
		50% { opacity: 0.4; }
	}

	.node-type-badge {
		font-size: 9px;
		font-weight: 600;
		text-transform: uppercase;
		letter-spacing: 0.05em;
		color: var(--node-accent);
		background: color-mix(in srgb, var(--node-accent) 10%, transparent);
		padding: 1px 5px;
		border-radius: 3px;
		flex-shrink: 0;
	}

	/* ─── Body ────────────────────────────────────────────────────── */

	.node-body {
		padding: 6px 10px;
	}

	.node-field {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: 2px 0;
	}

	.field-label {
		font-size: var(--text-xs);
		color: var(--text-tertiary);
	}

	.field-value {
		font-size: var(--text-xs);
		color: var(--text-secondary);
	}

	/* ─── Queue fill bar (ED-063) ────────────────────────────────── */

	.queue-bar-wrap {
		display: flex;
		align-items: center;
		gap: 6px;
		padding: 3px 10px 4px;
	}

	.queue-bar {
		flex: 1;
		height: 4px;
		background: var(--gray-200);
		border-radius: 2px;
		overflow: hidden;
	}

	.queue-bar-fill {
		height: 100%;
		background: var(--blue-400);
		border-radius: 2px;
		transition: width 0.3s ease;
	}

	.queue-bar-fill.overflow {
		background: var(--red-500);
	}

	.queue-label {
		font-size: 9px;
		font-family: var(--font-mono);
		color: var(--text-tertiary);
		flex-shrink: 0;
	}

	/* ─── Metrics (Simulation) ───────────────────────────────────── */

	.node-metrics {
		display: flex;
		gap: 0;
		border-top: 1px solid var(--border-color);
	}

	.metric {
		flex: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		padding: 4px 0;
		border-right: 1px solid var(--border-color);
	}

	.metric:last-child {
		border-right: none;
	}

	.metric-label {
		font-size: 9px;
		color: var(--text-tertiary);
		text-transform: uppercase;
		letter-spacing: 0.04em;
	}

	.metric-value {
		font-family: var(--font-mono);
		font-size: var(--text-sm);
		font-weight: 600;
		color: var(--text-primary);
	}

	/* ─── Utilization Bar ─────────────────────────────────────────── */

	.utilization-bar {
		height: 3px;
		background: var(--gray-100);
	}

	.utilization-fill {
		height: 100%;
		background: var(--emerald-500);
		transition: width 0.3s ease;
	}

	.utilization-fill.warning {
		background: var(--amber-500);
	}

	.utilization-fill.critical {
		background: var(--red-500);
	}

	/* ─── Composite Toggle & Children (ED-020–022) ────────────── */

	.composite-toggle {
		border: none;
		background: transparent;
		padding: 0 2px;
		font-size: 10px;
		cursor: pointer;
		color: var(--text-secondary);
		line-height: 1;
		flex-shrink: 0;
	}
	.composite-toggle:hover { color: var(--text-primary); }

	.composite-children {
		padding: 4px 8px 6px;
		border-top: 1px dashed var(--border-color);
		display: flex;
		flex-direction: column;
		gap: 3px;
	}

	.composite-divider {
		font-size: 8px;
		text-transform: uppercase;
		letter-spacing: 0.06em;
		color: var(--text-tertiary);
		margin-bottom: 2px;
	}

	.child-node {
		display: flex;
		align-items: center;
		gap: 4px;
		padding: 2px 4px;
		border-radius: 3px;
		background: var(--gray-50, #f9fafb);
		border-left: 2px solid var(--gray-300);
		font-size: 10px;
	}
	.child-node.va { border-left-color: var(--lean-value-add, #22c55e); }
	.child-node.nva { border-left-color: var(--lean-non-value-add, #ef4444); }
	.child-node.nnva { border-left-color: var(--lean-necessary-nva, #f59e0b); }

	.child-icon { font-size: 10px; flex-shrink: 0; }
	.child-name { flex: 1; font-weight: 500; color: var(--text-primary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
	.child-badge {
		font-size: 8px;
		font-family: var(--font-mono);
		padding: 0 3px;
		background: var(--blue-100, #dbeafe);
		color: var(--blue-700, #1d4ed8);
		border-radius: 2px;
		flex-shrink: 0;
	}

	.composite-summary {
		padding: 2px 8px 4px;
		border-top: 1px dashed var(--border-color);
	}
</style>
