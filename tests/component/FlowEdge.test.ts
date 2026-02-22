// ============================================================================
// Component Tests: FlowEdge (ED-043, SIM-010, SIM-012, SIM-014)
// ============================================================================
// Tests edge label rendering (conditions, probability, default), entity dot
// animation, and aggregated entity count badges.
// ============================================================================

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from '@testing-library/svelte';

vi.mock('@xyflow/svelte', () => ({
	BaseEdge: { render: () => ({}) },
	getBezierPath: () => ['M0 0 L100 100', 50, 50],
}));

import FlowEdge from '$components/FlowEditor/FlowEdge.svelte';

function makeProps(overrides: Record<string, any> = {}) {
	return {
		id: 'e-1',
		sourceX: 0,
		sourceY: 0,
		targetX: 100,
		targetY: 100,
		sourcePosition: 'right',
		targetPosition: 'left',
		selected: false,
		animated: false,
		data: {
			config: {},
			entityCount: 0,
		},
		...overrides,
	};
}

describe('FlowEdge', () => {
	// ─── Label Rendering (ED-043) ────────────────────────────────

	describe('edge labels (ED-043)', () => {
		it('shows probability label when probability < 1', () => {
			const { container } = render(FlowEdge, {
				props: makeProps({
					data: { config: { probability: 0.3 }, entityCount: 0 },
				}),
			});
			const label = container.querySelector('.edge-label');
			expect(label).not.toBeNull();
			expect(label?.textContent?.trim()).toBe('30%');
		});

		it('hides label when probability is 1 and no condition', () => {
			const { container } = render(FlowEdge, {
				props: makeProps({
					data: { config: { probability: 1 }, entityCount: 0 },
				}),
			});
			expect(container.querySelector('.edge-label')).toBeNull();
		});

		it('shows manual label text when set', () => {
			const { container } = render(FlowEdge, {
				props: makeProps({
					data: { config: { label: 'Eilauftrag' }, entityCount: 0 },
				}),
			});
			const label = container.querySelector('.edge-label');
			expect(label?.textContent?.trim()).toBe('Eilauftrag');
		});

		it('shows "default" label for default edges', () => {
			const { container } = render(FlowEdge, {
				props: makeProps({
					data: { config: { isDefault: true }, entityCount: 0 },
				}),
			});
			const label = container.querySelector('.edge-label');
			expect(label?.textContent?.trim()).toBe('default');
			expect(label?.classList.contains('default-label')).toBe(true);
		});

		it('auto-generates condition label from simple condition', () => {
			const { container } = render(FlowEdge, {
				props: makeProps({
					data: {
						config: {
							condition: { attribute: 'priority', operator: '>', value: 80 },
						},
						entityCount: 0,
					},
				}),
			});
			const label = container.querySelector('.edge-label');
			expect(label?.textContent?.trim()).toBe('priority > 80');
		});

		it('uses symbol operators for conditions (≠, ≥, ≤)', () => {
			const { container } = render(FlowEdge, {
				props: makeProps({
					data: {
						config: {
							condition: { attribute: 'type', operator: '!=', value: 'Bug' },
						},
						entityCount: 0,
					},
				}),
			});
			expect(container.querySelector('.edge-label')?.textContent?.trim()).toBe('type ≠ Bug');
		});

		it('auto-generates group label from multi-conditions', () => {
			const { container } = render(FlowEdge, {
				props: makeProps({
					data: {
						config: {
							conditions: {
								logic: 'AND',
								conditions: [
									{ attribute: 'type', operator: '=', value: 'Feature' },
									{ attribute: 'priority', operator: '>=', value: 5 },
								],
							},
						},
						entityCount: 0,
					},
				}),
			});
			const label = container.querySelector('.edge-label');
			expect(label?.textContent?.trim()).toBe('type = Feature AND priority ≥ 5');
		});

		it('applies condition-label class for auto-generated condition labels', () => {
			const { container } = render(FlowEdge, {
				props: makeProps({
					data: {
						config: {
							condition: { attribute: 'x', operator: '=', value: 1 },
						},
						entityCount: 0,
					},
				}),
			});
			expect(container.querySelector('.edge-label.condition-label')).not.toBeNull();
		});

		it('manual label takes priority over auto-condition', () => {
			const { container } = render(FlowEdge, {
				props: makeProps({
					data: {
						config: {
							label: 'Custom Label',
							condition: { attribute: 'x', operator: '=', value: 1 },
						},
						entityCount: 0,
					},
				}),
			});
			expect(container.querySelector('.edge-label')?.textContent?.trim()).toBe('Custom Label');
		});

		it('has title attribute for tooltip on hover', () => {
			const { container } = render(FlowEdge, {
				props: makeProps({
					data: { config: { label: 'Long label text here' }, entityCount: 0 },
				}),
			});
			expect(container.querySelector('.edge-label')?.getAttribute('title')).toBe('Long label text here');
		});
	});

	// ─── Entity Dots (SIM-010, SIM-014) ──────────────────────────

	describe('entity dots (SIM-010)', () => {
		it('shows animated dots when animated and entityCount <= 50', () => {
			const { container } = render(FlowEdge, {
				props: makeProps({
					animated: true,
					data: { config: {}, entityCount: 5 },
				}),
			});
			const circles = container.querySelectorAll('circle');
			expect(circles.length).toBeGreaterThan(0);
			expect(circles.length).toBeLessThanOrEqual(8); // max 8 dots
		});

		it('hides dots when not animated', () => {
			const { container } = render(FlowEdge, {
				props: makeProps({
					animated: false,
					data: { config: {}, entityCount: 5 },
				}),
			});
			expect(container.querySelectorAll('circle')).toHaveLength(0);
		});

		it('hides dots when entityCount is 0', () => {
			const { container } = render(FlowEdge, {
				props: makeProps({
					animated: true,
					data: { config: {}, entityCount: 0 },
				}),
			});
			expect(container.querySelectorAll('circle')).toHaveLength(0);
		});

		it('caps dot count at 8', () => {
			const { container } = render(FlowEdge, {
				props: makeProps({
					animated: true,
					data: { config: {}, entityCount: 30 },
				}),
			});
			expect(container.querySelectorAll('circle')).toHaveLength(8);
		});

		it('uses custom dot color (SIM-014)', () => {
			const { container } = render(FlowEdge, {
				props: makeProps({
					animated: true,
					data: { config: {}, entityCount: 3, entityDotColor: '#ff0000' },
				}),
			});
			const circle = container.querySelector('circle');
			expect(circle?.getAttribute('fill')).toBe('#ff0000');
		});
	});

	// ─── Aggregated Count Badge (SIM-012) ────────────────────────

	describe('aggregated count badge (SIM-012)', () => {
		it('shows count badge when entityCount > 50', () => {
			const { container } = render(FlowEdge, {
				props: makeProps({
					animated: true,
					data: { config: {}, entityCount: 75 },
				}),
			});
			const badge = container.querySelector('.entity-count-badge');
			expect(badge).not.toBeNull();
			expect(badge?.textContent?.trim()).toBe('75');
		});

		it('shows no dots when showing count badge', () => {
			const { container } = render(FlowEdge, {
				props: makeProps({
					animated: true,
					data: { config: {}, entityCount: 100 },
				}),
			});
			expect(container.querySelectorAll('circle')).toHaveLength(0);
			expect(container.querySelector('.entity-count-badge')).not.toBeNull();
		});

		it('hides count badge when entityCount <= 50', () => {
			const { container } = render(FlowEdge, {
				props: makeProps({
					animated: true,
					data: { config: {}, entityCount: 50 },
				}),
			});
			expect(container.querySelector('.entity-count-badge')).toBeNull();
		});
	});
});
