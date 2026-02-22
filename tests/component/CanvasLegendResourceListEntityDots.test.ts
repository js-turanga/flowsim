// ============================================================================
// Component Tests: CanvasLegend, ResourceList, EntityDots
// ============================================================================
// CanvasLegend (ED-033): Footer legend showing lean color coding
// ResourceList (RES-001): Sidebar resource list with type icons
// EntityDots (SIM-010/012/014): Entity count overlay during simulation
// ============================================================================

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/svelte';

// ─── Shared store mocks ───────────────────────────────────────────

let simulationStateStore: any;
let resourcesStore: any;
let selectedResourceIdStore: any;
let currentSnapshotStore: any;

vi.mock('$stores/simulation', async () => {
	const { writable, derived } = await import('svelte/store');

	simulationStateStore = writable('idle');
	currentSnapshotStore = writable(null);

	return {
		simulationState: simulationStateStore,
		currentSnapshot: currentSnapshotStore,
	};
});

const mockAddResource = vi.fn();
const mockRemoveResource = vi.fn();
const mockSetSelectedResource = vi.fn();

vi.mock('$stores/model', async () => {
	const { writable } = await import('svelte/store');

	resourcesStore = writable([]);
	selectedResourceIdStore = writable(null);

	return {
		resources: resourcesStore,
		addResource: (...args: any[]) => mockAddResource(...args),
		removeResource: (...args: any[]) => mockRemoveResource(...args),
		selectedResourceId: {
			...selectedResourceIdStore,
			set: (v: any) => {
				mockSetSelectedResource(v);
				selectedResourceIdStore.set(v);
			},
			subscribe: selectedResourceIdStore.subscribe,
		},
	};
});

vi.mock('$lib/analytics/chart-colors', () => ({
	entityColor: (type: string) => {
		const map: Record<string, string> = {
			Feature: '#3b82f6',
			Bug: '#ef4444',
			TechDebt: '#8b5cf6',
		};
		return map[type] ?? '#94a3b8';
	},
}));

// ═══════════════════════════════════════════════════════════════════
// CanvasLegend (ED-033)
// ═══════════════════════════════════════════════════════════════════

import CanvasLegend from '$components/FlowEditor/CanvasLegend.svelte';

describe('CanvasLegend (ED-033)', () => {
	beforeEach(() => {
		simulationStateStore.set('idle');
	});

	it('renders the legend toggle button', () => {
		const { container } = render(CanvasLegend);
		const toggle = container.querySelector('.legend-toggle');
		expect(toggle).not.toBeNull();
		expect(toggle?.textContent).toContain('Legende');
	});

	it('shows lean category swatches by default', () => {
		render(CanvasLegend);
		expect(screen.getByText('Lean-Kategorie')).toBeDefined();
		expect(screen.getByText(/Wertschöpfung/)).toBeDefined();
		expect(screen.getByText(/Notwendig/)).toBeDefined();
		expect(screen.getByText(/Verschwendung/)).toBeDefined();
		expect(screen.getByText(/Nicht klassifiziert/)).toBeDefined();
	});

	it('renders 4 lean category color swatches', () => {
		const { container } = render(CanvasLegend);
		const swatches = container.querySelectorAll('.legend-swatch');
		expect(swatches.length).toBeGreaterThanOrEqual(4);
	});

	it('hides body when toggled collapsed', async () => {
		const { container } = render(CanvasLegend);
		const toggle = container.querySelector('.legend-toggle')!;

		await fireEvent.click(toggle);

		expect(container.querySelector('.legend-body')).toBeNull();
		expect(container.querySelector('.canvas-legend.collapsed')).not.toBeNull();
	});

	it('re-shows body when toggled back', async () => {
		const { container } = render(CanvasLegend);
		const toggle = container.querySelector('.legend-toggle')!;

		await fireEvent.click(toggle); // collapse
		await fireEvent.click(toggle); // expand

		expect(container.querySelector('.legend-body')).not.toBeNull();
	});

	it('does NOT show utilization legend when idle', () => {
		simulationStateStore.set('idle');
		const { container } = render(CanvasLegend);
		const groups = container.querySelectorAll('.legend-group-title');
		const titles = Array.from(groups).map(g => g.textContent);
		expect(titles).not.toContain('Auslastung');
	});

	it('shows utilization legend when simulation is running', async () => {
		simulationStateStore.set('running');
		render(CanvasLegend);

		await vi.waitFor(() => {
			expect(screen.getByText('Auslastung')).toBeDefined();
		});
	});

	it('shows utilization ranges: 0-50%, 50-80%, 80-100%, Bottleneck', async () => {
		simulationStateStore.set('running');
		render(CanvasLegend);

		await vi.waitFor(() => {
			expect(screen.getByText('0–50%')).toBeDefined();
			expect(screen.getByText('50–80%')).toBeDefined();
			expect(screen.getByText('80–100%')).toBeDefined();
			expect(screen.getByText('Bottleneck')).toBeDefined();
		});
	});

	it('has aria-label on toggle button', () => {
		const { container } = render(CanvasLegend);
		const toggle = container.querySelector('.legend-toggle');
		expect(toggle?.getAttribute('aria-label')).toBe('Legende ein/ausblenden');
	});
});

