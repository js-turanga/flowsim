<script lang="ts">
	import type { SimulationMetrics } from '$lib/types';
	import { formatSeconds, efficiencyGrade } from '$utils/format';

	type Props = {
		metrics: SimulationMetrics | null;
		runName?: string;
	};

	let { metrics, runName = '' }: Props = $props();
</script>

{#if metrics}
	{@const eff = metrics.flowEfficiency * 100}
	{@const grade = efficiencyGrade(eff)}
	<div class="summary">
		{#if runName}
			<div class="summary-title">{runName}</div>
		{/if}
		<div class="cards">
			<!-- Throughput -->
			<div class="card">
				<div class="card-icon">📦</div>
				<div class="card-content">
					<span class="card-value">{metrics.entitiesCompleted}</span>
					<span class="card-label">Abgeschlossen</span>
				</div>
				<div class="card-sub">
					<span class="mono">{metrics.throughput.toFixed(2)}</span>/Intervall
				</div>
			</div>

			<!-- Lead Time -->
			<div class="card">
				<div class="card-icon">⏱</div>
				<div class="card-content">
					<span class="card-value">{formatSeconds(metrics.avgLeadTime)}</span>
					<span class="card-label">Ø Lead Time</span>
				</div>
				<div class="card-sub">
					Cycle: {formatSeconds(metrics.avgCycleTime)}
				</div>
			</div>

			<!-- Wait Time -->
			<div class="card">
				<div class="card-icon">⏳</div>
				<div class="card-content">
					<span class="card-value">{formatSeconds(metrics.avgWaitTime)}</span>
					<span class="card-label">Ø Wartezeit</span>
				</div>
				<div class="card-sub">
					Verarbeitung: {formatSeconds(metrics.avgProcessingTime)}
				</div>
			</div>

			<!-- Flow Efficiency -->
			<div class="card card-highlight" style:--highlight={grade.color}>
				<div class="card-icon">🎯</div>
				<div class="card-content">
					<span class="card-value" style:color={grade.color}>{eff.toFixed(1)}%</span>
					<span class="card-label">Flow Efficiency</span>
				</div>
				<div class="card-sub" style:color={grade.color}>
					{grade.label}
				</div>
				<!-- Efficiency ring -->
				<svg class="eff-ring" viewBox="0 0 36 36" width="36" height="36">
					<circle cx="18" cy="18" r="15" fill="none" stroke="var(--border-color)" stroke-width="3" />
					<circle
						cx="18" cy="18" r="15" fill="none"
						stroke={grade.color}
						stroke-width="3"
						stroke-dasharray="{eff * 0.94} {94 - eff * 0.94}"
						stroke-dashoffset="25"
						stroke-linecap="round"
					/>
				</svg>
			</div>

			<!-- WIP -->
			<div class="card">
				<div class="card-icon">🔄</div>
				<div class="card-content">
					<span class="card-value">{metrics.entitiesInProcess}</span>
					<span class="card-label">WIP aktuell</span>
				</div>
				<div class="card-sub">
					Erzeugt: {metrics.entitiesCreated}
				</div>
			</div>
		</div>
	</div>
{:else}
	<div class="summary-empty">
		<p>Wählen Sie einen Simulations-Run aus, um die Analyse zu sehen.</p>
	</div>
{/if}

<style>
	.summary {
		margin-bottom: var(--space-4, 16px);
	}

	.summary-title {
		font-size: var(--text-sm);
		font-weight: 600;
		color: var(--text-secondary);
		margin-bottom: var(--space-3, 12px);
		text-transform: uppercase;
		letter-spacing: 0.04em;
	}

	.cards {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
		gap: var(--space-3, 12px);
	}

	.card {
		position: relative;
		background: var(--bg-panel);
		border: 1px solid var(--border-color);
		border-radius: var(--radius-lg);
		padding: 14px 16px;
		display: flex;
		flex-direction: column;
		gap: 4px;
		transition: border-color 0.15s;
	}
	.card:hover {
		border-color: var(--border-strong);
	}

	.card-highlight {
		border-color: color-mix(in srgb, var(--highlight) 30%, var(--border-color));
	}
	.card-highlight:hover {
		border-color: color-mix(in srgb, var(--highlight) 50%, var(--border-color));
	}

	.card-icon {
		font-size: 16px;
		margin-bottom: 2px;
	}

	.card-content {
		display: flex;
		flex-direction: column;
		gap: 1px;
	}

	.card-value {
		font-family: var(--font-mono);
		font-size: 22px;
		font-weight: 700;
		color: var(--text-primary);
		line-height: 1.1;
	}

	.card-label {
		font-size: var(--text-xs);
		color: var(--text-tertiary);
	}

	.card-sub {
		font-size: 10px;
		color: var(--text-tertiary);
		margin-top: 2px;
	}

	.eff-ring {
		position: absolute;
		top: 12px;
		right: 12px;
	}

	.summary-empty {
		padding: 24px;
		text-align: center;
		background: var(--bg-panel);
		border: 1px solid var(--border-color);
		border-radius: var(--radius-lg);
	}
	.summary-empty p {
		margin: 0;
		font-size: var(--text-sm);
		color: var(--text-tertiary);
	}
</style>
