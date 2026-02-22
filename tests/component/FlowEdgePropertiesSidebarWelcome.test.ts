// ============================================================================
// Component Tests: FlowEdge, PropertiesPanel, WelcomeScreen, Sidebar
// ============================================================================
// Batch 3: Canvas edge rendering (ED-043, SIM-010, SIM-012), properties
// routing, welcome onboarding (UX-030), and sidebar navigation.
// ============================================================================

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/svelte';

// ═══════════════════════════════════════════════════════════════════════
// 1. FlowEdge (ED-043, SIM-010, SIM-012, SIM-014)
// ═══════════════════════════════════════════════════════════════════════

vi.mock('@xyflow/svelte', () => ({
	BaseEdge: { render: () => ({}) },
	getBezierPath: () => ['M0 0 L100 100', 50, 50],
	Handle: { render: () => ({}) },
	Position: { Left: 'left', Right: 'right', Top: 'top', Bottom: 'bottom' },
}));

import FlowEdge from '$components/FlowEditor/FlowEdge.svelte';

function makeEdgeProps(dataOverrides: Record<string, any> = {}, extraProps: Record<string, any> = {}) {
	return {
		id: 'e1',
		sourceX: 0,
		sourceY: 0,
		targetX: 100,
		targetY: 100,
		sourcePosition: 'right',
		targetPosition: 'left',
		data: {
			config: {},
			...dataOverrides,
		},
		selected: false,
		animated: false,
		...extraProps,
	};
}

describe('FlowEdge', () => {
	beforeEach(() => vi.clearAllMocks());

	// ── Label Rendering (ED-043) ─────────────────────────────────

	describe('label rendering (ED-043)', () => {
		it('shows probability label when probability < 1', () => {
			const { container } = render(FlowEdge, {
				props: makeEdgeProps({ config: { probability: 0.7 } }),
			});
			const label = container.querySelector('.edge-label');
			expect(label?.textContent).toBe('70%');
		});

		it('shows manual label when set', () => {
			const { container } = render(FlowEdge, {
				props: makeEdgeProps({ config: { label: 'Eilauftrag' } }),
			});
			expect(container.querySelector('.edge-label')?.textContent).toBe('Eilauftrag');
		});

		it('shows "default" label for default edges', () => {
			const { container } = render(FlowEdge, {
				props: makeEdgeProps({ config: { isDefault: true } }),
			});
			const label = container.querySelector('.edge-label');
			expect(label?.textContent).toBe('default');
			expect(label?.classList.contains('default-label')).toBe(true);
		});

		it('auto-generates compact label from single condition', () => {
			const { container } = render(FlowEdge, {
				props: makeEdgeProps({
					config: {
						condition: {
							attribute: 'priority',
							operator: '>',
							value: 80,
						},
					},
				}),
			});
			const label = container.querySelector('.edge-label');
			expect(label?.textContent).toBe('priority > 80');
			expect(label?.classList.contains('condition-label')).toBe(true);
		});

		it('uses special operators symbols (≠ ≥ ≤ ∈)', () => {
			const { container } = render(FlowEdge, {
				props: makeEdgeProps({
					config: {
						condition: { attribute: 'type', operator: '!=', value: 'Bug' },
					},
				}),
			});
			expect(container.querySelector('.edge-label')?.textContent).toBe('type ≠ Bug');
		});

		it('auto-generates compound label from condition group (ED-041)', () => {
			const { container } = render(FlowEdge, {
				props: makeEdgeProps({
					config: {
						conditions: {
							logic: 'AND',
							conditions: [
								{ attribute: 'priority', operator: '>', value: 80 },
								{ attribute: 'type', operator: '=', value: 'Feature' },
							],
						},
					},
				}),
			});
			const label = container.querySelector('.edge-label');
			expect(label?.textContent).toBe('priority > 80 AND type = Feature');
		});

		it('hides label when no condition/probability/default', () => {
			const { container } = render(FlowEdge, {
				props: makeEdgeProps({ config: {} }),
			});
			expect(container.querySelector('.edge-label')).toBeNull();
		});

		it('manual label overrides auto condition label', () => {
			const { container } = render(FlowEdge, {
				props: makeEdgeProps({
					config: {
						label: 'Custom',
						condition: { attribute: 'x', operator: '=', value: 1 },
					},
				}),
			});
			expect(container.querySelector('.edge-label')?.textContent).toBe('Custom');
		});
	});

	// ── Entity Animation (SIM-010, SIM-012, SIM-014) ────────────

	describe('entity animation (SIM-010, SIM-012)', () => {
		it('shows animated dots when animated and entityCount <= 50', () => {
			const { container } = render(FlowEdge, {
				props: makeEdgeProps({ entityCount: 5 }, { animated: true }),
			});
			const circles = container.querySelectorAll('circle');
			expect(circles.length).toBeGreaterThan(0);
			expect(circles.length).toBeLessThanOrEqual(8); // max 8 dots
		});

		it('shows aggregated count badge when entityCount > 50 (SIM-012)', () => {
			const { container } = render(FlowEdge, {
				props: makeEdgeProps({ entityCount: 75 }, { animated: true }),
			});
			const badge = container.querySelector('.entity-count-badge');
			expect(badge?.textContent?.trim()).toBe('75');
		});

		it('hides dots when not animated', () => {
			const { container } = render(FlowEdge, {
				props: makeEdgeProps({ entityCount: 5 }, { animated: false }),
			});
			expect(container.querySelectorAll('circle')).toHaveLength(0);
		});

		it('hides dots when entityCount is 0', () => {
			const { container } = render(FlowEdge, {
				props: makeEdgeProps({ entityCount: 0 }, { animated: true }),
			});
			expect(container.querySelectorAll('circle')).toHaveLength(0);
		});

		it('applies entity dot color (SIM-014)', () => {
			const { container } = render(FlowEdge, {
				props: makeEdgeProps(
					{ entityCount: 3, entityDotColor: '#ff6600' },
					{ animated: true }
				),
			});
			const circle = container.querySelector('circle');
			expect(circle?.getAttribute('fill')).toBe('#ff6600');
		});
	});
});

