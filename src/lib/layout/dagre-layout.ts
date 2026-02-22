/**
 * Dagre Auto-Layout
 * 
 * Automatically arranges nodes in a graph using the Dagre algorithm.
 */
import dagre from 'dagre';
import type { Node, Edge } from '@xyflow/svelte';

const NODE_WIDTH = 220;
const NODE_HEIGHT = 100;

export type LayoutDirection = 'LR' | 'TB' | 'RL' | 'BT';

interface LayoutOptions {
	direction?: LayoutDirection;
	nodeWidth?: number;
	nodeHeight?: number;
	rankSep?: number;    // Horizontal spacing between ranks
	nodeSep?: number;    // Vertical spacing between nodes in same rank
	edgeSep?: number;    // Spacing between edges
	marginX?: number;
	marginY?: number;
}

export function getLayoutedElements(
	nodes: Node[],
	edges: Edge[],
	options: LayoutOptions = {}
): { nodes: Node[]; edges: Edge[] } {
	const {
		direction = 'LR',
		nodeWidth = NODE_WIDTH,
		nodeHeight = NODE_HEIGHT,
		rankSep = 80,
		nodeSep = 40,
		edgeSep = 20,
		marginX = 40,
		marginY = 40
	} = options;

	const g = new dagre.graphlib.Graph();

	g.setGraph({
		rankdir: direction,
		ranksep: rankSep,
		nodesep: nodeSep,
		edgesep: edgeSep,
		marginx: marginX,
		marginy: marginY
	});

	g.setDefaultEdgeLabel(() => ({}));

	// Add nodes
	for (const node of nodes) {
		g.setNode(node.id, {
			width: nodeWidth,
			height: nodeHeight
		});
	}

	// Add edges
	for (const edge of edges) {
		g.setEdge(edge.source, edge.target);
	}

	// Run layout
	dagre.layout(g);

	// Apply positions (dagre returns center coordinates, SvelteFlow uses top-left)
	const layoutedNodes = nodes.map(node => {
		const dagreNode = g.node(node.id);
		return {
			...node,
			position: {
				x: dagreNode.x - nodeWidth / 2,
				y: dagreNode.y - nodeHeight / 2
			}
		};
	});

	return { nodes: layoutedNodes, edges };
}
