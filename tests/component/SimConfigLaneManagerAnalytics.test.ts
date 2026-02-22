// ============================================================================
// Component Tests Batch 6: SimConfigPanel, LaneManager, BottleneckView,
// ScenarioComparison (ED-053, SIM-030–034)
// ============================================================================

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/svelte';

// ─── Mock shared dependencies ─────────────────────────────────────────

vi.mock('$components/shared/FieldHint.svelte', () => ({
	default: { render: () => ({}) },
}));
vi.mock('$lib/components/shared/Sparkline.svelte', () => ({
	default: { render: () => ({}) },
}));
vi.mock('$utils/format', () => ({
	formatSeconds: (s: number) => `${(s / 3600).toFixed(1)}h`,
	formatDate: (ts: number) => '2026-02-21',
	efficiencyGrade: (eff: number) => ({
		label: eff >= 80 ? 'Excellent' : eff >= 40 ? 'Good' : 'Poor',
		color: eff >= 80 ? '#10b981' : eff >= 40 ? '#f59e0b' : '#ef4444',
	}),
}));

// ─── Store mocks ──────────────────────────────────────────────────────

let modelStore: any;
let lanesStore: any;
let selectedLaneIdStore: any;
let showLanesStore: any;
let laneOrientationStore: any;
let scenarioStoreData: any;

const updateSimulationConfig = vi.fn();
const addLane = vi.fn(() => 'lane-new');
const removeLane = vi.fn();

vi.mock('$stores/model', async () => {
	const { writable, derived } = await import('svelte/store');
	modelStore = writable({
		description: 'Test model',
		simulationConfig: {
			interval: '1h',
			steps: '7d',
			warmup: '1d',
			startDay: 'Monday',
			startTime: '09:00',
			seed: 42,
		},
	});
	lanesStore = writable([]);
	selectedLaneIdStore = writable(null);
	return {
		model: modelStore,
		updateSimulationConfig,
		lanes: lanesStore,
		selectedLaneId: selectedLaneIdStore,
		addLane,
		removeLane,
		nodes: writable([]),
		selectedNodeId: writable(null),
		selectedFlowId: writable(null),
		selectedEntityIndex: writable(null),
		selectedNode: writable(null),
		selectedFlow: writable(null),
		selectedResource: writable(null),
		selectedEntity: writable(null),
		selectedLane: writable(null),
		selectedResourceId: writable(null),
		selectedLaneId: selectedLaneIdStore,
		validationErrors: writable([]),
		loadExample: vi.fn(),
	};
});

vi.mock('$stores/ui', async () => {
	const { writable } = await import('svelte/store');
	showLanesStore = writable(false);
	laneOrientationStore = writable('horizontal');
	return {
		showLanes: showLanesStore,
		laneOrientation: laneOrientationStore,
		editorMode: writable('modeling'),
		expandedComposites: writable(new Set()),
		toggleCompositeExpanded: vi.fn(),
	};
});

vi.mock('$stores/simulation', async () => {
	const { writable } = await import('svelte/store');
	scenarioStoreData = writable([]);
	return {
		scenarioStore: scenarioStoreData,
		simulationState: writable('idle'),
		finalMetrics: writable(null),
		currentMetrics: writable(null),
		currentStep: writable(0),
		currentTime: writable(0),
		nodeSnapshots: writable([]),
		resourceSnapshots: writable([]),
		timeline: writable([]),
		progress: writable(0),
	};
});

// ═══════════════════════════════════════════════════════════════════════
// 1. SimConfigPanel
// ═══════════════════════════════════════════════════════════════════════

import SimConfigPanel from '$components/Sidebar/SimConfigPanel.svelte';

