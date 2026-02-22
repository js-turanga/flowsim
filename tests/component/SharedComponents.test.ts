// ============================================================================
// Component Tests: Shared Components
// ============================================================================
// Tests for SaveStatus, Sparkline, and FieldHint – the building-block
// components used across the entire application.
// ============================================================================

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/svelte';

// ─── SaveStatus ────────────────────────────────────────────────────────────

// Mock persistence module
vi.mock('$lib/persistence/model-store', () => ({
	// type only import – no runtime needed
}));

import SaveStatus from '$components/shared/SaveStatus.svelte';

describe('SaveStatus', () => {
	it('renders nothing when status is idle', () => {
		const { container } = render(SaveStatus, { props: { status: 'idle' } });
		expect(container.querySelector('.save-status')).toBeNull();
	});

	it('shows "Speichert…" when status is saving', () => {
		render(SaveStatus, { props: { status: 'saving' } });
		expect(screen.getByText('Speichert…')).toBeDefined();
	});

	it('shows "Gespeichert ✓" when status is saved', () => {
		render(SaveStatus, { props: { status: 'saved' } });
		expect(screen.getByText('Gespeichert ✓')).toBeDefined();
	});

	it('shows "Nicht gespeichert ●" when status is error', () => {
		render(SaveStatus, { props: { status: 'error' } });
		expect(screen.getByText('Nicht gespeichert ●')).toBeDefined();
	});

	it('applies correct CSS class for each status', () => {
		const { container, rerender } = render(SaveStatus, { props: { status: 'saving' } });
		expect(container.querySelector('.saving')).not.toBeNull();

		// Note: Svelte 5 @testing-library may not support rerender with new props easily,
		// so we test each status in separate renders
	});

	it('applies saved CSS class', () => {
		const { container } = render(SaveStatus, { props: { status: 'saved' } });
		expect(container.querySelector('.saved')).not.toBeNull();
	});

	it('applies error CSS class', () => {
		const { container } = render(SaveStatus, { props: { status: 'error' } });
		expect(container.querySelector('.error')).not.toBeNull();
	});
});

// ─── Sparkline ─────────────────────────────────────────────────────────────

import Sparkline from '$components/shared/Sparkline.svelte';

describe('Sparkline', () => {
	it('renders an SVG element', () => {
		const { container } = render(Sparkline, {
			props: { data: [10, 20, 30, 40, 50] },
		});
		const svg = container.querySelector('svg');
		expect(svg).not.toBeNull();
	});

	it('renders with default dimensions 80×30', () => {
		const { container } = render(Sparkline, {
			props: { data: [1, 2, 3] },
		});
		const svg = container.querySelector('svg');
		expect(svg?.getAttribute('width')).toBe('80');
		expect(svg?.getAttribute('height')).toBe('30');
	});

	it('accepts custom dimensions', () => {
		const { container } = render(Sparkline, {
			props: { data: [1, 2, 3], width: 120, height: 40 },
		});
		const svg = container.querySelector('svg');
		expect(svg?.getAttribute('width')).toBe('120');
		expect(svg?.getAttribute('height')).toBe('40');
	});

	it('renders a polyline when data has 2+ points', () => {
		const { container } = render(Sparkline, {
			props: { data: [10, 50, 30] },
		});
		const polyline = container.querySelector('polyline');
		expect(polyline).not.toBeNull();
		expect(polyline?.getAttribute('points')).toBeTruthy();
	});

	it('renders no polyline with fewer than 2 data points', () => {
		const { container } = render(Sparkline, {
			props: { data: [42] },
		});
		const polyline = container.querySelector('polyline');
		// polyline may exist but with empty points
		const points = polyline?.getAttribute('points') ?? '';
		expect(points.trim()).toBe('');
	});

	it('renders area path when showArea is true (default)', () => {
		const { container } = render(Sparkline, {
			props: { data: [10, 20, 30, 40] },
		});
		const path = container.querySelector('path');
		expect(path).not.toBeNull();
		expect(path?.getAttribute('opacity')).toBe('0.1');
	});

	it('hides area path when showArea is false', () => {
		const { container } = render(Sparkline, {
			props: { data: [10, 20, 30], showArea: false },
		});
		const path = container.querySelector('path');
		// With showArea=false, no <path> rendered
		expect(path).toBeNull();
	});

	it('shows ↑ trend for increasing data', () => {
		const { container } = render(Sparkline, {
			props: { data: [10, 20, 30, 40, 50] },
		});
		const trend = container.querySelector('.trend-indicator');
		expect(trend?.textContent).toBe('↑');
	});

	it('shows ↓ trend for decreasing data', () => {
		const { container } = render(Sparkline, {
			props: { data: [50, 40, 30, 20, 10] },
		});
		const trend = container.querySelector('.trend-indicator');
		expect(trend?.textContent).toBe('↓');
	});

	it('shows → trend for stable data', () => {
		const { container } = render(Sparkline, {
			props: { data: [50, 50, 50, 50, 50] },
		});
		const trend = container.querySelector('.trend-indicator');
		expect(trend?.textContent).toBe('→');
	});

	it('wraps SVG and trend in sparkline-wrap', () => {
		const { container } = render(Sparkline, {
			props: { data: [1, 2, 3] },
		});
		const wrap = container.querySelector('.sparkline-wrap');
		expect(wrap).not.toBeNull();
		expect(wrap?.querySelector('svg')).not.toBeNull();
		expect(wrap?.querySelector('.trend-indicator')).not.toBeNull();
	});
});

