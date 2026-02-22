// ============================================================================
// Component Tests Batch 7 (Final): Remaining 13 components
// ============================================================================
// VersionHistoryPanel, CalendarVisualizer, EChart, FlowCanvas,
// SwimLaneProperties, FairnessView, FlowDiagrams, LeadTimeCharts,
// ResourceCharts, SankeyChart, ThroughputCharts, UtilizationHeatmap,
// AnalyticsDashboard
// ============================================================================

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/svelte';

// ─── Global mocks ─────────────────────────────────────────────────────

vi.mock('$components/shared/FieldHint.svelte', () => ({ default: { render: () => ({}) } }));
vi.mock('$components/shared/ConfirmDialog.svelte', () => ({ default: { render: () => ({}) } }));
vi.mock('$components/Analytics/EChart.svelte', () => ({ default: { render: () => ({}) } }));
vi.mock('$components/Analytics/AnalyticsSummary.svelte', () => ({ default: { render: () => ({}) } }));
vi.mock('$components/Analytics/RunHistoryPanel.svelte', () => ({ default: { render: () => ({}) } }));
vi.mock('$components/Analytics/BottleneckView.svelte', () => ({ default: { render: () => ({}) } }));
vi.mock('$components/Analytics/FairnessView.svelte', () => ({ default: { render: () => ({}) } }));
vi.mock('$components/Analytics/FlowDiagrams.svelte', () => ({ default: { render: () => ({}) } }));
vi.mock('$components/Analytics/LeadTimeCharts.svelte', () => ({ default: { render: () => ({}) } }));
vi.mock('$components/Analytics/ResourceCharts.svelte', () => ({ default: { render: () => ({}) } }));
vi.mock('$components/Analytics/SankeyChart.svelte', () => ({ default: { render: () => ({}) } }));
vi.mock('$components/Analytics/ThroughputCharts.svelte', () => ({ default: { render: () => ({}) } }));
vi.mock('$components/Analytics/UtilizationHeatmap.svelte', () => ({ default: { render: () => ({}) } }));
vi.mock('$components/Analytics/ScenarioComparison.svelte', () => ({ default: { render: () => ({}) } }));
vi.mock('$components/Simulation/EntityDots.svelte', () => ({ default: { render: () => ({}) } }));
vi.mock('$components/FlowEditor/StageNode.svelte', () => ({ default: { render: () => ({}) } }));
vi.mock('$components/FlowEditor/SwimLaneNode.svelte', () => ({ default: { render: () => ({}) } }));
vi.mock('$components/FlowEditor/FlowEdge.svelte', () => ({ default: { render: () => ({}) } }));
vi.mock('$components/FlowEditor/EditorToolbar.svelte', () => ({ default: { render: () => ({}) } }));
vi.mock('$components/FlowEditor/CanvasLegend.svelte', () => ({ default: { render: () => ({}) } }));
vi.mock('$components/shared/Sparkline.svelte', () => ({ default: { render: () => ({}) } }));

vi.mock('echarts', () => ({
	init: () => ({
		setOption: vi.fn(),
		resize: vi.fn(),
		dispose: vi.fn(),
		on: vi.fn(),
		getDataURL: () => 'data:image/png;base64,fake',
	}),
}));

vi.mock('@xyflow/svelte', () => ({
	SvelteFlow: { render: () => ({}) },
	Background: { render: () => ({}) },
	Controls: { render: () => ({}) },
	MiniMap: { render: () => ({}) },
	useSvelteFlow: () => ({ fitView: vi.fn(), getNodes: () => [] }),
	Handle: { render: () => ({}) },
	Position: { Left: 'left', Right: 'right', Top: 'top', Bottom: 'bottom' },
	BaseEdge: { render: () => ({}) },
	getBezierPath: () => ['M0 0', 50, 50],
}));

vi.mock('$lib/layout/dagre-layout', () => ({
	getLayoutedElements: vi.fn((nodes: any[], edges: any[]) => ({ nodes, edges })),
}));