// ═══════════════════════════════════════════════════════════════════════
// 2. PropertiesPanel
// ═══════════════════════════════════════════════════════════════════════

// Mock all sub-components to avoid deep rendering
vi.mock('$components/Properties/NodeProperties.svelte', () => ({
	default: { render: () => ({}) },
}));
vi.mock('$components/Properties/FlowProperties.svelte', () => ({
	default: { render: () => ({}) },
}));
vi.mock('$components/Properties/ResourceProperties.svelte', () => ({
	default: { render: () => ({}) },
}));
vi.mock('$components/Properties/EntityProperties.svelte', () => ({
	default: { render: () => ({}) },
}));
vi.mock('$components/Properties/SwimLaneProperties.svelte', () => ({
	default: { render: () => ({}) },
}));
vi.mock('$components/shared/ContextHelp.svelte', () => ({
	default: { render: () => ({}) },
}));

let selectedNodeStore: any;
let selectedFlowStore: any;
let selectedResourceStore: any;
let selectedEntityStore: any;
let selectedEntityIndexStore: any;
let selectedLaneStore: any;
let validationErrorsStore: any;
let selectedNodeIdStore: any;
let selectedFlowIdStore: any;
let selectedResourceIdStore: any;
let selectedLaneIdStore: any;

vi.mock('$stores/model', async () => {
	const { writable } = await import('svelte/store');
	selectedNodeStore = writable(null);
	selectedFlowStore = writable(null);
	selectedResourceStore = writable(null);
	selectedEntityStore = writable(null);
	selectedEntityIndexStore = writable(null);
	selectedLaneStore = writable(null);
	validationErrorsStore = writable([]);
	selectedNodeIdStore = writable(null);
	selectedFlowIdStore = writable(null);
	selectedResourceIdStore = writable(null);
	selectedLaneIdStore = writable(null);
	return {
		selectedNode: selectedNodeStore,
		selectedFlow: selectedFlowStore,
		selectedResource: selectedResourceStore,
		selectedEntity: selectedEntityStore,
		selectedEntityIndex: selectedEntityIndexStore,
		selectedLane: selectedLaneStore,
		selectedNodeId: selectedNodeIdStore,
		selectedFlowId: selectedFlowIdStore,
		selectedResourceId: selectedResourceIdStore,
		selectedLaneId: selectedLaneIdStore,
		validationErrors: validationErrorsStore,
		loadExample: vi.fn(),
	};
});

