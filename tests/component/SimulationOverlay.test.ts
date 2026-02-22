// ============================================================================
// Component Tests: SimulationOverlay (SIM-001 to SIM-007)
// ============================================================================
// The SimulationOverlay is the main simulation control panel, rendered at
// the bottom of the canvas. Tests cover: state badges, transport buttons,
// speed selector, seek slider, time display, scenario save dialog.
// ============================================================================

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/svelte';

// ─── Store mocks ──────────────────────────────────────────────────

let simStateStore: any;
let speedStoreVal: any;
let currentStepStore: any;
let currentTimeStore: any;
let progressStore: any;
let timelineStore: any;
let editorModeStore: any;
let showSidebarStore: any;
let showPropertiesStore: any;
let sidebarWidthStore: any;
let propertiesWidthStore: any;
let modelStore: any;
let scenarioStoreObj: any;
let simResultsStore: any;

vi.mock('$stores/simulation', async () => {
	const { writable } = await import('svelte/store');

	simStateStore = writable('idle');
	speedStoreVal = writable(1);
	currentStepStore = writable(0);
	currentTimeStore = writable(0);
	progressStore = writable(0);
	timelineStore = writable([]);
	simResultsStore = writable(null);
	scenarioStoreObj = {
		save: vi.fn(),
	};

	return {
		simulationState: simStateStore,
		appendSnapshot: vi.fn(),
		setFinalMetrics: vi.fn(),
		setSimulationError: vi.fn(),
		resetSimulation: vi.fn(),
		speed: speedStoreVal,
		setSpeed: vi.fn((s: number) => speedStoreVal.set(s)),
		currentStep: currentStepStore,
		currentTime: currentTimeStore,
		progress: progressStore,
		seekToStep: vi.fn(),
		timeline: timelineStore,
		scenarioStore: scenarioStoreObj,
		simulationResults: simResultsStore,
	};
});

vi.mock('$stores/ui', async () => {
	const { writable } = await import('svelte/store');

	editorModeStore = writable('modeling');
	showSidebarStore = writable(false);
	showPropertiesStore = writable(false);
	sidebarWidthStore = writable(260);
	propertiesWidthStore = writable(320);

	return {
		editorMode: editorModeStore,
		showSidebar: showSidebarStore,
		showProperties: showPropertiesStore,
		sidebarWidth: sidebarWidthStore,
		propertiesWidth: propertiesWidthStore,
	};
});

vi.mock('$stores/model', async () => {
	const { writable } = await import('svelte/store');

	modelStore = writable({
		id: 'test-model',
		name: 'Test Model',
		description: '',
		nodes: [],
		flows: [],
		resources: [],
		entities: [],
		simulation: { interval: '1h', steps: '7d', warmup: '1d' },
	});

	return { model: modelStore };
});

vi.mock('$lib/services/simulation-runner', () => ({
	SimulationRunner: vi.fn(),
	validateModel: vi.fn(() => []),
}));

vi.mock('$lib/services/ws-simulation-client', () => ({
	WebSocketSimClient: vi.fn(),
	isWebSocketAvailable: vi.fn().mockResolvedValue(false),
}));

vi.mock('$lib/persistence/model-store', () => ({
	saveSimulationRunToServer: vi.fn().mockResolvedValue(undefined),
}));

import SimulationOverlay from '$components/Simulation/SimulationOverlay.svelte';

// ─── Suppress LiveKPIPanel rendering in tests ─────────────────────
vi.mock('./LiveKPIPanel.svelte', () => ({
	default: { $$render: () => '' },
}));

