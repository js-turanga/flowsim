<script lang="ts">
	import EChart from './EChart.svelte';
	import { SERIES_COLORS } from '$lib/analytics/chart-colors';
	import { scenarioStore, type SavedScenario, type EntityMetricData } from '$stores/simulation';
	import { model } from '$stores/model';
	import { addToast } from '$stores/ui';
	import { listServerSimulationRuns, loadServerSimulationRun, type ServerRunSummary } from '$lib/persistence/model-store';
	import ConfirmDialog from '$components/shared/ConfirmDialog.svelte';

	let confirmDialog: ConfirmDialog;

	const scenarios = $derived($scenarioStore);
	let selectedIds = $state<string[]>([]);
	let referenceId = $state<string | null>(null);

	// Server runs
	let serverRuns = $state<ServerRunSummary[]>([]);
	let loadingServer = $state(false);

	async function loadServerRuns() {
		loadingServer = true;
		serverRuns = await listServerSimulationRuns($model.id);
		loadingServer = false;
	}

	async function importServerRun(runId: string) {
		const detail = await loadServerSimulationRun(runId);
		if (detail) {
			const firstSnapshot = detail.snapshots?.[0] as Record<string, unknown> | undefined;
			const scenario: SavedScenario = {
				id: detail.id,
				name: detail.name,
				createdAt: detail.created_at,
				config: detail.config ?? {},
				metrics: detail.metrics ?? null,
				entityMetrics: firstSnapshot?.entityMetrics as SavedScenario['entityMetrics'],
			};
			scenarioStore.update(s => {
				if (s.some(x => x.id === scenario.id)) return s;
				return [scenario, ...s].slice(0, 20);
			});
		}
	}

	async function deleteScenario(s: SavedScenario) {
		const ok = await confirmDialog.ask({
			title: 'Szenario löschen',
			message: `Szenario "${s.name}" wirklich löschen?`,
			confirmLabel: 'Löschen',
			danger: true,
		});
		if (!ok) return;
		selectedIds = selectedIds.filter(id => id !== s.id);
		if (referenceId === s.id) referenceId = selectedIds[0] ?? null;
		scenarioStore.remove(s.id);
		addToast('info', `Szenario "${s.name}" gelöscht`);
	}

	const selectedScenarios = $derived(
		selectedIds.map(id => scenarios.find(s => s.id === id)).filter(Boolean) as SavedScenario[]
	);

	const referenceScenario = $derived(
		referenceId ? scenarios.find(s => s.id === referenceId) ?? null : null
	);

	function toggleScenario(id: string) {
		if (selectedIds.includes(id)) {
			selectedIds = selectedIds.filter(i => i !== id);
			if (referenceId === id) referenceId = selectedIds[0] ?? null;
		} else if (selectedIds.length < 4) {
			selectedIds = [...selectedIds, id];
			if (!referenceId) referenceId = id;
		}
	}

	// ─── Delta highlighting (SIM-032) ───────────────────────────────
	function delta(metric: number, refMetric: number, lowerIsBetter = true): string {
		if (!referenceScenario) return '';
		const diff = metric - refMetric;
		if (Math.abs(diff) < 0.01) return '';
		const better = lowerIsBetter ? diff < 0 : diff > 0;
		return better ? 'better' : 'worse';
	}

	// ─── Parameter differences (SIM-034) ────────────────────────────
	const paramLabels: Record<string, string> = {
		nodeCount: 'Prozessschritte',
		flowCount: 'Verbindungen',
		resourceCount: 'Ressourcen',
		entityTypes: 'Auftragstypen',
		resources: 'Ressourcen-Besetzung',
		wipLimits: 'WIP-Limits',
		interval: 'Intervall',
		steps: 'Schritte',
		warmup: 'Warmup',
	};

	const paramDiffs = $derived((() => {
		if (selectedScenarios.length < 2) return [];
		const diffs: { param: string; label: string; values: string[] }[] = [];
		const keys = Object.keys(paramLabels);
		for (const key of keys) {
			const vals = selectedScenarios.map(s => String((s.config as Record<string, unknown>)?.[key] ?? '—'));
			if (new Set(vals).size > 1) {
				diffs.push({ param: key, label: paramLabels[key] ?? key, values: vals });
			}
		}
		return diffs;
	})());

	// ─── Comparison bar chart ─────────────────────────────────────────
	const comparisonChart = $derived((() => {
		if (selectedScenarios.length < 2) return null;
		const metrics = ['throughput', 'avgLeadTime', 'avgWaitTime', 'flowEfficiency'];
		const metricLabels: Record<string, string> = {
			throughput: 'Durchsatz',
			avgLeadTime: 'Ø Lead Time',
			avgWaitTime: 'Ø Wartezeit',
			flowEfficiency: 'Flow Efficiency'
		};
		const colors = [...SERIES_COLORS.slice(0, 4)];
		return {
			tooltip: { trigger: 'axis' },
			legend: { data: selectedScenarios.map(s => s.name) },
			xAxis: { type: 'category', data: metrics.map(m => metricLabels[m]) },
			yAxis: { type: 'value' },
			series: selectedScenarios.map((s, i) => ({
				name: s.name,
				type: 'bar' as const,
				data: metrics.map(m => +((s.metrics as Record<string, number>)?.[m] ?? 0).toFixed(2)),
				itemStyle: { color: colors[i % colors.length], borderRadius: [3, 3, 0, 0] },
			}))
		};
	})());

	// ─── Entity-type breakdown (ANA-040/041) ─────────────────────────
	function groupByType(entityMetrics: EntityMetricData[]): Map<string, { count: number; avgCycleTime: number; avgWaitTime: number; avgFlowEff: number }> {
		const map = new Map<string, { count: number; sumCT: number; sumWT: number; sumFE: number }>();
		for (const e of entityMetrics) {
			const g = map.get(e.type) ?? { count: 0, sumCT: 0, sumWT: 0, sumFE: 0 };
			g.count++;
			g.sumCT += e.cycleTime;
			g.sumWT += e.waitTime;
			g.sumFE += e.flowEfficiency;
			map.set(e.type, g);
		}
		const result = new Map<string, { count: number; avgCycleTime: number; avgWaitTime: number; avgFlowEff: number }>();
		for (const [type, g] of map) {
			result.set(type, {
				count: g.count,
				avgCycleTime: g.count > 0 ? g.sumCT / g.count : 0,
				avgWaitTime: g.count > 0 ? g.sumWT / g.count : 0,
				avgFlowEff: g.count > 0 ? g.sumFE / g.count : 0,
			});
		}
		return result;
	}

	const entityTypeChart = $derived((() => {
		if (selectedScenarios.length < 2) return null;
		const allTypes = new Set<string>();
		for (const s of selectedScenarios) {
			if (s.entityMetrics) for (const e of s.entityMetrics) allTypes.add(e.type);
		}
		if (allTypes.size === 0) return null;
		const types = [...allTypes].sort();
		const colors = [...SERIES_COLORS.slice(0, 4)];
		return {
			tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
			legend: { data: selectedScenarios.map(s => s.name) },
			xAxis: { type: 'category', data: types },
			yAxis: { type: 'value', name: 'Ø Cycle Time' },
			series: selectedScenarios.map((s, i) => {
				const grouped = s.entityMetrics ? groupByType(s.entityMetrics) : new Map();
				return {
					name: s.name,
					type: 'bar' as const,
					data: types.map(t => +(grouped.get(t)?.avgCycleTime ?? 0).toFixed(2)),
					itemStyle: { color: colors[i % colors.length], borderRadius: [3, 3, 0, 0] },
				};
			}),
		};
	})());

	const waitTimeByTypeChart = $derived((() => {
		if (selectedScenarios.length < 2) return null;
		const allTypes = new Set<string>();
		for (const s of selectedScenarios) {
			if (s.entityMetrics) for (const e of s.entityMetrics) allTypes.add(e.type);
		}
		if (allTypes.size === 0) return null;
		const types = [...allTypes].sort();
		const colors = [...SERIES_COLORS.slice(0, 4)];
		return {
			tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
			legend: { data: selectedScenarios.map(s => s.name) },
			xAxis: { type: 'category', data: types },
			yAxis: { type: 'value', name: 'Ø Wartezeit' },
			series: selectedScenarios.map((s, i) => {
				const grouped = s.entityMetrics ? groupByType(s.entityMetrics) : new Map();
				return {
					name: s.name,
					type: 'bar' as const,
					data: types.map(t => +(grouped.get(t)?.avgWaitTime ?? 0).toFixed(2)),
					itemStyle: { color: colors[i % colors.length], borderRadius: [3, 3, 0, 0] },
				};
			}),
		};
	})());
	// ─── ANA-012: Overlaid histograms ─────────────────────────────────
	function overlaidHistogram(
		scenarios: SavedScenario[],
		accessor: (e: EntityMetricData) => number,
		title: string,
		xLabel: string,
		numBins = 15
	) {
		if (scenarios.length < 2) return null;
		const allValues = scenarios.flatMap(s => (s.entityMetrics ?? []).map(accessor));
		if (allValues.length === 0) return null;

		const min = Math.min(...allValues);
		const max = Math.max(...allValues);
		if (min === max) return null;

		const binWidth = (max - min) / numBins;
		const labels = Array.from({ length: numBins }, (_, i) => {
			const lo = min + i * binWidth;
			return lo < 10 ? lo.toFixed(1) : Math.round(lo).toString();
		});

		const series = scenarios.map((s, i) => {
			const vals = (s.entityMetrics ?? []).map(accessor);
			const counts = new Array(numBins).fill(0);
			for (const v of vals) {
				const bin = Math.min(Math.floor((v - min) / binWidth), numBins - 1);
				counts[bin]++;
			}
			return {
				name: s.name,
				type: 'bar' as const,
				data: counts,
				barGap: '-100%',
				itemStyle: {
					color: SERIES_COLORS[i % SERIES_COLORS.length],
					opacity: 0.55,
					borderRadius: [2, 2, 0, 0],
				},
			};
		});

		return {
			tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
			legend: { data: scenarios.map(s => s.name), textStyle: { fontSize: 11 } },
			grid: { left: 50, right: 20, bottom: 55, top: 45 },
			xAxis: { type: 'category', data: labels, axisLabel: { rotate: 45, fontSize: 9 }, name: xLabel },
			yAxis: { type: 'value', name: 'Anzahl' },
			series,
		};
	}

	const leadTimeOverlaidHist = $derived(overlaidHistogram(
		selectedScenarios, e => e.leadTime, 'Durchlaufzeit-Vergleich', 'Durchlaufzeit'
	));
	const waitTimeOverlaidHist = $derived(overlaidHistogram(
		selectedScenarios, e => e.waitTime, 'Wartezeit-Vergleich', 'Wartezeit'
	));
	const cycleTimeOverlaidHist = $derived(overlaidHistogram(
		selectedScenarios, e => e.cycleTime, 'Zykluszeit-Vergleich', 'Zykluszeit'
	));