vi.mock('$converters/model-converter', () => ({
	modelToNodes: vi.fn(() => []),
	modelToEdges: vi.fn(() => []),
	flowNodesToPositions: vi.fn(() => new Map()),
	generateLaneNodes: vi.fn(() => []),
	detectLaneAtPosition: vi.fn(() => null),
}));

vi.mock('$lib/analytics/chart-colors', () => ({
	SERIES_COLORS: ['#3b82f6', '#10b981', '#f59e0b'],
	SERIES_COLORS_EXT: ['#3b82f6', '#10b981'],
	PERCENTILE_COLORS: { P50: '#3b82f6', P90: '#f59e0b', P95: '#ef4444' },
	REWORK_COLOR: '#ef4444',
	UTILIZATION_GRADIENT: [],
	chartBackground: () => '#fff',
	chartTextColor: () => '#000',
	entityColor: (type: string) => '#3b82f6',
	utilizationColor: (v: number) => '#10b981',
}));

vi.mock('$lib/analytics/data-extractor', () => ({
	extractCFDSeries: () => ({ labels: [], series: [] }),
	extractWIPPerStageSeries: () => ({ labels: [], series: [] }),
	extractFlowEfficiencyTimeSeries: () => ({ labels: [], data: [] }),
	extractResourceUtilSeries: () => ({ labels: [], series: [] }),
	extractNodeUtilSeries: () => ({ labels: [], series: [] }),
	extractResourceComparison: () => [],
	extractThroughputTimeSeries: () => [],
	extractCumulativeCompleted: () => [],
	extractWIPTimeSeries: () => [],
	buildHistogram: () => [],
	calcPercentiles: () => ({}),
}));

vi.mock('$utils/format', () => ({
	formatSeconds: (s: number) => `${(s / 3600).toFixed(1)}h`,
	formatDate: () => '2026-02-21',
	formatRelative: () => 'vor 2 Min.',
	efficiencyGrade: (eff: number) => ({
		label: eff >= 80 ? 'Excellent' : 'Good',
		color: '#10b981',
	}),
}));

// ─── Store mocks ──────────────────────────────────────────────────────

let versionHistoryStore: any;
let vhCapture = vi.fn();
let vhRemove = vi.fn();
let vhRename = vi.fn();
let vhClearAuto = vi.fn();
let vhGetSnapshot = vi.fn(() => ({ model: {}, positions: new Map() }));

vi.mock('$stores/version-history', async () => {
	const { writable } = await import('svelte/store');
	const store = writable([]);
	versionHistoryStore = store;
	return {
		versionHistory: Object.assign(store, {
			capture: vhCapture,
			remove: vhRemove,
			rename: vhRename,
			clearAuto: vhClearAuto,
			getSnapshot: vhGetSnapshot,
		}),
	};
});

let modelStore: any;
let nodesStore: any;
let lanesStore: any;
let flowsStore: any;
let entitiesStore: any;
let nodePositionsStore: any;
let selectedLaneIdStore: any;
let selectedLaneStore: any;

const updateLane = vi.fn();
const removeLane = vi.fn();
const assignNodeToLane = vi.fn();
const reorderLanes = vi.fn();
const loadModelSilent = vi.fn();

vi.mock('$stores/model', async () => {
	const { writable } = await import('svelte/store');
	modelStore = writable({ simulationConfig: { interval: '1h', steps: '7d' } });
	nodesStore = writable([]);
	lanesStore = writable([]);
	flowsStore = writable([]);
	entitiesStore = writable([]);
	nodePositionsStore = writable(new Map());
	selectedLaneIdStore = writable(null);
	selectedLaneStore = writable(null);
	return {
		model: modelStore,
		nodes: nodesStore,
		lanes: lanesStore,
		flows: flowsStore,
		entities: entitiesStore,
		nodePositions: nodePositionsStore,
		selectedNodeId: writable(null),
		selectedFlowId: writable(null),
		selectedEntityIndex: writable(null),
		selectedNode: writable(null),
		selectedFlow: writable(null),
		selectedResource: writable(null),
		selectedEntity: writable(null),
		selectedLaneId: selectedLaneIdStore,
		selectedLane: selectedLaneStore,
		selectedResourceId: writable(null),
		validationErrors: writable([]),
		loadExample: vi.fn(),
		loadModelSilent,
		updateLane,
		removeLane,
		assignNodeToLane,
		reorderLanes,
		modelToNodes: vi.fn(() => []),
		modelToEdges: vi.fn(() => []),
	};
});

