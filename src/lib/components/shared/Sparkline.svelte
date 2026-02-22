<script lang="ts">
	type Props = {
		data: number[];
		width?: number;
		height?: number;
		color?: string;
		showArea?: boolean;
	};

	let { data, width = 80, height = 30, color = 'var(--blue-500)', showArea = true }: Props = $props();

	const points = $derived((() => {
		if (data.length < 2) return '';
		const min = Math.min(...data);
		const max = Math.max(...data);
		const range = max - min || 1;
		const stepX = width / (data.length - 1);
		return data.map((v, i) => {
			const x = i * stepX;
			const y = height - ((v - min) / range) * (height - 4) - 2;
			return `${x.toFixed(1)},${y.toFixed(1)}`;
		}).join(' ');
	})());

	const areaPath = $derived((() => {
		if (data.length < 2) return '';
		const min = Math.min(...data);
		const max = Math.max(...data);
		const range = max - min || 1;
		const stepX = width / (data.length - 1);
		const pts = data.map((v, i) => {
			const x = i * stepX;
			const y = height - ((v - min) / range) * (height - 4) - 2;
			return `${x.toFixed(1)},${y.toFixed(1)}`;
		});
		return `M0,${height} L${pts.join(' L')} L${width},${height} Z`;
	})());

	const trend = $derived((() => {
		if (data.length < 2) return 'stable';
		const recent = data.slice(-5);
		const first = recent[0];
		const last = recent[recent.length - 1];
		const diff = last - first;
		if (Math.abs(diff) < first * 0.05) return 'stable';
		return diff > 0 ? 'up' : 'down';
	})());

	const trendSymbol = $derived(
		trend === 'up' ? '↑' : trend === 'down' ? '↓' : '→'
	);

	const trendColor = $derived(
		trend === 'up' ? 'var(--red-500)' :
		trend === 'down' ? 'var(--emerald-500)' :
		'var(--text-tertiary)'
	);
</script>

<span class="sparkline-wrap" title="Trend: {trendSymbol}">
	<svg {width} {height} class="sparkline" viewBox="0 0 {width} {height}">
		{#if showArea && areaPath}
			<path d={areaPath} fill={color} opacity="0.1" />
		{/if}
		{#if points}
			<polyline
				{points}
				fill="none"
				stroke={color}
				stroke-width="1.5"
				stroke-linecap="round"
				stroke-linejoin="round"
			/>
		{/if}
	</svg>
	<span class="trend-indicator" style:color={trendColor}>{trendSymbol}</span>
</span>

<style>
	.sparkline-wrap {
		display: inline-flex;
		align-items: center;
		gap: 3px;
		vertical-align: middle;
	}

	.sparkline {
		flex-shrink: 0;
	}

	.trend-indicator {
		font-size: 10px;
		font-weight: 700;
		line-height: 1;
	}
</style>
