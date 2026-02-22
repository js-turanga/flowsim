<script lang="ts">
	import type { FrontendDistribution } from '$lib/types';

	type DistType = FrontendDistribution['type'];

	type Props = {
		value: FrontendDistribution;
		onChange: (dist: FrontendDistribution) => void;
	};

	let { value, onChange }: Props = $props();

	const types: { value: DistType; label: string; hint: string }[] = [
		{ value: 'constant', label: 'Konstant', hint: 'Fester Wert' },
		{ value: 'uniform', label: 'Gleichverteilt', hint: 'Min–Max, gleich wahrscheinlich' },
		{ value: 'exponential', label: 'Exponential', hint: 'Zufällige Ankünfte' },
		{ value: 'normal', label: 'Normalverteilt', hint: 'Glockenkurve' },
		{ value: 'triangular', label: 'Dreiecksverteilt', hint: 'Min–Modus–Max' }
	];

	function handleTypeChange(newType: DistType) {
		const defaults: Record<DistType, FrontendDistribution> = {
			constant: { type: 'constant', value: 1 },
			uniform: { type: 'uniform', min: 0.5, max: 2 },
			exponential: { type: 'exponential', mean: 1 },
			normal: { type: 'normal', mean: 1, stdDev: 0.3 },
			triangular: { type: 'triangular', min: 0.5, mode: 1, max: 2 }
		};
		onChange(defaults[newType]);
	}

	function updateParam(key: string, val: string) {
		onChange({ ...value, [key]: parseFloat(val) || 0 } as FrontendDistribution);
	}

	// ── Distribution shape preview (SVG path) ──────────────────────
	const PREVIEW_W = 120;
	const PREVIEW_H = 32;
	const STEPS = 40;

	function previewPath(): string {
		const pts: [number, number][] = [];
		for (let i = 0; i <= STEPS; i++) {
			const t = i / STEPS;
			pts.push([t * PREVIEW_W, densityAt(t)]);
		}
		// Normalize y
		const maxY = Math.max(...pts.map(p => p[1]), 0.001);
		const scaled = pts.map(([x, y]) => [x, PREVIEW_H - (y / maxY) * (PREVIEW_H - 4)] as [number, number]);
		return 'M ' + scaled.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' L ');
	}

	function densityAt(t: number): number {
		const d = value;
		switch (d.type) {
			case 'constant': return t > 0.45 && t < 0.55 ? 1 : 0;
			case 'uniform': {
				const mn = (d as { min?: number }).min ?? 0;
				const mx = (d as { max?: number }).max ?? 1;
				const range = mx - mn || 1;
				const x = mn + t * range * 3;
				return (x >= mn && x <= mx) ? 1 : 0;
			}
			case 'exponential': {
				const mean = (d as { mean?: number }).mean ?? 1;
				const lam = mean > 0 ? 1 / mean : 1;
				const x = t * 5 / lam;
				return lam * Math.exp(-lam * x);
			}
			case 'normal': {
				const mu = 0.5;
				const sigma = 0.15;
				return Math.exp(-0.5 * ((t - mu) / sigma) ** 2);
			}
			case 'triangular': {
				const mn = (d as { min?: number }).min ?? 0;
				const mo = (d as { mode?: number }).mode ?? 0.5;
				const mx = (d as { max?: number }).max ?? 1;
				const range = mx - mn || 1;
				const x = mn + t * range;
				const c = (mo - mn) / range;
				if (x < mn || x > mx) return 0;
				if (x < mo) return 2 * (x - mn) / (range * (mo - mn || 0.01));
				if (x === mo) return 2 / range;
				return 2 * (mx - x) / (range * (mx - mo || 0.01));
			}
			default: return 0;
		}
	}

	let shapePath = $derived(previewPath());
</script>