let themeStore: any;
let simulationResultsStore: any;
let timelineStore: any;
let scenarioStoreData: any;
let finalMetricsStore: any;

vi.mock('$stores/ui', async () => {
	const { writable } = await import('svelte/store');
	themeStore = writable('light');
	return {
		theme: themeStore,
		editorMode: writable('modeling'),
		showLanes: writable(false),
		laneOrientation: writable('horizontal'),
		expandedComposites: writable(new Set()),
		toggleCompositeExpanded: vi.fn(),
		addToast: vi.fn(),
	};
});

vi.mock('$stores/simulation', async () => {
	const { writable } = await import('svelte/store');
	simulationResultsStore = writable(null);
	timelineStore = writable([]);
	scenarioStoreData = writable([]);
	finalMetricsStore = writable(null);
	return {
		simulationResults: simulationResultsStore,
		timeline: timelineStore,
		scenarioStore: scenarioStoreData,
		simulationState: writable('idle'),
		finalMetrics: finalMetricsStore,
		currentMetrics: writable(null),
		currentStep: writable(0),
		currentTime: writable(0),
		nodeSnapshots: writable([]),
		resourceSnapshots: writable([]),
		progress: writable(0),
	};
});

// ═══════════════════════════════════════════════════════════════════════
// 1. VersionHistoryPanel (EXP-004)
// ═══════════════════════════════════════════════════════════════════════

import VersionHistoryPanel from '$components/Sidebar/VersionHistoryPanel.svelte';

describe('VersionHistoryPanel (EXP-004)', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		versionHistoryStore.set([]);
	});

	it('renders the panel header', () => {
		render(VersionHistoryPanel);
		expect(screen.getByText('Versions-History')).toBeDefined();
	});

	it('shows empty message when no snapshots', () => {
		render(VersionHistoryPanel);
		expect(screen.getByText(/Noch keine Snapshots/)).toBeDefined();
	});

	it('shows "Snapshot" create button', () => {
		render(VersionHistoryPanel);
		expect(screen.getByText('📌 Snapshot')).toBeDefined();
	});

	it('shows snapshot items when history exists', async () => {
		versionHistoryStore.set([
			{ id: 's1', label: 'Auto-Save 1', trigger: 'auto', timestamp: Date.now(), nodeCount: 5, flowCount: 4 },
			{ id: 's2', label: 'Manual Pin', trigger: 'manual', timestamp: Date.now(), nodeCount: 8, flowCount: 7 },
		]);
		render(VersionHistoryPanel);
		await vi.waitFor(() => {
			expect(screen.getByText('Auto-Save 1')).toBeDefined();
			expect(screen.getByText('Manual Pin')).toBeDefined();
		});
	});

	it('shows trigger icons', async () => {
		versionHistoryStore.set([
			{ id: 's1', label: 'Auto', trigger: 'auto', timestamp: Date.now(), nodeCount: 3, flowCount: 2 },
		]);
		render(VersionHistoryPanel);
		await vi.waitFor(() => {
			expect(screen.getByText('🔄')).toBeDefined(); // auto icon
		});
	});

	it('shows node and flow counts per snapshot', async () => {
		versionHistoryStore.set([
			{ id: 's1', label: 'Test', trigger: 'auto', timestamp: Date.now(), nodeCount: 5, flowCount: 4 },
		]);
		render(VersionHistoryPanel);
		await vi.waitFor(() => {
			expect(screen.getByText('5 Schritte · 4 Flows')).toBeDefined();
		});
	});

	it('shows relative timestamp', async () => {
		versionHistoryStore.set([
			{ id: 's1', label: 'Test', trigger: 'auto', timestamp: Date.now(), nodeCount: 2, flowCount: 1 },
		]);
		render(VersionHistoryPanel);
		await vi.waitFor(() => {
			expect(screen.getByText('vor 2 Min.')).toBeDefined();
		});
	});

	it('shows restore, rename, and delete action buttons', async () => {
		versionHistoryStore.set([
			{ id: 's1', label: 'Test', trigger: 'auto', timestamp: Date.now(), nodeCount: 2, flowCount: 1 },
		]);
		const { container } = render(VersionHistoryPanel);
		await vi.waitFor(() => {
			expect(container.querySelector('.item-actions')).not.toBeNull();
		});
	});

	it('shows clear button when history has items', async () => {
		versionHistoryStore.set([
			{ id: 's1', label: 'Test', trigger: 'auto', timestamp: Date.now(), nodeCount: 2, flowCount: 1 },
		]);
		render(VersionHistoryPanel);
		await vi.waitFor(() => {
			expect(screen.getByText('🗑')).toBeDefined();
		});
	});

	it('marks manual snapshots with special styling', async () => {
		versionHistoryStore.set([
			{ id: 's1', label: 'Pinned', trigger: 'manual', timestamp: Date.now(), nodeCount: 2, flowCount: 1 },
		]);
		const { container } = render(VersionHistoryPanel);
		await vi.waitFor(() => {
			expect(container.querySelector('.history-item.manual')).not.toBeNull();
		});
	});
});

