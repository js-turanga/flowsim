// ============================================================================
// Component Tests: ConfirmDialog & ValidationBar
// ============================================================================
// ConfirmDialog: Promise-based modal for destructive action confirmation.
// ValidationBar: Bottom bar showing real-time model validation (UX-020-024).
// ============================================================================

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/svelte';

// ─── ConfirmDialog ─────────────────────────────────────────────────────────

import ConfirmDialog from '$components/shared/ConfirmDialog.svelte';

describe('ConfirmDialog', () => {
	it('renders nothing when closed', () => {
		const { container } = render(ConfirmDialog);
		expect(container.querySelector('.dialog-backdrop')).toBeNull();
	});

	it('opens when ask() is called and shows title/message', async () => {
		const { container, component } = render(ConfirmDialog);

		// Fire and forget the promise (we'll resolve it below)
		const promise = component.ask({
			title: 'Löschen?',
			message: 'Möchten Sie dieses Element wirklich löschen?',
		});

		// Wait for reactivity
		await vi.waitFor(() => {
			expect(container.querySelector('.dialog-backdrop')).not.toBeNull();
		});

		expect(screen.getByText('Löschen?')).toBeDefined();
		expect(screen.getByText('Möchten Sie dieses Element wirklich löschen?')).toBeDefined();
	});

	it('shows custom confirm and cancel labels', async () => {
		const { container, component } = render(ConfirmDialog);

		component.ask({
			message: 'Test',
			confirmLabel: 'Ja, löschen',
			cancelLabel: 'Nein, behalten',
		});

		await vi.waitFor(() => {
			expect(container.querySelector('.dialog-backdrop')).not.toBeNull();
		});

		expect(screen.getByText('Ja, löschen')).toBeDefined();
		expect(screen.getByText('Nein, behalten')).toBeDefined();
	});

	it('resolves with true when confirm is clicked', async () => {
		const { container, component } = render(ConfirmDialog);

		const promise = component.ask({ message: 'Confirm me' });

		await vi.waitFor(() => {
			expect(container.querySelector('.dialog-backdrop')).not.toBeNull();
		});

		const confirmBtn = container.querySelector('.dialog-confirm')!;
		await fireEvent.click(confirmBtn);

		const result = await promise;
		expect(result).toBe(true);
	});

	it('resolves with false when cancel is clicked', async () => {
		const { container, component } = render(ConfirmDialog);

		const promise = component.ask({ message: 'Cancel me' });

		await vi.waitFor(() => {
			expect(container.querySelector('.dialog-backdrop')).not.toBeNull();
		});

		const cancelBtn = container.querySelector('.dialog-cancel')!;
		await fireEvent.click(cancelBtn);

		const result = await promise;
		expect(result).toBe(false);
	});

	it('closes dialog after confirm', async () => {
		const { container, component } = render(ConfirmDialog);

		const promise = component.ask({ message: 'Close test' });

		await vi.waitFor(() => {
			expect(container.querySelector('.dialog-backdrop')).not.toBeNull();
		});

		await fireEvent.click(container.querySelector('.dialog-confirm')!);
		await promise;

		expect(container.querySelector('.dialog-backdrop')).toBeNull();
	});

	it('applies danger styling when danger=true', async () => {
		const { container, component } = render(ConfirmDialog);

		component.ask({
			message: 'Danger zone',
			danger: true,
		});

		await vi.waitFor(() => {
			expect(container.querySelector('.dialog-backdrop')).not.toBeNull();
		});

		expect(container.querySelector('.dialog-title.danger')).not.toBeNull();
		expect(container.querySelector('.danger-icon')).not.toBeNull();
		expect(container.querySelector('.btn-danger')).not.toBeNull();
	});

	it('uses primary button styling when danger=false', async () => {
		const { container, component } = render(ConfirmDialog);

		component.ask({ message: 'Normal dialog' });

		await vi.waitFor(() => {
			expect(container.querySelector('.dialog-backdrop')).not.toBeNull();
		});

		expect(container.querySelector('.btn-primary')).not.toBeNull();
		expect(container.querySelector('.btn-danger')).toBeNull();
	});

	it('has correct ARIA attributes', async () => {
		const { container, component } = render(ConfirmDialog);

		component.ask({ title: 'ARIA Test', message: 'Accessibility' });

		await vi.waitFor(() => {
			expect(container.querySelector('.dialog-backdrop')).not.toBeNull();
		});

		const backdrop = container.querySelector('.dialog-backdrop')!;
		expect(backdrop.getAttribute('role')).toBe('dialog');
		expect(backdrop.getAttribute('aria-modal')).toBe('true');
		expect(backdrop.getAttribute('aria-labelledby')).toBe('confirm-title');
		expect(backdrop.getAttribute('aria-describedby')).toBe('confirm-message');
	});

	it('uses default title "Bestätigen" when no title provided', async () => {
		const { container, component } = render(ConfirmDialog);

		component.ask({ message: 'No title' });

		await vi.waitFor(() => {
			expect(container.querySelector('.dialog-backdrop')).not.toBeNull();
		});

		expect(screen.getByText('Bestätigen')).toBeDefined();
	});
});

// ─── ValidationBar (UX-020-024) ────────────────────────────────────────────

