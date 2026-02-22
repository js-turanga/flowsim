// ============================================================================
// Component Tests: KeyboardShortcutsHelp, PanelDivider, SyncStatus, ContextHelp
// ============================================================================
// Batch 4: Supporting UI components – keyboard modal, resizable dividers,
// server sync indicator, and context-sensitive help panel.
// ============================================================================

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/svelte';

// ═══════════════════════════════════════════════════════════════════════
// 1. KeyboardShortcutsHelp (NAV-006)
// ═══════════════════════════════════════════════════════════════════════

import KeyboardShortcutsHelp from '$components/shared/KeyboardShortcutsHelp.svelte';

describe('KeyboardShortcutsHelp', () => {
	it('renders nothing when open=false', () => {
		const { container } = render(KeyboardShortcutsHelp, { props: { open: false } });
		expect(container.querySelector('.shortcuts-overlay')).toBeNull();
	});

	it('renders dialog when open=true', () => {
		const { container } = render(KeyboardShortcutsHelp, { props: { open: true } });
		expect(container.querySelector('.shortcuts-dialog')).not.toBeNull();
	});

	it('shows "Tastenkürzel" title', () => {
		render(KeyboardShortcutsHelp, { props: { open: true } });
		expect(screen.getByText('Tastenkürzel')).toBeDefined();
	});

	it('shows 3 sections: Allgemein, Canvas-Editor, Simulation', () => {
		render(KeyboardShortcutsHelp, { props: { open: true } });
		expect(screen.getByText('Allgemein')).toBeDefined();
		expect(screen.getByText('Canvas-Editor')).toBeDefined();
		expect(screen.getByText('Simulation')).toBeDefined();
	});

	it('shows undo/redo shortcuts', () => {
		render(KeyboardShortcutsHelp, { props: { open: true } });
		expect(screen.getByText('Rückgängig (Undo)')).toBeDefined();
		expect(screen.getAllByText('Wiederherstellen (Redo)').length).toBe(2);
	});

	it('shows canvas shortcuts (NAV-006)', () => {
		render(KeyboardShortcutsHelp, { props: { open: true } });
		expect(screen.getByText(/Selektierte Stage\/Edge löschen/)).toBeDefined();
		expect(screen.getByText('Selektion aufheben')).toBeDefined();
		expect(screen.getByText(/Pan-Modus/)).toBeDefined();
		expect(screen.getByText('Fit to View')).toBeDefined();
	});

	it('shows keyboard shortcut keys in <kbd> elements', () => {
		const { container } = render(KeyboardShortcutsHelp, { props: { open: true } });
		const kbds = container.querySelectorAll('kbd.shortcut-keys');
		expect(kbds.length).toBeGreaterThan(5);
	});

	it('shows footer hint', () => {
		render(KeyboardShortcutsHelp, { props: { open: true } });
		expect(screen.getByText(/Drücke/)).toBeDefined();
	});

	it('has a close button', () => {
		const { container } = render(KeyboardShortcutsHelp, { props: { open: true } });
		const closeBtn = container.querySelector('.shortcuts-header .btn-icon');
		expect(closeBtn).not.toBeNull();
	});

	it('shows backdrop overlay', () => {
		const { container } = render(KeyboardShortcutsHelp, { props: { open: true } });
		expect(container.querySelector('.shortcuts-backdrop')).not.toBeNull();
	});

	it('has dialog role with aria-label', () => {
		const { container } = render(KeyboardShortcutsHelp, { props: { open: true } });
		const dialog = container.querySelector('[role="dialog"]');
		expect(dialog?.getAttribute('aria-label')).toBe('Tastenkürzel');
	});
});

// ═══════════════════════════════════════════════════════════════════════
// 2. PanelDivider (NAV-007)
// ═══════════════════════════════════════════════════════════════════════

import PanelDivider from '$components/shared/PanelDivider.svelte';
import { writable } from 'svelte/store';

