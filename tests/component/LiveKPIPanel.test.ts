// ============================================================================
// Component Tests: LiveKPIPanel (SIM-020 to SIM-023)
// ============================================================================
// The LiveKPIPanel shows real-time KPIs during simulation. Tests cover:
// metric display, sparklines, bottleneck indicator, node detail view,
// resource utilization bars, trend indicators, hide/show toggle.
// ============================================================================

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/svelte';

// ─── Store mocks ──────────────────────────────────────────────────

let currentMetricsStore: any;
let currentStepStore: any;
let currentTimeStore: any;
let nodeSnapshotsStore: any;
let resourceSnapshotsStore: any;
let timelineStore: any;
let progressStore: any;
let selectedNodeIdStore: any;

vi.mock('$stores/simulation', async () => {
	const { writable } = await import('svelte/store');

	currentMetricsStore = writable(null);
	currentStepStore = writable(0);
	currentTimeStore = writable(0);
	nodeSnapshotsStore = writable([]);
	resourceSnapshotsStore = writable([]);
	timelineStore = writable([]);
	progressStore = writable(0);

	return {
		currentMetrics: currentMetricsStore,
		currentStep: currentStepStore,
		currentTime: currentTimeStore,
		nodeSnapshots: nodeSnapshotsStore,
		resourceSnapshots: resourceSnapshotsStore,
		timeline: timelineStore,
		progress: progressStore,
	};
});

vi.mock('$stores/model', async () => {
	const { writable } = await import('svelte/store');
	selectedNodeIdStore = writable(null);
	return { selectedNodeId: selectedNodeIdStore };
});

// Stub Sparkline to avoid SVG rendering complexity
vi.mock('$lib/components/shared/Sparkline.svelte', () => ({
	default: {
		$$render: (_result: any, props: any) => {
			return `<div class="sparkline-stub" data-color="${props.color}"></div>`;
		},
	},
}));

import LiveKPIPanel from '$components/Simulation/LiveKPIPanel.svelte';

// ─── Test data ────────────────────────────────────────────────────

function makeMetrics(overrides: Partial<Record<string, number>> = {}): any {
	return {
		throughput: 1.25,
		entitiesInProcess: 12,
		entitiesCreated: 80,
		entitiesCompleted: 45,
		avgLeadTime: 36.2,
		avgCycleTime: 36.2,
		avgProcessingTime: 18.5,
		avgWaitTime: 14.3,
		flowEfficiency: 0.51,
		...overrides,
	};
}