// Mock the stores
const mockValidationErrors = vi.fn();

vi.mock('$stores/model', async () => {
	const { writable } = await import('svelte/store');
	const store = writable<any[]>([]);

	// Allow tests to update the store
	mockValidationErrors.mockImplementation((errors: any[]) => {
		store.set(errors);
	});

	return {
		validationErrors: store,
		selectedNodeId: { set: vi.fn() },
		selectedFlowId: { set: vi.fn() },
		selectedResourceId: { set: vi.fn() },
	};
});

import ValidationBar from '$components/shared/ValidationBar.svelte';

describe('ValidationBar', () => {
	beforeEach(() => {
		mockValidationErrors([]);
		vi.clearAllMocks();
	});

	it('renders nothing when there are no errors or warnings', () => {
		mockValidationErrors([]);
		const { container } = render(ValidationBar);
		expect(container.querySelector('.validation-bar')).toBeNull();
	});

	it('shows the bar when errors exist', async () => {
		mockValidationErrors([
			{ level: 'error', message: 'Stage ohne Verbindung', nodeId: 'n1' },
		]);

		const { container } = render(ValidationBar);

		await vi.waitFor(() => {
			expect(container.querySelector('.validation-bar')).not.toBeNull();
		});
	});

	it('shows error count badge with ⛔', async () => {
		mockValidationErrors([
			{ level: 'error', message: 'Error 1' },
			{ level: 'error', message: 'Error 2' },
		]);

		const { container } = render(ValidationBar);

		await vi.waitFor(() => {
			const badge = container.querySelector('.count-badge.error');
			expect(badge).not.toBeNull();
			expect(badge?.textContent).toContain('2');
			expect(badge?.textContent).toContain('Fehler');
		});
	});

	it('shows warning count badge with ⚠️', async () => {
		mockValidationErrors([
			{ level: 'warning', message: 'Warning 1' },
			{ level: 'warning', message: 'Warning 2' },
			{ level: 'warning', message: 'Warning 3' },
		]);

		const { container } = render(ValidationBar);

		await vi.waitFor(() => {
			const badge = container.querySelector('.count-badge.warning');
			expect(badge).not.toBeNull();
			expect(badge?.textContent).toContain('3');
			expect(badge?.textContent).toContain('Warnungen');
		});
	});

	it('shows "Simulation blockiert" when errors exist (UX-024)', async () => {
		mockValidationErrors([
			{ level: 'error', message: 'Blocking error' },
		]);

		const { container } = render(ValidationBar);

		await vi.waitFor(() => {
			expect(container.querySelector('.bar-hint')?.textContent).toContain('Simulation blockiert');
		});
	});

	it('does not show "Simulation blockiert" for warnings only', async () => {
		mockValidationErrors([
			{ level: 'warning', message: 'Just a warning' },
		]);

		const { container } = render(ValidationBar);

		await vi.waitFor(() => {
			expect(container.querySelector('.validation-bar')).not.toBeNull();
		});

		expect(container.querySelector('.bar-hint')).toBeNull();
	});

	it('expands detail view on toggle click', async () => {
		mockValidationErrors([
			{ level: 'error', message: 'Detail error' },
		]);

		const { container } = render(ValidationBar);

		await vi.waitFor(() => {
			expect(container.querySelector('.validation-bar')).not.toBeNull();
		});

		const toggle = container.querySelector('.bar-toggle')!;
		await fireEvent.click(toggle);

		expect(container.querySelector('.bar-details')).not.toBeNull();
		expect(container.querySelector('.validation-item')).not.toBeNull();
	});

	it('shows each error/warning as a clickable item in expanded view', async () => {
		mockValidationErrors([
			{ level: 'error', message: 'Missing connection', nodeId: 'n1' },
			{ level: 'warning', message: 'No resources' },
		]);

		const { container } = render(ValidationBar);

		await vi.waitFor(() => {
			expect(container.querySelector('.validation-bar')).not.toBeNull();
		});

		// Expand
		await fireEvent.click(container.querySelector('.bar-toggle')!);

		const items = container.querySelectorAll('.validation-item');
		expect(items).toHaveLength(2);
	});

	it('shows navigation arrow for items with nodeId', async () => {
		mockValidationErrors([
			{ level: 'error', message: 'Has nodeId', nodeId: 'node-1' },
			{ level: 'warning', message: 'No nodeId' },
		]);

		const { container } = render(ValidationBar);

		await vi.waitFor(() => {
			expect(container.querySelector('.validation-bar')).not.toBeNull();
		});

		await fireEvent.click(container.querySelector('.bar-toggle')!);

		const arrows = container.querySelectorAll('.item-nav');
		expect(arrows).toHaveLength(1); // only the item with nodeId
	});

	it('shows both errors and warnings together', async () => {
		mockValidationErrors([
			{ level: 'error', message: 'E1' },
			{ level: 'error', message: 'E2' },
			{ level: 'warning', message: 'W1' },
		]);

		const { container } = render(ValidationBar);

		await vi.waitFor(() => {
			const errorBadge = container.querySelector('.count-badge.error');
			const warningBadge = container.querySelector('.count-badge.warning');
			expect(errorBadge?.textContent).toContain('2');
			expect(warningBadge?.textContent).toContain('1');
		});
	});
});