describe('PanelDivider (NAV-007)', () => {
	it('renders a separator element', () => {
		const width = writable(250);
		const { container } = render(PanelDivider, {
			props: { widthStore: width, side: 'left' },
		});
		const divider = container.querySelector('.panel-divider');
		expect(divider).not.toBeNull();
	});

	it('has role="separator" with aria-label', () => {
		const width = writable(250);
		const { container } = render(PanelDivider, {
			props: { widthStore: width, side: 'left' },
		});
		const sep = container.querySelector('[role="separator"]');
		expect(sep?.getAttribute('aria-orientation')).toBe('vertical');
		expect(sep?.getAttribute('aria-label')).toBe('Panel-Breite anpassen');
	});

	it('adds left class for left side', () => {
		const width = writable(250);
		const { container } = render(PanelDivider, {
			props: { widthStore: width, side: 'left' },
		});
		expect(container.querySelector('.panel-divider.left')).not.toBeNull();
	});

	it('adds right class for right side', () => {
		const width = writable(250);
		const { container } = render(PanelDivider, {
			props: { widthStore: width, side: 'right' },
		});
		expect(container.querySelector('.panel-divider.right')).not.toBeNull();
	});

	it('adds dragging class on pointerdown', async () => {
		const width = writable(250);
		const { container } = render(PanelDivider, {
			props: { widthStore: width, side: 'left' },
		});
		const divider = container.querySelector('.panel-divider')!;
		await fireEvent.pointerDown(divider, { clientX: 100 });
		expect(divider.classList.contains('dragging')).toBe(true);
	});

	it('removes dragging class on pointerup', async () => {
		const width = writable(250);
		const { container } = render(PanelDivider, {
			props: { widthStore: width, side: 'left' },
		});
		const divider = container.querySelector('.panel-divider')!;
		await fireEvent.pointerDown(divider, { clientX: 100 });
		await fireEvent.pointerUp(divider);
		expect(divider.classList.contains('dragging')).toBe(false);
	});

	it('updates width store on drag for left side', async () => {
		const width = writable(250);
		let currentWidth = 250;
		width.subscribe(w => (currentWidth = w));

		const { container } = render(PanelDivider, {
			props: { widthStore: width, side: 'left' },
		});
		const divider = container.querySelector('.panel-divider')!;

		await fireEvent.pointerDown(divider, { clientX: 100 });
		await fireEvent.pointerMove(divider, { clientX: 150 }); // +50px
		expect(currentWidth).toBe(300); // 250 + 50
	});

	it('updates width store on drag for right side (reversed)', async () => {
		const width = writable(300);
		let currentWidth = 300;
		width.subscribe(w => (currentWidth = w));

		const { container } = render(PanelDivider, {
			props: { widthStore: width, side: 'right' },
		});
		const divider = container.querySelector('.panel-divider')!;

		await fireEvent.pointerDown(divider, { clientX: 400 });
		await fireEvent.pointerMove(divider, { clientX: 350 }); // -50px → wider for right side
		expect(currentWidth).toBe(350); // 300 + 50
	});

	it('clamps width to minWidth', async () => {
		const width = writable(200);
		let currentWidth = 200;
		width.subscribe(w => (currentWidth = w));

		const { container } = render(PanelDivider, {
			props: { widthStore: width, side: 'left', minWidth: 180 },
		});
		const divider = container.querySelector('.panel-divider')!;

		await fireEvent.pointerDown(divider, { clientX: 200 });
		await fireEvent.pointerMove(divider, { clientX: 50 }); // -150px → would be 50
		expect(currentWidth).toBe(180); // clamped to min
	});

	it('clamps width to maxWidth', async () => {
		const width = writable(400);
		let currentWidth = 400;
		width.subscribe(w => (currentWidth = w));

		const { container } = render(PanelDivider, {
			props: { widthStore: width, side: 'left', maxWidth: 500 },
		});
		const divider = container.querySelector('.panel-divider')!;

		await fireEvent.pointerDown(divider, { clientX: 100 });
		await fireEvent.pointerMove(divider, { clientX: 300 }); // +200px → would be 600
		expect(currentWidth).toBe(500); // clamped to max
	});
});