describe('SimulationOverlay', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		simStateStore.set('idle');
		editorModeStore.set('modeling');
		speedStoreVal.set(1);
		currentStepStore.set(0);
		progressStore.set(0);
		timelineStore.set([]);
	});

	// ─── Visibility ──────────────────────────────────────────────

	describe('visibility', () => {
		it('does not render when idle and in modeling mode', () => {
			const { container } = render(SimulationOverlay);
			expect(container.querySelector('.sim-overlay')).toBeNull();
		});

		it('renders when in simulation mode', async () => {
			editorModeStore.set('simulation');

			const { container } = render(SimulationOverlay);

			await vi.waitFor(() => {
				expect(container.querySelector('.sim-overlay')).not.toBeNull();
			});
		});

		it('renders when simulation is not idle', async () => {
			simStateStore.set('running');

			const { container } = render(SimulationOverlay);

			await vi.waitFor(() => {
				expect(container.querySelector('.sim-overlay')).not.toBeNull();
			});
		});
	});

	// ─── State Badges (SIM-001) ──────────────────────────────────

	describe('state badges', () => {
		it('shows "Bereit" when idle', async () => {
			editorModeStore.set('simulation');
			simStateStore.set('idle');

			render(SimulationOverlay);

			await vi.waitFor(() => {
				expect(screen.getByText('Bereit')).toBeDefined();
			});
		});

		it('shows "▶ Läuft" when running', async () => {
			simStateStore.set('running');

			render(SimulationOverlay);

			await vi.waitFor(() => {
				expect(screen.getByText('▶ Läuft')).toBeDefined();
			});
		});

		it('shows "⏸ Pausiert" when paused', async () => {
			simStateStore.set('paused');

			render(SimulationOverlay);

			await vi.waitFor(() => {
				expect(screen.getByText('⏸ Pausiert')).toBeDefined();
			});
		});

		it('shows "✓ Fertig" when completed', async () => {
			simStateStore.set('completed');

			render(SimulationOverlay);

			await vi.waitFor(() => {
				expect(screen.getByText('✓ Fertig')).toBeDefined();
			});
		});

		it('shows "✕ Fehler" when error', async () => {
			simStateStore.set('error');

			render(SimulationOverlay);

			await vi.waitFor(() => {
				expect(screen.getByText('✕ Fehler')).toBeDefined();
			});
		});
	});

	// ─── Buttons (SIM-001, SIM-003) ─────────────────────────────

	describe('buttons', () => {
		it('shows Start button when idle', async () => {
			editorModeStore.set('simulation');
			simStateStore.set('idle');

			render(SimulationOverlay);

			await vi.waitFor(() => {
				expect(screen.getByText('▶ Starten')).toBeDefined();
			});
		});

		it('shows Pause button when running', async () => {
			simStateStore.set('running');

			render(SimulationOverlay);

			await vi.waitFor(() => {
				expect(screen.getByText('⏸ Pause')).toBeDefined();
			});
		});

		it('shows Resume button when paused', async () => {
			simStateStore.set('paused');

			render(SimulationOverlay);

			await vi.waitFor(() => {
				expect(screen.getByText('▶ Weiter')).toBeDefined();
			});
		});

		it('shows Step button when idle (SIM-003)', async () => {
			editorModeStore.set('simulation');
			simStateStore.set('idle');

			render(SimulationOverlay);

			await vi.waitFor(() => {
				expect(screen.getByText('⏭ Schritt')).toBeDefined();
			});
		});

		it('shows Step button when paused (SIM-003)', async () => {
			simStateStore.set('paused');

			render(SimulationOverlay);

			await vi.waitFor(() => {
				expect(screen.getByText('⏭ Schritt')).toBeDefined();
			});
		});

		it('shows Stop button when not idle', async () => {
			simStateStore.set('running');

			render(SimulationOverlay);

			await vi.waitFor(() => {
				expect(screen.getByText('⏹ Stop')).toBeDefined();
			});
		});

		it('shows Start button when completed (restart)', async () => {
			simStateStore.set('completed');

			render(SimulationOverlay);

			await vi.waitFor(() => {
				expect(screen.getByText('▶ Starten')).toBeDefined();
			});
		});
	});

	// ─── Speed Buttons (SIM-002) ─────────────────────────────────

	describe('speed buttons (SIM-002)', () => {
		it('renders all 7 speed options', async () => {
			editorModeStore.set('simulation');

			const { container } = render(SimulationOverlay);

			await vi.waitFor(() => {
				const buttons = container.querySelectorAll('.speed-buttons .btn');
				expect(buttons).toHaveLength(7);

				const labels = Array.from(buttons).map(b => b.textContent?.trim());
				expect(labels).toEqual(['0.5x', '1x', '2x', '5x', '10x', '50x', '100x']);
			});
		});

		it('highlights active speed', async () => {
			editorModeStore.set('simulation');
			speedStoreVal.set(5);

			const { container } = render(SimulationOverlay);

			await vi.waitFor(() => {
				const active = container.querySelector('.speed-buttons .btn.active');
				expect(active?.textContent?.trim()).toBe('5x');
			});
		});
	});

	// ─── Time Unit Selector (SIM-007) ────────────────────────────

	describe('time unit selector (SIM-007)', () => {
		it('renders time unit dropdown with options', async () => {
			editorModeStore.set('simulation');

			const { container } = render(SimulationOverlay);

			await vi.waitFor(() => {
				const select = container.querySelector('.time-unit-select');
				expect(select).not.toBeNull();

				const options = select?.querySelectorAll('option');
				expect(options).toHaveLength(6);

				const labels = Array.from(options!).map(o => o.textContent);
				expect(labels).toContain('Auto');
				expect(labels).toContain('Ticks');
				expect(labels).toContain('Min');
				expect(labels).toContain('Std');
				expect(labels).toContain('Tage');
				expect(labels).toContain('Wo.');
			});
		});
	});

	// ─── Seek Slider (SIM-005) ───────────────────────────────────

	describe('seek slider (SIM-005)', () => {
		it('shows seek slider when completed with timeline', async () => {
			simStateStore.set('completed');
			timelineStore.set(new Array(100).fill(null));
			currentStepStore.set(50);

			const { container } = render(SimulationOverlay);

			await vi.waitFor(() => {
				const slider = container.querySelector('.seek-slider');
				expect(slider).not.toBeNull();
			});
		});

		it('hides seek slider when running', async () => {
			simStateStore.set('running');
			timelineStore.set(new Array(50).fill(null));

			const { container } = render(SimulationOverlay);

			await vi.waitFor(() => {
				expect(container.querySelector('.sim-overlay')).not.toBeNull();
			});

			expect(container.querySelector('.seek-slider')).toBeNull();
		});

		it('shows progress bar when running', async () => {
			simStateStore.set('running');
			currentStepStore.set(25);
			progressStore.set(50);

			const { container } = render(SimulationOverlay);

			await vi.waitFor(() => {
				const fill = container.querySelector('.progress-bar-fill');
				expect(fill).not.toBeNull();
				expect(fill?.style.width).toBe('50%');
			});
		});
	});

	// ─── Scenario Save (SIM-030) ─────────────────────────────────

	describe('scenario save (SIM-030)', () => {
		it('shows scenario save button when completed', async () => {
			simStateStore.set('completed');

			render(SimulationOverlay);

			await vi.waitFor(() => {
				expect(screen.getByText('💾 Szenario')).toBeDefined();
			});
		});

		it('hides scenario save button when not completed', async () => {
			simStateStore.set('running');

			const { container } = render(SimulationOverlay);

			await vi.waitFor(() => {
				expect(container.querySelector('.sim-overlay')).not.toBeNull();
			});

			expect(container.textContent).not.toContain('Szenario');
		});
	});
});
