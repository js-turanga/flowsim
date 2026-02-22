// ============================================================================
// Component Tests: ValidationPanel
// ============================================================================
// Tests the validation panel which displays model errors/warnings and
// navigates to the affected element on click.
// ============================================================================

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/svelte';
import { get } from 'svelte/store';
import ValidationPanel from '$components/Properties/ValidationPanel.svelte';
import type { ValidationMessage } from '$lib/types';

// ---------------------------------------------------------------------------
// Mock stores (selectedNodeId, selectedFlowId, selectedResourceId)
// ---------------------------------------------------------------------------

const mockStores = {
	selectedNodeId: { set: vi.fn() },
	selectedFlowId: { set: vi.fn() },
	selectedResourceId: { set: vi.fn() },
};

vi.mock('$stores/model', () => ({
	selectedNodeId: mockStores.selectedNodeId,
	selectedFlowId: mockStores.selectedFlowId,
	selectedResourceId: mockStores.selectedResourceId,
}));

// ---------------------------------------------------------------------------
// Test data
// ---------------------------------------------------------------------------

function makeErrors(...items: Partial<ValidationMessage>[]): ValidationMessage[] {
	return items.map((item, i) => ({
		level: 'error' as const,
		message: `Error ${i + 1}`,
		...item,
	}));
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('ValidationPanel', () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	// ─── Rendering ───────────────────────────────────────────────

	describe('rendering', () => {
		it('renders the panel header', () => {
			render(ValidationPanel, { props: { errors: [] } });
			expect(screen.getByText('Validation')).toBeDefined();
		});

		it('renders all error messages', () => {
			const errors = makeErrors(
				{ message: 'Stage ohne Verbindung' },
				{ message: 'Routing nicht vollständig' },
				{ message: 'Ressource fehlt' },
			);

			render(ValidationPanel, { props: { errors } });

			expect(screen.getByText('Stage ohne Verbindung')).toBeDefined();
			expect(screen.getByText('Routing nicht vollständig')).toBeDefined();
			expect(screen.getByText('Ressource fehlt')).toBeDefined();
		});

		it('renders nothing in the list when errors is empty', () => {
			const { container } = render(ValidationPanel, { props: { errors: [] } });
			const items = container.querySelectorAll('.validation-item');
			expect(items).toHaveLength(0);
		});

		it('shows ✕ icon for errors', () => {
			const errors = makeErrors({ level: 'error', message: 'Error' });
			const { container } = render(ValidationPanel, { props: { errors } });
			const icon = container.querySelector('.val-icon');
			expect(icon?.textContent).toBe('✕');
		});

		it('shows ⚠ icon for warnings', () => {
			const errors = makeErrors({ level: 'warning', message: 'Warning' });
			const { container } = render(ValidationPanel, { props: { errors } });
			const icon = container.querySelector('.val-icon');
			expect(icon?.textContent).toBe('⚠');
		});

		it('shows ℹ icon for info', () => {
			const errors = makeErrors({ level: 'info', message: 'Info' });
			const { container } = render(ValidationPanel, { props: { errors } });
			const icon = container.querySelector('.val-icon');
			expect(icon?.textContent).toBe('ℹ');
		});
	});

	// ─── Navigation on click (UX-023) ────────────────────────────

	describe('click navigation', () => {
		it('selects node when clicking error with nodeId', async () => {
			const errors = makeErrors({ message: 'Bad stage', nodeId: 'node-1' });
			render(ValidationPanel, { props: { errors } });

			const button = screen.getByText('Bad stage').closest('button')!;
			await fireEvent.click(button);

			expect(mockStores.selectedNodeId.set).toHaveBeenCalledWith('node-1');
			expect(mockStores.selectedFlowId.set).not.toHaveBeenCalled();
		});

		it('selects flow when clicking error with flowId', async () => {
			const errors = makeErrors({ message: 'Bad flow', flowId: 'flow-1' });
			render(ValidationPanel, { props: { errors } });

			const button = screen.getByText('Bad flow').closest('button')!;
			await fireEvent.click(button);

			expect(mockStores.selectedFlowId.set).toHaveBeenCalledWith('flow-1');
			expect(mockStores.selectedNodeId.set).not.toHaveBeenCalled();
		});

		it('selects resource when clicking error with resourceId', async () => {
			const errors = makeErrors({ message: 'Bad resource', resourceId: 'res-1' });
			render(ValidationPanel, { props: { errors } });

			const button = screen.getByText('Bad resource').closest('button')!;
			await fireEvent.click(button);

			expect(mockStores.selectedResourceId.set).toHaveBeenCalledWith('res-1');
		});

		it('prefers nodeId over flowId when both present', async () => {
			const errors = makeErrors({ message: 'Both', nodeId: 'n1', flowId: 'f1' });
			render(ValidationPanel, { props: { errors } });

			const button = screen.getByText('Both').closest('button')!;
			await fireEvent.click(button);

			expect(mockStores.selectedNodeId.set).toHaveBeenCalledWith('n1');
			expect(mockStores.selectedFlowId.set).not.toHaveBeenCalled();
		});
	});

	// ─── Mixed levels ────────────────────────────────────────────

	describe('mixed levels', () => {
		it('renders errors and warnings with distinct icons', () => {
			const errors = makeErrors(
				{ level: 'error', message: 'Critical failure' },
				{ level: 'warning', message: 'Missing config' },
				{ level: 'info', message: 'Hint text' },
			);

			const { container } = render(ValidationPanel, { props: { errors } });
			const icons = container.querySelectorAll('.val-icon');

			expect(icons).toHaveLength(3);
			const texts = Array.from(icons).map(i => i.textContent);
			expect(texts).toContain('✕');
			expect(texts).toContain('⚠');
			expect(texts).toContain('ℹ');
		});
	});
});