<div class="dist-editor">
	<select
		class="input select"
		value={value.type}
		onchange={(e) => handleTypeChange(e.currentTarget.value as DistType)}
	>
		{#each types as t}
			<option value={t.value}>{t.label}</option>
		{/each}
	</select>

	<div class="dist-params">
		{#if value.type === 'constant'}
			<div class="param">
				<label class="label">Wert</label>
				<input class="input mono" type="number" step="0.1" value={value.value}
					onchange={(e) => updateParam('value', e.currentTarget.value)} />
			</div>
		{:else if value.type === 'uniform'}
			<div class="param">
				<label class="label">Min</label>
				<input class="input mono" type="number" step="0.1" value={value.min}
					onchange={(e) => updateParam('min', e.currentTarget.value)} />
			</div>
			<div class="param">
				<label class="label">Max</label>
				<input class="input mono" type="number" step="0.1" value={value.max}
					onchange={(e) => updateParam('max', e.currentTarget.value)} />
			</div>
		{:else if value.type === 'exponential'}
			<div class="param">
				<label class="label">
					Mittelwert
					<span class="hint-icon" title="Durchschnittliche Zeit zwischen Ankünften. Intern wird lambda = 1/Mittelwert berechnet (Exponentialverteilung).">?</span>
				</label>
				<input class="input mono" type="number" step="0.1" min="0.01" value={value.mean}
					onchange={(e) => updateParam('mean', e.currentTarget.value)} />
				{#if value.mean && value.mean > 0}
					<span class="param-hint">λ = {(1 / value.mean).toFixed(3)}</span>
				{/if}
			</div>
		{:else if value.type === 'normal'}
			<div class="param">
				<label class="label">Mittelwert (μ)</label>
				<input class="input mono" type="number" step="0.1" value={value.mean}
					onchange={(e) => updateParam('mean', e.currentTarget.value)} />
			</div>
			<div class="param">
				<label class="label">Std.Abw. (σ)</label>
				<input class="input mono" type="number" step="0.1" value={value.stdDev}
					onchange={(e) => updateParam('stdDev', e.currentTarget.value)} />
			</div>
		{:else if value.type === 'triangular'}
			<div class="param">
				<label class="label">Min</label>
				<input class="input mono" type="number" step="0.1" value={value.min}
					onchange={(e) => updateParam('min', e.currentTarget.value)} />
			</div>
			<div class="param">
				<label class="label">Modus</label>
				<input class="input mono" type="number" step="0.1" value={value.mode}
					onchange={(e) => updateParam('mode', e.currentTarget.value)} />
			</div>
			<div class="param">
				<label class="label">Max</label>
				<input class="input mono" type="number" step="0.1" value={value.max}
					onchange={(e) => updateParam('max', e.currentTarget.value)} />
			</div>
		{/if}
	</div>

	<!-- Distribution shape preview -->
	<div class="dist-preview" title={types.find(t => t.value === value.type)?.hint}>
		<svg width={PREVIEW_W} height={PREVIEW_H} viewBox="0 0 {PREVIEW_W} {PREVIEW_H}">
			<path d={shapePath} fill="none" stroke="var(--blue-400)" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
			<line x1="0" y1={PREVIEW_H} x2={PREVIEW_W} y2={PREVIEW_H} stroke="var(--border-default)" stroke-width="0.5" />
		</svg>
		<span class="dist-label">{types.find(t => t.value === value.type)?.hint}</span>
	</div>
</div>

<style>
	.dist-editor {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
	}

	.dist-params {
		display: flex;
		gap: var(--space-2);
	}

	.param {
		flex: 1;
	}

	.dist-preview {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		padding: 4px 6px;
		background: var(--bg-inset);
		border-radius: var(--radius-sm);
		border: 1px solid var(--border-subtle);
	}

	.dist-preview svg {
		flex-shrink: 0;
	}

	.dist-label {
		font-size: 10px;
		color: var(--text-tertiary);
		line-height: 1.2;
	}

	/* .hint-icon → now in app.css (global) */

	.param-hint {
		display: block;
		font-size: 9px;
		color: var(--text-tertiary);
		font-family: var(--font-mono);
		margin-top: 2px;
	}
</style>