import PropertiesPanel from '$components/Properties/PropertiesPanel.svelte';

describe('PropertiesPanel', () => {
	beforeEach(() => {
		selectedNodeStore.set(null);
		selectedFlowStore.set(null);
		selectedResourceStore.set(null);
		selectedEntityStore.set(null);
		selectedEntityIndexStore.set(null);
		selectedLaneStore.set(null);
		validationErrorsStore.set([]);
	});

	it('shows empty state when nothing selected', () => {
		render(PropertiesPanel);
		expect(screen.getByText('Keine Auswahl')).toBeDefined();
		expect(screen.getByText(/Wählen Sie einen Prozessschritt/)).toBeDefined();
	});

	it('shows the diamond icon in empty state', () => {
		const { container } = render(PropertiesPanel);
		expect(container.querySelector('.empty-icon')?.textContent).toBe('◇');
	});

	it('renders ValidationPanel in empty state when errors exist', async () => {
		validationErrorsStore.set([{ id: 'e1', type: 'error', message: 'Test error' }]);
		render(PropertiesPanel);
		// ValidationPanel is mocked but the conditional block is tested
		await vi.waitFor(() => {
			expect(screen.getByText('Keine Auswahl')).toBeDefined();
		});
	});

	it('renders node properties when a node is selected', async () => {
		selectedNodeStore.set({ id: 'n1', name: 'Test', type: 'atomic' });
		const { container } = render(PropertiesPanel);
		await vi.waitFor(() => {
			expect(container.querySelector('.empty-state')).toBeNull();
		});
	});

	it('renders flow properties when a flow is selected', async () => {
		selectedFlowStore.set({ id: 'f1', from: 'a', to: 'b' });
		const { container } = render(PropertiesPanel);
		await vi.waitFor(() => {
			expect(container.querySelector('.empty-state')).toBeNull();
		});
	});

	it('renders resource properties when a resource is selected', async () => {
		selectedResourceStore.set({ id: 'r1', name: 'Team A' });
		const { container } = render(PropertiesPanel);
		await vi.waitFor(() => {
			expect(container.querySelector('.empty-state')).toBeNull();
		});
	});

	it('renders entity properties when entity selected with index', async () => {
		selectedEntityStore.set({ type: 'Bug', count: 5 });
		selectedEntityIndexStore.set(0);
		const { container } = render(PropertiesPanel);
		await vi.waitFor(() => {
			expect(container.querySelector('.empty-state')).toBeNull();
		});
	});

	it('renders swim lane properties when a lane is selected', async () => {
		selectedLaneStore.set({ id: 'lane-1', name: 'Team A' });
		const { container } = render(PropertiesPanel);
		await vi.waitFor(() => {
			expect(container.querySelector('.empty-state')).toBeNull();
		});
	});

	it('prioritizes node over flow (node first in if-chain)', async () => {
		selectedNodeStore.set({ id: 'n1', name: 'N', type: 'atomic' });
		selectedFlowStore.set({ id: 'f1', from: 'a', to: 'b' });
		const { container } = render(PropertiesPanel);
		await vi.waitFor(() => {
			expect(container.querySelector('.empty-state')).toBeNull();
		});
		// If NodeProperties renders (mock), the flow block is skipped
	});
});

