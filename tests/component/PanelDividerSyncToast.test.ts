// ============================================================================
// Component Tests: PanelDivider (NAV-007), SyncStatus, ToastContainer
// ============================================================================

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/svelte';

// ─── PanelDivider ────────────────────────────────────────────────────

import PanelDivider from '$components/shared/PanelDivider.svelte';

describe('PanelDivider (NAV-007)', () => {
	function createWidthStore(initial = 280) {
		const { writable } = require('svelte/store');
		return writable(initial);
	}

	it('renders the divider element', async () => {
		const { writable } = await import('svelte/store');
		const ws = writable(280);
		const { container } = render(PanelDivider, {
			props: { widthStore: ws, side: 'left' },
		});
		expect(container.querySelector('.panel-divider')).not.toBeNull();
	});

	it('has role="separator" for accessibility', async () => {
		const { writable } = await import('svelte/store');
		const ws = writable(280);
		const { container } = render(PanelDivider, {
			props: { widthStore: ws, side: 'left' },
		});
		const divider = container.querySelector('[role="separator"]');
		expect(divider).not.toBeNull();
	});

	it('has vertical orientation aria attribute', async () => {
		const { writable } = await import('svelte/store');
		const ws = writable(280);
		const { container } = render(PanelDivider, {
			props: { widthStore: ws, side: 'left' },
		});
		const divider = container.querySelector('[aria-orientation="vertical"]');
		expect(divider).not.toBeNull();
	});

	it('has aria-label for the divider', async () => {
		const { writable } = await import('svelte/store');
		const ws = writable(280);
		const { container } = render(PanelDivider, {
			props: { widthStore: ws, side: 'left' },
		});
		expect(container.querySelector('[aria-label="Panel-Breite anpassen"]')).not.toBeNull();
	});

	it('applies left class for left side', async () => {
		const { writable } = await import('svelte/store');
		const ws = writable(280);
		const { container } = render(PanelDivider, {
			props: { widthStore: ws, side: 'left' },
		});
		expect(container.querySelector('.panel-divider.left')).not.toBeNull();
	});

	it('applies right class for right side', async () => {
		const { writable } = await import('svelte/store');
		const ws = writable(280);
		const { container } = render(PanelDivider, {
			props: { widthStore: ws, side: 'right' },
		});
		expect(container.querySelector('.panel-divider.right')).not.toBeNull();
	});
});

// ─── SyncStatus ──────────────────────────────────────────────────────

// SyncStatus makes a fetch call in onMount, so we mock fetch
const fetchMock = vi.fn();
globalThis.fetch = fetchMock;

import SyncStatus from '$components/shared/SyncStatus.svelte';

describe('SyncStatus', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		fetchMock.mockReset();
	});

	it('renders the sync indicator', () => {
		fetchMock.mockResolvedValue({ ok: true });
		const { container } = render(SyncStatus);
		expect(container.querySelector('.sync-indicator')).not.toBeNull();
	});

	it('starts with unknown status', () => {
		fetchMock.mockResolvedValue({ ok: true });
		const { container } = render(SyncStatus);
		const indicator = container.querySelector('.sync-indicator');
		expect(indicator?.classList.contains('unknown')).toBe(true);
	});

	it('shows online status after successful health check', async () => {
		fetchMock.mockResolvedValue({ ok: true });
		const { container } = render(SyncStatus);

		await vi.waitFor(() => {
			const indicator = container.querySelector('.sync-indicator');
			expect(indicator?.classList.contains('online')).toBe(true);
		});
	});

	it('shows offline status when server unreachable', async () => {
		fetchMock.mockRejectedValue(new Error('Network error'));
		const { container } = render(SyncStatus);

		await vi.waitFor(() => {
			const indicator = container.querySelector('.sync-indicator');
			expect(indicator?.classList.contains('offline')).toBe(true);
		});
	});

	it('shows offline when server returns non-ok', async () => {
		fetchMock.mockResolvedValue({ ok: false, status: 500 });
		const { container } = render(SyncStatus);

		await vi.waitFor(() => {
			const indicator = container.querySelector('.sync-indicator');
			expect(indicator?.classList.contains('offline')).toBe(true);
		});
	});

	it('has title attribute with status text', async () => {
		fetchMock.mockResolvedValue({ ok: true });
		const { container } = render(SyncStatus);

		await vi.waitFor(() => {
			const title = container.querySelector('.sync-indicator')?.getAttribute('title');
			expect(title).toContain('Server verbunden');
		});
	});

	it('calls /api/stats endpoint for health check', async () => {
		fetchMock.mockResolvedValue({ ok: true });
		render(SyncStatus);

		await vi.waitFor(() => {
			expect(fetchMock).toHaveBeenCalledWith('/api/stats');
		});
	});
});

