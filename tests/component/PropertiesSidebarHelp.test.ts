// ============================================================================
// Component Tests: PropertiesPanel, Sidebar, ContextHelp, KeyboardShortcutsHelp
// ============================================================================

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/svelte';

// ─── Shared store mocks ───────────────────────────────────────────────

let selectedNodeStore: any;
let selectedFlowStore: any;
let selectedResourceStore: any;
let selectedEntityStore: any;
let selectedEntityIndexStore: any;
let selectedLaneStore: any;
let selectedNodeIdStore: any;
let selectedFlowIdStore: any;
let selectedResourceIdStore: any;
let selectedLaneIdStore: any;
let validationErrorsStore: any;
let nodesStore: any;
let editorModeStore: any;
let simulationStateStore: any;
let finalMetricsStore: any;
let currentMetricsStore: any;

vi.mock('$stores/model', async () => {
	const { writable, derived } = await import('svelte/store');
	selectedNodeStore = writable(null);
	selectedFlowStore = writable(null);
	selectedResourceStore = writable(null);
	selectedEntityStore = writable(null);
	selectedEntityIndexStore = writable(null);
	selectedLaneStore = writable(null);
	selectedNodeIdStore = writable(null);
	selectedFlowIdStore = writable(null);
	selectedResourceIdStore = writable(null);
	selectedLaneIdStore = writable(null);
	validationErrorsStore = writable([]);
	nodesStore = writable([]);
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
		nodes: nodesStore,
	};
});

vi.mock('$stores/ui', async () => {
	const { writable } = await import('svelte/store');
	editorModeStore = writable('modeling');
	return {
		editorMode: editorModeStore,
		toasts: writable([]),
		removeToast: vi.fn(),
	};
});

vi.mock('$stores/simulation', async () => {
	const { writable } = await import('svelte/store');
	simulationStateStore = writable('idle');
	finalMetricsStore = writable(null);
	currentMetricsStore = writable(null);
	return {
		simulationState: simulationStateStore,
		finalMetrics: finalMetricsStore,
		currentMetrics: currentMetricsStore,
		currentStep: writable(0),
		currentTime: writable(0),
		nodeSnapshots: writable([]),
		resourceSnapshots: writable([]),
		timeline: writable([]),
		progress: writable(0),
	};
});

// Mock child components used by PropertiesPanel
vi.mock('$lib/components/Properties/NodeProperties.svelte', () => ({
	default: { render: () => ({}) },
}));
vi.mock('$lib/components/Properties/FlowProperties.svelte', () => ({
	default: { render: () => ({}) },
}));
vi.mock('$lib/components/Properties/ResourceProperties.svelte', () => ({
	default: { render: () => ({}) },
}));
vi.mock('$lib/components/Properties/EntityProperties.svelte', () => ({
	default: { render: () => ({}) },
}));
vi.mock('$lib/components/Properties/SwimLaneProperties.svelte', () => ({
	default: { render: () => ({}) },
}));
vi.mock('$lib/components/Properties/ValidationPanel.svelte', () => ({
	default: { render: () => ({}) },
}));
vi.mock('$lib/components/shared/ContextHelp.svelte', () => ({
	default: { render: () => ({}) },
}));

// Mock child components used by Sidebar
vi.mock('$lib/components/Sidebar/NodePalette.svelte', () => ({
	default: { render: () => ({}) },
}));
vi.mock('$lib/components/Sidebar/ResourceList.svelte', () => ({
	default: { render: () => ({}) },
}));
vi.mock('$lib/components/Sidebar/EntityList.svelte', () => ({
	default: { render: () => ({}) },
}));
vi.mock('$lib/components/Sidebar/SimConfigPanel.svelte', () => ({
	default: { render: () => ({}) },
}));
vi.mock('$lib/components/Sidebar/ModelLibrary.svelte', () => ({
	default: { render: () => ({}) },
}));
vi.mock('$lib/components/Sidebar/TemplateLibrary.svelte', () => ({
	default: { render: () => ({}) },
}));
vi.mock('$lib/components/Sidebar/VersionHistoryPanel.svelte', () => ({
	default: { render: () => ({}) },
}));
vi.mock('$lib/components/Sidebar/LaneManager.svelte', () => ({
	default: { render: () => ({}) },
}));

