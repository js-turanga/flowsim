/**
 * Model Converter
 * 
 * Bidirectional conversion: Frontend Model ↔ SvelteFlow Nodes/Edges
 */
import type { Node, Edge } from '@xyflow/svelte';
import type {
	FrontendNodeConfig,
	FrontendFlowConfig,
	NodePosition,
	NodeSnapshot,
	UINodeData,
	UIEdgeData,
	SwimLane,
	SwimLaneOrientation
} from '$lib/types';

// ─── Node Type → Visual Config ──────────────────────────────────────────────

export const NODE_VISUALS: Record<string, {
	label: string; icon: string; color: string; bgColor: string; borderColor: string;
}> = {
	entry: {
		label: 'Eingang',
		icon: '▶',
		color: '#10b981',
		bgColor: '#d1fae5',
		borderColor: '#059669'
	},
	atomic: {
		label: 'Prozess',
		icon: '⚙',
		color: '#3b82f6',
		bgColor: '#dbeafe',
		borderColor: '#2563eb'
	},
	composite: {
		label: 'Sub-Prozess',
		icon: '☰',
		color: '#8b5cf6',
		bgColor: '#ede9fe',
		borderColor: '#7c3aed'
	},
	exit: {
		label: 'Ausgang',
		icon: '⏹',
		color: '#ef4444',
		bgColor: '#fee2e2',
		borderColor: '#dc2626'
	},
	queue: {
		label: 'Warteschlange',
		icon: '⏳',
		color: '#f59e0b',
		bgColor: '#fef3c7',
		borderColor: '#d97706'
	}
};

// ─── Lean Category Colors ────────────────────────────────────────────────────

// ─── Entity Type Colors (SIM-014) ──────────────────────────────────────────

/** Palette for entity type / priority color coding on animated dots */
export const ENTITY_TYPE_COLORS = [
	'#3b82f6', // blue
	'#ef4444', // red
	'#10b981', // emerald
	'#f59e0b', // amber
	'#8b5cf6', // violet
	'#ec4899', // pink
	'#06b6d4', // cyan
	'#f97316', // orange
];

/** Get a consistent color for an entity type name */
function entityTypeColor(typeName: string): string {
	let hash = 0;
	for (let i = 0; i < typeName.length; i++) {
		hash = ((hash << 5) - hash + typeName.charCodeAt(i)) | 0;
	}
	return ENTITY_TYPE_COLORS[Math.abs(hash) % ENTITY_TYPE_COLORS.length];
}

// ─── Model → SvelteFlow ─────────────────────────────────────────────────────

export function modelToNodes(
	nodes: FrontendNodeConfig[],
	positions: Map<string, NodePosition>,
	snapshots?: NodeSnapshot[]
): Node<UINodeData>[] {
	return nodes.map((config, index) => {
		const position = positions.get(config.id) ?? config.position ?? { x: index * 250, y: 100 };
		const snapshot = snapshots?.find(s => s.id === config.id);

		return {
			id: config.id,
			type: 'stage',
			position,
			data: {
				config,
				position,
				snapshot,
				selected: false
			}
		};
	});
}

export function modelToEdges(
	flows: FrontendFlowConfig[],
	animated = false,
	nodeSnapshots?: NodeSnapshot[],
	entityTypes?: { type: string }[]
): Edge<UIEdgeData>[] {
	// Build lookup: node id → snapshot
	const snapMap = new Map<string, NodeSnapshot>();
	if (nodeSnapshots) {
		for (const ns of nodeSnapshots) snapMap.set(ns.id, ns);
	}

	// Determine dominant entity type color (SIM-014)
	const dominantColor = entityTypes && entityTypes.length > 0
		? entityTypeColor(entityTypes[0].type)
		: undefined;

	return flows.map(config => {
		// Build label from condition or probability
		let label: string | undefined;
		if (config.label) {
			label = config.label;
		} else if (config.condition) {
			label = `${config.condition.attribute} ${config.condition.operator} ${config.condition.value}`;
		} else if (config.isDefault) {
			label = 'Default';
		}

		// During simulation: entity count from source node snapshot
		let entityCount: number | undefined;
		let entityDotColor: string | undefined;
		if (animated && snapMap.size > 0) {
			const sourceSnap = snapMap.get(config.from);
			if (sourceSnap) {
				entityCount = (sourceSnap.entitiesInProcess ?? 0) + (sourceSnap.inputQueueLength ?? 0);
			}
			entityDotColor = dominantColor;
		}

		return {
			id: config.id,
			type: 'flow',
			source: config.from,
			target: config.to,
			data: { config, animated, entityCount, entityDotColor },
			animated,
			label
		};
	});
}

// ─── SvelteFlow → Model ─────────────────────────────────────────────────────

export function flowNodesToPositions(
	nodes: Node<UINodeData>[]
): Map<string, NodePosition> {
	const map = new Map<string, NodePosition>();
	for (const node of nodes) {
		map.set(node.id, { x: node.position.x, y: node.position.y });
	}
	return map;
}

// ─── Utility ────────────────────────────────────────────────────────────────

export function getUtilizationState(utilization: number): 'normal' | 'warning' | 'critical' {
	if (utilization > 0.9) return 'critical';
	if (utilization > 0.7) return 'warning';
	return 'normal';
}

// ─── ED-053: Swim Lane Node Generation ──────────────────────────────────────