// ═══════════════════════════════════════════════════════════════════
// ResourceList (RES-001)
// ═══════════════════════════════════════════════════════════════════

import ResourceList from '$components/Sidebar/ResourceList.svelte';

describe('ResourceList (RES-001)', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		resourcesStore.set([]);
		selectedResourceIdStore.set(null);
	});

	// ─── Empty State ─────────────────────────────────────────────

	describe('empty state', () => {
		it('renders the header "Ressourcen"', () => {
			render(ResourceList);
			expect(screen.getByText('Ressourcen')).toBeDefined();
		});

		it('shows empty hint when no resources', () => {
			render(ResourceList);
			expect(screen.getByText(/Keine Ressourcen/)).toBeDefined();
		});

		it('renders + add button', () => {
			const { container } = render(ResourceList);
			const addBtn = container.querySelector('.btn-icon');
			expect(addBtn?.textContent?.trim()).toBe('+');
		});

		it('calls addResource when + clicked', async () => {
			const { container } = render(ResourceList);
			await fireEvent.click(container.querySelector('.btn-icon')!);
			expect(mockAddResource).toHaveBeenCalledOnce();
		});
	});

	// ─── With Resources ──────────────────────────────────────────

	describe('with resources', () => {
		const testResources = [
			{ id: 'r1', name: 'Dev-Team', type: 'human', count: 5, group: 'Engineering' },
			{ id: 'r2', name: 'CNC-Maschine', type: 'machine', count: 2 },
			{ id: 'r3', name: 'Server', type: 'tool', count: 10 },
		];

		beforeEach(() => {
			resourcesStore.set(testResources);
		});

		it('renders all resource names', () => {
			render(ResourceList);
			expect(screen.getByText('Dev-Team')).toBeDefined();
			expect(screen.getByText('CNC-Maschine')).toBeDefined();
			expect(screen.getByText('Server')).toBeDefined();
		});

		it('shows correct icons per type', () => {
			const { container } = render(ResourceList);
			const icons = container.querySelectorAll('.item-icon');
			const iconTexts = Array.from(icons).map(i => i.textContent);
			expect(iconTexts).toContain('👤');  // human
			expect(iconTexts).toContain('⚙');   // machine
			expect(iconTexts).toContain('🖥');  // tool
		});

		it('shows count badges', () => {
			const { container } = render(ResourceList);
			const counts = container.querySelectorAll('.item-count');
			const countTexts = Array.from(counts).map(c => c.textContent?.trim());
			expect(countTexts).toContain('5');
			expect(countTexts).toContain('2');
			expect(countTexts).toContain('10');
		});

		it('shows group label when present', () => {
			const { container } = render(ResourceList);
			const group = container.querySelector('.item-group');
			expect(group?.textContent).toBe('Engineering');
		});

		it('hides empty hint when resources exist', () => {
			const { container } = render(ResourceList);
			expect(container.querySelector('.empty-hint')).toBeNull();
		});

		it('renders as many list items as resources', () => {
			const { container } = render(ResourceList);
			const items = container.querySelectorAll('.list-item');
			expect(items).toHaveLength(3);
		});
	});

	// ─── Selection ───────────────────────────────────────────────

	describe('selection', () => {
		beforeEach(() => {
			resourcesStore.set([
				{ id: 'r1', name: 'Team A', type: 'human', count: 3 },
				{ id: 'r2', name: 'Team B', type: 'human', count: 4 },
			]);
		});

		it('calls selectedResourceId.set when clicked', async () => {
			render(ResourceList);
			const item = screen.getByText('Team B').closest('button')!;
			await fireEvent.click(item);
			expect(mockSetSelectedResource).toHaveBeenCalledWith('r2');
		});

		it('applies selected class to active resource', async () => {
			selectedResourceIdStore.set('r1');
			const { container } = render(ResourceList);

			await vi.waitFor(() => {
				const items = container.querySelectorAll('.list-item');
				expect(items[0]?.classList.contains('selected')).toBe(true);
				expect(items[1]?.classList.contains('selected')).toBe(false);
			});
		});
	});
});