// ─── FieldHint ─────────────────────────────────────────────────────────────

import FieldHint from '$components/shared/FieldHint.svelte';

describe('FieldHint', () => {
	it('renders the ? trigger button', () => {
		const { container } = render(FieldHint, {
			props: { text: 'Hilfe-Text hier' },
		});
		const trigger = container.querySelector('.field-hint-trigger');
		expect(trigger).not.toBeNull();
		expect(trigger?.textContent).toBe('?');
	});

	it('does not show popup initially', () => {
		const { container } = render(FieldHint, {
			props: { text: 'Hilfe-Text' },
		});
		const popup = container.querySelector('.field-hint-popup');
		expect(popup).toBeNull();
	});

	it('shows popup on click', async () => {
		const { container } = render(FieldHint, {
			props: { text: 'Erklärung für dieses Feld' },
		});
		const trigger = container.querySelector('.field-hint-trigger')!;
		await fireEvent.click(trigger);

		const popup = container.querySelector('.field-hint-popup');
		expect(popup).not.toBeNull();
		expect(popup?.textContent).toContain('Erklärung für dieses Feld');
	});

	it('toggles popup on repeated clicks', async () => {
		const { container } = render(FieldHint, {
			props: { text: 'Toggle-Text' },
		});
		const trigger = container.querySelector('.field-hint-trigger')!;

		// First click → open
		await fireEvent.click(trigger);
		expect(container.querySelector('.field-hint-popup')).not.toBeNull();

		// Second click → close
		await fireEvent.click(trigger);
		expect(container.querySelector('.field-hint-popup')).toBeNull();
	});

	it('has aria-label "Hilfe" on trigger', () => {
		const { container } = render(FieldHint, {
			props: { text: 'Accessibility' },
		});
		const trigger = container.querySelector('.field-hint-trigger');
		expect(trigger?.getAttribute('aria-label')).toBe('Hilfe');
	});

	it('popup has role="tooltip"', async () => {
		const { container } = render(FieldHint, {
			props: { text: 'Tooltip role' },
		});
		const trigger = container.querySelector('.field-hint-trigger')!;
		await fireEvent.click(trigger);

		const popup = container.querySelector('.field-hint-popup');
		expect(popup?.getAttribute('role')).toBe('tooltip');
	});
});