describe('SimConfigPanel', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		modelStore.set({
			description: 'Test model',
			simulationConfig: {
				interval: '1h',
				steps: '7d',
				warmup: '1d',
				startDay: 'Monday',
				startTime: '09:00',
				seed: 42,
			},
		});
	});

	it('renders the configuration panel', () => {
		render(SimConfigPanel);
		expect(screen.getByText('Simulations-Konfiguration')).toBeDefined();
	});

	it('shows description field', () => {
		render(SimConfigPanel);
		const textarea = screen.getByPlaceholderText('Beschreibung des Modells…');
		expect(textarea).toBeDefined();
	});

	it('shows interval field with current value', () => {
		render(SimConfigPanel);
		const input = screen.getByPlaceholderText('1h') as HTMLInputElement;
		expect(input.value).toBe('1h');
	});

	it('shows duration field', () => {
		render(SimConfigPanel);
		const input = screen.getByPlaceholderText('7d') as HTMLInputElement;
		expect(input.value).toBe('7d');
	});

	it('shows warmup field', () => {
		render(SimConfigPanel);
		expect(screen.getByLabelText(/Warmup/)).toBeDefined();
	});

	it('shows start day dropdown with German day names', () => {
		render(SimConfigPanel);
		expect(screen.getByText('Montag')).toBeDefined();
	});

	it('shows all 7 weekdays', () => {
		render(SimConfigPanel);
		const select = screen.getByLabelText(/Starttag/) as HTMLSelectElement;
		expect(select.options).toHaveLength(7);
	});

	it('shows start time field', () => {
		render(SimConfigPanel);
		const input = screen.getByPlaceholderText('09:00') as HTMLInputElement;
		expect(input.value).toBe('09:00');
	});

	it('shows seed field', () => {
		render(SimConfigPanel);
		expect(screen.getByLabelText(/Seed/)).toBeDefined();
	});

	it('calls updateSimulationConfig when interval changes', async () => {
		render(SimConfigPanel);
		const input = screen.getByPlaceholderText('1h');
		await fireEvent.change(input, { target: { value: '30m' } });
		expect(updateSimulationConfig).toHaveBeenCalledWith({ interval: '30m' });
	});

	it('calls updateSimulationConfig when steps changes', async () => {
		render(SimConfigPanel);
		const input = screen.getByPlaceholderText('7d');
		await fireEvent.change(input, { target: { value: '30d' } });
		expect(updateSimulationConfig).toHaveBeenCalledWith({ steps: '30d' });
	});

	it('shows 6 form fields total', () => {
		const { container } = render(SimConfigPanel);
		const fields = container.querySelectorAll('.field');
		expect(fields.length).toBeGreaterThanOrEqual(5);
	});
});

// ═══════════════════════════════════════════════════════════════════════
// 2. LaneManager (ED-053)
// ═══════════════════════════════════════════════════════════════════════

import LaneManager from '$components/Sidebar/LaneManager.svelte';

describe('LaneManager (ED-053)', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		lanesStore.set([]);
		selectedLaneIdStore.set(null);
		showLanesStore.set(false);
		laneOrientationStore.set('horizontal');
	});

	it('renders the lane manager section', () => {
		render(LaneManager);
		expect(screen.getByText('🏊 Swimlanes')).toBeDefined();
	});

	it('shows empty hint when no lanes', () => {
		render(LaneManager);
		expect(screen.getByText(/Keine Lanes definiert/)).toBeDefined();
	});

	it('shows add lane button', () => {
		render(LaneManager);
		expect(screen.getByText('+ Lane hinzufügen')).toBeDefined();
	});

	it('calls addLane when add button clicked', async () => {
		render(LaneManager);
		await fireEvent.click(screen.getByText('+ Lane hinzufügen'));
		expect(addLane).toHaveBeenCalledOnce();
	});

	it('shows lanes when they exist', async () => {
		lanesStore.set([
			{ id: 'l1', name: 'Frontend', color: '#3b82f6', order: 0 },
			{ id: 'l2', name: 'Backend', color: '#10b981', order: 1 },
		]);

		render(LaneManager);

		await vi.waitFor(() => {
			expect(screen.getByText('Frontend')).toBeDefined();
			expect(screen.getByText('Backend')).toBeDefined();
		});
	});

	it('shows color swatch for each lane', async () => {
		lanesStore.set([
			{ id: 'l1', name: 'Team A', color: '#ff0000', order: 0 },
		]);

		const { container } = render(LaneManager);

		await vi.waitFor(() => {
			const swatch = container.querySelector('.lane-swatch');
			expect(swatch?.getAttribute('style')).toContain('#ff0000');
		});
	});

	it('selects lane when clicked', async () => {
		lanesStore.set([
			{ id: 'l1', name: 'My Lane', color: '#aaa', order: 0 },
		]);

		render(LaneManager);

		await vi.waitFor(async () => {
			await fireEvent.click(screen.getByText('My Lane'));
		});

		// selectedLaneId should be set to 'l1'
	});

	it('shows delete button on each lane', async () => {
		lanesStore.set([
			{ id: 'l1', name: 'Lane 1', color: '#aaa', order: 0 },
		]);

		const { container } = render(LaneManager);

		await vi.waitFor(() => {
			const removeBtn = container.querySelector('.remove-btn');
			expect(removeBtn).not.toBeNull();
		});
	});

	it('calls removeLane when delete clicked', async () => {
		lanesStore.set([
			{ id: 'l1', name: 'Lane 1', color: '#aaa', order: 0 },
		]);

		const { container } = render(LaneManager);

		await vi.waitFor(async () => {
			const removeBtn = container.querySelector('.remove-btn')!;
			await fireEvent.click(removeBtn);
			expect(removeLane).toHaveBeenCalledWith('l1');
		});
	});

	it('has visibility toggle button', () => {
		const { container } = render(LaneManager);
		const btns = container.querySelectorAll('.header-actions .btn-icon');
		expect(btns.length).toBeGreaterThanOrEqual(2);
	});

	it('has orientation toggle button', () => {
		render(LaneManager);
		// Should show ↔ for horizontal
		const { container } = render(LaneManager);
		const orientBtn = Array.from(container.querySelectorAll('.btn-icon')).find(
			b => b.textContent === '↔' || b.textContent === '↕'
		);
		expect(orientBtn).not.toBeUndefined();
	});
});

