// ============================================================================
// Component Tests: EntityList & SimConfigPanel (Sidebar)
// ============================================================================
// EntityList: Displays entity types with count/priority badges.
// SimConfigPanel: Simulation configuration form with FieldHints (UX-010/011).
// ============================================================================

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/svelte';

// ─── Mock stores for EntityList ────────────────────────────────────────────

const mockAddEntity = vi.fn();
const mockSetSelectedEntity = vi.fn();

let entitiesStore: any;
let selectedEntityStore: any;

vi.mock('$stores/model', async () => {
	const { writable, derived } = await import('svelte/store');

	entitiesStore = writable([]);
	selectedEntityStore = writable(-1);

	return {
		entities: entitiesStore,
		addEntity: (...args: any[]) => mockAddEntity(...args),
		selectedEntityIndex: {
			...selectedEntityStore,
			set: (v: number) => {
				mockSetSelectedEntity(v);
				selectedEntityStore.set(v);
			},
		},
		// Additional exports needed by other components that might be auto-imported
		model: writable({
			simulationConfig: {
				interval: '1h',
				steps: '7d',
				warmup: '1d',
				startDay: 'Monday',
				startTime: '09:00',
				seed: undefined,
			},
			description: '',
		}),
		updateSimulationConfig: vi.fn(),
		validationErrors: writable([]),
		selectedNodeId: { set: vi.fn() },
		selectedFlowId: { set: vi.fn() },
		selectedResourceId: { set: vi.fn() },
	};
});

import EntityList from '$components/Sidebar/EntityList.svelte';

describe('EntityList', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		entitiesStore.set([]);
		selectedEntityStore.set(-1);
	});

	// ─── Empty State ─────────────────────────────────────────────

	describe('empty state', () => {
		it('renders the header "Auftragstypen"', () => {
			render(EntityList);
			expect(screen.getByText('Auftragstypen')).toBeDefined();
		});

		it('shows empty hint when no entities', () => {
			render(EntityList);
			expect(screen.getByText(/Keine Auftragstypen/)).toBeDefined();
		});

		it('renders the + add button', () => {
			const { container } = render(EntityList);
			const addBtn = container.querySelector('.btn-icon');
			expect(addBtn).not.toBeNull();
			expect(addBtn?.textContent?.trim()).toBe('+');
		});

		it('calls addEntity when + button is clicked', async () => {
			const { container } = render(EntityList);
			const addBtn = container.querySelector('.btn-icon')!;
			await fireEvent.click(addBtn);
			expect(mockAddEntity).toHaveBeenCalledOnce();
		});
	});

	// ─── With Entities ───────────────────────────────────────────

	describe('with entities', () => {
		const testEntities = [
			{ id: 'e1', type: 'Feature', count: 40, priority: 70 },
			{ id: 'e2', type: 'Bug', count: 25, priority: 90 },
			{ id: 'e3', type: 'TechDebt', count: 10, priority: 30 },
		];

		beforeEach(() => {
			entitiesStore.set(testEntities);
		});

		it('renders all entity types', () => {
			render(EntityList);
			expect(screen.getByText('Feature')).toBeDefined();
			expect(screen.getByText('Bug')).toBeDefined();
			expect(screen.getByText('TechDebt')).toBeDefined();
		});

		it('shows count badge for each entity', () => {
			const { container } = render(EntityList);
			const badges = container.querySelectorAll('.badge');
			const badgeTexts = Array.from(badges).map(b => b.textContent?.trim());
			expect(badgeTexts).toContain('40');
			expect(badgeTexts).toContain('25');
			expect(badgeTexts).toContain('10');
		});

		it('shows priority for each entity', () => {
			const { container } = render(EntityList);
			const prios = container.querySelectorAll('.item-prio');
			const prioTexts = Array.from(prios).map(p => p.textContent?.trim());
			expect(prioTexts).toContain('70');
			expect(prioTexts).toContain('90');
			expect(prioTexts).toContain('30');
		});

		it('shows 📦 icon for each entity', () => {
			const { container } = render(EntityList);
			const icons = container.querySelectorAll('.item-icon');
			for (const icon of icons) {
				expect(icon.textContent).toBe('📦');
			}
		});

		it('does not show empty hint when entities exist', () => {
			const { container } = render(EntityList);
			expect(container.querySelector('.empty-hint')).toBeNull();
		});

		it('renders as many list items as entities', () => {
			const { container } = render(EntityList);
			const items = container.querySelectorAll('.list-item');
			expect(items).toHaveLength(3);
		});
	});

	// ─── Selection ───────────────────────────────────────────────

	describe('selection', () => {
		beforeEach(() => {
			entitiesStore.set([
				{ id: 'e1', type: 'Task', count: 20, priority: 50 },
				{ id: 'e2', type: 'Story', count: 15, priority: 60 },
			]);
		});

		it('calls selectedEntityIndex.set when entity is clicked', async () => {
			render(EntityList);
			const item = screen.getByText('Story').closest('button')!;
			await fireEvent.click(item);
			expect(mockSetSelectedEntity).toHaveBeenCalledWith(1);
		});

		it('applies selected class to active entity', async () => {
			selectedEntityStore.set(0);
			const { container } = render(EntityList);

			await vi.waitFor(() => {
				const items = container.querySelectorAll('.list-item');
				expect(items[0]?.classList.contains('selected')).toBe(true);
				expect(items[1]?.classList.contains('selected')).toBe(false);
			});
		});
	});

	// ─── Default Priority ────────────────────────────────────────

	describe('default priority', () => {
		it('shows 50 when priority is undefined', () => {
			entitiesStore.set([
				{ id: 'e1', type: 'NoPrio', count: 5 },
			]);

			const { container } = render(EntityList);
			const prio = container.querySelector('.item-prio');
			expect(prio?.textContent?.trim()).toBe('50');
		});
	});
});