import PropertiesPanel from '$components/Properties/PropertiesPanel.svelte';
import Sidebar from '$components/Sidebar/Sidebar.svelte';

// ─── PropertiesPanel ─────────────────────────────────────────────────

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

	it('renders the properties container', () => {
		const { container } = render(PropertiesPanel);
		expect(container.querySelector('.properties')).not.toBeNull();
	});

	it('shows empty state when nothing selected', () => {
		render(PropertiesPanel);
		expect(screen.getByText('Keine Auswahl')).toBeDefined();
		expect(screen.getByText(/Wählen Sie einen Prozessschritt/)).toBeDefined();
	});

	it('shows empty-icon diamond when nothing selected', () => {
		const { container } = render(PropertiesPanel);
		expect(container.querySelector('.empty-icon')?.textContent).toBe('◇');
	});

	it('does not show empty state when a node is selected', async () => {
		selectedNodeStore.set({ id: 'n1', name: 'Test', type: 'atomic' });
		const { container } = render(PropertiesPanel);

		await vi.waitFor(() => {
			expect(container.querySelector('.empty-state')).toBeNull();
		});
	});

	it('does not show empty state when a flow is selected', async () => {
		selectedFlowStore.set({ id: 'f1', from: 'a', to: 'b' });
		const { container } = render(PropertiesPanel);

		await vi.waitFor(() => {
			expect(container.querySelector('.empty-state')).toBeNull();
		});
	});

	it('does not show empty state when a resource is selected', async () => {
		selectedResourceStore.set({ id: 'r1', name: 'Team' });
		const { container } = render(PropertiesPanel);

		await vi.waitFor(() => {
			expect(container.querySelector('.empty-state')).toBeNull();
		});
	});

	it('does not show empty state when an entity is selected', async () => {
		selectedEntityStore.set({ type: 'Bug', count: 10 });
		selectedEntityIndexStore.set(0);
		const { container } = render(PropertiesPanel);

		await vi.waitFor(() => {
			expect(container.querySelector('.empty-state')).toBeNull();
		});
	});

	it('does not show empty state when a lane is selected', async () => {
		selectedLaneStore.set({ id: 'lane-1', name: 'Team A' });
		const { container } = render(PropertiesPanel);

		await vi.waitFor(() => {
			expect(container.querySelector('.empty-state')).toBeNull();
		});
	});
});

// ─── Sidebar ─────────────────────────────────────────────────────────