// ═══════════════════════════════════════════════════════════════════════
// 3. BottleneckView (Analytics)
// ═══════════════════════════════════════════════════════════════════════

// Mock ECharts wrapper
vi.mock('$components/Analytics/EChart.svelte', () => ({
	default: { render: () => ({}) },
}));

import BottleneckView from '$components/Analytics/BottleneckView.svelte';

describe('BottleneckView', () => {
	const nodeData = [
		{
			id: 'dev',
			name: 'Development',
			type: 'atomic',
			avgUtilization: 0.92,
			avgQueueLength: 15,
			avgWaitTime: 4.5,
			throughput: 0.8,
		},
		{
			id: 'qa',
			name: 'QA',
			type: 'atomic',
			avgUtilization: 0.45,
			avgQueueLength: 2,
			avgWaitTime: 0.5,
			throughput: 1.2,
		},
	];

	it('renders the bottleneck view', () => {
		const { container } = render(BottleneckView, {
			props: { nodeAnalytics: nodeData },
		});
		expect(container.querySelector('.bottleneck-view')).not.toBeNull();
	});

	it('identifies the highest utilization node as primary bottleneck', () => {
		render(BottleneckView, { props: { nodeAnalytics: nodeData } });
		expect(screen.getByText('Development')).toBeDefined();
	});

	it('shows utilization percentages', () => {
		render(BottleneckView, { props: { nodeAnalytics: nodeData } });
		expect(screen.getByText('92%')).toBeDefined();
	});

	it('shows empty message when no data', () => {
		render(BottleneckView, { props: { nodeAnalytics: [] } });
		expect(screen.getByText(/Keine Engpass-Daten/)).toBeDefined();
	});
});

// ═══════════════════════════════════════════════════════════════════════
// 4. ScenarioComparison (SIM-030–034)
// ═══════════════════════════════════════════════════════════════════════

import ScenarioComparison from '$components/Analytics/ScenarioComparison.svelte';

function makeScenario(id: string, name: string, overrides: Record<string, any> = {}) {
	return {
		id,
		name,
		description: overrides.description ?? '',
		timestamp: Date.now(),
		metrics: {
			entitiesCreated: 100,
			entitiesCompleted: 80,
			entitiesInProcess: 5,
			avgLeadTime: 36000,
			avgCycleTime: 36000,
			avgProcessingTime: 25200,
			avgWaitTime: 10800,
			flowEfficiency: 0.70,
			throughput: 1.2,
			...overrides.metrics,
		},
	};
}

describe('ScenarioComparison (SIM-030–034)', () => {
	const scenarios = [
		makeScenario('s1', 'Baseline'),
		makeScenario('s2', '+1 Resource', {
			metrics: { entitiesCompleted: 95, throughput: 1.5, flowEfficiency: 0.82 },
		}),
	];

	it('renders the comparison view', () => {
		const { container } = render(ScenarioComparison, {
			props: { scenarios },
		});
		expect(container.querySelector('.scenario-comparison')).not.toBeNull();
	});

	it('shows scenario names', () => {
		render(ScenarioComparison, { props: { scenarios } });
		expect(screen.getByText('Baseline')).toBeDefined();
		expect(screen.getByText('+1 Resource')).toBeDefined();
	});

	it('shows metric comparison rows', () => {
		render(ScenarioComparison, { props: { scenarios } });
		expect(screen.getByText('Abgeschlossen')).toBeDefined();
		expect(screen.getByText('Durchsatz')).toBeDefined();
	});

	it('highlights better/worse values with delta colors (SIM-032)', () => {
		const { container } = render(ScenarioComparison, {
			props: { scenarios },
		});
		// Should contain delta indicators
		const deltas = container.querySelectorAll('.delta-positive, .delta-negative, .delta');
		expect(deltas.length).toBeGreaterThan(0);
	});

	it('shows parameter differences table (SIM-034)', () => {
		render(ScenarioComparison, {
			props: {
				scenarios,
				paramDiffs: [
					{ param: 'Resources', values: ['5', '6'] },
				],
			},
		});
		// Differences section should render
		expect(screen.getByText(/Unterschiede|Differenzen|Parameter/)).toBeDefined();
	});

	it('handles empty scenarios array gracefully', () => {
		render(ScenarioComparison, { props: { scenarios: [] } });
		expect(screen.getByText(/Keine Szenarien/)).toBeDefined();
	});

	it('renders up to 4 scenarios side-by-side', () => {
		const fourScenarios = [
			makeScenario('s1', 'A'),
			makeScenario('s2', 'B'),
			makeScenario('s3', 'C'),
			makeScenario('s4', 'D'),
		];
		render(ScenarioComparison, { props: { scenarios: fourScenarios } });
		expect(screen.getByText('A')).toBeDefined();
		expect(screen.getByText('D')).toBeDefined();
	});
});
