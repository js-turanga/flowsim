<script lang="ts">
	import {
		SvelteFlow,
		Background,
		Controls,
		MiniMap,
		useSvelteFlow,
		type Node,
		type Edge,
		type Connection
	} from '@xyflow/svelte';
	import '@xyflow/svelte/dist/style.css';

	import StageNode from './StageNode.svelte';
	import SwimLaneNode from './SwimLaneNode.svelte';
	import FlowEdge from './FlowEdge.svelte';
	import EditorToolbar from './EditorToolbar.svelte';
	import CanvasLegend from './CanvasLegend.svelte';
	import EntityDots from '$lib/components/Simulation/EntityDots.svelte';
	import { modelToNodes, modelToEdges, flowNodesToPositions, generateLaneNodes, detectLaneAtPosition } from '$converters/model-converter';
	import type { SwimLaneNodeData } from '$converters/model-converter';
	import { getLayoutedElements } from '$lib/layout/dagre-layout';
	import {
		nodes as modelNodes,
		flows as modelFlows,
		entities as modelEntities,
		lanes as modelLanes,
		nodePositions,
		selectedNodeId,
		selectedFlowId,
		selectedLaneId,
		addNode,
		addNodeFromTemplate,
		addFlow,
		removeNode,
		removeFlow,
		updateNodePosition,
		assignNodeToLane
	} from '$stores/model';
	import { nodeSnapshots } from '$stores/simulation';
	import { showMiniMap, showGrid, showLanes, laneOrientation, layoutDirection, editorMode } from '$stores/ui';
	import { onMount, onDestroy } from 'svelte';
	import type { UINodeData, UIEdgeData, NodeType } from '$lib/types';

	// ED-002: Fit-to-view via Ctrl+0
	const { fitView: doFitView } = useSvelteFlow();

	function handleFitView() {
		doFitView({ padding: 0.2, duration: 300 });
	}

	onMount(() => {
		window.addEventListener('synamo:fit-view', handleFitView);
	});

	onDestroy(() => {
		window.removeEventListener('synamo:fit-view', handleFitView);
	});

	// Convert model to SvelteFlow elements
	let flowNodes = $derived(
		modelToNodes($modelNodes, $nodePositions, $nodeSnapshots)
	);

	const isSimulating = $derived($editorMode === 'simulation');

	// ─── Lean Legend (ED-033) ──────────────────────────────────────
	const hasLeanCategories = $derived(
		$modelNodes.some(n => n.leanCategory && n.leanCategory !== 'unclassified')
	);

	let flowEdges = $derived(
		modelToEdges(
			$modelFlows,
			isSimulating,
			isSimulating ? $nodeSnapshots : undefined,
			isSimulating ? $modelEntities : undefined
		)
	);

	// Custom node/edge types
	const nodeTypes = { stage: StageNode, swimlane: SwimLaneNode };
	const edgeTypes = { flow: FlowEdge };

	// ─── ED-053: Swim Lane Nodes ───────────────────────────────────────────
	let laneNodes = $derived(
		$showLanes
			? generateLaneNodes($modelLanes, $modelNodes, $nodePositions, $laneOrientation)
			: []
	);

	// Combine lane nodes (behind) + stage nodes (front)
	let allNodes = $derived([...laneNodes, ...flowNodes]);

	// ─── Refs ────────────────────────────────────────────────────────────────
	let canvasEl: HTMLDivElement | undefined = $state();

	// ─── Event Handlers ─────────────────────────────────────────────────────

	function handleNodeDragStop(event: CustomEvent<{ node: Node }>) {
		const { node } = event.detail;
		// Skip lane nodes
		if (node.id.startsWith('__lane__')) return;
		updateNodePosition(node.id, { x: node.position.x, y: node.position.y });

		// ED-053: Auto-detect lane assignment based on drop position
		if ($showLanes && laneNodes.length > 0) {
			const detectedLaneId = detectLaneAtPosition(node.position, laneNodes);
			const currentNode = $modelNodes.find(n => n.id === node.id);
			if (currentNode && currentNode.laneId !== detectedLaneId) {
				assignNodeToLane(node.id, detectedLaneId);
			}
		}
	}

	function handleNodeClick(event: CustomEvent<{ node: Node }>) {
		const id = event.detail.node.id;
		// Lane nodes handle their own click → select lane
		if (id.startsWith('__lane__')) return;
		selectedNodeId.set(id);
		selectedFlowId.set(null);
		selectedLaneId.set(null);
	}

	function handleEdgeClick(event: CustomEvent<{ edge: Edge }>) {
		selectedFlowId.set(event.detail.edge.id);
		selectedNodeId.set(null);
	}

	function handlePaneClick() {
		selectedNodeId.set(null);
		selectedFlowId.set(null);
		selectedLaneId.set(null);
		quickAddPos = null;
	}

	function handleConnect(event: CustomEvent<{ connection: Connection }>) {
		const { connection } = event.detail;
		if (connection.source && connection.target) {
			addFlow(connection.source, connection.target);
		}
	}

	// ─── Spacebar pan mode (NAV-006) ────────────────────────────────────────
	let panMode = $state(false);

	// ─── Keyboard: Delete/Backspace (NAV-006) ───────────────────────────────
	function handleKeydown(e: KeyboardEvent) {
		const target = e.target as HTMLElement;
		if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT') return;

		if (e.key === 'Delete' || e.key === 'Backspace') {
			const nodeId = $selectedNodeId;
			const flowId = $selectedFlowId;
			if (nodeId) { e.preventDefault(); removeNode(nodeId); }
			else if (flowId) { e.preventDefault(); removeFlow(flowId); }
		}

		// NAV-006: Escape deselects
		if (e.key === 'Escape') {
			selectedNodeId.set(null);
			selectedFlowId.set(null);
			quickAddPos = null; // close quick-add menu
		}

		if (e.key === ' ' && !e.repeat) {
			e.preventDefault();
			panMode = true;
		}

	}

	// ─── ED-003: Quick-Add on double-click ────────────────────────────────
	let quickAddPos: { x: number; y: number } | null = $state(null);
	const quickAddTypes: { type: NodeType; label: string; icon: string }[] = [
		{ type: 'entry', label: 'Eingang (Source)', icon: '📥' },
		{ type: 'atomic', label: 'Prozessschritt', icon: '⚙️' },
		{ type: 'exit', label: 'Ausgang (Sink)', icon: '📤' },
	];

	function handlePaneDblClick(e: CustomEvent<{ event: MouseEvent }>) {
		if ($editorMode !== 'modeling') return;
		const evt = e.detail.event;
		if (!canvasEl) return;
		const rect = canvasEl.getBoundingClientRect();
		quickAddPos = { x: evt.clientX - rect.left, y: evt.clientY - rect.top };
	}

	function quickAddNode(type: NodeType) {
		if (!quickAddPos) return;
		addNode(type, quickAddPos);
		quickAddPos = null;
	}

	function handleKeyup(e: KeyboardEvent) {
		if (e.key === ' ') {
			panMode = false;
		}
	}

	// ─── Drag & Drop from Palette (ED-003) & Templates (ED-071) ────────
	function handleDragOver(e: DragEvent) {
		if (e.dataTransfer?.types.includes('application/synamo-node-type') ||
			e.dataTransfer?.types.includes('application/synamo-template')) {
			e.preventDefault();
			e.dataTransfer.dropEffect = 'copy';
		}
	}

	function handleDrop(e: DragEvent) {
		e.preventDefault();
		if (!canvasEl) return;

		const rect = canvasEl.getBoundingClientRect();
		const x = e.clientX - rect.left;
		const y = e.clientY - rect.top;

		// Template drop (ED-071)
		const templateJson = e.dataTransfer?.getData('application/synamo-template');
		if (templateJson) {
			try {
				const tpl = JSON.parse(templateJson);
				if (tpl?.node) {
					addNodeFromTemplate(tpl.node, { x, y });
					return;
				}
			} catch { /* ignore */ }
		}

		// Standard palette drop
		const type = e.dataTransfer?.getData('application/synamo-node-type') as NodeType | undefined;
		if (!type) return;
		addNode(type, { x, y });
	}

	// ─── Auto Layout ────────────────────────────────────────────────────────

	function autoLayout() {
		const { nodes: layouted } = getLayoutedElements(
			flowNodes,
			flowEdges,
			{ direction: $layoutDirection }
		);

		const newPositions = flowNodesToPositions(layouted);
		nodePositions.set(newPositions);
	}
