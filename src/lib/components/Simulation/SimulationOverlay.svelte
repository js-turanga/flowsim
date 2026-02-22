<script lang="ts">
	import { model } from '$stores/model';
	import {
		simulationState,
		appendSnapshot,
		setFinalMetrics,
		setSimulationError,
		resetSimulation,
		speed as speedStore,
		setSpeed,
		currentStep,
		currentTime,
		progress,
		seekToStep,
		timeline,
		scenarioStore,
		simulationResults,
	} from '$stores/simulation';
	import { editorMode, showSidebar, showProperties, sidebarWidth, propertiesWidth } from '$stores/ui';
	import { SimulationRunner, validateModel } from '$lib/services/simulation-runner';
	import { WebSocketSimClient, isWebSocketAvailable, type SimEvent } from '$lib/services/ws-simulation-client';
	import { saveSimulationRunToServer } from '$lib/persistence/model-store';

	// Responsive offsets for panels
	let leftOffset = $derived($showSidebar ? $sidebarWidth + 8 : 16);
	let rightOffset = $derived($showProperties ? $propertiesWidth + 8 : 16);
	import LiveKPIPanel from './LiveKPIPanel.svelte';
	import type { ProcessFlowModel, SimulationMetrics } from '$lib/types';

	// Transport: either WebSocket or direct
	let runner: SimulationRunner | null = null;
	let wsClient: WebSocketSimClient | null = null;
	let transportMode = $state<'direct' | 'websocket' | 'none'>('none');

	const speeds = [0.5, 1, 2, 5, 10, 50, 100];

	/** Unified event handler for both transports */
	function handleSimEvent(event: SimEvent | Parameters<ConstructorParameters<typeof SimulationRunner>[0]>[0]) {
		switch (event.type) {
			case 'snapshot':
				if (event.snapshot) appendSnapshot(event.snapshot);
				break;
			case 'complete':
				if (event.metrics) setFinalMetrics(event.metrics as SimulationMetrics);
				$simulationState = 'completed';
				autoSaveRun(event.metrics as Record<string, unknown>);
				break;
			case 'error':
				setSimulationError(event.error ?? 'Unbekannter Fehler');
				break;
			case 'state-change':
				if (event.state === 'running') $simulationState = 'running';
				if (event.state === 'paused') $simulationState = 'paused';
				if (event.state === 'completed') $simulationState = 'completed';
				if (event.state === 'error') $simulationState = 'error';
				break;
		}
	}

	async function handleStart() {
		const currentModel = $model as unknown as ProcessFlowModel;
		if (!currentModel) return;

		// Validate first
		const errors = validateModel(currentModel).filter(m => m.level === 'error');
		if (errors.length > 0) {
			setSimulationError(`${errors.length} Fehler: ${errors[0].message}`);
			return;
		}

		resetSimulation();
		$simulationState = 'running';
		$editorMode = 'simulation';

		// Try WebSocket first, fall back to direct
		const wsAvailable = await isWebSocketAvailable();

		if (wsAvailable) {
			transportMode = 'websocket';
			wsClient = new WebSocketSimClient(handleSimEvent);
			const connected = await wsClient.connect();
			if (connected) {
				wsClient.start(currentModel);
				return;
			}
			// Connection failed, fall back
			wsClient = null;
		}

		// Direct execution (main thread)
		transportMode = 'direct';
		runner = new SimulationRunner(handleSimEvent);
		runner.start(currentModel);
	}

	function handlePause() {
		if (transportMode === 'websocket') wsClient?.pause();
		else runner?.pause();
	}

	function handleResume() {
		if (transportMode === 'websocket') wsClient?.resume();
		else runner?.resume();
	}

	function handleStop() {
		if (transportMode === 'websocket') {
			wsClient?.stop();
			wsClient?.disconnect();
			wsClient = null;
		} else {
			runner?.stop();
			runner?.destroy();
			runner = null;
		}
		transportMode = 'none';
		resetSimulation();
		$editorMode = 'modeling';
	}

	async function handleStepForward() {
		const currentModel = $model as unknown as ProcessFlowModel;
		if (!currentModel) return;

		if (transportMode === 'websocket' && wsClient?.connected) {
			wsClient.step();
			return;
		}

		if (!runner) {
			// First step: create runner and step once
			const errors = validateModel(currentModel).filter(m => m.level === 'error');
			if (errors.length > 0) {
				setSimulationError(`${errors.length} Fehler: ${errors[0].message}`);
				return;
			}

			resetSimulation();
			$editorMode = 'simulation';
			transportMode = 'direct';

			runner = new SimulationRunner(handleSimEvent);
		}

		$simulationState = 'paused';
		runner.stepOnce(currentModel);
	}

	function handleSpeedChange(newSpeed: number) {
		setSpeed(newSpeed);
		if (transportMode === 'websocket') wsClient?.setSpeed(newSpeed);
		else runner?.setSpeed(newSpeed);
	}

	function handleSeek(e: Event) {
		const target = e.currentTarget as HTMLInputElement;
		const step = parseInt(target.value);
		if (transportMode === 'websocket') wsClient?.seek(step);
		else seekToStep(step);
	}

	// ─── Time display unit (SIM-007) ───────────────────────────────
	type TimeUnit = 'intervals' | 'minutes' | 'hours' | 'days' | 'weeks' | 'auto';
	let timeUnit = $state<TimeUnit>('auto');

	function formatTime(intervals: number): string {
		const unit = timeUnit === 'auto' ? guessUnit(intervals) : timeUnit;
		switch (unit) {
			case 'minutes': return `${intervals * 60} Min`;
			case 'hours': return `${intervals} Std`;
			case 'days': return `${(intervals / 24).toFixed(1)} Tage`;
			case 'weeks': return `${(intervals / 168).toFixed(1)} Wo.`;
			default: return `${intervals} Ticks`;
		}
	}

	/** Auto-detect best display unit based on value */
	function guessUnit(intervals: number): TimeUnit {
		if (intervals >= 336) return 'weeks';    // > 2 weeks
		if (intervals >= 48) return 'days';      // > 2 days
		if (intervals >= 1) return 'hours';      // >= 1 hour
		return 'intervals';
	}

	// ─── Auto-save run to server ──────────────────────────────────
	async function autoSaveRun(metrics: Record<string, unknown> | undefined) {
		if (!metrics) return;
		try {
			// Ensure model exists on server first (FK constraint)
			const currentModel = $model;
			const headRes = await fetch(`/api/models/${currentModel.id}`, { method: 'HEAD' });
			if (!headRes.ok) {
				await fetch('/api/models', {
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({
						id: currentModel.id,
						name: currentModel.name,
						description: currentModel.description,
						model: currentModel,
					}),
				});
			}
			// Now save the run
			const results = $simulationResults;
			await saveSimulationRunToServer({
				modelId: currentModel.id,
				name: `Auto – ${new Date().toLocaleString('de-DE')}`,
				metrics,
				snapshots: results?.entityMetrics ? [{ entityMetrics: results.entityMetrics }] : [],
			});
		} catch {
			// offline – ignore
		}
	}

	// ─── Scenario save (SIM-030) ───────────────────────────────────
	let showSaveDialog = $state(false);
	let scenarioName = $state('');
	let scenarioDesc = $state('');

	function extractModelConfig(): Record<string, unknown> {
		const m = $model;
		const atomicNodes = m.nodes.filter(n => n.type === 'atomic');
		const wipLimits = atomicNodes
			.filter(n => n.wipLimit != null)
			.map(n => `${n.name}: ${n.wipLimit}`)
			.join(', ');
		const resources = m.resources.map(r => `${r.name} (${r.count})`).join(', ');
		const entities = m.entities.map(e => `${e.type}: ${e.count}`).join(', ');
		return {
			nodeCount: m.nodes.length,
			flowCount: m.flows.length,
			resourceCount: m.resources.length,
			entityTypes: entities || '—',
			resources: resources || '—',
			wipLimits: wipLimits || 'keine',
			interval: m.simulation.interval,
			steps: m.simulation.steps,
			warmup: m.simulation.warmup,
		};
	}

	function saveScenario() {
		if (!scenarioName.trim()) return;
		scenarioStore.save(scenarioName.trim(), scenarioDesc.trim(), extractModelConfig(), $model.id);
		showSaveDialog = false;
		scenarioName = '';
		scenarioDesc = '';
	}