// ═══════════════════════════════════════════════════════════════════
// EntityDots (SIM-010, SIM-012, SIM-014)
// ═══════════════════════════════════════════════════════════════════

import EntityDots from '$components/Simulation/EntityDots.svelte';

describe('EntityDots (SIM-010, SIM-012, SIM-014)', () => {
	beforeEach(() => {
		simulationStateStore.set('idle');
		currentSnapshotStore.set(null);
	});

	it('renders nothing when idle', () => {
		const { container } = render(EntityDots);
		expect(container.querySelector('.entity-dots-overlay')).toBeNull();
	});

	it('renders overlay when simulation running', async () => {
		simulationStateStore.set('running');
		currentSnapshotStore.set({
			entities: [
				{ id: 'e1', type: 'Feature', stats: { path: ['node-1'] } },
			],
		});

		const { container } = render(EntityDots);

		await vi.waitFor(() => {
			expect(container.querySelector('.entity-dots-overlay')).not.toBeNull();
		});
	});

	it('shows total entities in system', async () => {
		simulationStateStore.set('running');
		currentSnapshotStore.set({
			entities: [
				{ id: 'e1', type: 'Feature', stats: { path: ['n1'] } },
				{ id: 'e2', type: 'Bug', stats: { path: ['n2'] } },
				{ id: 'e3', type: 'Feature', stats: { path: ['n1'] } },
			],
		});

		const { container } = render(EntityDots);

		await vi.waitFor(() => {
			const count = container.querySelector('.dots-count');
			expect(count?.textContent).toBe('3');
		});
	});

	it('shows "Aufträge im System" label', async () => {
		simulationStateStore.set('running');
		currentSnapshotStore.set({
			entities: [{ id: 'e1', type: 'Task', stats: { path: ['n1'] } }],
		});

		const { container } = render(EntityDots);

		await vi.waitFor(() => {
			expect(container.textContent).toContain('Aufträge im System');
		});
	});

	it('shows type breakdown with colored dots (SIM-014)', async () => {
		simulationStateStore.set('running');
		currentSnapshotStore.set({
			entities: [
				{ id: 'e1', type: 'Feature', stats: { path: ['n1'] } },
				{ id: 'e2', type: 'Feature', stats: { path: ['n1'] } },
				{ id: 'e3', type: 'Bug', stats: { path: ['n2'] } },
			],
		});

		const { container } = render(EntityDots);

		await vi.waitFor(() => {
			const badges = container.querySelectorAll('.type-badge');
			expect(badges.length).toBeGreaterThanOrEqual(2);
			expect(container.textContent).toContain('Feature: 2');
			expect(container.textContent).toContain('Bug: 1');
		});
	});

	it('shows "(aggregiert)" when >50 entities (SIM-012)', async () => {
		simulationStateStore.set('running');

		const entities = Array.from({ length: 55 }, (_, i) => ({
			id: `e${i}`,
			type: i % 2 === 0 ? 'Feature' : 'Bug',
			stats: { path: ['n1'] },
		}));
		currentSnapshotStore.set({ entities });

		const { container } = render(EntityDots);

		await vi.waitFor(() => {
			expect(container.textContent).toContain('aggregiert');
		});
	});

	it('does NOT show "(aggregiert)" for ≤50 entities', async () => {
		simulationStateStore.set('running');

		const entities = Array.from({ length: 30 }, (_, i) => ({
			id: `e${i}`,
			type: 'Task',
			stats: { path: ['n1'] },
		}));
		currentSnapshotStore.set({ entities });

		const { container } = render(EntityDots);

		await vi.waitFor(() => {
			expect(container.querySelector('.dots-count')?.textContent).toBe('30');
		});

		expect(container.textContent).not.toContain('aggregiert');
	});

	it('renders overlay when paused', async () => {
		simulationStateStore.set('paused');
		currentSnapshotStore.set({
			entities: [{ id: 'e1', type: 'Task', stats: { path: ['n1'] } }],
		});

		const { container } = render(EntityDots);

		await vi.waitFor(() => {
			expect(container.querySelector('.entity-dots-overlay')).not.toBeNull();
		});
	});

	it('filters out entities without path', async () => {
		simulationStateStore.set('running');
		currentSnapshotStore.set({
			entities: [
				{ id: 'e1', type: 'Feature', stats: { path: ['n1'] } },
				{ id: 'e2', type: 'Bug', stats: { path: [] } },   // no path
				{ id: 'e3', type: 'Task', stats: {} },             // no path
			],
		});

		const { container } = render(EntityDots);

		await vi.waitFor(() => {
			const count = container.querySelector('.dots-count');
			expect(count?.textContent).toBe('1');
		});
	});
});
