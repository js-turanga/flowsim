<script lang="ts">
	import type { Writable } from 'svelte/store';

	type Props = {
		widthStore: Writable<number>;
		side: 'left' | 'right';
		minWidth?: number;
		maxWidth?: number;
	};

	let { widthStore, side, minWidth = 180, maxWidth = 500 }: Props = $props();

	let dragging = $state(false);
	let startX = 0;
	let startWidth = 0;

	function onPointerDown(e: PointerEvent) {
		dragging = true;
		startX = e.clientX;
		widthStore.subscribe(w => { startWidth = w; })();
		(e.target as HTMLElement).setPointerCapture(e.pointerId);
	}

	function onPointerMove(e: PointerEvent) {
		if (!dragging) return;
		const dx = e.clientX - startX;
		const newWidth = side === 'left'
			? startWidth + dx
			: startWidth - dx;
		const clamped = Math.max(minWidth, Math.min(maxWidth, newWidth));
		widthStore.set(clamped);
	}

	function onPointerUp() {
		dragging = false;
	}
</script>

<div
	class="panel-divider"
	class:dragging
	class:left={side === 'left'}
	class:right={side === 'right'}
	onpointerdown={onPointerDown}
	onpointermove={onPointerMove}
	onpointerup={onPointerUp}
	role="separator"
	aria-orientation="vertical"
	aria-label="Panel-Breite anpassen"
></div>

<style>
	.panel-divider {
		width: 5px;
		cursor: col-resize;
		background: transparent;
		flex-shrink: 0;
		position: relative;
		z-index: 10;
		transition: background 0.1s;
	}

	.panel-divider:hover,
	.panel-divider.dragging {
		background: var(--blue-400);
		opacity: 0.5;
	}

	.panel-divider::after {
		content: '';
		position: absolute;
		top: 50%;
		left: 50%;
		transform: translate(-50%, -50%);
		width: 3px;
		height: 20px;
		border-radius: 2px;
		background: var(--gray-300);
		opacity: 0;
		transition: opacity 0.1s;
	}

	.panel-divider:hover::after {
		opacity: 1;
	}
</style>