</script>

{#if $editorMode === 'simulation' || $simulationState !== 'idle'}
	<!-- Live KPI Panel (right side) -->
	<LiveKPIPanel />

	<!-- Bottom Control Bar -->
	<div class="sim-overlay" style="left: {leftOffset}px; right: {rightOffset}px;">
		<div class="sim-controls">
			<!-- State Badge -->
			<div class="sim-state">
				{#if $simulationState === 'idle'}
					<span class="badge">Bereit</span>
				{:else if $simulationState === 'running'}
					<span class="badge badge-green">▶ Läuft</span>
				{:else if $simulationState === 'paused'}
					<span class="badge badge-amber">⏸ Pausiert</span>
				{:else if $simulationState === 'completed'}
					<span class="badge badge-blue">✓ Fertig</span>
				{:else if $simulationState === 'error'}
					<span class="badge badge-red">✕ Fehler</span>
				{/if}
			</div>

			<!-- Buttons -->
			<div class="sim-buttons">
				{#if $simulationState === 'idle' || $simulationState === 'completed' || $simulationState === 'error'}
					<button class="btn btn-sm btn-primary" onclick={handleStart}>
						▶ Starten
					</button>
				{/if}

				{#if $simulationState === 'running'}
					<button class="btn btn-sm" onclick={handlePause}>
						⏸ Pause
					</button>
				{/if}

				{#if $simulationState === 'paused'}
					<button class="btn btn-sm btn-primary" onclick={handleResume}>
						▶ Weiter
					</button>
				{/if}

				<!-- Step Forward -->
				{#if $simulationState === 'idle' || $simulationState === 'paused'}
					<button class="btn btn-sm" onclick={handleStepForward} title="Ein Intervall vorwärts (Step)">
						⏭ Schritt
					</button>
				{/if}

				{#if $simulationState !== 'idle'}
					<button class="btn btn-sm btn-danger" onclick={handleStop}>
						⏹ Stop
					</button>
				{/if}
			</div>

			<!-- SIM-007: Prominent time display & progress during running -->
			{#if $simulationState === 'running' || ($simulationState === 'paused' && $timeline.length <= 1)}
				<div class="sim-progress">
					<span class="sim-clock mono">{formatTime($currentStep ?? 0)}</span>
					<div class="progress-bar-track">
						<div class="progress-bar-fill" style="width: {$progress}%"></div>
					</div>
					<span class="progress-pct mono">{$progress.toFixed(0)}%</span>
					{#if transportMode === 'websocket'}
						<span class="transport-badge ws" title="Server-seitige Simulation (WebSocket)">WS</span>
					{:else if transportMode === 'direct'}
						<span class="transport-badge direct" title="Lokale Simulation (Browser)">Lokal</span>
					{/if}
				</div>
			{/if}

			<!-- Seek Slider (only when completed or paused with timeline) -->
			{#if ($simulationState === 'completed' || $simulationState === 'paused') && $timeline.length > 1}
				<div class="sim-seek">
					<input
						type="range"
						class="seek-slider"
						min="0"
						max={$timeline.length - 1}
						value={$currentStep ?? 0}
						oninput={handleSeek}
					/>
					<span class="seek-time mono">
						{formatTime($currentStep ?? 0)} / {formatTime($timeline.length - 1)}
					</span>
					{#if transportMode === 'websocket'}
						<span class="transport-badge ws" title="Server-seitige Simulation (WebSocket)">WS</span>
					{:else if transportMode === 'direct'}
						<span class="transport-badge direct" title="Lokale Simulation (Browser)">Lokal</span>
					{/if}
				</div>
			{/if}

			<!-- Speed -->
			<div class="sim-speed">
				<span class="label text-xs">Geschw.:</span>
				<div class="speed-buttons">
					{#each speeds as s}
						<button
							class="btn btn-xs"
							class:active={$speedStore === s}
							onclick={() => handleSpeedChange(s)}
						>
							{s}x
						</button>
					{/each}
				</div>
			</div>

			<!-- Time unit (SIM-007) -->
			<select class="btn btn-xs time-unit-select" bind:value={timeUnit}>
				<option value="auto">Auto</option>
				<option value="intervals">Ticks</option>
				<option value="minutes">Min</option>
				<option value="hours">Std</option>
				<option value="days">Tage</option>
				<option value="weeks">Wo.</option>
			</select>

			<!-- Save scenario (SIM-030) -->
			{#if $simulationState === 'completed'}
				<button class="btn btn-sm" onclick={() => showSaveDialog = true} title="Szenario speichern">
					💾 Szenario
				</button>
			{/if}
		</div>
	</div>

	<!-- Scenario save dialog -->
	{#if showSaveDialog}
		<div class="save-dialog-backdrop" onclick={() => showSaveDialog = false}>
			<div class="save-dialog" onclick={(e) => e.stopPropagation()}>
				<h4>Szenario speichern</h4>
				<label class="label">Name</label>
				<input class="input" type="text" bind:value={scenarioName} placeholder="z.B. Baseline, +1 Ressource..." />
				<label class="label">Beschreibung (optional)</label>
				<textarea class="input" rows="2" bind:value={scenarioDesc} placeholder="Kurze Beschreibung der Änderungen..."></textarea>
				<div class="save-dialog-actions">
					<button class="btn" onclick={() => showSaveDialog = false}>Abbrechen</button>
					<button class="btn btn-primary" onclick={saveScenario} disabled={!scenarioName.trim()}>Speichern</button>
				</div>
			</div>
		</div>
	{/if}
{/if}

<style>
	.sim-overlay {
		position: fixed;
		bottom: var(--space-4);
		z-index: 100;
		display: flex;
		justify-content: center;
		pointer-events: none;
	}

	.sim-controls {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		padding: var(--space-2) var(--space-4);
		background: var(--bg-panel);
		border: 1px solid var(--border-color);
		border-radius: 12px;
		box-shadow: var(--shadow-lg);
		flex-wrap: wrap;
		justify-content: center;
		pointer-events: auto;
		max-width: 100%;
	}

	.sim-state {
		min-width: 80px;
	}

	.sim-buttons {
		display: flex;
		gap: var(--space-1);
	}

	.sim-seek {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		min-width: 160px;
	}

	.seek-slider {
		flex: 1;
		height: 4px;
		-webkit-appearance: none;
		appearance: none;
		background: var(--gray-200);
		border-radius: 2px;
		outline: none;
		cursor: pointer;
	}

	.seek-slider::-webkit-slider-thumb {
		-webkit-appearance: none;
		width: 12px;
		height: 12px;
		border-radius: 50%;
		background: var(--blue-500);
		cursor: pointer;
	}

	.seek-time {
		font-size: 10px;
		color: var(--text-tertiary);
		white-space: nowrap;
		min-width: 60px;
	}

	.sim-speed {
		display: flex;
		align-items: center;
		gap: var(--space-2);
	}

	/* Progress bar during running simulation */
	.sim-progress {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		min-width: 200px;
	}

	.sim-clock {
		font-size: var(--text-sm);
		font-weight: 600;
		color: var(--text-primary);
		min-width: 70px;
		white-space: nowrap;
	}

	.progress-bar-track {
		flex: 1;
		height: 4px;
		background: var(--gray-200);
		border-radius: 2px;
		overflow: hidden;
		min-width: 80px;
	}

	.progress-bar-fill {
		height: 100%;
		background: var(--blue-500);
		border-radius: 2px;
		transition: width 0.3s ease;
	}

	.progress-pct {
		font-size: 10px;
		color: var(--text-tertiary);
		min-width: 30px;
		white-space: nowrap;
	}

	.speed-buttons {
		display: flex;
		gap: 2px;
	}

	.speed-buttons .btn.active {
		background: var(--blue-500);
		color: white;
	}

	/* .btn-xs → now in app.css (global) */

	.time-unit-select {
		appearance: auto;
		cursor: pointer;
		font-size: 11px;
		padding: 2px 4px;
	}

	/* ─── Scenario save dialog ──────────────────────────────── */
	.save-dialog-backdrop {
		position: fixed;
		inset: 0;
		background: rgba(0, 0, 0, 0.4);
		z-index: 200;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.save-dialog {
		background: var(--bg-panel);
		border: 1px solid var(--border-color);
		border-radius: var(--radius-lg);
		padding: var(--space-5);
		width: 360px;
		max-width: 90vw;
		box-shadow: var(--shadow-lg);
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
	}

	.save-dialog h4 {
		margin: 0;
		font-size: var(--text-md);
		color: var(--text-primary);
	}

	.save-dialog-actions {
		display: flex;
		justify-content: flex-end;
		gap: var(--space-2);
		margin-top: var(--space-1);
	}
	.transport-badge {
		font-size: 9px;
		padding: 1px 5px;
		border-radius: var(--radius-sm);
		font-weight: 600;
		letter-spacing: 0.03em;
		text-transform: uppercase;
	}
	.transport-badge.ws {
		background: var(--emerald-100);
		color: var(--emerald-700);
	}
	.transport-badge.direct {
		background: var(--bg-tertiary);
		color: var(--text-tertiary);
	}
</style>