// ═══════════════════════════════════════════════════════════════════════
// 3. SyncStatus
// ═══════════════════════════════════════════════════════════════════════

import SyncStatus from '$components/shared/SyncStatus.svelte';

describe('SyncStatus', () => {
	beforeEach(() => {
		vi.restoreAllMocks();
	});

	it('renders the sync indicator', () => {
		// Mock fetch to avoid actual network calls
		vi.spyOn(globalThis, 'fetch').mockResolvedValue(
			new Response('ok', { status: 200 })
		);
		const { container } = render(SyncStatus);
		expect(container.querySelector('.sync-indicator')).not.toBeNull();
	});

	it('starts in unknown state', () => {
		vi.spyOn(globalThis, 'fetch').mockImplementation(() => new Promise(() => {})); // never resolves
		const { container } = render(SyncStatus);
		const indicator = container.querySelector('.sync-indicator');
		expect(indicator?.classList.contains('unknown')).toBe(true);
		expect(indicator?.textContent).toBe('⋯');
	});

	it('shows online state when server responds', async () => {
		vi.spyOn(globalThis, 'fetch').mockResolvedValue(
			new Response('ok', { status: 200 })
		);
		const { container } = render(SyncStatus);
		await vi.waitFor(() => {
			const indicator = container.querySelector('.sync-indicator');
			expect(indicator?.classList.contains('online')).toBe(true);
		});
	});

	it('shows offline state when fetch fails', async () => {
		vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Network error'));
		const { container } = render(SyncStatus);
		await vi.waitFor(() => {
			const indicator = container.querySelector('.sync-indicator');
			expect(indicator?.classList.contains('offline')).toBe(true);
		});
	});

	it('shows offline when server returns error status', async () => {
		vi.spyOn(globalThis, 'fetch').mockResolvedValue(
			new Response('error', { status: 500 })
		);
		const { container } = render(SyncStatus);
		await vi.waitFor(() => {
			const indicator = container.querySelector('.sync-indicator');
			expect(indicator?.classList.contains('offline')).toBe(true);
		});
	});

	it('has correct title for online state', async () => {
		vi.spyOn(globalThis, 'fetch').mockResolvedValue(
			new Response('ok', { status: 200 })
		);
		const { container } = render(SyncStatus);
		await vi.waitFor(() => {
			const title = container.querySelector('.sync-indicator')?.getAttribute('title');
			expect(title).toContain('verbunden');
		});
	});

	it('has correct title for offline state', async () => {
		vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error());
		const { container } = render(SyncStatus);
		await vi.waitFor(() => {
			const title = container.querySelector('.sync-indicator')?.getAttribute('title');
			expect(title).toContain('nicht erreichbar');
		});
	});
});

// ═══════════════════════════════════════════════════════════════════════
// 4. ContextHelp (UX-013)
// ═══════════════════════════════════════════════════════════════════════

let chSelectedNodeId: any;
let chSelectedFlowId: any;
let chSelectedEntityIndex: any;
let chNodesStore: any;

vi.mock('$stores/model', async () => {
	const { writable } = await import('svelte/store');
	chSelectedNodeId = writable(null);
	chSelectedFlowId = writable(null);
	chSelectedEntityIndex = writable(null);
	chNodesStore = writable([]);
	return {
		selectedNodeId: chSelectedNodeId,
		selectedFlowId: chSelectedFlowId,
		selectedEntityIndex: chSelectedEntityIndex,
		nodes: chNodesStore,
		selectedNode: writable(null),
		selectedFlow: writable(null),
		selectedResource: writable(null),
		selectedEntity: writable(null),
		selectedLane: writable(null),
		selectedResourceId: writable(null),
		selectedLaneId: writable(null),
		validationErrors: writable([]),
		loadExample: vi.fn(),
	};
});

