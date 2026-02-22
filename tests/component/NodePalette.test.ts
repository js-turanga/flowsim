// ============================================================================
// Component Tests: NodePalette (ED-003)
// ============================================================================
// The NodePalette provides the drag-and-drop interface for adding nodes
// to the canvas. Tests verify all 4 node types are available, drag data
// is set correctly, and click-to-add works as fallback.
// ============================================================================

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/svelte';

// ─── Mock stores ──────────────────────────────────────────────────────

const mockAddNode = vi.fn();

vi.mock('$stores/model', () => ({
	addNode: (...args: any[]) => mockAddNode(...args),
}));

vi.mock('$converters/model-converter', () => ({
	NODE_VISUALS: {
		entry:     { icon: '📥', label: 'Eingang', color: '#22c55e' },
		atomic:    { icon: '⚙️', label: 'Prozessschritt', color: '#3b82f6' },
		composite: { icon: '📦', label: 'Sub-Prozess', color: '#8b5cf6' },
		exit:      { icon: '📤', label: 'Ausgang', color: '#ef4444' },
	},
}));

import NodePalette from '$components/Sidebar/NodePalette.svelte';

describe('NodePalette', () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	// ─── Rendering ───────────────────────────────────────────────

	describe('rendering', () => {
		it('renders the section header "Prozessschritte"', () => {
			render(NodePalette);
			expect(screen.getByText('Prozessschritte')).toBeDefined();
		});

		it('renders hint text', () => {
			render(NodePalette);
			expect(screen.getByText('Auf Canvas ziehen oder klicken zum Hinzufügen')).toBeDefined();
		});

		it('renders exactly 4 palette items', () => {
			const { container } = render(NodePalette);
			const items = container.querySelectorAll('.palette-item');
			expect(items).toHaveLength(4);
		});

		it('renders all 4 node type labels', () => {
			render(NodePalette);
			expect(screen.getByText('Eingang')).toBeDefined();
			expect(screen.getByText('Prozessschritt')).toBeDefined();
			expect(screen.getByText('Sub-Prozess')).toBeDefined();
			expect(screen.getByText('Ausgang')).toBeDefined();
		});

		it('renders icons for each node type', () => {
			const { container } = render(NodePalette);
			const icons = container.querySelectorAll('.palette-icon');
			const iconTexts = Array.from(icons).map(el => el.textContent);
			expect(iconTexts).toContain('📥');
			expect(iconTexts).toContain('⚙️');
			expect(iconTexts).toContain('📦');
			expect(iconTexts).toContain('📤');
		});

		it('each palette-item has a + indicator', () => {
			const { container } = render(NodePalette);
			const plusIcons = container.querySelectorAll('.palette-plus');
			expect(plusIcons).toHaveLength(4);
			for (const p of plusIcons) {
				expect(p.textContent).toBe('+');
			}
		});

		it('each palette-item is draggable', () => {
			const { container } = render(NodePalette);
			const items = container.querySelectorAll('.palette-item');
			for (const item of items) {
				expect(item.getAttribute('draggable')).toBe('true');
			}
		});
	});

	// ─── Click to Add ────────────────────────────────────────────

	describe('click to add', () => {
		it('calls addNode with "entry" when clicking Eingang', async () => {
			render(NodePalette);
			const btn = screen.getByText('Eingang').closest('button')!;
			await fireEvent.click(btn);

			expect(mockAddNode).toHaveBeenCalledWith('entry', expect.objectContaining({
				x: expect.any(Number),
				y: expect.any(Number),
			}));
		});

		it('calls addNode with "atomic" when clicking Prozessschritt', async () => {
			render(NodePalette);
			const btn = screen.getByText('Prozessschritt').closest('button')!;
			await fireEvent.click(btn);

			expect(mockAddNode).toHaveBeenCalledWith('atomic', expect.any(Object));
		});

		it('calls addNode with "composite" when clicking Sub-Prozess', async () => {
			render(NodePalette);
			const btn = screen.getByText('Sub-Prozess').closest('button')!;
			await fireEvent.click(btn);

			expect(mockAddNode).toHaveBeenCalledWith('composite', expect.any(Object));
		});

		it('calls addNode with "exit" when clicking Ausgang', async () => {
			render(NodePalette);
			const btn = screen.getByText('Ausgang').closest('button')!;
			await fireEvent.click(btn);

			expect(mockAddNode).toHaveBeenCalledWith('exit', expect.any(Object));
		});
	});

	// ─── Drag & Drop (ED-003) ────────────────────────────────────

	describe('drag & drop', () => {
		it('sets drag data with node type on dragstart for entry', async () => {
			render(NodePalette);
			const btn = screen.getByText('Eingang').closest('button')!;

			const setDataMock = vi.fn();
			const dragEvent = new Event('dragstart', { bubbles: true });
			Object.defineProperty(dragEvent, 'dataTransfer', {
				value: {
					setData: setDataMock,
					effectAllowed: '',
				},
			});

			btn.dispatchEvent(dragEvent);

			expect(setDataMock).toHaveBeenCalledWith('application/synamo-node-type', 'entry');
		});

		it('sets effectAllowed to "move"', () => {
			render(NodePalette);
			const btn = screen.getByText('Prozessschritt').closest('button')!;

			let capturedEffectAllowed = '';
			const dragEvent = new Event('dragstart', { bubbles: true });
			Object.defineProperty(dragEvent, 'dataTransfer', {
				value: {
					setData: vi.fn(),
					get effectAllowed() { return capturedEffectAllowed; },
					set effectAllowed(v: string) { capturedEffectAllowed = v; },
				},
			});

			btn.dispatchEvent(dragEvent);
			expect(capturedEffectAllowed).toBe('move');
		});
	});

	// ─── Tooltip descriptions ────────────────────────────────────

	describe('tooltips', () => {
		it('each palette item has a title attribute with description', () => {
			const { container } = render(NodePalette);
			const items = container.querySelectorAll('.palette-item');

			for (const item of items) {
				const title = item.getAttribute('title');
				expect(title).toBeTruthy();
				expect(title!.length).toBeGreaterThan(10); // meaningful description
			}
		});
	});
});
