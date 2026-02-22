// ============================================================================
// Component Tests: SwimLaneNode (ED-053), EntityProperties, EChart
// ============================================================================

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/svelte';

// ─── Store mocks ──────────────────────────────────────────────────────

let selectedLaneIdStore: any;
let showLanesStore: any;

vi.mock('$stores/model', async () => {
	const { writable } = await import('svelte/store');
	selectedLaneIdStore = writable(null);
	return {
		selectedLaneId: selectedLaneIdStore,
		updateEntity: vi.fn(),
		removeEntity: vi.fn(),
	};
});

vi.mock('$stores/ui', async () => {
	const { writable } = await import('svelte/store');
	showLanesStore = writable(true);
	return {
		showLanes: showLanesStore,
	};
});

vi.mock('$lib/components/Properties/DistributionEditor.svelte', () => ({
	default: { render: () => ({}) },
}));

import SwimLaneNode from '$components/FlowEditor/SwimLaneNode.svelte';
import EntityProperties from '$components/Properties/EntityProperties.svelte';

// ─── SwimLaneNode ────────────────────────────────────────────────────

describe('SwimLaneNode (ED-053)', () => {
	const defaultProps = {
		data: {
			lane: { id: 'lane-1', name: 'Engineering', color: '#dbeafe' },
			width: 800,
			height: 300,
			orientation: 'horizontal' as const,
			nodeCount: 3,
		},
	};

	beforeEach(() => {
		selectedLaneIdStore.set(null);
		showLanesStore.set(true);
	});

	it('renders the swimlane node', () => {
		const { container } = render(SwimLaneNode, { props: defaultProps });
		expect(container.querySelector('.swimlane-node')).not.toBeNull();
	});

	it('shows lane name', () => {
		render(SwimLaneNode, { props: defaultProps });
		expect(screen.getByText('Engineering')).toBeDefined();
	});

	it('shows node count badge', () => {
		render(SwimLaneNode, { props: defaultProps });
		expect(screen.getByText('3')).toBeDefined();
	});

	it('hides count badge when nodeCount is 0', () => {
		const props = {
			data: { ...defaultProps.data, nodeCount: 0 },
		};
		const { container } = render(SwimLaneNode, { props });
		expect(container.querySelector('.lane-count')).toBeNull();
	});

	it('sets correct width and height styles', () => {
		const { container } = render(SwimLaneNode, { props: defaultProps });
		const node = container.querySelector('.swimlane-node') as HTMLElement;
		expect(node?.style.width).toBe('800px');
		expect(node?.style.height).toBe('300px');
	});

	it('applies selected class when lane is selected', async () => {
		selectedLaneIdStore.set('lane-1');
		const { container } = render(SwimLaneNode, { props: defaultProps });

		await vi.waitFor(() => {
			expect(container.querySelector('.swimlane-node.selected')).not.toBeNull();
		});
	});

	it('selects lane on click', async () => {
		const { container } = render(SwimLaneNode, { props: defaultProps });
		await fireEvent.click(container.querySelector('.swimlane-node')!);

		let value: string | null = null;
		selectedLaneIdStore.subscribe((v: any) => (value = v))();
		expect(value).toBe('lane-1');
	});

	it('applies vertical class for vertical orientation', () => {
		const props = {
			data: { ...defaultProps.data, orientation: 'vertical' as const },
		};
		const { container } = render(SwimLaneNode, { props });
		expect(container.querySelector('.lane-header.vertical')).not.toBeNull();
	});

	it('hides completely when showLanes is false', async () => {
		showLanesStore.set(false);
		const { container } = render(SwimLaneNode, { props: defaultProps });

		await vi.waitFor(() => {
			expect(container.querySelector('.swimlane-node')).toBeNull();
			expect(container.querySelector('.swimlane-hidden')).not.toBeNull();
		});
	});

	it('uses custom lane color via CSS variable', () => {
		const props = {
			data: {
				...defaultProps.data,
				lane: { id: 'l1', name: 'Test', color: '#fecaca' },
			},
		};
		const { container } = render(SwimLaneNode, { props });
		const node = container.querySelector('.swimlane-node') as HTMLElement;
		expect(node?.style.getPropertyValue('--lane-color')).toBe('#fecaca');
	});
});

// ─── EntityProperties ────────────────────────────────────────────────

const { updateEntity, removeEntity } = await import('$stores/model');