</script>

<ConfirmDialog bind:this={confirmDialog} />

<div class="scenario-compare">
	<h3 class="section-title">Szenario-Vergleich</h3>

	{#if scenarios.length === 0}
		<div class="empty-state">
			<p>Keine gespeicherten Szenarien vorhanden. Führen Sie eine Simulation durch und speichern Sie das Ergebnis als Szenario.</p>
			<button class="btn btn-secondary" onclick={loadServerRuns} disabled={loadingServer}>
				{loadingServer ? 'Lade…' : '⟳ Server-Runs laden'}
			</button>
		</div>
	{:else}
		<!-- Scenario selector -->
		<div class="scenario-selector">
			<span class="label">Szenarien auswählen (max. 4):</span>
			<div class="scenario-list">
				{#each scenarios as s (s.id)}
					<div class="scenario-chip" class:selected={selectedIds.includes(s.id)}>
						<label class="chip-label">
							<input type="checkbox" checked={selectedIds.includes(s.id)} onchange={() => toggleScenario(s.id)} />
							<span class="chip-name">{s.name}</span>
							<span class="scenario-date">{new Date(s.createdAt).toLocaleDateString('de-DE')}</span>
						</label>
						<button class="chip-delete" onclick={() => deleteScenario(s)} title="Löschen">×</button>
					</div>
				{/each}
			</div>
			<button class="btn-link" onclick={loadServerRuns} disabled={loadingServer}>
				{loadingServer ? 'Lade…' : '⟳ Vom Server laden'}
			</button>
		</div>

		<!-- Server runs import -->
		{#if serverRuns.length > 0}
			<div class="server-runs-section">
				<span class="label">Server-Runs ({serverRuns.length}):</span>
				<div class="scenario-list">
					{#each serverRuns as run (run.id)}
						{@const alreadyImported = scenarios.some(s => s.id === run.id)}
						<button
							class="scenario-chip server-chip"
							class:imported={alreadyImported}
							onclick={() => importServerRun(run.id)}
							disabled={alreadyImported}
						>
							<span>{run.name}</span>
							<span class="scenario-date">{new Date(run.created_at).toLocaleDateString('de-DE')}</span>
							{#if alreadyImported}<span class="imported-badge">✓</span>{/if}
						</button>
					{/each}
				</div>
			</div>
		{/if}

		<!-- Reference selector -->
		{#if selectedScenarios.length >= 2}
			<div class="reference-selector">
				<span class="label">Referenz-Szenario:</span>
				<select class="input select" bind:value={referenceId}>
					{#each selectedScenarios as s}
						<option value={s.id}>{s.name}</option>
					{/each}
				</select>
			</div>

			<!-- Comparison table (SIM-030, SIM-032) -->
			<div class="compare-table-wrap">
				<table class="compare-table">
					<thead>
						<tr>
							<th>Metrik</th>
							{#each selectedScenarios as s}
								<th class:ref={s.id === referenceId}>{s.name}</th>
							{/each}
						</tr>
					</thead>
					<tbody>
						{@const ref = referenceScenario?.metrics}
						<tr>
							<td>Durchsatz</td>
							{#each selectedScenarios as s}
								<td class="mono {delta(s.metrics?.throughput ?? 0, ref?.throughput ?? 0, false)}">
									{(s.metrics?.throughput ?? 0).toFixed(2)}
								</td>
							{/each}
						</tr>
						<tr>
							<td>Ø Lead Time</td>
							{#each selectedScenarios as s}
								<td class="mono {delta(s.metrics?.avgLeadTime ?? 0, ref?.avgLeadTime ?? 0)}">
									{(s.metrics?.avgLeadTime ?? 0).toFixed(1)}
								</td>
							{/each}
						</tr>
						<tr>
							<td>Ø Wartezeit</td>
							{#each selectedScenarios as s}
								<td class="mono {delta(s.metrics?.avgWaitTime ?? 0, ref?.avgWaitTime ?? 0)}">
									{(s.metrics?.avgWaitTime ?? 0).toFixed(1)}
								</td>
							{/each}
						</tr>
						<tr>
							<td>Flow Efficiency</td>
							{#each selectedScenarios as s}
								<td class="mono {delta(s.metrics?.flowEfficiency ?? 0, ref?.flowEfficiency ?? 0, false)}">
									{((s.metrics?.flowEfficiency ?? 0) * 100).toFixed(1)}%
								</td>
							{/each}
						</tr>
						<tr>
							<td>Abgeschlossen</td>
							{#each selectedScenarios as s}
								<td class="mono">{s.metrics?.entitiesCompleted ?? 0}</td>
							{/each}
						</tr>
						<tr>
							<td>Ø Bearbeitungszeit</td>
							{#each selectedScenarios as s}
								<td class="mono {delta(s.metrics?.avgProcessingTime ?? 0, ref?.avgProcessingTime ?? 0)}">
									{(s.metrics?.avgProcessingTime ?? 0).toFixed(1)}
								</td>
							{/each}
						</tr>
					</tbody>
				</table>
			</div>

			<!-- KPI bar chart comparison -->
			{#if comparisonChart}
				<EChart options={comparisonChart} height="280px" title="KPI-Vergleich" />
			{/if}

			<!-- Entity-type breakdown (ANA-040/041) -->
			{#if entityTypeChart}
				<EChart options={entityTypeChart} height="260px" title="Ø Cycle Time nach Auftragstyp" />
			{/if}
			{#if waitTimeByTypeChart}
				<EChart options={waitTimeByTypeChart} height="260px" title="Ø Wartezeit nach Auftragstyp (Fairness)" />
			{/if}

			<!-- ANA-012: Overlaid histograms -->
			{#if leadTimeOverlaidHist}
				<div class="chart-hint">Überlappende Verteilungen — halbtransparente Balken pro Szenario</div>
				<EChart options={leadTimeOverlaidHist} height="280px" title="Durchlaufzeit-Verteilung (überlagert)" />
			{/if}
			{#if waitTimeOverlaidHist}
				<EChart options={waitTimeOverlaidHist} height="280px" title="Wartezeit-Verteilung (überlagert)" />
			{/if}
			{#if cycleTimeOverlaidHist}
				<EChart options={cycleTimeOverlaidHist} height="280px" title="Zykluszeit-Verteilung (überlagert)" />
			{/if}

			<!-- Parameter differences (SIM-034) -->
			{#if paramDiffs.length > 0}
				<div class="diffs-section">
					<h4 class="section-subtitle">Parameter-Unterschiede</h4>
					<table class="compare-table compact">
						<thead>
							<tr>
								<th>Parameter</th>
								{#each selectedScenarios as s}
									<th>{s.name}</th>
								{/each}
							</tr>
						</thead>
						<tbody>
							{#each paramDiffs as diff}
								<tr>
									<td>{diff.label}</td>
									{#each diff.values as v}
										<td class="mono">{v}</td>
									{/each}
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			{/if}

			<!-- Scenario descriptions -->
			{#if selectedScenarios.some(s => s.description)}
				<div class="descriptions-section">
					<h4 class="section-subtitle">Beschreibungen</h4>
					{#each selectedScenarios.filter(s => s.description) as s}
						<div class="desc-item">
							<span class="desc-name">{s.name}:</span>
							<span class="desc-text">{s.description}</span>
						</div>
					{/each}
				</div>
			{/if}
		{/if}
	{/if}
</div>

<style>
	.scenario-compare {
		padding: var(--space-3);
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
	}

	.section-title {
		font-size: var(--text-md);
		font-weight: 600;
		color: var(--text-primary);
		margin: 0;
	}

	.section-subtitle {
		font-size: var(--text-sm);
		font-weight: 600;
		color: var(--text-secondary);
		margin: 0 0 var(--space-2);
	}

	.scenario-selector .label,
	.reference-selector .label {
		font-size: var(--text-xs);
		font-weight: 600;
		color: var(--text-secondary);
		display: block;
		margin-bottom: var(--space-1);
	}

	.scenario-list {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2);
	}

	.scenario-chip {
		display: flex;
		align-items: center;
		gap: 2px;
		border: 1px solid var(--border-color);
		border-radius: var(--radius-sm);
		font-size: var(--text-sm);
		transition: all 0.1s;
		overflow: hidden;
	}

	.chip-label {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		padding: 4px 6px 4px 10px;
		cursor: pointer;
	}

	.chip-label input { display: none; }

	.chip-delete {
		padding: 4px 6px;
		background: none;
		border: none;
		border-left: 1px solid var(--border-color);
		color: var(--text-tertiary);
		cursor: pointer;
		font-size: var(--text-sm);
		line-height: 1;
		font-family: var(--font-sans);
	}
	.chip-delete:hover { color: var(--red-500); background: var(--bg-danger-subtle); }

	.scenario-chip.selected {
		border-color: var(--blue-400);
		background: var(--bg-blue-subtle);
	}

	.scenario-date { font-size: var(--text-xs); color: var(--text-tertiary); }

	.reference-selector {
		display: flex;
		align-items: center;
		gap: var(--space-2);
	}

	.reference-selector .label { margin-bottom: 0; }
	.reference-selector .select { max-width: 200px; }

	/* ─── Comparison table ──────────────────────────────────── */
	.compare-table-wrap { overflow-x: auto; }

	.compare-table {
		width: 100%;
		border-collapse: collapse;
		font-size: var(--text-sm);
	}

	.compare-table th,
	.compare-table td {
		padding: 6px 12px;
		text-align: left;
		border-bottom: 1px solid var(--border-color);
	}

	.compare-table th {
		font-size: var(--text-xs);
		font-weight: 600;
		color: var(--text-secondary);
		text-transform: uppercase;
		letter-spacing: 0.03em;
	}

	.compare-table th.ref {
		color: var(--blue-600);
	}

	.compare-table.compact td,
	.compare-table.compact th {
		padding: 4px 10px;
	}

	/* Delta highlighting (SIM-032) */
	:global(.better) { color: var(--emerald-600); font-weight: 600; }
	:global(.worse) { color: var(--red-600); font-weight: 600; }

	/* .empty-state base → app.css; local override: */
	.empty-state {
		display: flex; flex-direction: column; align-items: center; gap: var(--space-3);
	}

	.btn-link {
		background: none;
		border: none;
		color: var(--blue-500);
		font-size: var(--text-xs);
		cursor: pointer;
		padding: 2px 4px;
		font-family: var(--font-body);
	}
	.btn-link:hover { text-decoration: underline; }
	.btn-link:disabled { opacity: 0.5; cursor: not-allowed; }

	.server-runs-section {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
		padding: var(--space-3);
		background: var(--bg-secondary);
		border-radius: var(--radius-md);
	}

	.server-chip {
		background: transparent;
		font-family: var(--font-body);
	}
	.server-chip.imported {
		opacity: 0.5;
		cursor: default;
	}
	.imported-badge {
		color: var(--emerald-600);
		font-size: var(--text-xs);
	}

	/* Descriptions */
	.descriptions-section {
		padding: var(--space-2) var(--space-3);
		background: var(--bg-secondary);
		border-radius: var(--radius-md);
	}
	.desc-item {
		font-size: var(--text-xs);
		margin-bottom: 4px;
		line-height: 1.4;
	}
	.desc-name { font-weight: 600; color: var(--text-secondary); }
	.desc-text { color: var(--text-tertiary); }

	.chart-hint {
		font-size: var(--text-xs);
		color: var(--text-tertiary);
		padding: var(--space-2) var(--space-1) 0;
		font-style: italic;
	}
</style>
