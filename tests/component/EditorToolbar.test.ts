// ============================================================================
// Component Tests: EditorToolbar (NAV-003, ED-009, ED-050)
// ============================================================================
// The EditorToolbar is the primary control bar for the Flow-Editor.
// Tests: Auto-layout button, toggle buttons, notation modes, model stats.
// ============================================================================

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/svelte';

// ─── Mock stores ──────────────────────────────────────────────────────

let showMiniMapStore: any;
let showGridStore: any;
let showLanesStore: any;
let layoutDirectionStore: any;
let notationModeStore: any;
let modelStatsStore: any;
let isModelValidStore: any;
let lanesStore: any;

vi.mock('$stores/ui', async () => {
	const { writable } = await import('svelte/store');

	showMiniMapStore = writable(true);
	showGridStore = writable(true);
	showLanesStore = writable(false);
	layoutDirectionStore = writable('LR');
	notationModeStore = writable('standard');

	return {
		showMiniMap: showMiniMapStore,
		showGrid: showGridStore,
		showLanes: showLanesStore,
		layoutDirection: layoutDirectionStore,
		notationMode: notationModeStore,
	};
});

vi.mock('$stores/model', async () => {
	const { writable, derived } = await import('svelte/store');

	modelStatsStore = writable({
		nodeCount: 5,
		flowCount: 4,
		resourceCount: 2,
		entityCount: 50,
	});
	isModelValidStore = writable(true);
	lanesStore = writable([]);

	return {
		modelStats: modelStatsStore,
		isModelValid: isModelValidStore,
		lanes: lanesStore,
	};
});

import EditorToolbar from '$components/FlowEditor/EditorToolbar.svelte';

