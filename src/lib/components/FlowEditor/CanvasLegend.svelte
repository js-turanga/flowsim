<!--
  ED-033: Canvas Footer Legend
  Shows lean category color coding and simulation state indicators.
-->
<script lang="ts">
	import { simulationState } from '$stores/simulation';

	let collapsed = $state(false);
</script>

<div class="canvas-legend" class:collapsed>
	<button class="legend-toggle" onclick={() => collapsed = !collapsed} aria-label="Legende ein/ausblenden">
		{collapsed ? '◀ Legende' : '▼ Legende'}
	</button>

	{#if !collapsed}
		<div class="legend-body">
			<!-- Lean Categories -->
			<div class="legend-group">
				<span class="legend-group-title">Lean-Kategorie</span>
				<div class="legend-items">
					<span class="legend-item">
						<span class="legend-swatch" style="background: var(--lean-va-color, #16a34a)"></span>
						Wertschöpfung (VA)
					</span>
					<span class="legend-item">
						<span class="legend-swatch" style="background: var(--lean-nnva-color, #ea580c)"></span>
						Notwendig (NNVA)
					</span>
					<span class="legend-item">
						<span class="legend-swatch" style="background: var(--lean-nva-color, #dc2626)"></span>
						Verschwendung (NVA)
					</span>
					<span class="legend-item">
						<span class="legend-swatch" style="background: var(--text-tertiary, #94a3b8)"></span>
						Nicht klassifiziert
					</span>
				</div>
			</div>

			<!-- Simulation state indicators (shown only during/after simulation) -->
			{#if $simulationState !== 'idle'}
				<div class="legend-group">
					<span class="legend-group-title">Auslastung</span>
					<div class="legend-items">
						<span class="legend-item">
							<span class="legend-swatch util-low"></span>
							0–50%
						</span>
						<span class="legend-item">
							<span class="legend-swatch util-med"></span>
							50–80%
						</span>
						<span class="legend-item">
							<span class="legend-swatch util-high"></span>
							80–100%
						</span>
						<span class="legend-item">
							<span class="legend-swatch util-bottleneck"></span>
							Bottleneck
						</span>
					</div>
				</div>
			{/if}
		</div>
	{/if}
</div>

<style>
	.canvas-legend {
		position: absolute;
		bottom: 8px;
		left: 50%;
		transform: translateX(-50%);
		background: var(--bg-panel);
		border: 1px solid var(--border-color);
		border-radius: var(--radius-md);
		padding: 4px 8px;
		z-index: 10;
		font-size: var(--text-xs);
		box-shadow: var(--shadow-sm);
		max-width: 600px;
	}
	.canvas-legend.collapsed { padding: 2px 6px; }

	.legend-toggle {
		background: none; border: none; cursor: pointer;
		font-size: var(--text-xs); color: var(--text-secondary);
		font-family: var(--font-body); padding: 2px 4px;
	}
	.legend-toggle:hover { color: var(--text-primary); }

	.legend-body {
		display: flex; gap: 16px; padding-top: 4px;
		flex-wrap: wrap;
	}

	.legend-group-title {
		font-weight: 600; color: var(--text-secondary);
		font-size: 10px; text-transform: uppercase; letter-spacing: 0.05em;
		display: block; margin-bottom: 4px;
	}

	.legend-items { display: flex; gap: 10px; flex-wrap: wrap; }

	.legend-item {
		display: flex; align-items: center; gap: 4px;
		color: var(--text-secondary); white-space: nowrap;
	}

	.legend-swatch {
		width: 10px; height: 10px; border-radius: 2px;
		flex-shrink: 0; border: 1px solid var(--border-color);
	}

	.util-low { background: var(--green-500); }
	.util-med { background: var(--amber-500); }
	.util-high { background: var(--red-500); }
	.util-bottleneck {
		background: var(--red-500);
		animation: pulse-legend 1.5s ease-in-out infinite;
	}

	@keyframes pulse-legend {
		0%, 100% { opacity: 1; }
		50% { opacity: 0.4; }
	}
</style>