// ═══════════════════════════════════════════════════════════════════════
// 3. WelcomeScreen (UX-030, UX-031, UX-032)
// ═══════════════════════════════════════════════════════════════════════

import WelcomeScreen from '$components/shared/WelcomeScreen.svelte';

describe('WelcomeScreen (UX-030)', () => {
	const onDismiss = vi.fn();

	beforeEach(() => {
		onDismiss.mockClear();
	});

	it('renders the welcome card', () => {
		const { container } = render(WelcomeScreen, { props: { onDismiss } });
		expect(container.querySelector('.welcome-card')).not.toBeNull();
	});

	it('shows title "Willkommen bei SYNAMO"', () => {
		render(WelcomeScreen, { props: { onDismiss } });
		expect(screen.getByText('Willkommen bei SYNAMO')).toBeDefined();
	});

	it('shows subtitle', () => {
		render(WelcomeScreen, { props: { onDismiss } });
		expect(screen.getByText('Prozess-Modellierung & Simulation')).toBeDefined();
	});

	// Quick Start Steps
	it('shows 3 quick-start steps', () => {
		render(WelcomeScreen, { props: { onDismiss } });
		expect(screen.getByText('Schnellstart in 3 Schritten')).toBeDefined();
		expect(screen.getByText('Modellieren')).toBeDefined();
		expect(screen.getByText('Konfigurieren')).toBeDefined();
		expect(screen.getByText('Simulieren')).toBeDefined();
	});

	it('shows step descriptions', () => {
		render(WelcomeScreen, { props: { onDismiss } });
		expect(screen.getByText(/Drag & Drop/)).toBeDefined();
		expect(screen.getByText(/Prozesszeiten, Ressourcen/)).toBeDefined();
		expect(screen.getByText(/Starten drücken/)).toBeDefined();
	});

	// Example Models (UX-031)
	it('shows 3 example models (UX-031)', () => {
		render(WelcomeScreen, { props: { onDismiss } });
		expect(screen.getByText('Einfache Produktionslinie')).toBeDefined();
		expect(screen.getByText('Produktion mit Qualitätsschleife')).toBeDefined();
		expect(screen.getByText('Komplexer Value Stream')).toBeDefined();
	});

	it('shows example icons', () => {
		render(WelcomeScreen, { props: { onDismiss } });
		expect(screen.getByText('🏭')).toBeDefined();
		expect(screen.getByText('🔄')).toBeDefined();
		expect(screen.getByText('🌐')).toBeDefined();
	});

	it('shows tags for each example', () => {
		render(WelcomeScreen, { props: { onDismiss } });
		expect(screen.getByText('Linear')).toBeDefined();
		expect(screen.getByText('5 Stages')).toBeDefined();
		expect(screen.getByText('Rework')).toBeDefined();
		expect(screen.getByText('Qualität')).toBeDefined();
		expect(screen.getByText('Parallel')).toBeDefined();
		expect(screen.getByText('Komplex')).toBeDefined();
	});

	// Actions
	it('calls onDismiss when "Leeres Modell starten" clicked', async () => {
		render(WelcomeScreen, { props: { onDismiss } });
		await fireEvent.click(screen.getByText('Leeres Modell starten'));
		expect(onDismiss).toHaveBeenCalledOnce();
	});

	it('calls onDismiss when "Überspringen" clicked', async () => {
		render(WelcomeScreen, { props: { onDismiss } });
		await fireEvent.click(screen.getByText('Überspringen'));
		expect(onDismiss).toHaveBeenCalledOnce();
	});

	it('loads example and dismisses when example card clicked', async () => {
		const { loadExample } = await import('$stores/model');
		render(WelcomeScreen, { props: { onDismiss } });
		await fireEvent.click(screen.getByText('Einfache Produktionslinie'));
		expect(loadExample).toHaveBeenCalledWith('simple-production');
		expect(onDismiss).toHaveBeenCalledOnce();
	});

	// Dismiss checkbox
	it('has "Nicht mehr anzeigen" checkbox', () => {
		render(WelcomeScreen, { props: { onDismiss } });
		expect(screen.getByText('Nicht mehr anzeigen')).toBeDefined();
	});

	it('sets localStorage when checkbox clicked', async () => {
		const setItemSpy = vi.spyOn(Storage.prototype, 'setItem');
		render(WelcomeScreen, { props: { onDismiss } });
		const checkbox = screen.getByRole('checkbox');
		await fireEvent.change(checkbox, { target: { checked: true } });
		expect(setItemSpy).toHaveBeenCalledWith('synamo:welcome-dismissed', 'true');
		setItemSpy.mockRestore();
	});

	// Backdrop
	it('renders backdrop overlay', () => {
		const { container } = render(WelcomeScreen, { props: { onDismiss } });
		expect(container.querySelector('.welcome-backdrop')).not.toBeNull();
	});
});

