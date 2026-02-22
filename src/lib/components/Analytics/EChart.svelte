<script lang="ts">
	import { onMount, onDestroy } from 'svelte';
	import { theme } from '$stores/ui';
	import { model } from '$stores/model';
	import { chartBackground, chartTextColor } from '$lib/analytics/chart-colors';

	type Props = {
		options: Record<string, unknown>;
		height?: string;
		title?: string;
		onclick?: (params: any) => void;
	};

	let { options, height = '320px', title = '', onclick }: Props = $props();

	let container: HTMLDivElement;
	let chart: ReturnType<typeof import('echarts')['init']> | null = null;
	let echartsModule: typeof import('echarts') | null = null;
	let resizeObserver: ResizeObserver | null = null;

	onMount(async () => {
		echartsModule = await import('echarts');
		chart = echartsModule.init(container, $theme === 'dark' ? 'dark' : undefined, {
			renderer: 'canvas',
		});
		chart.setOption(options);
		if (onclick) chart.on('click', onclick);

		resizeObserver = new ResizeObserver(() => {
			chart?.resize();
		});
		resizeObserver.observe(container);
	});

	onDestroy(() => {
		resizeObserver?.disconnect();
		chart?.dispose();
	});

	// React to options changes
	$effect(() => {
		if (chart && options) {
			chart.setOption(options, { notMerge: true });
		}
	});

	// Re-init on theme change
	$effect(() => {
		const t = $theme;
		if (chart && echartsModule && container) {
			chart.dispose();
			chart = echartsModule.init(container, t === 'dark' ? 'dark' : undefined, {
				renderer: 'canvas',
			});
			chart.setOption(options);
			if (onclick) chart.on('click', onclick);
		}
	});

	// ─── PNG Export (EXP-010, EXP-011) ────────────────────────────
	function exportPNG() {
		if (!chart) return;

		// EXP-011: Temporarily inject subtitle with model name + date
		const modelName = $model?.name ?? 'SYNAMO';
		const chartTitle = title || 'Chart';
		const dateStr = new Date().toLocaleString('de-DE', {
			day: '2-digit', month: '2-digit', year: 'numeric',
			hour: '2-digit', minute: '2-digit'
		});
		const prevOption = chart.getOption();
		chart.setOption({
			title: {
				text: chartTitle,
				subtext: `${modelName} — ${dateStr}`,
				left: 'center',
				textStyle: { fontSize: 16 },
				subtextStyle: { fontSize: 11, color: chartTextColor($theme === 'dark') }
			}
		});

		const url = chart.getDataURL({
			type: 'png',
			pixelRatio: 2,
			backgroundColor: chartBackground($theme === 'dark'),
		});

		// Restore original options
		chart.setOption(prevOption as any, { notMerge: true });

		const a = document.createElement('a');
		a.href = url;
		a.download = `${modelName.toLowerCase().replace(/\s+/g, '-')}_${chartTitle.toLowerCase().replace(/\s+/g, '-')}_${new Date().toISOString().slice(0, 10)}.png`;
		a.click();
	}
</script>

<div class="echart-container">
	<div class="echart-toolbar">
		{#if title}
			<span class="echart-title">{title}</span>
		{/if}
		<button class="btn btn-sm btn-icon echart-export" onclick={exportPNG} title="Als PNG exportieren (Retina)" aria-label="Export PNG">
			📷
		</button>
	</div>
	<div bind:this={container} class="echart-wrapper" style:height></div>
</div>

<style>
	.echart-container {
		position: relative;
	}

	.echart-toolbar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 0 var(--space-1);
		min-height: 24px;
	}

	.echart-title {
		font-size: var(--text-xs);
		font-weight: 600;
		color: var(--text-secondary);
		text-transform: uppercase;
		letter-spacing: 0.04em;
	}

	.echart-export {
		opacity: 0.4;
		transition: opacity 0.12s;
	}

	.echart-container:hover .echart-export {
		opacity: 1;
	}

	.echart-wrapper {
		width: 100%;
		min-height: 200px;
	}
</style>
