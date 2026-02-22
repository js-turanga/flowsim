// ============================================================================
// Component Tests: WelcomeScreen (UX-030, UX-031, UX-032)
// ============================================================================
// Onboarding screen shown on first start.
// Requirements: 3-step guide, example models, quick-start template.
// ============================================================================

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/svelte';

let loadExampleFn: any;

vi.mock('$stores/model', () => {
	loadExampleFn = vi.fn();
	return {
		loadExample: loadExampleFn,
	};
});

import WelcomeScreen from '$components/shared/WelcomeScreen.svelte';

describe('WelcomeScreen (UX-030)', () => {
	let onDismiss: ReturnType<typeof vi.fn>;

	beforeEach(() => {
		onDismiss = vi.fn();
		loadExampleFn.mockReset();
		localStorage.clear();
	});

	// ─── Structure ────────────────────────────────────────────────

	it('renders the welcome card', () => {
		const { container } = render(WelcomeScreen, { props: { onDismiss } });
		expect(container.querySelector('.welcome-card')).not.toBeNull();
	});

	it('shows "Willkommen bei SYNAMO" title', () => {
		render(WelcomeScreen, { props: { onDismiss } });
		expect(screen.getByText('Willkommen bei SYNAMO')).toBeDefined();
	});

	it('shows subtitle', () => {
		render(WelcomeScreen, { props: { onDismiss } });
		expect(screen.getByText('Prozess-Modellierung & Simulation')).toBeDefined();
	});

	it('has a backdrop overlay', () => {
		const { container } = render(WelcomeScreen, { props: { onDismiss } });
		expect(container.querySelector('.welcome-backdrop')).not.toBeNull();
	});

	// ─── 3-Step Guide (UX-030) ────────────────────────────────────

	it('shows "Schnellstart in 3 Schritten" heading', () => {
		render(WelcomeScreen, { props: { onDismiss } });
		expect(screen.getByText('Schnellstart in 3 Schritten')).toBeDefined();
	});

	it('shows step 1: Modellieren', () => {
		render(WelcomeScreen, { props: { onDismiss } });
		expect(screen.getByText('Modellieren')).toBeDefined();
		expect(screen.getByText(/Drag & Drop/)).toBeDefined();
	});

	it('shows step 2: Konfigurieren', () => {
		render(WelcomeScreen, { props: { onDismiss } });
		expect(screen.getByText('Konfigurieren')).toBeDefined();
		expect(screen.getByText(/Prozesszeiten/)).toBeDefined();
	});

	it('shows step 3: Simulieren', () => {
		render(WelcomeScreen, { props: { onDismiss } });
		expect(screen.getByText('Simulieren')).toBeDefined();
		expect(screen.getByText(/Engpässe/)).toBeDefined();
	});

	it('shows step numbers 1, 2, 3', () => {
		const { container } = render(WelcomeScreen, { props: { onDismiss } });
		const numbers = container.querySelectorAll('.step-number');
		expect(numbers).toHaveLength(3);
		expect(numbers[0]?.textContent).toBe('1');
		expect(numbers[1]?.textContent).toBe('2');
		expect(numbers[2]?.textContent).toBe('3');
	});

	// ─── Example Models (UX-031) ─────────────────────────────────

	it('shows "Beispiel-Modelle" heading', () => {
		render(WelcomeScreen, { props: { onDismiss } });
		expect(screen.getByText('Beispiel-Modelle')).toBeDefined();
	});

	it('shows 3 example model cards (UX-031)', () => {
		const { container } = render(WelcomeScreen, { props: { onDismiss } });
		const cards = container.querySelectorAll('.example-card');
		expect(cards).toHaveLength(3);
	});

	it('shows "Einfache Produktionslinie" example', () => {
		render(WelcomeScreen, { props: { onDismiss } });
		expect(screen.getByText('Einfache Produktionslinie')).toBeDefined();
		expect(screen.getByText(/5 lineare Prozessschritte/)).toBeDefined();
	});

	it('shows "Produktion mit Qualitätsschleife" example', () => {
		render(WelcomeScreen, { props: { onDismiss } });
		expect(screen.getByText('Produktion mit Qualitätsschleife')).toBeDefined();
		expect(screen.getByText(/Nacharbeit-Rework/)).toBeDefined();
	});

	it('shows "Komplexer Value Stream" example', () => {
		render(WelcomeScreen, { props: { onDismiss } });
		expect(screen.getByText('Komplexer Value Stream')).toBeDefined();
		expect(screen.getByText(/Parallele Pfade/)).toBeDefined();
	});

	it('shows tags on example cards', () => {
		const { container } = render(WelcomeScreen, { props: { onDismiss } });
		const tags = container.querySelectorAll('.tag');
		expect(tags.length).toBeGreaterThanOrEqual(4); // Linear, 5 Stages, Rework, etc.
	});

	it('loads example model when card is clicked (UX-032)', async () => {
		const { container } = render(WelcomeScreen, { props: { onDismiss } });
		const cards = container.querySelectorAll('.example-card');
		await fireEvent.click(cards[0]!); // Click first example

		expect(loadExampleFn).toHaveBeenCalledWith('simple-production');
		expect(onDismiss).toHaveBeenCalled();
	});

	it('loads quality-rework example on second card click', async () => {
		const { container } = render(WelcomeScreen, { props: { onDismiss } });
		const cards = container.querySelectorAll('.example-card');
		await fireEvent.click(cards[1]!);

		expect(loadExampleFn).toHaveBeenCalledWith('quality-rework');
	});

	it('loads complex-value-stream example on third card click', async () => {
		const { container } = render(WelcomeScreen, { props: { onDismiss } });
		const cards = container.querySelectorAll('.example-card');
		await fireEvent.click(cards[2]!);

		expect(loadExampleFn).toHaveBeenCalledWith('complex-value-stream');
	});

	// ─── Actions ──────────────────────────────────────────────────

	it('shows "Leeres Modell starten" button', () => {
		render(WelcomeScreen, { props: { onDismiss } });
		expect(screen.getByText('Leeres Modell starten')).toBeDefined();
	});

	it('calls onDismiss when "Leeres Modell starten" is clicked', async () => {
		render(WelcomeScreen, { props: { onDismiss } });
		await fireEvent.click(screen.getByText('Leeres Modell starten'));
		expect(onDismiss).toHaveBeenCalled();
	});

	it('shows "Überspringen" button', () => {
		render(WelcomeScreen, { props: { onDismiss } });
		expect(screen.getByText('Überspringen')).toBeDefined();
	});

	it('calls onDismiss when "Überspringen" is clicked', async () => {
		render(WelcomeScreen, { props: { onDismiss } });
		await fireEvent.click(screen.getByText('Überspringen'));
		expect(onDismiss).toHaveBeenCalled();
	});

	// ─── Dismiss Persistence ──────────────────────────────────────

	it('shows "Nicht mehr anzeigen" checkbox', () => {
		render(WelcomeScreen, { props: { onDismiss } });
		expect(screen.getByText('Nicht mehr anzeigen')).toBeDefined();
	});

	it('persists dismiss preference to localStorage', async () => {
		const { container } = render(WelcomeScreen, { props: { onDismiss } });
		const checkbox = container.querySelector('input[type="checkbox"]')!;
		await fireEvent.change(checkbox, { target: { checked: true } });

		expect(localStorage.getItem('synamo:welcome-dismissed')).toBe('true');
	});
});
