// ============================================================================
// Component Tests: AnalyticsSummary, RunHistoryPanel (ANA-001/002, SIM-030)
// ============================================================================
// Batch 5: Analytics dashboard summary cards with flow efficiency grading,
// and run history panel with scenario comparison mode.
// ============================================================================

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/svelte';

// ─── Mock utilities ───────────────────────────────────────────────────

vi.mock('$utils/format', () => ({
	formatSeconds: (s: number) => `${(s / 3600).toFixed(1)}h`,
	formatDate: (ts: number, _full?: boolean) => new Date(ts).toISOString().slice(0, 10),
	efficiencyGrade: (eff: number) => {
		if (eff >= 80) return { label: 'Excellent', color: '#10b981' };
		if (eff >= 40) return { label: 'Good', color: '#f59e0b' };
		if (eff >= 20) return { label: 'Poor', color: '#ef4444' };
		return { label: 'Critical', color: '#991b1b' };
	},
}));

// ═══════════════════════════════════════════════════════════════════════
// 1. AnalyticsSummary
// ═══════════════════════════════════════════════════════════════════════

import AnalyticsSummary from '$components/Analytics/AnalyticsSummary.svelte';

function makeMetrics(overrides: Record<string, any> = {}) {
	return {
		entitiesCreated: 100,
		entitiesCompleted: 85,
		entitiesInProcess: 5,
		avgLeadTime: 36000,     // 10h
		avgCycleTime: 36000,
		avgProcessingTime: 25200, // 7h
		avgWaitTime: 10800,      // 3h
		flowEfficiency: 0.70,
		throughput: 1.25,
		...overrides,
	};
}

describe('AnalyticsSummary', () => {
	it('shows empty message when no metrics', () => {
		render(AnalyticsSummary, { props: { metrics: null } });
		expect(screen.getByText(/Wählen Sie einen Simulations-Run/)).toBeDefined();
	});

	it('renders 5 metric cards when metrics provided', () => {
		const { container } = render(AnalyticsSummary, {
			props: { metrics: makeMetrics() },
		});
		const cards = container.querySelectorAll('.card');
		expect(cards).toHaveLength(5);
	});

	it('shows run name when provided', () => {
		render(AnalyticsSummary, {
			props: { metrics: makeMetrics(), runName: 'Sprint 12' },
		});
		expect(screen.getByText('Sprint 12')).toBeDefined();
	});

	// Card: Completed / Throughput
	it('shows entities completed count', () => {
		render(AnalyticsSummary, { props: { metrics: makeMetrics() } });
		expect(screen.getByText('85')).toBeDefined();
		expect(screen.getByText('Abgeschlossen')).toBeDefined();
	});

	it('shows throughput per interval', () => {
		render(AnalyticsSummary, { props: { metrics: makeMetrics() } });
		expect(screen.getByText('1.25')).toBeDefined();
		expect(screen.getByText('/Intervall')).toBeDefined();
	});

	// Card: Lead Time
	it('shows average lead time formatted', () => {
		render(AnalyticsSummary, { props: { metrics: makeMetrics() } });
		expect(screen.getByText('10.0h')).toBeDefined();
		expect(screen.getByText('Ø Lead Time')).toBeDefined();
	});

	// Card: Wait Time
	it('shows average wait time formatted', () => {
		render(AnalyticsSummary, { props: { metrics: makeMetrics() } });
		expect(screen.getByText('3.0h')).toBeDefined();
		expect(screen.getByText('Ø Wartezeit')).toBeDefined();
	});

	it('shows processing time as sub-value', () => {
		render(AnalyticsSummary, { props: { metrics: makeMetrics() } });
		expect(screen.getByText(/Verarbeitung: 7.0h/)).toBeDefined();
	});

	// Card: Flow Efficiency
	it('shows flow efficiency as percentage', () => {
		render(AnalyticsSummary, { props: { metrics: makeMetrics() } });
		expect(screen.getByText('70.0%')).toBeDefined();
		expect(screen.getByText('Flow Efficiency')).toBeDefined();
	});

	it('shows efficiency grade label', () => {
		render(AnalyticsSummary, { props: { metrics: makeMetrics() } });
		expect(screen.getByText('Good')).toBeDefined();
	});

	it('shows Excellent grade for high efficiency', () => {
		render(AnalyticsSummary, {
			props: { metrics: makeMetrics({ flowEfficiency: 0.92 }) },
		});
		expect(screen.getByText('Excellent')).toBeDefined();
	});

	it('shows Poor grade for low efficiency', () => {
		render(AnalyticsSummary, {
			props: { metrics: makeMetrics({ flowEfficiency: 0.25 }) },
		});
		expect(screen.getByText('Poor')).toBeDefined();
	});

	it('shows Critical grade for very low efficiency', () => {
		render(AnalyticsSummary, {
			props: { metrics: makeMetrics({ flowEfficiency: 0.10 }) },
		});
		expect(screen.getByText('Critical')).toBeDefined();
	});

	it('renders efficiency ring SVG', () => {
		const { container } = render(AnalyticsSummary, {
			props: { metrics: makeMetrics() },
		});
		expect(container.querySelector('.eff-ring')).not.toBeNull();
	});

	// Card: WIP
	it('shows WIP count and entities created', () => {
		render(AnalyticsSummary, { props: { metrics: makeMetrics() } });
		expect(screen.getByText('5')).toBeDefined();
		expect(screen.getByText('WIP aktuell')).toBeDefined();
		expect(screen.getByText(/Erzeugt: 100/)).toBeDefined();
	});

	// Card icons
	it('shows card icons', () => {
		render(AnalyticsSummary, { props: { metrics: makeMetrics() } });
		expect(screen.getByText('📦')).toBeDefined();
		expect(screen.getByText('⏱')).toBeDefined();
		expect(screen.getByText('⏳')).toBeDefined();
		expect(screen.getByText('🎯')).toBeDefined();
		expect(screen.getByText('🔄')).toBeDefined();
	});
});

