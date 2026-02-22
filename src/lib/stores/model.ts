/**
 * Model Store
 * 
 * Central state for the process flow model.
 * All mutations go through actions that support undo/redo.
 */
import { writable, derived, get } from 'svelte/store';
import type {
	ProcessFlowModel,
	FrontendNodeConfig,
	FrontendFlowConfig,
	FrontendResourceConfig,
	FrontendEntityConfig,
	FrontendSimulationConfig,
	SwimLane,
	NodePosition,
	ValidationMessage,
	Command
} from '$lib/types';
import { validateModel } from '$lib/services/simulation-runner';
import { versionHistory } from '$stores/version-history';

// ─── Factory ────────────────────────────────────────────────────────────────

/** When true, loadModel skips capturing a snapshot (used during restore) */
let skipCapture = false;

function createEmptyModel(): ProcessFlowModel {
	return {
		id: crypto.randomUUID(),
		name: 'Neues Prozessmodell',
		description: '',
		simulationConfig: {
			interval: '1h',
			steps: '7d',
			warmup: '1d',
			startDay: 'Monday',
			startTime: '09:00'
		},
		nodes: [],
		flows: [],
		resources: [],
		entities: [],
		lanes: [],
		metadata: {
			createdAt: Date.now(),
			updatedAt: Date.now(),
			version: 1,
			viewMode: 'standard'
		}
	};
}

// ─── Stores ─────────────────────────────────────────────────────────────────

export const model = writable<ProcessFlowModel>(createEmptyModel());

/** Position map for canvas layout (not part of SYNAMO model) */
export const nodePositions = writable<Map<string, NodePosition>>(new Map());

/** Currently selected node/flow/resource IDs */
export const selectedNodeId = writable<string | null>(null);
export const selectedFlowId = writable<string | null>(null);
export const selectedResourceId = writable<string | null>(null);
export const selectedEntityIndex = writable<number | null>(null);
export const selectedLaneId = writable<string | null>(null);

// ─── Derived ────────────────────────────────────────────────────────────────

export const nodes = derived(model, $m => $m.nodes);
export const flows = derived(model, $m => $m.flows);
export const resources = derived(model, $m => $m.resources);
export const entities = derived(model, $m => $m.entities);
export const lanes = derived(model, $m => $m.lanes ?? []);

export const selectedNode = derived(
	[model, selectedNodeId],
	([$m, $id]) => $id ? $m.nodes.find(n => n.id === $id) ?? null : null
);

export const selectedFlow = derived(
	[model, selectedFlowId],
	([$m, $id]) => $id ? $m.flows.find(f => f.id === $id) ?? null : null
);

export const selectedResource = derived(
	[model, selectedResourceId],
	([$m, $id]) => $id ? $m.resources.find(r => r.id === $id) ?? null : null
);

export const selectedEntity = derived(
	[model, selectedEntityIndex],
	([$m, $idx]) => $idx !== null && $idx >= 0 && $idx < $m.entities.length ? $m.entities[$idx] : null
);

export const selectedLane = derived(
	[model, selectedLaneId],
	([$m, $id]) => $id ? ($m.lanes ?? []).find(l => l.id === $id) ?? null : null
);

export const validationErrors = derived(model, $m => validateModel($m));

export const isModelValid = derived(
	validationErrors,
	$errors => $errors.filter(e => e.level === 'error').length === 0
);

export const modelStats = derived(model, $m => ({
	nodeCount: $m.nodes.length,
	flowCount: $m.flows.length,
	resourceCount: $m.resources.length,
	entityCount: $m.entities.reduce((sum, e) => sum + (e.count ?? 0), 0),
	entityTypeCount: $m.entities.length,
	hasEntry: $m.nodes.some(n => n.type === 'entry'),
	hasExit: $m.nodes.some(n => n.type === 'exit')
}));

// ─── Command History (Undo/Redo) ────────────────────────────────────────────

const MAX_HISTORY = 50;
const undoStack: Command[] = [];
const redoStack: Command[] = [];

export const canUndo = writable(false);
export const canRedo = writable(false);

function executeCommand(cmd: Command): void {
	cmd.execute();
	undoStack.push(cmd);
	redoStack.length = 0;
	if (undoStack.length > MAX_HISTORY) undoStack.shift();
	canUndo.set(undoStack.length > 0);
	canRedo.set(false);
	touchModel();
}