</script>

<svelte:window onkeydown={handleKeydown} onkeyup={handleKeyup} />

<div class="flow-editor">
	<EditorToolbar onAutoLayout={autoLayout} onFitView={handleFitView} />

	<div
		class="canvas-container"
		class:pan-mode={panMode}
		bind:this={canvasEl}
		ondragover={handleDragOver}
		ondrop={handleDrop}
	>
		<SvelteFlow
			nodes={allNodes}
			edges={flowEdges}
			{nodeTypes}
			{edgeTypes}
			fitView
			snapToGrid
			snapGrid={[20, 20]}
			panOnDrag={panMode}
			selectionOnDrag={!panMode}
			onconnect={handleConnect}
			onnodedragstop={handleNodeDragStop}
			onnodeclick={handleNodeClick}
			onedgeclick={handleEdgeClick}
			onpaneclick={handlePaneClick}
			onpanedblclick={handlePaneDblClick}
		>
			{#if $showGrid}
				<Background gap={20} />
			{/if}
			<Controls />
			{#if $showMiniMap}
				<MiniMap />
			{/if}
		</SvelteFlow>

		<!-- ED-003: Quick-Add dropdown on double-click -->
		{#if quickAddPos}
			<div class="quick-add-menu" style="left:{quickAddPos.x}px;top:{quickAddPos.y}px">
				{#each quickAddTypes as item}
					<button class="quick-add-item" onclick={() => quickAddNode(item.type)}>
						<span>{item.icon}</span>
						<span>{item.label}</span>
					</button>
				{/each}
			</div>
		{/if}

		<!-- Canvas overlays -->
		<CanvasLegend />
		<EntityDots />

		<!-- Empty state hint (UX-030) -->
		{#if $modelNodes.length === 0 && $editorMode === 'modeling'}
			<div class="empty-canvas-hint">
				<div class="empty-icon">🏭</div>
				<p class="empty-title">Canvas ist leer</p>
				<p class="empty-desc">Ziehe einen Prozessschritt aus der Palette oder <strong>doppelklicke</strong> auf den Canvas.</p>
				<p class="empty-hint">Tipp: Starte mit einem Eingang → Prozessschritt → Ausgang</p>
			</div>
		{/if}

		<!-- Lean category legend (ED-033) -->
		{#if hasLeanCategories}
			<div class="canvas-legend">
				<div class="legend-item"><span class="legend-swatch va"></span><span>Wertschöpfend</span></div>
				<div class="legend-item"><span class="legend-swatch nva"></span><span>Nicht-Wertsch.</span></div>
				<div class="legend-item"><span class="legend-swatch nnva"></span><span>Notw. Nicht-W.</span></div>
			</div>
		{/if}
	</div>
</div>

<style>
	.flow-editor {
		display: flex;
		flex-direction: column;
		width: 100%;
		height: 100%;
	}

	.canvas-container {
		flex: 1;
		position: relative;
	}

	.canvas-container.pan-mode {
		cursor: grab;
	}

	.canvas-container.pan-mode:active {
		cursor: grabbing;
	}

	/* ED-003: Quick-Add dropdown */
	.quick-add-menu {
		position: absolute;
		z-index: 50;
		background: var(--bg-panel);
		border: 1px solid var(--border-color);
		border-radius: var(--radius-md);
		box-shadow: var(--shadow-lg, 0 4px 12px rgba(0,0,0,0.15));
		padding: 4px;
		min-width: 180px;
		animation: fadeInScale 0.12s ease-out;
	}

	@keyframes fadeInScale {
		from { opacity: 0; transform: scale(0.95); }
		to   { opacity: 1; transform: scale(1); }
	}

	.quick-add-item {
		display: flex;
		align-items: center;
		gap: 8px;
		width: 100%;
		padding: 6px 10px;
		border: none;
		border-radius: var(--radius-sm);
		background: transparent;
		color: var(--text-primary);
		font-size: var(--text-sm);
		cursor: pointer;
		text-align: left;
	}

	.quick-add-item:hover {
		background: var(--bg-hover);
	}

	/* UX-030: Empty canvas state */
	.empty-canvas-hint {
		position: absolute;
		top: 50%;
		left: 50%;
		transform: translate(-50%, -50%);
		text-align: center;
		pointer-events: none;
		opacity: 0.7;
		z-index: 1;
	}

	.empty-icon {
		font-size: 48px;
		margin-bottom: 12px;
	}

	.empty-title {
		font-size: var(--text-lg);
		font-weight: 600;
		color: var(--text-primary);
		margin-bottom: 4px;
	}

	.empty-desc {
		font-size: var(--text-sm);
		color: var(--text-secondary);
		margin-bottom: 8px;
	}

	.empty-hint {
		font-size: var(--text-xs);
		color: var(--text-tertiary);
		font-style: italic;
	}

	/* ─── Canvas Legend (ED-033) ──────────────────────────────────── */
	.canvas-legend {
		position: absolute;
		bottom: 10px;
		left: 10px;
		z-index: 5;
		display: flex;
		gap: 12px;
		padding: 6px 12px;
		background: color-mix(in srgb, var(--bg-panel) 90%, transparent);
		border: 1px solid var(--border-color);
		border-radius: var(--radius-md);
		font-size: 11px;
		color: var(--text-secondary);
		backdrop-filter: blur(4px);
		pointer-events: none;
	}

	.legend-item {
		display: flex;
		align-items: center;
		gap: 4px;
	}

	.legend-swatch {
		width: 10px;
		height: 10px;
		border-radius: 2px;
		flex-shrink: 0;
	}
	.legend-swatch.va { background: var(--green-500); }
	.legend-swatch.nva { background: var(--red-500); }
	.legend-swatch.nnva { background: var(--amber-500); }
</style>