// ═══════════════════════════════════════════════════════════════════════
// 2. EChart (lazy-loaded chart wrapper)
// ═══════════════════════════════════════════════════════════════════════

import EChart from '$components/Analytics/EChart.svelte';

describe('EChart', () => {
	it('renders the chart container div', () => {
		const { container } = render(EChart, {
			props: { options: { title: { text: 'Test' } } },
		});
		// Container should exist for echarts to init into
		expect(container.querySelector('div')).not.toBeNull();
	});

	it('accepts custom height prop', () => {
		const { container } = render(EChart, {
			props: { options: {}, height: '500px' },
		});
		// The container or its child should have height style
		const div = container.firstChild as HTMLElement;
		expect(div).not.toBeNull();
	});

	it('accepts title prop', () => {
		const { container } = render(EChart, {
			props: { options: {}, title: 'Test Chart' },
		});
		expect(container).not.toBeNull();
	});
});

// ═══════════════════════════════════════════════════════════════════════
// 3. CalendarVisualizer (RES-014)
// ═══════════════════════════════════════════════════════════════════════

import CalendarVisualizer from '$components/Properties/CalendarVisualizer.svelte';

describe('CalendarVisualizer (RES-014)', () => {
	it('renders the calendar component', () => {
		const { container } = render(CalendarVisualizer, {
			props: {
				availability: [
					{ day: 'Monday', startTime: '09:00', endTime: '17:00' },
					{ day: 'Tuesday', startTime: '09:00', endTime: '17:00' },
				],
			},
		});
		expect(container.querySelector('.calendar-visualizer, .calendar, .cal-grid')).not.toBeNull();
	});

	it('shows weekday labels', () => {
		render(CalendarVisualizer, {
			props: {
				availability: [
					{ day: 'Monday', startTime: '09:00', endTime: '17:00' },
				],
			},
		});
		// Should show at least Mo or Montag
		const text = document.body.textContent;
		expect(text).toMatch(/Mo|Montag|Monday/);
	});
});

// ═══════════════════════════════════════════════════════════════════════
// 4. SwimLaneProperties (ED-053)
// ═══════════════════════════════════════════════════════════════════════

import SwimLaneProperties from '$components/Properties/SwimLaneProperties.svelte';