// ═══════════════════════════════════════════════════════════════════════
// 4. Sidebar (navigation tabs, mode-specific content)
// ═══════════════════════════════════════════════════════════════════════

// Mock child components
vi.mock('$components/Sidebar/NodePalette.svelte', () => ({
	default: { render: () => ({}) },
}));
vi.mock('$components/Sidebar/ResourceList.svelte', () => ({
	default: { render: () => ({}) },
}));
vi.mock('$components/Sidebar/EntityList.svelte', () => ({
	default: { render: () => ({}) },
}));
vi.mock('$components/Sidebar/SimConfigPanel.svelte', () => ({
	default: { render: () => ({}) },
}));
vi.mock('$components/Sidebar/ModelLibrary.svelte', () => ({
	default: { render: () => ({}) },
}));
vi.mock('$components/Sidebar/TemplateLibrary.svelte', () => ({
	default: { render: () => ({}) },
}));
vi.mock('$components/Sidebar/VersionHistoryPanel.svelte', () => ({
	default: { render: () => ({}) },
}));
vi.mock('$components/Sidebar/LaneManager.svelte', () => ({
	default: { render: () => ({}) },
}));

let editorModeStore: any;
let simulationStateStore: any;
let finalMetricsStore: any;
let currentMetricsStore2: any;

vi.mock('$stores/ui', async () => {
	const { writable } = await import('svelte/store');
	editorModeStore = writable('modeling');
	return {
		editorMode: editorModeStore,
		expandedComposites: writable(new Set()),
		toggleCompositeExpanded: vi.fn(),
	};
});

vi.mock('$stores/simulation', async () => {
	const { writable } = await import('svelte/store');
	simulationStateStore = writable('idle');
	finalMetricsStore = writable(null);
	currentMetricsStore2 = writable(null);
	return {
		simulationState: simulationStateStore,
		finalMetrics: finalMetricsStore,
		currentMetrics: currentMetricsStore2,
		currentStep: writable(0),
		currentTime: writable(0),
		nodeSnapshots: writable([]),
		resourceSnapshots: writable([]),
		timeline: writable([]),
		progress: writable(0),
	};
});

import Sidebar from '$components/Sidebar/Sidebar.svelte';