export function undo(): void {
	const cmd = undoStack.pop();
	if (cmd) {
		cmd.undo();
		redoStack.push(cmd);
		canUndo.set(undoStack.length > 0);
		canRedo.set(redoStack.length > 0);
		touchModel();
	}
}

export function redo(): void {
	const cmd = redoStack.pop();
	if (cmd) {
		cmd.execute();
		undoStack.push(cmd);
		canUndo.set(undoStack.length > 0);
		canRedo.set(redoStack.length > 0);
		touchModel();
	}
}

function touchModel(): void {
	model.update(m => ({
		...m,
		metadata: {
			...m.metadata,
			updatedAt: Date.now()
		}
	}));
}

// ─── Node Actions ───────────────────────────────────────────────────────────

let nodeCounter = 0;

const nameMap: Record<string, string> = {
	entry: 'Eingang',
	atomic: 'Prozess',
	composite: 'Sub-Prozess',
	exit: 'Ausgang',
	queue: 'Warteschlange'
};

export function addNode(type: FrontendNodeConfig['type'], positionOrName?: NodePosition | string, position?: NodePosition): string {
	nodeCounter++;
	const id = `node-${type}-${nodeCounter}`;

	let pos: NodePosition;
	let customName: string | undefined;

	if (typeof positionOrName === 'string') {
		customName = positionOrName;
		pos = position ?? { x: 200 + Math.random() * 100, y: 150 + Math.random() * 100 };
	} else {
		pos = positionOrName ?? { x: 200 + Math.random() * 100, y: 150 + Math.random() * 100 };
	}

	const config: FrontendNodeConfig = {
		id,
		name: customName ?? `${nameMap[type] ?? type} ${nodeCounter}`,
		type,
		leanCategory: 'unclassified',
		...(type === 'atomic' ? {
			processor: { resourceIds: [] },
			inputQueue: { strategy: 'FIFO' as const, capacity: 100 }
		} : {})
	};

	executeCommand({
		type: 'addNode',
		description: `Add ${type} node "${config.name}"`,
		execute: () => {
			model.update(m => ({ ...m, nodes: [...m.nodes, config] }));
			nodePositions.update(p => { p.set(id, pos); return new Map(p); });
		},
		undo: () => {
			model.update(m => ({ ...m, nodes: m.nodes.filter(n => n.id !== id) }));
			nodePositions.update(p => { p.delete(id); return new Map(p); });
		}
	});

	return id;
}

/** Add a node from a full config (e.g., template). Generates a new unique ID. */
export function addNodeFromTemplate(template: FrontendNodeConfig, pos?: NodePosition): string {
	nodeCounter++;
	const id = `node-${template.type}-${nodeCounter}`;
	const position = pos ?? { x: 200 + Math.random() * 100, y: 150 + Math.random() * 100 };

	const config: FrontendNodeConfig = {
		...structuredClone(template),
		id,
		position,
	};

	executeCommand({
		type: 'addNode',
		description: `Add template node "${config.name}"`,
		execute: () => {
			model.update(m => ({ ...m, nodes: [...m.nodes, config] }));
			nodePositions.update(p => { p.set(id, position); return new Map(p); });
		},
		undo: () => {
			model.update(m => ({ ...m, nodes: m.nodes.filter(n => n.id !== id) }));
			nodePositions.update(p => { p.delete(id); return new Map(p); });
		}
	});

	return id;
}

export function removeNode(id: string): void {
	const current = get(model);
	const node = current.nodes.find(n => n.id === id);
	if (!node) return;

	const affectedFlows = current.flows.filter(f => f.from === id || f.to === id);
	const pos = get(nodePositions).get(id);

	executeCommand({
		type: 'removeNode',
		description: `Remove node "${node.name}"`,
		execute: () => {
			model.update(m => ({
				...m,
				nodes: m.nodes.filter(n => n.id !== id),
				flows: m.flows.filter(f => f.from !== id && f.to !== id)
			}));
			nodePositions.update(p => { p.delete(id); return new Map(p); });
			if (get(selectedNodeId) === id) selectedNodeId.set(null);
		},
		undo: () => {
			model.update(m => ({
				...m,
				nodes: [...m.nodes, node],
				flows: [...m.flows, ...affectedFlows]
			}));
			if (pos) nodePositions.update(p => { p.set(id, pos); return new Map(p); });
		}
	});
}