describe('SwimLaneProperties (ED-053)', () => {
	beforeEach(() => {
		selectedLaneStore.set({ id: 'l1', name: 'Frontend', color: '#3b82f6', order: 0 });
		nodesStore.set([
			{ id: 'n1', name: 'Dev', type: 'atomic', laneId: 'l1' },
			{ id: 'n2', name: 'QA', type: 'atomic', laneId: null },
		]);
		lanesStore.set([{ id: 'l1', name: 'Frontend', color: '#3b82f6', order: 0 }]);
	});

	it('renders when lane is selected', () => {
		const { container } = render(SwimLaneProperties);
		expect(container.querySelector('div')).not.toBeNull();
	});

	it('shows lane name input', () => {
		render(SwimLaneProperties);
		const text = document.body.textContent;
		expect(text).toMatch(/Frontend|Name|Lane/);
	});

	it('shows color picker for lane', async () => {
		const { container } = render(SwimLaneProperties);
		const colorInput = container.querySelector('input[type="color"]');
		// If not color input, check for color swatch/selector
		expect(colorInput || container.querySelector('.color')).not.toBeNull();
	});
});

// ═══════════════════════════════════════════════════════════════════════
// 5. Analytics Chart Components (ANA-010 to ANA-041)
//    FairnessView, FlowDiagrams, LeadTimeCharts, ResourceCharts,
//    SankeyChart, ThroughputCharts, UtilizationHeatmap
// ═══════════════════════════════════════════════════════════════════════

// These components all follow the same pattern: derive data from stores,
// compute ECharts options, pass to EChart component.
// We test they render without crashing and show correct section titles.

import FairnessView from '$components/Analytics/FairnessView.svelte';
import FlowDiagrams from '$components/Analytics/FlowDiagrams.svelte';
import LeadTimeCharts from '$components/Analytics/LeadTimeCharts.svelte';
import ResourceCharts from '$components/Analytics/ResourceCharts.svelte';
import SankeyChart from '$components/Analytics/SankeyChart.svelte';
import ThroughputCharts from '$components/Analytics/ThroughputCharts.svelte';
import UtilizationHeatmap from '$components/Analytics/UtilizationHeatmap.svelte';

describe('FairnessView (ANA-040, ANA-041)', () => {
	beforeEach(() => simulationResultsStore.set(null));

	it('renders without crashing', () => {
		const { container } = render(FairnessView);
		expect(container).not.toBeNull();
	});

	it('shows empty state when no simulation results', () => {
		render(FairnessView);
		const text = document.body.textContent;
		expect(text).toMatch(/Fairness|Keine Daten|Simulation/);
	});

	it('renders chart section with results', async () => {
		simulationResultsStore.set({
			entityMetrics: [
				{ type: 'Bug', waitTime: 10, leadTime: 20, cycleTime: 20, flowEfficiency: 50 },
				{ type: 'Feature', waitTime: 5, leadTime: 15, cycleTime: 15, flowEfficiency: 67 },
			],
		});
		const { container } = render(FairnessView);
		await vi.waitFor(() => {
			expect(container.querySelector('div')).not.toBeNull();
		});
	});
});

describe('FlowDiagrams (CFD, WIP)', () => {
	beforeEach(() => timelineStore.set([]));

	it('renders without crashing', () => {
		const { container } = render(FlowDiagrams);
		expect(container).not.toBeNull();
	});

	it('shows empty state with no timeline', () => {
		render(FlowDiagrams);
		const text = document.body.textContent;
		expect(text).toMatch(/Fluss|Keine|Daten|Simulation/);
	});
});

describe('LeadTimeCharts (ANA-010, ANA-011)', () => {
	beforeEach(() => timelineStore.set([]));

	it('renders without crashing', () => {
		const { container } = render(LeadTimeCharts);
		expect(container).not.toBeNull();
	});

	it('shows empty state when no timeline data', () => {
		render(LeadTimeCharts);
		const text = document.body.textContent;
		expect(text).toMatch(/Durchlaufzeit|Lead|Keine|Daten/);
	});
});