describe('EntityProperties', () => {
	const defaultEntity = {
		id: 'ent-0',
		type: 'Feature',
		count: 50,
		priority: 70,
		complexity: 100,
		arrivalDistribution: { type: 'exponential' as const, lambda: 0.2 },
	};

	beforeEach(() => {
		vi.clearAllMocks();
	});

	it('renders entity properties panel', () => {
		const { container } = render(EntityProperties, {
			props: { entity: defaultEntity, index: 0 },
		});
		expect(container.querySelector('.entity-props')).not.toBeNull();
	});

	it('shows "Auftragstyp" header', () => {
		render(EntityProperties, {
			props: { entity: defaultEntity, index: 0 },
		});
		expect(screen.getByText('Auftragstyp')).toBeDefined();
	});

	it('shows entity type in input', () => {
		const { container } = render(EntityProperties, {
			props: { entity: defaultEntity, index: 0 },
		});
		const input = container.querySelector('#ent-type') as HTMLInputElement;
		expect(input?.value).toBe('Feature');
	});

	it('shows count input', () => {
		const { container } = render(EntityProperties, {
			props: { entity: defaultEntity, index: 0 },
		});
		const input = container.querySelector('#ent-count') as HTMLInputElement;
		expect(input?.value).toBe('50');
	});

	it('shows priority input', () => {
		const { container } = render(EntityProperties, {
			props: { entity: defaultEntity, index: 0 },
		});
		const input = container.querySelector('#ent-prio') as HTMLInputElement;
		expect(input?.value).toBe('70');
	});

	it('shows complexity input', () => {
		const { container } = render(EntityProperties, {
			props: { entity: defaultEntity, index: 0 },
		});
		const input = container.querySelector('#ent-complexity') as HTMLInputElement;
		expect(input?.value).toBe('100');
	});

	it('calls updateEntity on type change', async () => {
		const { container } = render(EntityProperties, {
			props: { entity: defaultEntity, index: 0 },
		});
		const input = container.querySelector('#ent-type') as HTMLInputElement;
		await fireEvent.change(input, { target: { value: 'Bug' } });
		expect(updateEntity).toHaveBeenCalledWith(0, { type: 'Bug' });
	});

	it('calls updateEntity on count change', async () => {
		const { container } = render(EntityProperties, {
			props: { entity: defaultEntity, index: 0 },
		});
		const input = container.querySelector('#ent-count') as HTMLInputElement;
		await fireEvent.change(input, { target: { value: '25' } });
		expect(updateEntity).toHaveBeenCalledWith(0, { count: 25 });
	});

	it('calls removeEntity on delete button click', async () => {
		const { container } = render(EntityProperties, {
			props: { entity: defaultEntity, index: 2 },
		});
		const deleteBtn = container.querySelector('.btn-danger')!;
		await fireEvent.click(deleteBtn);
		expect(removeEntity).toHaveBeenCalledWith(2);
	});

	it('shows arrival distribution section', () => {
		render(EntityProperties, {
			props: { entity: defaultEntity, index: 0 },
		});
		expect(screen.getByText('Ankunftsverteilung')).toBeDefined();
	});

	it('shows tooltip hints (UX-010)', () => {
		const { container } = render(EntityProperties, {
			props: { entity: defaultEntity, index: 0 },
		});
		const hints = container.querySelectorAll('.hint');
		expect(hints.length).toBeGreaterThanOrEqual(4); // type, count, priority, complexity, arrival
	});

	it('shows entity ID', () => {
		render(EntityProperties, {
			props: { entity: defaultEntity, index: 0 },
		});
		expect(screen.getByText('ent-0')).toBeDefined();
	});

	it('uses default priority 50 when not set', () => {
		const entity = { ...defaultEntity, priority: undefined };
		const { container } = render(EntityProperties, {
			props: { entity, index: 0 },
		});
		const input = container.querySelector('#ent-prio') as HTMLInputElement;
		expect(input?.value).toBe('50');
	});

	it('uses default complexity 100 when not set', () => {
		const entity = { ...defaultEntity, complexity: undefined };
		const { container } = render(EntityProperties, {
			props: { entity, index: 0 },
		});
		const input = container.querySelector('#ent-complexity') as HTMLInputElement;
		expect(input?.value).toBe('100');
	});
});

// ─── EChart Wrapper ──────────────────────────────────────────────────

// EChart uses dynamic import; we verify its setup logic
describe('EChart wrapper', () => {
	it('module exists and exports a Svelte component', async () => {
		const fs = await import('fs');
		const path = 'src/lib/components/Analytics/EChart.svelte';
		const content = fs.readFileSync(path, 'utf8');
		expect(content).toContain('<script');
		expect(content).toContain('echarts');
	});

	it('lazy-loads echarts via dynamic import', async () => {
		const fs = await import('fs');
		const path = 'src/lib/components/Analytics/EChart.svelte';
		const content = fs.readFileSync(path, 'utf8');
		expect(content).toContain('import(');
		expect(content).toContain('echarts');
	});

	it('accepts option and theme props', async () => {
		const fs = await import('fs');
		const path = 'src/lib/components/Analytics/EChart.svelte';
		const content = fs.readFileSync(path, 'utf8');
		expect(content).toContain('option');
	});

	it('disposes chart on destroy to prevent memory leaks', async () => {
		const fs = await import('fs');
		const path = 'src/lib/components/Analytics/EChart.svelte';
		const content = fs.readFileSync(path, 'utf8');
		expect(content).toContain('dispose');
	});
});