// ═══════════════════════════════════════════════════════════════════════
// 2. RunHistoryPanel (ANA-002, SIM-030–034)
// ═══════════════════════════════════════════════════════════════════════

vi.mock('$lib/components/shared/Sparkline.svelte', () => ({
	default: { render: () => ({}) },
}));

let scenarioStoreData: any;

vi.mock('$stores/simulation', async () => {
	const { writable } = await import('svelte/store');
	scenarioStoreData = writable([]);
	return {
		scenarioStore: scenarioStoreData,
		simulationState: writable('idle'),
		finalMetrics: writable(null),
		currentMetrics: writable(null),
		currentStep: writable(0),
		currentTime: writable(0),
		nodeSnapshots: writable([]),
		resourceSnapshots: writable([]),
		timeline: writable([]),
		progress: writable(0),
	};
});

import RunHistoryPanel from '$components/Analytics/RunHistoryPanel.svelte';

function makeRun(id: string, name: string, overrides: Record<string, any> = {}) {
	return {
		id,
		name,
		description: overrides.description ?? '',
		timestamp: overrides.timestamp ?? Date.now(),
		metrics: {
			entitiesCompleted: 50,
			throughput: 1.0,
			avgLeadTime: 7200,
			flowEfficiency: 0.65,
			...overrides.metrics,
		},
		...overrides,
	};
}