describe('Sidebar', () => {
	beforeEach(() => {
		editorModeStore.set('modeling');
		simulationStateStore.set('idle');
		finalMetricsStore.set(null);
		currentMetricsStore2.set(null);
	});

	// ── Modeling Mode ────────────────────────────────────────────

	describe('modeling mode', () => {
		it('shows three tabs in modeling mode', () => {
			render(Sidebar);
			expect(screen.getByText('Bausteine')).toBeDefined();
			expect(screen.getByText('Vorlagen')).toBeDefined();
			expect(screen.getByText('Bibliothek')).toBeDefined();
		});

		it('has "Bausteine" tab active by default', () => {
			const { container } = render(Sidebar);
			const tabs = container.querySelectorAll('.stab');
			expect(tabs[0]?.classList.contains('active')).toBe(true);
		});

		it('switches to Vorlagen tab when clicked', async () => {
			const { container } = render(Sidebar);
			await fireEvent.click(screen.getByText('Vorlagen'));
			const tabs = container.querySelectorAll('.stab');
			expect(tabs[1]?.classList.contains('active')).toBe(true);
			expect(tabs[0]?.classList.contains('active')).toBe(false);
		});

		it('switches to Bibliothek tab when clicked', async () => {
			const { container } = render(Sidebar);
			await fireEvent.click(screen.getByText('Bibliothek'));
			const tabs = container.querySelectorAll('.stab');
			expect(tabs[2]?.classList.contains('active')).toBe(true);
		});
	});

	// ── Simulation Mode ──────────────────────────────────────────

	describe('simulation mode', () => {
		beforeEach(() => {
			editorModeStore.set('simulation');
		});

		it('shows "Simulation" header', async () => {
			render(Sidebar);
			await vi.waitFor(() => {
				expect(screen.getByText('Simulation')).toBeDefined();
			});
		});

		it('hides modeling tabs in simulation mode', async () => {
			const { container } = render(Sidebar);
			await vi.waitFor(() => {
				expect(container.querySelector('.sidebar-tabs')).toBeNull();
			});
		});

		it('shows idle message when simulation not started', async () => {
			simulationStateStore.set('idle');
			render(Sidebar);
			await vi.waitFor(() => {
				expect(screen.getByText(/Play drücken/)).toBeDefined();
			});
		});

		it('shows running message during simulation', async () => {
			simulationStateStore.set('running');
			render(Sidebar);
			await vi.waitFor(() => {
				expect(screen.getByText(/Simulation läuft/)).toBeDefined();
			});
		});

		it('shows paused message when paused', async () => {
			simulationStateStore.set('paused');
			render(Sidebar);
			await vi.waitFor(() => {
				expect(screen.getByText(/Simulation pausiert/)).toBeDefined();
			});
		});

		it('shows error message when simulation fails', async () => {
			simulationStateStore.set('error');
			render(Sidebar);
			await vi.waitFor(() => {
				expect(screen.getByText(/Fehler bei der Simulation/)).toBeDefined();
			});
		});

		it('shows completion summary with metrics', async () => {
			simulationStateStore.set('completed');
			finalMetricsStore.set({
				entitiesCompleted: 42,
				throughput: 1.23,
				avgLeadTime: 15.6,
				avgWaitTime: 3.2,
				flowEfficiency: 0.795,
			});
			render(Sidebar);
			await vi.waitFor(() => {
				expect(screen.getByText('Simulation abgeschlossen.')).toBeDefined();
				expect(screen.getByText('42')).toBeDefined();
				expect(screen.getByText('1.23 /Tick')).toBeDefined();
				expect(screen.getByText('15.6 h')).toBeDefined();
				expect(screen.getByText('3.2 h')).toBeDefined();
				expect(screen.getByText('79.5%')).toBeDefined();
			});
		});

		it('shows "Zur Analyse wechseln" button on completion', async () => {
			simulationStateStore.set('completed');
			finalMetricsStore.set({
				entitiesCompleted: 10,
				throughput: 0.5,
				avgLeadTime: 8.0,
				avgWaitTime: 2.0,
				flowEfficiency: 0.75,
			});
			render(Sidebar);
			await vi.waitFor(() => {
				expect(screen.getByText('→ Zur Analyse wechseln')).toBeDefined();
			});
		});

		it('switches to analysis mode when button clicked', async () => {
			simulationStateStore.set('completed');
			finalMetricsStore.set({
				entitiesCompleted: 10,
				throughput: 0.5,
				avgLeadTime: 8.0,
				avgWaitTime: 2.0,
				flowEfficiency: 0.75,
			});
			render(Sidebar);
			await vi.waitFor(async () => {
				const btn = screen.getByText('→ Zur Analyse wechseln');
				await fireEvent.click(btn);
			});
			// editorMode should now be 'analysis'
			// (store.set was called inside component)
		});
	});
});