/** Padding around lane content area */
const LANE_PADDING = 60;
/** Default lane extent when no nodes are assigned */
const DEFAULT_LANE_EXTENT = 250;
/** Minimum canvas-wide extent for lanes */
const MIN_LANE_SPAN = 2000;
/** Gap between lanes */
const LANE_GAP = 20;

export interface SwimLaneNodeData {
	lane: SwimLane;
	width: number;
	height: number;
	orientation: SwimLaneOrientation;
	nodeCount: number;
}

/**
 * Generate SvelteFlow nodes for swim lanes.
 * These nodes are rendered as colored background bands.
 * They are non-interactive (not draggable, not connectable).
 */
export function generateLaneNodes(
	lanesInput: SwimLane[],
	stageNodes: FrontendNodeConfig[],
	positions: Map<string, NodePosition>,
	orientation: SwimLaneOrientation = 'horizontal'
): Node<SwimLaneNodeData>[] {
	if (!lanesInput || lanesInput.length === 0) return [];

	const sortedLanes = [...lanesInput].sort((a, b) => a.order - b.order);

	// Collect all node positions to determine global extents
	const allPositions = stageNodes
		.map(n => positions.get(n.id) ?? n.position)
		.filter(Boolean) as NodePosition[];

	const globalMinX = allPositions.length > 0
		? Math.min(...allPositions.map(p => p.x)) - LANE_PADDING * 2
		: -100;
	const globalMaxX = allPositions.length > 0
		? Math.max(...allPositions.map(p => p.x)) + 300 + LANE_PADDING
		: MIN_LANE_SPAN;
	const globalMinY = allPositions.length > 0
		? Math.min(...allPositions.map(p => p.y)) - LANE_PADDING * 2
		: -100;
	const globalMaxY = allPositions.length > 0
		? Math.max(...allPositions.map(p => p.y)) + 150 + LANE_PADDING
		: MIN_LANE_SPAN;

	const globalSpanX = Math.max(MIN_LANE_SPAN, globalMaxX - globalMinX + LANE_PADDING * 2);
	const globalSpanY = Math.max(MIN_LANE_SPAN, globalMaxY - globalMinY + LANE_PADDING * 2);

	const result: Node<SwimLaneNodeData>[] = [];
	let currentOffset = 0;

	for (const lane of sortedLanes) {
		// Find nodes assigned to this lane
		const laneNodes = stageNodes.filter(n => n.laneId === lane.id);
		const lanePositions = laneNodes
			.map(n => positions.get(n.id) ?? n.position)
			.filter(Boolean) as NodePosition[];

		if (orientation === 'horizontal') {
			// Horizontal: lanes are full-width rows stacked vertically
			let laneHeight: number;
			let laneY: number;

			if (lanePositions.length > 0) {
				const minY = Math.min(...lanePositions.map(p => p.y));
				const maxY = Math.max(...lanePositions.map(p => p.y));
				laneHeight = Math.max(DEFAULT_LANE_EXTENT, maxY - minY + 150 + LANE_PADDING * 2);
				laneY = minY - LANE_PADDING;
			} else {
				laneHeight = DEFAULT_LANE_EXTENT;
				laneY = globalMinY + currentOffset;
			}

			result.push({
				id: `__lane__${lane.id}`,
				type: 'swimlane',
				position: { x: globalMinX - LANE_PADDING, y: laneY },
				data: {
					lane,
					width: globalSpanX,
					height: laneHeight,
					orientation,
					nodeCount: laneNodes.length
				},
				selectable: false,
				draggable: false,
				connectable: false,
				style: `z-index: -1; pointer-events: all;`
			});

			currentOffset = laneY + laneHeight + LANE_GAP - globalMinY;
		} else {
			// Vertical: lanes are full-height columns stacked horizontally
			let laneWidth: number;
			let laneX: number;

			if (lanePositions.length > 0) {
				const minX = Math.min(...lanePositions.map(p => p.x));
				const maxX = Math.max(...lanePositions.map(p => p.x));
				laneWidth = Math.max(DEFAULT_LANE_EXTENT, maxX - minX + 300 + LANE_PADDING * 2);
				laneX = minX - LANE_PADDING;
			} else {
				laneWidth = DEFAULT_LANE_EXTENT;
				laneX = globalMinX + currentOffset;
			}

			result.push({
				id: `__lane__${lane.id}`,
				type: 'swimlane',
				position: { x: laneX, y: globalMinY - LANE_PADDING },
				data: {
					lane,
					width: laneWidth,
					height: globalSpanY,
					orientation,
					nodeCount: laneNodes.length
				},
				selectable: false,
				draggable: false,
				connectable: false,
				style: `z-index: -1; pointer-events: all;`
			});

			currentOffset = laneX + laneWidth + LANE_GAP - globalMinX;
		}
	}

	return result;
}

/**
 * Determine which lane a position falls into.
 * Used for auto-assigning nodes to lanes on drag-stop.
 */
export function detectLaneAtPosition(
	position: NodePosition,
	laneNodes: Node<SwimLaneNodeData>[]
): string | undefined {
	for (const laneNode of laneNodes) {
		const lx = laneNode.position.x;
		const ly = laneNode.position.y;
		const lw = laneNode.data.width;
		const lh = laneNode.data.height;

		if (
			position.x >= lx &&
			position.x <= lx + lw &&
			position.y >= ly &&
			position.y <= ly + lh
		) {
			// Extract the real lane id from the node id
			return laneNode.data.lane.id;
		}
	}
	return undefined;
}