describe('EditorToolbar', () => {
	let onAutoLayout: ReturnType<typeof vi.fn>;
	let onFitView: ReturnType<typeof vi.fn>;

	beforeEach(() => {
		onAutoLayout = vi.fn();
		onFitView = vi.fn();
		vi.clearAllMocks();

		// Reset stores
		showMiniMapStore.set(true);
		showGridStore.set(true);
		showLanesStore.set(false);
		layoutDirectionStore.set('LR');
		notationModeStore.set('standard');
		modelStatsStore.set({ nodeCount: 5, flowCount: 4, resourceCount: 2, entityCount: 50 });
		isModelValidStore.set(true);
		lanesStore.set([]);
	});

	// ─── Rendering ───────────────────────────────────────────────

	describe('rendering', () => {
		it('renders the toolbar container', () => {
			const { container } = render(EditorToolbar, {
				props: { onAutoLayout, onFitView },
			});
			expect(container.querySelector('.toolbar')).not.toBeNull();
		});

		it('renders Auto-Layout button (ED-009)', () => {
			render(EditorToolbar, { props: { onAutoLayout } });
			expect(screen.getByText(/Auto-Layout/)).toBeDefined();
		});

		it('renders Fit to View button', () => {
			const { container } = render(EditorToolbar, {
				props: { onAutoLayout, onFitView },
			});
			const btn = container.querySelector('[aria-label="Fit to View"]');
			expect(btn).not.toBeNull();
		});

		it('renders grid toggle button', () => {
			const { container } = render(EditorToolbar, {
				props: { onAutoLayout },
			});
			const btn = container.querySelector('[aria-label="Raster ein-/ausblenden"]');
			expect(btn).not.toBeNull();
		});

		it('renders minimap toggle button (NAV-005)', () => {
			const { container } = render(EditorToolbar, {
				props: { onAutoLayout },
			});
			const btn = container.querySelector('[aria-label="Minimap ein-/ausblenden"]');
			expect(btn).not.toBeNull();
		});

		it('renders notation mode buttons (ED-050)', () => {
			render(EditorToolbar, { props: { onAutoLayout } });
			expect(screen.getByText('Flow')).toBeDefined();
			expect(screen.getByText('VSM')).toBeDefined();
			expect(screen.getByText('BPMN')).toBeDefined();
		});

		it('VSM and BPMN buttons are disabled (deferred Phase 2)', () => {
			render(EditorToolbar, { props: { onAutoLayout } });
			const vsm = screen.getByText('VSM') as HTMLButtonElement;
			const bpmn = screen.getByText('BPMN') as HTMLButtonElement;
			expect(vsm.disabled).toBe(true);
			expect(bpmn.disabled).toBe(true);
		});
	});

	// ─── Actions ─────────────────────────────────────────────────

	describe('actions', () => {
		it('calls onAutoLayout when Auto-Layout button is clicked', async () => {
			render(EditorToolbar, { props: { onAutoLayout } });
			const btn = screen.getByText(/Auto-Layout/).closest('button')!;
			await fireEvent.click(btn);
			expect(onAutoLayout).toHaveBeenCalledOnce();
		});

		it('calls onFitView when Fit to View is clicked', async () => {
			const { container } = render(EditorToolbar, {
				props: { onAutoLayout, onFitView },
			});
			const btn = container.querySelector('[aria-label="Fit to View"]')!;
			await fireEvent.click(btn);
			expect(onFitView).toHaveBeenCalledOnce();
		});
	});

	// ─── Model Stats ─────────────────────────────────────────────

	describe('model stats', () => {
		it('shows node count', () => {
			render(EditorToolbar, { props: { onAutoLayout } });
			expect(screen.getByText('5 Schritte')).toBeDefined();
		});

		it('shows flow count', () => {
			render(EditorToolbar, { props: { onAutoLayout } });
			expect(screen.getByText('4 Flows')).toBeDefined();
		});

		it('shows resource count', () => {
			render(EditorToolbar, { props: { onAutoLayout } });
			expect(screen.getByText('2 Res.')).toBeDefined();
		});

		it('shows entity count when > 0', () => {
			render(EditorToolbar, { props: { onAutoLayout } });
			expect(screen.getByText('50 Aufträge')).toBeDefined();
		});

		it('hides entity count when 0', async () => {
			modelStatsStore.set({ nodeCount: 3, flowCount: 2, resourceCount: 1, entityCount: 0 });

			const { container } = render(EditorToolbar, { props: { onAutoLayout } });

			await vi.waitFor(() => {
				const stats = Array.from(container.querySelectorAll('.stat')).map(s => s.textContent);
				expect(stats.some(s => s?.includes('Aufträge'))).toBe(false);
			});
		});

		it('shows "Gültig" badge when model is valid and has nodes', () => {
			render(EditorToolbar, { props: { onAutoLayout } });
			expect(screen.getByText('Gültig')).toBeDefined();
		});

		it('shows "Warnungen" badge when model is invalid', async () => {
			isModelValidStore.set(false);

			render(EditorToolbar, { props: { onAutoLayout } });

			await vi.waitFor(() => {
				expect(screen.getByText('Warnungen')).toBeDefined();
			});
		});
	});

	// ─── Toggle State ────────────────────────────────────────────

	describe('toggle state', () => {
		it('layout direction button shows → for LR', () => {
			const { container } = render(EditorToolbar, { props: { onAutoLayout } });
			const btn = container.querySelector('[aria-label="Layout-Richtung wechseln"]');
			expect(btn?.textContent?.trim()).toBe('→');
		});

		it('layout direction button shows ↓ for TB', async () => {
			layoutDirectionStore.set('TB');

			const { container } = render(EditorToolbar, { props: { onAutoLayout } });

			await vi.waitFor(() => {
				const btn = container.querySelector('[aria-label="Layout-Richtung wechseln"]');
				expect(btn?.textContent?.trim()).toBe('↓');
			});
		});

		it('grid button has aria-pressed matching store value', () => {
			const { container } = render(EditorToolbar, { props: { onAutoLayout } });
			const btn = container.querySelector('[aria-label="Raster ein-/ausblenden"]');
			expect(btn?.getAttribute('aria-pressed')).toBe('true');
		});

		it('minimap button has aria-pressed matching store value', () => {
			const { container } = render(EditorToolbar, { props: { onAutoLayout } });
			const btn = container.querySelector('[aria-label="Minimap ein-/ausblenden"]');
			expect(btn?.getAttribute('aria-pressed')).toBe('true');
		});
	});

	// ─── Swimlane Toggle ─────────────────────────────────────────

	describe('swimlane toggle', () => {
		it('hides swimlane button when no lanes exist', () => {
			const { container } = render(EditorToolbar, { props: { onAutoLayout } });
			const btn = container.querySelector('[aria-label="Swimlanes ein-/ausblenden"]');
			expect(btn).toBeNull();
		});

		it('shows swimlane button when lanes exist', async () => {
			lanesStore.set([{ id: 'lane-1', name: 'Team A' }]);

			const { container } = render(EditorToolbar, { props: { onAutoLayout } });

			await vi.waitFor(() => {
				const btn = container.querySelector('[aria-label="Swimlanes ein-/ausblenden"]');
				expect(btn).not.toBeNull();
			});
		});
	});
});