export function updateNode(id: string, updates: Partial<FrontendNodeConfig>): void {
	const current = get(model);
	const oldNode = current.nodes.find(n => n.id === id);
	if (!oldNode) return;

	const snapshot = { ...oldNode };

	executeCommand({
		type: 'updateNode',
		description: `Update node "${oldNode.name}"`,
		execute: () => {
			model.update(m => ({
				...m,
				nodes: m.nodes.map(n => n.id === id ? { ...n, ...updates } : n)
			}));
		},
		undo: () => {
			model.update(m => ({
				...m,
				nodes: m.nodes.map(n => n.id === id ? snapshot : n)
			}));
		}
	});
}

export function updateNodePosition(id: string, position: NodePosition): void {
	nodePositions.update(p => { p.set(id, position); return new Map(p); });
}

// ─── Flow Actions ───────────────────────────────────────────────────────────

let flowCounter = 0;

export function addFlow(from: string, to: string): string {
	flowCounter++;
	const id = `flow-${flowCounter}`;

	const config: FrontendFlowConfig = { id, from, to };

	executeCommand({
		type: 'addFlow',
		description: `Connect ${from} → ${to}`,
		execute: () => {
			model.update(m => ({ ...m, flows: [...m.flows, config] }));
		},
		undo: () => {
			model.update(m => ({ ...m, flows: m.flows.filter(f => f.id !== id) }));
		}
	});

	return id;
}

export function removeFlow(id: string): void {
	const current = get(model);
	const flow = current.flows.find(f => f.id === id);
	if (!flow) return;

	executeCommand({
		type: 'removeFlow',
		description: `Remove flow ${flow.from} → ${flow.to}`,
		execute: () => {
			model.update(m => ({ ...m, flows: m.flows.filter(f => f.id !== id) }));
			if (get(selectedFlowId) === id) selectedFlowId.set(null);
		},
		undo: () => {
			model.update(m => ({ ...m, flows: [...m.flows, flow] }));
		}
	});
}

export function updateFlow(id: string, updates: Partial<FrontendFlowConfig>): void {
	const current = get(model);
	const oldFlow = current.flows.find(f => f.id === id);
	if (!oldFlow) return;

	const snapshot = { ...oldFlow };

	executeCommand({
		type: 'updateFlow',
		description: `Update flow ${oldFlow.from} → ${oldFlow.to}`,
		execute: () => {
			model.update(m => ({
				...m,
				flows: m.flows.map(f => f.id === id ? { ...f, ...updates } : f)
			}));
		},
		undo: () => {
			model.update(m => ({
				...m,
				flows: m.flows.map(f => f.id === id ? snapshot : f)
			}));
		}
	});
}

// ─── Resource Actions ───────────────────────────────────────────────────────

let resourceCounter = 0;

export function addResource(config?: Partial<FrontendResourceConfig>): string {
	resourceCounter++;
	const id = config?.id ?? `resource-${resourceCounter}`;

	const resource: FrontendResourceConfig = {
		id,
		name: config?.name ?? `Ressource ${resourceCounter}`,
		type: config?.type ?? 'human',
		count: config?.count ?? 1,
		costPerHour: config?.costPerHour
	};

	executeCommand({
		type: 'addResource',
		description: `Add resource "${resource.name}"`,
		execute: () => {
			model.update(m => ({ ...m, resources: [...m.resources, resource] }));
		},
		undo: () => {
			model.update(m => ({ ...m, resources: m.resources.filter(r => r.id !== id) }));
		}
	});

	return id;
}

export function removeResource(id: string): void {
	const current = get(model);
	const resource = current.resources.find(r => r.id === id);
	if (!resource) return;

	executeCommand({
		type: 'removeResource',
		description: `Remove resource "${resource.name}"`,
		execute: () => {
			model.update(m => ({ ...m, resources: m.resources.filter(r => r.id !== id) }));
			if (get(selectedResourceId) === id) selectedResourceId.set(null);
		},
		undo: () => {
			model.update(m => ({ ...m, resources: [...m.resources, resource] }));
		}
	});
}

export function updateResource(id: string, updates: Partial<FrontendResourceConfig>): void {
	const current = get(model);
	const oldResource = current.resources.find(r => r.id === id);
	if (!oldResource) return;

	const snapshot = { ...oldResource };

	executeCommand({
		type: 'updateResource',
		description: `Update resource "${oldResource.name}"`,
		execute: () => {
			model.update(m => ({
				...m,
				resources: m.resources.map(r => r.id === id ? { ...r, ...updates } : r)
			}));
		},
		undo: () => {
			model.update(m => ({
				...m,
				resources: m.resources.map(r => r.id === id ? snapshot : r)
			}));
		}
	});
}