describe('Sidebar', () => {
	beforeEach(() => {
		editorModeStore.set('modeling');
		simulationStateStore.set('idle');
		finalMetricsStore.set(null);
		currentMetricsStore.set(null);
	});

	it('renders sidebar container', () => {
		const { container } = render(Sidebar);
		expect(container.querySelector('.sidebar')).not.toBeNull();
	});

	describe('modeling mode', () => {
		it('shows three tabs: Bausteine, Vorlagen, Bibliothek', () => {
			render(Sidebar);
			expect(screen.getByText('Bausteine')).toBeDefined();
			expect(screen.getByText('Vorlagen')).toBeDefined();
			expect(screen.getByText('Bibliothek')).toBeDefined();
		});

		it('shows Bausteine tab as active by default', () => {
			const { container } = render(Sidebar);
			const tabs = container.querySelectorAll('.stab');
			expect(tabs[0]?.classList.contains('active')).toBe(true);
		});

		it('switches to Vorlagen tab on click', async () => {
			const { container } = render(Sidebar);
			const tabs = container.querySelectorAll('.stab');
			await fireEvent.click(tabs[1]!);

			expect(tabs[1]?.classList.contains('active')).toBe(true);
		});

		it('switches to Bibliothek tab on click', async () => {
			const { container } = render(Sidebar);
			const tabs = container.querySelectorAll('.stab');
			await fireEvent.click(tabs[2]!);

			expect(tabs[2]?.classList.contains('active')).toBe(true);
		});
	});

	describe('simulation mode', () => {
		beforeEach(() => {
			editorModeStore.set('simulation');
		});

		it('hides tabs in simulation mode', () => {
			const { container } = render(Sidebar);
			expect(container.querySelector('.sidebar-tabs')).toBeNull();
		});

		it('shows "Simulation" panel header', () => {
			render(Sidebar);
			expect(screen.getByText('Simulation')).toBeDefined();
		});

		it('shows idle message when simulation not started', () => {
			render(Sidebar);
			expect(screen.getByText(/Modell konfigurieren/)).toBeDefined();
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

		it('shows completed message and metrics summary', async () => {
			simulationStateStore.set('completed');
			finalMetricsStore.set({
				entitiesCompleted: 42,
				throughput: 1.5,
				avgLeadTime: 12.3,
				avgWaitTime: 4.1,
				flowEfficiency: 0.667,
			});

			render(Sidebar);

			await vi.waitFor(() => {
				expect(screen.getByText(/Simulation abgeschlossen/)).toBeDefined();
				expect(screen.getByText('42')).toBeDefined();
				expect(screen.getByText('1.50 /Tick')).toBeDefined();
				expect(screen.getByText('12.3 h')).toBeDefined();
				expect(screen.getByText('66.7%')).toBeDefined();
			});
		});

		it('shows "Zur Analyse wechseln" button when completed', async () => {
			simulationStateStore.set('completed');
			finalMetricsStore.set({ entitiesCompleted: 0, throughput: 0, avgLeadTime: 0, avgWaitTime: 0, flowEfficiency: 0 });
			render(Sidebar);

			await vi.waitFor(() => {
				expect(screen.getByText('→ Zur Analyse wechseln')).toBeDefined();
			});
		});

		it('shows error message on simulation error', async () => {
			simulationStateStore.set('error');
			render(Sidebar);
			await vi.waitFor(() => {
				expect(screen.getByText(/Fehler bei der Simulation/)).toBeDefined();
			});
		});
	});
});

// ─── KeyboardShortcutsHelp ───────────────────────────────────────────

// Re-import without mocked dependencies
vi.unmock('$lib/components/shared/ContextHelp.svelte');

// We import directly since KeyboardShortcutsHelp has no store deps
import KeyboardShortcutsHelp from '$components/shared/KeyboardShortcutsHelp.svelte';

describe('KeyboardShortcutsHelp', () => {
	it('renders nothing when closed', () => {
		const { container } = render(KeyboardShortcutsHelp, { props: { open: false } });
		expect(container.querySelector('.shortcuts-overlay')).toBeNull();
	});

	it('renders dialog when open', () => {
		const { container } = render(KeyboardShortcutsHelp, { props: { open: true } });
		expect(container.querySelector('.shortcuts-dialog')).not.toBeNull();
	});

	it('shows "Tastenkürzel" title', () => {
		render(KeyboardShortcutsHelp, { props: { open: true } });
		expect(screen.getByText('Tastenkürzel')).toBeDefined();
	});

	it('has three sections: Allgemein, Canvas-Editor, Simulation', () => {
		render(KeyboardShortcutsHelp, { props: { open: true } });
		expect(screen.getByText('Allgemein')).toBeDefined();
		expect(screen.getByText('Canvas-Editor')).toBeDefined();
		expect(screen.getByText('Simulation')).toBeDefined();
	});

	it('shows Undo shortcut', () => {
		render(KeyboardShortcutsHelp, { props: { open: true } });
		expect(screen.getByText('Rückgängig (Undo)')).toBeDefined();
	});

	it('shows Delete/Backspace shortcut', () => {
		render(KeyboardShortcutsHelp, { props: { open: true } });
		expect(screen.getByText(/Selektierte Stage\/Edge löschen/)).toBeDefined();
	});

	it('shows Escape shortcut', () => {
		render(KeyboardShortcutsHelp, { props: { open: true } });
		expect(screen.getByText('Selektion aufheben')).toBeDefined();
	});

	it('shows Zoom shortcut', () => {
		render(KeyboardShortcutsHelp, { props: { open: true } });
		expect(screen.getByText('Zoom')).toBeDefined();
	});

	it('shows close button', () => {
		const { container } = render(KeyboardShortcutsHelp, { props: { open: true } });
		expect(container.querySelector('.shortcuts-header .btn-icon')).not.toBeNull();
	});

	it('shows footer with ? hint', () => {
		render(KeyboardShortcutsHelp, { props: { open: true } });
		expect(screen.getByText(/Ein-\/Ausblenden/)).toBeDefined();
	});

	it('has role="dialog" with aria-label', () => {
		const { container } = render(KeyboardShortcutsHelp, { props: { open: true } });
		const dialog = container.querySelector('[role="dialog"]');
		expect(dialog).not.toBeNull();
		expect(dialog?.getAttribute('aria-label')).toBe('Tastenkürzel');
	});

	it('renders kbd elements for shortcuts', () => {
		const { container } = render(KeyboardShortcutsHelp, { props: { open: true } });
		const kbds = container.querySelectorAll('kbd.shortcut-keys');
		expect(kbds.length).toBeGreaterThan(5);
	});
});

// ─── ContextHelp ─────────────────────────────────────────────────────

import ContextHelp from '$components/shared/ContextHelp.svelte';

describe('ContextHelp (UX-013)', () => {
	beforeEach(() => {
		selectedNodeIdStore.set(null);
		selectedFlowIdStore.set(null);
		selectedEntityIndexStore.set(null);
		nodesStore.set([]);
	});

	it('renders nothing when nothing is selected', () => {
		const { container } = render(ContextHelp);
		expect(container.querySelector('.context-help')).toBeNull();
	});

	it('shows help for atomic node when node selected', async () => {
		nodesStore.set([{ id: 'n1', name: 'Step', type: 'atomic' }]);
		selectedNodeIdStore.set('n1');

		render(ContextHelp);

		await vi.waitFor(() => {
			expect(screen.getByText(/Hilfe: Prozessschritt/)).toBeDefined();
		});
	});

	it('shows help for entry node', async () => {
		nodesStore.set([{ id: 'src', name: 'Source', type: 'entry' }]);
		selectedNodeIdStore.set('src');

		render(ContextHelp);

		await vi.waitFor(() => {
			expect(screen.getByText(/Quelle.*Auftragseingang/)).toBeDefined();
		});
	});

	it('shows help for exit node', async () => {
		nodesStore.set([{ id: 'sink', name: 'Done', type: 'exit' }]);
		selectedNodeIdStore.set('sink');

		render(ContextHelp);

		await vi.waitFor(() => {
			expect(screen.getByText(/Senke.*Auftragsausgang/)).toBeDefined();
		});
	});

	it('shows help for flow when edge selected', async () => {
		selectedFlowIdStore.set('f-1');

		render(ContextHelp);

		await vi.waitFor(() => {
			expect(screen.getByText(/Verbindung.*Edge/)).toBeDefined();
		});
	});

	it('shows help for entity when entity selected', async () => {
		selectedEntityIndexStore.set(0);

		render(ContextHelp);

		await vi.waitFor(() => {
			expect(screen.getByText(/Auftragstyp/)).toBeDefined();
		});
	});

	it('toggles tips visibility on click', async () => {
		nodesStore.set([{ id: 'n1', name: 'Step', type: 'atomic' }]);
		selectedNodeIdStore.set('n1');

		const { container } = render(ContextHelp);

		await vi.waitFor(() => {
			expect(container.querySelector('.help-toggle')).not.toBeNull();
		});

		// Initially tips hidden
		expect(container.querySelector('.help-tips')).toBeNull();

		// Click to expand
		await fireEvent.click(container.querySelector('.help-toggle')!);
		expect(container.querySelector('.help-tips')).not.toBeNull();

		// Tips contain useful content
		const tips = container.querySelectorAll('.help-tips li');
		expect(tips.length).toBeGreaterThan(0);
	});

	it('shows WIP-Limit tip for atomic node', async () => {
		nodesStore.set([{ id: 'n1', name: 'Step', type: 'atomic' }]);
		selectedNodeIdStore.set('n1');

		const { container } = render(ContextHelp);

		await vi.waitFor(() => {
			expect(container.querySelector('.help-toggle')).not.toBeNull();
		});

		await fireEvent.click(container.querySelector('.help-toggle')!);

		const tips = Array.from(container.querySelectorAll('.help-tips li')).map(li => li.textContent);
		expect(tips.some(t => t?.includes('WIP-Limit'))).toBe(true);
	});
});