describe('RunHistoryPanel', () => {
	const onSelectRun = vi.fn();
	const onCompare = vi.fn();

	beforeEach(() => {
		vi.clearAllMocks();
		scenarioStoreData.set([]);
	});

	// ── Empty State ──────────────────────────────────────────────

	describe('empty state', () => {
		it('shows empty message with icon', () => {
			render(RunHistoryPanel);
			expect(screen.getByText('📊')).toBeDefined();
			expect(screen.getByText(/Noch keine Simulation/)).toBeDefined();
		});

		it('shows hint to run simulation', () => {
			render(RunHistoryPanel);
			expect(screen.getByText(/Wechseln Sie in den Simulation-Modus/)).toBeDefined();
		});

		it('hides compare button when empty', () => {
			render(RunHistoryPanel);
			expect(screen.queryByText('⚖ Vergleichen')).toBeNull();
		});
	});

	// ── Single Run ───────────────────────────────────────────────

	describe('single run', () => {
		beforeEach(() => {
			scenarioStoreData.set([makeRun('r1', 'Sprint 1')]);
		});

		it('shows run name', () => {
			render(RunHistoryPanel);
			expect(screen.getByText('Sprint 1')).toBeDefined();
		});

		it('shows run metrics', () => {
			render(RunHistoryPanel);
			expect(screen.getByText('50')).toBeDefined(); // completed
			expect(screen.getByText('1.0')).toBeDefined(); // throughput
			expect(screen.getByText('65%')).toBeDefined(); // efficiency
		});

		it('shows metric labels', () => {
			render(RunHistoryPanel);
			expect(screen.getByText('Abgeschlossen')).toBeDefined();
			expect(screen.getByText('Throughput/h')).toBeDefined();
			expect(screen.getByText('Flow Eff.')).toBeDefined();
		});

		it('calls onSelectRun when card clicked', async () => {
			render(RunHistoryPanel, { props: { onSelectRun } });
			await fireEvent.click(screen.getByText('Sprint 1'));
			expect(onSelectRun).toHaveBeenCalledTimes(1);
		});

		it('hides compare button with only 1 run', () => {
			render(RunHistoryPanel);
			expect(screen.queryByText('⚖ Vergleichen')).toBeNull();
		});
	});

	// ── Multiple Runs ────────────────────────────────────────────

	describe('multiple runs', () => {
		beforeEach(() => {
			scenarioStoreData.set([
				makeRun('r1', 'Baseline'),
				makeRun('r2', '+1 Dev', { description: 'Added one developer' }),
				makeRun('r3', 'WIP 3'),
			]);
		});

		it('shows all runs', () => {
			render(RunHistoryPanel);
			expect(screen.getByText('Baseline')).toBeDefined();
			expect(screen.getByText('+1 Dev')).toBeDefined();
			expect(screen.getByText('WIP 3')).toBeDefined();
		});

		it('shows run description when present', () => {
			render(RunHistoryPanel);
			expect(screen.getByText('Added one developer')).toBeDefined();
		});

		it('shows compare button with 2+ runs', () => {
			render(RunHistoryPanel);
			expect(screen.getByText('⚖ Vergleichen')).toBeDefined();
		});

		it('highlights selected run', () => {
			const { container } = render(RunHistoryPanel, {
				props: { selectedRunIds: ['r2'] },
			});
			const cards = container.querySelectorAll('.run-card');
			expect(cards[1]?.classList.contains('selected')).toBe(true);
		});
	});

	// ── Compare Mode (SIM-030) ───────────────────────────────────

	describe('compare mode (SIM-030)', () => {
		beforeEach(() => {
			scenarioStoreData.set([
				makeRun('r1', 'Baseline'),
				makeRun('r2', '+1 Dev'),
				makeRun('r3', 'WIP 3'),
			]);
		});

		it('enters compare mode on button click', async () => {
			render(RunHistoryPanel, { props: { onCompare } });
			await fireEvent.click(screen.getByText('⚖ Vergleichen'));
			expect(screen.getByText('✕ Abbrechen')).toBeDefined();
		});

		it('shows compare checkboxes in compare mode', async () => {
			const { container } = render(RunHistoryPanel, { props: { onCompare } });
			await fireEvent.click(screen.getByText('⚖ Vergleichen'));

			const checks = container.querySelectorAll('.compare-check');
			expect(checks).toHaveLength(3);
		});

		it('shows compare bar when 2+ selected', async () => {
			const { container } = render(RunHistoryPanel, { props: { onCompare } });
			await fireEvent.click(screen.getByText('⚖ Vergleichen'));

			// Select 2 runs
			const cards = container.querySelectorAll('.run-card');
			await fireEvent.click(cards[0]);
			await fireEvent.click(cards[1]);

			await vi.waitFor(() => {
				expect(screen.getByText('2 ausgewählt')).toBeDefined();
				expect(screen.getByText('Vergleich starten →')).toBeDefined();
			});
		});

		it('calls onCompare with selected IDs', async () => {
			const { container } = render(RunHistoryPanel, { props: { onCompare } });
			await fireEvent.click(screen.getByText('⚖ Vergleichen'));

			const cards = container.querySelectorAll('.run-card');
			await fireEvent.click(cards[0]); // r1
			await fireEvent.click(cards[1]); // r2

			await vi.waitFor(async () => {
				const startBtn = screen.getByText('Vergleich starten →');
				await fireEvent.click(startBtn);
				expect(onCompare).toHaveBeenCalledWith(['r1', 'r2']);
			});
		});

		it('exits compare mode on cancel', async () => {
			render(RunHistoryPanel, { props: { onCompare } });
			await fireEvent.click(screen.getByText('⚖ Vergleichen'));
			await fireEvent.click(screen.getByText('✕ Abbrechen'));
			expect(screen.getByText('⚖ Vergleichen')).toBeDefined();
		});
	});

	// ── Efficiency Color ─────────────────────────────────────────

	describe('efficiency color coding', () => {
		it('applies green color for high efficiency', async () => {
			scenarioStoreData.set([
				makeRun('r1', 'High Eff', { metrics: { flowEfficiency: 0.90 } }),
			]);

			const { container } = render(RunHistoryPanel);

			await vi.waitFor(() => {
				const effValue = container.querySelector('.rm-value[style]');
				expect(effValue?.getAttribute('style')).toContain('--emerald');
			});
		});
	});
});