// ─── Entity Actions ─────────────────────────────────────────────────────────

let entityCounter = 0;

export function addEntity(config?: Partial<FrontendEntityConfig>): void {
	entityCounter++;
	const entity: FrontendEntityConfig = {
		id: config?.id ?? `entity-${entityCounter}`,
		type: config?.type ?? `Typ ${get(model).entities.length + 1}`,
		count: config?.count ?? 10,
		arrivalDistribution: config?.arrivalDistribution ?? { type: 'exponential', mean: 1 },
		priority: config?.priority ?? 50,
		complexity: config?.complexity ?? 1
	};

	executeCommand({
		type: 'addEntity',
		description: `Add entity type "${entity.type}"`,
		execute: () => {
			model.update(m => ({ ...m, entities: [...m.entities, entity] }));
		},
		undo: () => {
			model.update(m => ({ ...m, entities: m.entities.slice(0, -1) }));
		}
	});
}

export function removeEntity(index: number): void {
	const current = get(model);
	const entity = current.entities[index];
	if (!entity) return;

	executeCommand({
		type: 'removeEntity',
		description: `Remove entity type "${entity.type}"`,
		execute: () => {
			model.update(m => ({
				...m,
				entities: m.entities.filter((_, i) => i !== index)
			}));
			if (get(selectedEntityIndex) === index) selectedEntityIndex.set(null);
		},
		undo: () => {
			model.update(m => {
				const entities = [...m.entities];
				entities.splice(index, 0, entity);
				return { ...m, entities };
			});
		}
	});
}

export function updateEntity(index: number, updates: Partial<FrontendEntityConfig>): void {
	const current = get(model);
	const oldEntity = current.entities[index];
	if (!oldEntity) return;

	const snapshot = { ...oldEntity };

	executeCommand({
		type: 'updateEntity',
		description: `Update entity type "${oldEntity.type}"`,
		execute: () => {
			model.update(m => ({
				...m,
				entities: m.entities.map((e, i) => i === index ? { ...e, ...updates } : e)
			}));
		},
		undo: () => {
			model.update(m => ({
				...m,
				entities: m.entities.map((e, i) => i === index ? snapshot : e)
			}));
		}
	});
}

// ─── Model-Level Actions ────────────────────────────────────────────────────

export function updateSimulationConfig(updates: Partial<FrontendSimulationConfig>): void {
	model.update(m => ({
		...m,
		simulationConfig: { ...m.simulationConfig, ...updates }
	}));
}

export function loadModel(newModel: ProcessFlowModel): void {
	// Backward compatibility: ensure lanes array exists
	if (!newModel.lanes) newModel.lanes = [];

	// EXP-004: Capture current state before replacing it
	if (!skipCapture) {
		const current = get(model);
		if (current.nodes.length > 0) {
			versionHistory.capture(current, get(nodePositions), 'before-load');
		}
	}

	model.set(newModel);
	undoStack.length = 0;
	redoStack.length = 0;
	canUndo.set(false);
	canRedo.set(false);
	selectedNodeId.set(null);
	selectedFlowId.set(null);
	selectedResourceId.set(null);
	selectedEntityIndex.set(null);
	selectedLaneId.set(null);
	nodeCounter = 0;
	flowCounter = 0;
	resourceCounter = 0;
}

/** Load a model without capturing a version snapshot (used by restore) */
export function loadModelSilent(newModel: ProcessFlowModel): void {
	skipCapture = true;
	loadModel(newModel);
	skipCapture = false;
}

export function resetModel(): void {
	loadModel(createEmptyModel());
}

export function loadExample(exampleId: string): void {
	import('$lib/models/examples').then(({ EXAMPLE_MODELS }) => {
		const example = EXAMPLE_MODELS.find((e) => e.id === exampleId);
		if (example) {
			const m = example.factory();
			loadModel(m);
		}
	});
}

// ─── Lane Management (ED-053: Swimlanes) ────────────────────────────────────

/** Default lane colors (muted pastels for canvas backgrounds) */
const LANE_COLORS = [
	'#dbeafe', // blue-100
	'#fce7f3', // pink-100
	'#d1fae5', // emerald-100
	'#fef3c7', // amber-100
	'#ede9fe', // violet-100
	'#ccfbf1', // teal-100
	'#fee2e2', // red-100
	'#e0e7ff', // indigo-100
];