describe('LiveKPIPanel', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		currentMetricsStore.set(null);
		currentStepStore.set(0);
		progressStore.set(0);
		nodeSnapshotsStore.set([]);
		resourceSnapshotsStore.set([]);
		timelineStore.set([]);
		selectedNodeIdStore.set(null);
	});

	// ─── Empty State ─────────────────────────────────────────────

	describe('empty state', () => {
		it('renders the panel with header "Live-KPIs"', () => {
			render(LiveKPIPanel);
			expect(screen.getByText('Live-KPIs')).toBeDefined();
		});

		it('shows empty message when no metrics', () => {
			render(LiveKPIPanel);
			expect(screen.getByText(/Simulation starten/)).toBeDefined();
		});

		it('has a close button', () => {
			const { container } = render(LiveKPIPanel);
			const closeBtn = container.querySelector('.kpi-header .btn-icon');
			expect(closeBtn).not.toBeNull();
			expect(closeBtn?.textContent?.trim()).toBe('✕');
		});
	});

	// ─── With Metrics (SIM-020) ──────────────────────────────────

	describe('with metrics (SIM-020)', () => {
		beforeEach(() => {
			currentMetricsStore.set(makeMetrics());
			currentStepStore.set(42);
			progressStore.set(25);
		});

		it('shows throughput value', () => {
			render(LiveKPIPanel);
			expect(screen.getByText('Durchsatz')).toBeDefined();
			expect(screen.getByText('1.25')).toBeDefined();
		});

		it('shows WIP count', () => {
			render(LiveKPIPanel);
			expect(screen.getByText('WIP')).toBeDefined();
			expect(screen.getByText('12')).toBeDefined();
		});

		it('shows average lead time', () => {
			render(LiveKPIPanel);
			expect(screen.getByText('Ø Durchlaufzeit')).toBeDefined();
			expect(screen.getByText('36.2')).toBeDefined();
		});

		it('shows flow efficiency as percentage', () => {
			render(LiveKPIPanel);
			expect(screen.getByText('Flow-Effizienz')).toBeDefined();
			expect(screen.getByText('51%')).toBeDefined();
		});

		it('shows created / completed counts', () => {
			render(LiveKPIPanel);
			expect(screen.getByText('Erstellt / Fertig')).toBeDefined();
			expect(screen.getByText('80 / 45')).toBeDefined();
		});

		it('shows average wait time', () => {
			render(LiveKPIPanel);
			expect(screen.getByText('Ø Wartezeit')).toBeDefined();
			expect(screen.getByText('14.3')).toBeDefined();
		});

		it('shows current step in header', () => {
			const { container } = render(LiveKPIPanel);
			const step = container.querySelector('.kpi-step');
			expect(step?.textContent).toBe('42');
		});

		it('shows progress percentage in header', () => {
			const { container } = render(LiveKPIPanel);
			const pct = container.querySelector('.kpi-progress');
			expect(pct?.textContent).toBe('25%');
		});
	});

	// ─── Trend Indicators (SIM-021) ──────────────────────────────

	describe('trend indicators (SIM-021)', () => {
		it('shows → (stable) when timeline is short', () => {
			currentMetricsStore.set(makeMetrics());
			timelineStore.set([{ metrics: { throughput: 1 } }]);

			const { container } = render(LiveKPIPanel);
			const trends = container.querySelectorAll('.kpi-trend');
			const trendTexts = Array.from(trends).map(t => t.textContent?.trim());
			expect(trendTexts).toContain('→');
		});

		it('shows ↑ when metric is increasing', () => {
			currentMetricsStore.set(makeMetrics());

			const tl = Array.from({ length: 10 }, (_, i) => ({
				metrics: { throughput: 0.5 + i * 0.1 },
			}));
			timelineStore.set(tl);

			const { container } = render(LiveKPIPanel);
			const throughputCard = container.querySelectorAll('.kpi-card')[0];
			const trend = throughputCard?.querySelector('.kpi-trend');
			expect(trend?.textContent?.trim()).toBe('↑');
		});

		it('shows ↓ when metric is decreasing', () => {
			currentMetricsStore.set(makeMetrics());

			const tl = Array.from({ length: 10 }, (_, i) => ({
				metrics: { throughput: 2.0 - i * 0.2 },
			}));
			timelineStore.set(tl);

			const { container } = render(LiveKPIPanel);
			const throughputCard = container.querySelectorAll('.kpi-card')[0];
			const trend = throughputCard?.querySelector('.kpi-trend');
			expect(trend?.textContent?.trim()).toBe('↓');
		});
	});

	// ─── Bottleneck Detection ────────────────────────────────────

	describe('bottleneck', () => {
		it('shows bottleneck section when atomic nodes present', () => {
			currentMetricsStore.set(makeMetrics());
			nodeSnapshotsStore.set([
				{
					id: 'n1', name: 'Dev', type: 'atomic',
					processorUtilization: 0.95, inputQueueLength: 15,
					entitiesInProcess: 5, outputQueueLength: 0,
					metrics: { avgWaitTime: 3, throughput: 0.8 },
				},
				{
					id: 'n2', name: 'Test', type: 'atomic',
					processorUtilization: 0.4, inputQueueLength: 2,
					entitiesInProcess: 2, outputQueueLength: 0,
					metrics: { avgWaitTime: 0.5, throughput: 1.2 },
				},
			]);

			render(LiveKPIPanel);
			expect(screen.getByText('⚠ Engpass')).toBeDefined();
			expect(screen.getByText('Dev')).toBeDefined();
			expect(screen.getByText('95%')).toBeDefined();
		});

		it('hides bottleneck section when no nodes', () => {
			currentMetricsStore.set(makeMetrics());
			nodeSnapshotsStore.set([]);

			const { container } = render(LiveKPIPanel);
			expect(container.textContent).not.toContain('Engpass');
		});
	});

	// ─── Selected Node Detail (SIM-022) ──────────────────────────

	describe('selected node detail (SIM-022)', () => {
		it('shows selected node details when a node is selected', () => {
			currentMetricsStore.set(makeMetrics());
			const nodeSnap = {
				id: 'n1', name: 'Entwicklung', type: 'atomic',
				processorUtilization: 0.72, inputQueueLength: 8,
				entitiesInProcess: 3, outputQueueLength: 1,
				metrics: { avgWaitTime: 2.1, throughput: 0.95 },
			};
			nodeSnapshotsStore.set([nodeSnap]);
			selectedNodeIdStore.set('n1');

			render(LiveKPIPanel);

			expect(screen.getByText(/Entwicklung/)).toBeDefined();
			expect(screen.getByText('72%')).toBeDefined(); // utilization
			expect(screen.getByText('8')).toBeDefined();   // inputQueueLength
		});

		it('hides node detail when no node selected', () => {
			currentMetricsStore.set(makeMetrics());
			selectedNodeIdStore.set(null);

			const { container } = render(LiveKPIPanel);
			expect(container.textContent).not.toContain('📍');
		});
	});

	// ─── Resource Utilization ────────────────────────────────────

	describe('resource utilization', () => {
		it('renders resource bars when resources present', () => {
			currentMetricsStore.set(makeMetrics());
			resourceSnapshotsStore.set([
				{ id: 'r1', name: 'Dev-Team', utilization: 0.75 },
				{ id: 'r2', name: 'QA-Team', utilization: 0.45 },
			]);

			const { container } = render(LiveKPIPanel);
			expect(screen.getByText('Ressourcen')).toBeDefined();
			expect(screen.getByText('Dev-Team')).toBeDefined();
			expect(screen.getByText('QA-Team')).toBeDefined();

			const bars = container.querySelectorAll('.util-bar');
			expect(bars).toHaveLength(2);
		});

		it('applies correct utilization classes', () => {
			currentMetricsStore.set(makeMetrics());
			resourceSnapshotsStore.set([
				{ id: 'r1', name: 'Low', utilization: 0.3 },
				{ id: 'r2', name: 'Mid', utilization: 0.7 },
				{ id: 'r3', name: 'High', utilization: 0.9 },
			]);

			const { container } = render(LiveKPIPanel);
			const bars = container.querySelectorAll('.util-bar');
			expect(bars[0]?.classList.contains('low')).toBe(true);
			expect(bars[1]?.classList.contains('mid')).toBe(true);
			expect(bars[2]?.classList.contains('high')).toBe(true);
		});

		it('hides resource section when no resources', () => {
			currentMetricsStore.set(makeMetrics());
			resourceSnapshotsStore.set([]);

			const { container } = render(LiveKPIPanel);
			expect(container.textContent).not.toContain('Ressourcen');
		});
	});

	// ─── Toggle Hide/Show ────────────────────────────────────────

	describe('toggle', () => {
		it('hides panel and shows toggle button on close', async () => {
			currentMetricsStore.set(makeMetrics());

			const { container } = render(LiveKPIPanel);
			const closeBtn = container.querySelector('.kpi-header .btn-icon')!;
			await fireEvent.click(closeBtn);

			expect(container.querySelector('.kpi-panel')).toBeNull();
			const toggle = container.querySelector('.kpi-toggle');
			expect(toggle).not.toBeNull();
			expect(toggle?.textContent?.trim()).toBe('📊');
		});

		it('re-shows panel when toggle clicked', async () => {
			currentMetricsStore.set(makeMetrics());

			const { container } = render(LiveKPIPanel);

			// Close
			await fireEvent.click(container.querySelector('.kpi-header .btn-icon')!);
			expect(container.querySelector('.kpi-panel')).toBeNull();

			// Re-open
			await fireEvent.click(container.querySelector('.kpi-toggle')!);
			expect(container.querySelector('.kpi-panel')).not.toBeNull();
		});
	});

	// ─── KPI Grid Structure ──────────────────────────────────────

	describe('KPI grid structure', () => {
		it('renders 6 KPI cards', () => {
			currentMetricsStore.set(makeMetrics());

			const { container } = render(LiveKPIPanel);
			const cards = container.querySelectorAll('.kpi-card');
			expect(cards).toHaveLength(6);
		});

		it('each metric card has a label', () => {
			currentMetricsStore.set(makeMetrics());

			const { container } = render(LiveKPIPanel);
			const labels = container.querySelectorAll('.kpi-label');
			const labelTexts = Array.from(labels).map(l => l.textContent);
			expect(labelTexts).toContain('Durchsatz');
			expect(labelTexts).toContain('WIP');
			expect(labelTexts).toContain('Ø Durchlaufzeit');
			expect(labelTexts).toContain('Flow-Effizienz');
			expect(labelTexts).toContain('Erstellt / Fertig');
			expect(labelTexts).toContain('Ø Wartezeit');
		});
	});
});