// ─── ToastContainer ──────────────────────────────────────────────────

let toastsStore: any;
let removeToastFn: any;

vi.mock('$stores/ui', async () => {
	const { writable } = await import('svelte/store');
	toastsStore = writable([]);
	removeToastFn = vi.fn();
	return {
		toasts: toastsStore,
		removeToast: removeToastFn,
		editorMode: writable('modeling'),
	};
});

import ToastContainer from '$components/shared/ToastContainer.svelte';

describe('ToastContainer', () => {
	beforeEach(() => {
		toastsStore.set([]);
		removeToastFn.mockReset();
	});

	it('renders nothing when no toasts', () => {
		const { container } = render(ToastContainer);
		expect(container.querySelector('.toast-container')).toBeNull();
	});

	it('renders toast container when toasts exist', async () => {
		toastsStore.set([{ id: '1', type: 'success', message: 'Saved!' }]);
		const { container } = render(ToastContainer);

		await vi.waitFor(() => {
			expect(container.querySelector('.toast-container')).not.toBeNull();
		});
	});

	it('renders toast message text', async () => {
		toastsStore.set([{ id: '1', type: 'info', message: 'Modell geladen.' }]);
		render(ToastContainer);

		await vi.waitFor(() => {
			expect(screen.getByText('Modell geladen.')).toBeDefined();
		});
	});

	it('applies correct type class for success', async () => {
		toastsStore.set([{ id: '1', type: 'success', message: 'OK' }]);
		const { container } = render(ToastContainer);

		await vi.waitFor(() => {
			expect(container.querySelector('.toast-success')).not.toBeNull();
		});
	});

	it('applies correct type class for error', async () => {
		toastsStore.set([{ id: '1', type: 'error', message: 'Fehler' }]);
		const { container } = render(ToastContainer);

		await vi.waitFor(() => {
			expect(container.querySelector('.toast-error')).not.toBeNull();
		});
	});

	it('applies correct type class for warning', async () => {
		toastsStore.set([{ id: '1', type: 'warning', message: 'Achtung' }]);
		const { container } = render(ToastContainer);

		await vi.waitFor(() => {
			expect(container.querySelector('.toast-warning')).not.toBeNull();
		});
	});

	it('applies correct type class for info', async () => {
		toastsStore.set([{ id: '1', type: 'info', message: 'Info' }]);
		const { container } = render(ToastContainer);

		await vi.waitFor(() => {
			expect(container.querySelector('.toast-info')).not.toBeNull();
		});
	});

	it('renders multiple toasts', async () => {
		toastsStore.set([
			{ id: '1', type: 'success', message: 'First' },
			{ id: '2', type: 'error', message: 'Second' },
			{ id: '3', type: 'info', message: 'Third' },
		]);
		const { container } = render(ToastContainer);

		await vi.waitFor(() => {
			const toasts = container.querySelectorAll('.toast');
			expect(toasts).toHaveLength(3);
		});
	});

	it('has role="alert" for accessibility', async () => {
		toastsStore.set([{ id: '1', type: 'info', message: 'Test' }]);
		const { container } = render(ToastContainer);

		await vi.waitFor(() => {
			expect(container.querySelector('[role="alert"]')).not.toBeNull();
		});
	});

	it('calls removeToast when close button is clicked', async () => {
		toastsStore.set([{ id: 'toast-42', type: 'success', message: 'Done' }]);
		const { container } = render(ToastContainer);

		await vi.waitFor(() => {
			expect(container.querySelector('.toast-close')).not.toBeNull();
		});

		await fireEvent.click(container.querySelector('.toast-close')!);
		expect(removeToastFn).toHaveBeenCalledWith('toast-42');
	});
});