export function addLane(name?: string): string {
	const id = `lane-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
	const current = get(model);
	const existingLanes = current.lanes ?? [];
	const order = existingLanes.length;
	const color = LANE_COLORS[order % LANE_COLORS.length];
	const newLane: SwimLane = {
		id,
		name: name ?? `Lane ${order + 1}`,
		color,
		order
	};

	const prev = structuredClone(existingLanes);
	executeCommand({
		type: 'add-lane',
		description: `Lane „${newLane.name}" hinzugefügt`,
		execute() {
			model.update(m => ({ ...m, lanes: [...(m.lanes ?? []), newLane] }));
		},
		undo() {
			model.update(m => ({ ...m, lanes: prev }));
		}
	});

	selectedLaneId.set(id);
	return id;
}

export function removeLane(id: string): void {
	const current = get(model);
	const existingLanes = current.lanes ?? [];
	const lane = existingLanes.find(l => l.id === id);
	if (!lane) return;

	const prevLanes = structuredClone(existingLanes);
	const prevNodes = structuredClone(current.nodes);

	executeCommand({
		type: 'remove-lane',
		description: `Lane „${lane.name}" entfernt`,
		execute() {
			model.update(m => ({
				...m,
				lanes: (m.lanes ?? []).filter(l => l.id !== id),
				// Un-assign nodes from removed lane
				nodes: m.nodes.map(n => n.laneId === id ? { ...n, laneId: undefined } : n)
			}));
		},
		undo() {
			model.update(m => ({ ...m, lanes: prevLanes, nodes: prevNodes }));
		}
	});

	if (get(selectedLaneId) === id) selectedLaneId.set(null);
}

export function updateLane(id: string, updates: Partial<SwimLane>): void {
	const current = get(model);
	const existingLanes = current.lanes ?? [];
	const prevLane = existingLanes.find(l => l.id === id);
	if (!prevLane) return;

	const prevSnapshot = structuredClone(prevLane);

	executeCommand({
		type: 'update-lane',
		description: `Lane „${prevLane.name}" aktualisiert`,
		execute() {
			model.update(m => ({
				...m,
				lanes: (m.lanes ?? []).map(l => l.id === id ? { ...l, ...updates } : l)
			}));
		},
		undo() {
			model.update(m => ({
				...m,
				lanes: (m.lanes ?? []).map(l => l.id === id ? prevSnapshot : l)
			}));
		}
	});
}

export function reorderLanes(orderedIds: string[]): void {
	const current = get(model);
	const prevLanes = structuredClone(current.lanes ?? []);

	executeCommand({
		type: 'reorder-lanes',
		description: 'Lanes neu sortiert',
		execute() {
			model.update(m => ({
				...m,
				lanes: orderedIds.map((id, idx) => {
					const lane = (m.lanes ?? []).find(l => l.id === id);
					return lane ? { ...lane, order: idx } : null;
				}).filter(Boolean) as SwimLane[]
			}));
		},
		undo() {
			model.update(m => ({ ...m, lanes: prevLanes }));
		}
	});
}

/** Assign a node to a lane (or remove from lane with laneId=undefined) */
export function assignNodeToLane(nodeId: string, laneId: string | undefined): void {
	updateNode(nodeId, { laneId });
}

export function exportModelJSON(): string {
	const m = get(model);
	const positions = Object.fromEntries(get(nodePositions));
	return JSON.stringify({ model: m, positions }, null, 2);
}

export function importModelJSON(json: string): void {
	// EXP-004: Capture current state before import
	const current = get(model);
	if (current.nodes.length > 0) {
		versionHistory.capture(current, get(nodePositions), 'before-import');
	}

	const data = JSON.parse(json);
	loadModel(data.model);
	if (data.positions) {
		nodePositions.set(new Map(Object.entries(data.positions)));
	}
}

/** Duplicate the current model with a new ID and name suffix */
export function duplicateModel(nameSuffix = ' (Kopie)'): ProcessFlowModel {
	const current = get(model);
	const dupe = structuredClone(current);
	dupe.id = `model-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
	dupe.name = current.name + nameSuffix;
	// Preserve positions
	const positions = get(nodePositions);
	loadModel(dupe);
	nodePositions.set(new Map(positions));
	return dupe;
}

// Aliases for convenience
export { model as processModel };
export const loadModelIntoStore = loadModel;
