// ============================================================================
// Component Tests: DistributionEditor
// ============================================================================
// The DistributionEditor is a critical form component used in both
// Stage-Properties and Entity-Properties for configuring time distributions.
// ============================================================================

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/svelte';
import DistributionEditor from '$components/Properties/DistributionEditor.svelte';
import type { FrontendDistribution } from '$lib/types';

describe('DistributionEditor', () => {
	let onChange: ReturnType<typeof vi.fn>;

	beforeEach(() => {
		onChange = vi.fn();
	});

	// ─── Type Selection ───────────────────────────────────────────

	describe('type selection', () => {
		it('renders a select with all 5 distribution types', () => {
			const { container } = render(DistributionEditor, {
				props: {
					value: { type: 'constant', value: 1 },
					onChange,
				},
			});
			const options = container.querySelectorAll('option');
			expect(options).toHaveLength(5);

			const labels = Array.from(options).map(o => o.textContent);
			expect(labels).toContain('Konstant');
			expect(labels).toContain('Gleichverteilt');
			expect(labels).toContain('Exponential');
			expect(labels).toContain('Normalverteilt');
			expect(labels).toContain('Dreiecksverteilt');
		});

		it('calls onChange with default constant when switching to constant', async () => {
			const { container } = render(DistributionEditor, {
				props: {
					value: { type: 'uniform', min: 1, max: 5 } as FrontendDistribution,
					onChange,
				},
			});
			const select = container.querySelector('select')!;
			await fireEvent.change(select, { target: { value: 'constant' } });

			expect(onChange).toHaveBeenCalledWith({ type: 'constant', value: 1 });
		});

		it('calls onChange with default uniform when switching to uniform', async () => {
			const { container } = render(DistributionEditor, {
				props: {
					value: { type: 'constant', value: 1 },
					onChange,
				},
			});
			const select = container.querySelector('select')!;
			await fireEvent.change(select, { target: { value: 'uniform' } });

			expect(onChange).toHaveBeenCalledWith({ type: 'uniform', min: 0.5, max: 2 });
		});

		it('calls onChange with default exponential when switching', async () => {
			const { container } = render(DistributionEditor, {
				props: {
					value: { type: 'constant', value: 1 },
					onChange,
				},
			});
			const select = container.querySelector('select')!;
			await fireEvent.change(select, { target: { value: 'exponential' } });

			expect(onChange).toHaveBeenCalledWith({ type: 'exponential', mean: 1 });
		});

		it('calls onChange with default normal when switching', async () => {
			const { container } = render(DistributionEditor, {
				props: {
					value: { type: 'constant', value: 1 },
					onChange,
				},
			});
			const select = container.querySelector('select')!;
			await fireEvent.change(select, { target: { value: 'normal' } });

			expect(onChange).toHaveBeenCalledWith({ type: 'normal', mean: 1, stdDev: 0.3 });
		});

		it('calls onChange with default triangular when switching', async () => {
			const { container } = render(DistributionEditor, {
				props: {
					value: { type: 'constant', value: 1 },
					onChange,
				},
			});
			const select = container.querySelector('select')!;
			await fireEvent.change(select, { target: { value: 'triangular' } });

			expect(onChange).toHaveBeenCalledWith({ type: 'triangular', min: 0.5, mode: 1, max: 2 });
		});
	});

	// ─── Parameter Fields ─────────────────────────────────────────

	describe('constant parameters', () => {
		it('shows a single "Wert" input for constant', () => {
			render(DistributionEditor, {
				props: {
					value: { type: 'constant', value: 5 },
					onChange,
				},
			});
			expect(screen.getByLabelText('Wert')).toBeDefined();
		});

		it('updates value parameter on input change', async () => {
			render(DistributionEditor, {
				props: {
					value: { type: 'constant', value: 5 },
					onChange,
				},
			});
			const input = screen.getByLabelText('Wert') as HTMLInputElement;
			await fireEvent.change(input, { target: { value: '10' } });

			expect(onChange).toHaveBeenCalledWith(
				expect.objectContaining({ type: 'constant', value: 10 })
			);
		});
	});

	describe('uniform parameters', () => {
		it('shows Min and Max inputs for uniform', () => {
			render(DistributionEditor, {
				props: {
					value: { type: 'uniform', min: 1, max: 5 } as FrontendDistribution,
					onChange,
				},
			});
			expect(screen.getByLabelText('Min')).toBeDefined();
			expect(screen.getByLabelText('Max')).toBeDefined();
		});
	});

	describe('exponential parameters', () => {
		it('shows Mittelwert input for exponential', () => {
			const { container } = render(DistributionEditor, {
				props: {
					value: { type: 'exponential', mean: 2 } as FrontendDistribution,
					onChange,
				},
			});
			// The label contains additional hint icon, so search by text content
			const labels = container.querySelectorAll('label');
			const meanLabel = Array.from(labels).find(l => l.textContent?.includes('Mittelwert'));
			expect(meanLabel).toBeDefined();
		});

		it('shows lambda calculation hint', () => {
			const { container } = render(DistributionEditor, {
				props: {
					value: { type: 'exponential', mean: 2 } as FrontendDistribution,
					onChange,
				},
			});
			const hint = container.querySelector('.param-hint');
			expect(hint?.textContent).toContain('λ = 0.500');
		});
	});

	describe('normal parameters', () => {
		it('shows Mittelwert (μ) and Std.Abw. (σ) for normal', () => {
			const { container } = render(DistributionEditor, {
				props: {
					value: { type: 'normal', mean: 1, stdDev: 0.3 } as FrontendDistribution,
					onChange,
				},
			});
			const labels = Array.from(container.querySelectorAll('label')).map(l => l.textContent);
			expect(labels.some(l => l?.includes('Mittelwert (μ)'))).toBe(true);
			expect(labels.some(l => l?.includes('Std.Abw. (σ)'))).toBe(true);
		});
	});

	describe('triangular parameters', () => {
		it('shows Min, Modus, Max for triangular', () => {
			render(DistributionEditor, {
				props: {
					value: { type: 'triangular', min: 1, mode: 2, max: 5 } as FrontendDistribution,
					onChange,
				},
			});
			expect(screen.getByLabelText('Min')).toBeDefined();
			expect(screen.getByLabelText('Modus')).toBeDefined();
			expect(screen.getByLabelText('Max')).toBeDefined();
		});
	});

	// ─── Distribution Preview ─────────────────────────────────────

	describe('distribution preview', () => {
		it('renders a preview SVG for constant distribution', () => {
			const { container } = render(DistributionEditor, {
				props: {
					value: { type: 'constant', value: 5 },
					onChange,
				},
			});
			const preview = container.querySelector('.dist-preview');
			expect(preview).not.toBeNull();
			const svg = preview?.querySelector('svg');
			expect(svg).not.toBeNull();
		});

		it('renders a preview SVG for each type', () => {
			const types: FrontendDistribution[] = [
				{ type: 'constant', value: 1 },
				{ type: 'uniform', min: 1, max: 5 } as any,
				{ type: 'exponential', mean: 2 } as any,
				{ type: 'normal', mean: 1, stdDev: 0.3 } as any,
				{ type: 'triangular', min: 1, mode: 2, max: 5 } as any,
			];

			for (const dist of types) {
				const { container } = render(DistributionEditor, {
					props: { value: dist, onChange },
				});
				const path = container.querySelector('.dist-preview path');
				expect(path).not.toBeNull();
				expect(path?.getAttribute('d')).toBeTruthy();
			}
		});

		it('shows distribution hint label', () => {
			const { container } = render(DistributionEditor, {
				props: {
					value: { type: 'constant', value: 1 },
					onChange,
				},
			});
			const label = container.querySelector('.dist-label');
			expect(label?.textContent).toBe('Fester Wert');
		});

		it('updates hint label per type', () => {
			const { container } = render(DistributionEditor, {
				props: {
					value: { type: 'exponential', mean: 1 } as FrontendDistribution,
					onChange,
				},
			});
			const label = container.querySelector('.dist-label');
			expect(label?.textContent).toBe('Zufällige Ankünfte');
		});
	});
});