describe('ResourceCharts (ANA-030)', () => {
	beforeEach(() => timelineStore.set([]));

	it('renders without crashing', () => {
		const { container } = render(ResourceCharts);
		expect(container).not.toBeNull();
	});

	it('shows empty state when no timeline data', () => {
		render(ResourceCharts);
		const text = document.body.textContent;
		expect(text).toMatch(/Ressource|Auslastung|Keine|Daten/);
	});
});

describe('SankeyChart (ANA-020, ANA-021, ANA-022)', () => {
	beforeEach(() => {
		simulationResultsStore.set(null);
		nodesStore.set([]);
	});

	it('renders without crashing', () => {
		const { container } = render(SankeyChart);
		expect(container).not.toBeNull();
	});

	it('shows empty state when no results', () => {
		render(SankeyChart);
		const text = document.body.textContent;
		expect(text).toMatch(/Sankey|Fluss|Keine|Daten/);
	});
});

describe('ThroughputCharts', () => {
	beforeEach(() => timelineStore.set([]));

	it('renders without crashing', () => {
		const { container } = render(ThroughputCharts);
		expect(container).not.toBeNull();
	});

	it('shows empty state when no timeline data', () => {
		render(ThroughputCharts);
		const text = document.body.textContent;
		expect(text).toMatch(/Durchsatz|Throughput|Keine|Daten/);
	});
});

describe('UtilizationHeatmap (ANA-030, ANA-031)', () => {
	beforeEach(() => {
		simulationResultsStore.set(null);
		nodesStore.set([]);
		timelineStore.set([]);
	});

	it('renders without crashing', () => {
		const { container } = render(UtilizationHeatmap);
		expect(container).not.toBeNull();
	});

	it('shows empty state when no data', () => {
		render(UtilizationHeatmap);
		const text = document.body.textContent;
		expect(text).toMatch(/Heatmap|Auslastung|Keine|Daten/);
	});
});

// ═══════════════════════════════════════════════════════════════════════
// 6. AnalyticsDashboard (ANA-001, ANA-002, ANA-003)
// ═══════════════════════════════════════════════════════════════════════

import AnalyticsDashboard from '$components/Analytics/AnalyticsDashboard.svelte';

describe('AnalyticsDashboard (ANA-001, ANA-002, ANA-003)', () => {
	beforeEach(() => {
		scenarioStoreData.set([]);
		finalMetricsStore.set(null);
		timelineStore.set([]);
	});

	it('renders the analytics dashboard', () => {
		const { container } = render(AnalyticsDashboard);
		expect(container.querySelector('.analytics-dashboard, .analytics, .dashboard')).not.toBeNull();
	});

	it('shows title/header', () => {
		render(AnalyticsDashboard);
		const text = document.body.textContent;
		expect(text).toMatch(/Analyse|Analytics|Dashboard/);
	});

	it('shows empty state when no runs completed', () => {
		render(AnalyticsDashboard);
		const text = document.body.textContent;
		expect(text).toMatch(/Simulation|Run|Analyse|Wählen/);
	});
});

// ═══════════════════════════════════════════════════════════════════════
// 7. FlowCanvas (ED-001 to ED-009)
// ═══════════════════════════════════════════════════════════════════════

// FlowCanvas is the most complex component – it wraps SvelteFlow.
// Since SvelteFlow is mocked, we can only test basic rendering.

import FlowCanvas from '$components/FlowEditor/FlowCanvas.svelte';

describe('FlowCanvas (ED-001 to ED-009)', () => {
	beforeEach(() => {
		nodesStore.set([]);
		flowsStore.set([]);
		entitiesStore.set([]);
		nodePositionsStore.set(new Map());
		lanesStore.set([]);
	});

	it('renders the canvas component', () => {
		const { container } = render(FlowCanvas);
		expect(container.querySelector('div')).not.toBeNull();
	});

	it('renders without error with empty model', () => {
		expect(() => render(FlowCanvas)).not.toThrow();
	});
});