import ContextHelp from '$components/shared/ContextHelp.svelte';

describe('ContextHelp (UX-013)', () => {
	beforeEach(() => {
		chSelectedNodeId.set(null);
		chSelectedFlowId.set(null);
		chSelectedEntityIndex.set(null);
		chNodesStore.set([]);
	});

	it('renders nothing when nothing is selected', () => {
		const { container } = render(ContextHelp);
		expect(container.querySelector('.context-help')).toBeNull();
	});

	it('shows help for atomic node when selected', async () => {
		chNodesStore.set([{ id: 'n1', name: 'Dev', type: 'atomic' }]);
		chSelectedNodeId.set('n1');

		render(ContextHelp);

		await vi.waitFor(() => {
			expect(screen.getByText(/Prozessschritt \(Atomar\)/)).toBeDefined();
		});
	});

	it('shows help for entry node', async () => {
		chNodesStore.set([{ id: 'src', name: 'Source', type: 'entry' }]);
		chSelectedNodeId.set('src');

		render(ContextHelp);

		await vi.waitFor(() => {
			expect(screen.getByText(/Quelle \(Auftragseingang\)/)).toBeDefined();
		});
	});

	it('shows help for exit node', async () => {
		chNodesStore.set([{ id: 'done', name: 'Done', type: 'exit' }]);
		chSelectedNodeId.set('done');

		render(ContextHelp);

		await vi.waitFor(() => {
			expect(screen.getByText(/Senke \(Auftragsausgang\)/)).toBeDefined();
		});
	});

	it('shows help for flow when flow selected', async () => {
		chSelectedFlowId.set('f1');

		render(ContextHelp);

		await vi.waitFor(() => {
			expect(screen.getByText(/Verbindung \(Edge\)/)).toBeDefined();
		});
	});

	it('shows help for entity when entity selected', async () => {
		chSelectedEntityIndex.set(0);

		render(ContextHelp);

		await vi.waitFor(() => {
			expect(screen.getByText(/Auftragstyp/)).toBeDefined();
		});
	});

	it('expands tips on toggle click', async () => {
		chNodesStore.set([{ id: 'n1', name: 'Dev', type: 'atomic' }]);
		chSelectedNodeId.set('n1');

		const { container } = render(ContextHelp);

		await vi.waitFor(() => {
			expect(container.querySelector('.help-toggle')).not.toBeNull();
		});

		// Tips should be hidden initially
		expect(container.querySelector('.help-tips')).toBeNull();

		// Click to expand
		await fireEvent.click(container.querySelector('.help-toggle')!);
		expect(container.querySelector('.help-tips')).not.toBeNull();
	});

	it('shows relevant tips for atomic node type', async () => {
		chNodesStore.set([{ id: 'n1', name: 'Dev', type: 'atomic' }]);
		chSelectedNodeId.set('n1');

		const { container } = render(ContextHelp);

		await vi.waitFor(() => {
			expect(container.querySelector('.help-toggle')).not.toBeNull();
		});

		await fireEvent.click(container.querySelector('.help-toggle')!);

		expect(screen.getByText(/WIP-Limit/)).toBeDefined();
		expect(screen.getByText(/Kanban/)).toBeDefined();
	});

	it('shows relevant tips for flow type', async () => {
		chSelectedFlowId.set('f1');

		const { container } = render(ContextHelp);

		await vi.waitFor(() => {
			expect(container.querySelector('.help-toggle')).not.toBeNull();
		});

		await fireEvent.click(container.querySelector('.help-toggle')!);

		expect(screen.getByText(/Routing/)).toBeDefined();
		expect(screen.getByText(/Default/)).toBeDefined();
	});
});
