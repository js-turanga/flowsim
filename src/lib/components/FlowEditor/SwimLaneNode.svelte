<!--
  ED-053: SwimLane Node
  Rendered as a wide colored band in the SvelteFlow canvas.
  Non-interactive: not draggable, not connectable.
-->
<script lang="ts">
	import type { SwimLane } from '$lib/types';
	import { selectedLaneId } from '$stores/model';
	import { showLanes } from '$stores/ui';

	type Props = {
		data: {
			lane: SwimLane;
			width: number;
			height: number;
			orientation: 'horizontal' | 'vertical';
			nodeCount: number;
		}
	};

	let { data }: Props = $props();
	const isSelected = $derived($selectedLaneId === data.lane.id);

	function handleClick(e: MouseEvent) {
		e.stopPropagation();
		selectedLaneId.set(data.lane.id);
	}

	// Parse the lane color and create a subtle tint
	const bgColor = $derived(data.lane.color ?? '#dbeafe');

	// Dark mode detection
	const isDark = $derived(
		typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
	);

	// Adjust opacity for dark mode
	const bgOpacity = $derived(isDark ? 0.08 : 0.35);
	const borderOpacity = $derived(isDark ? 0.15 : 0.5);
</script>

{#if $showLanes}
<!-- svelte-ignore a11y_click_events_have_key_events -->
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
	class="swimlane-node"
	class:selected={isSelected}
	style:width="{data.width}px"
	style:height="{data.height}px"
	style:--lane-color={bgColor}
	style:--lane-bg-opacity={bgOpacity}
	style:--lane-border-opacity={borderOpacity}
	onclick={handleClick}
>
	<!-- Lane header -->
	<div class="lane-header" class:vertical={data.orientation === 'vertical'}>
		<span class="lane-name">{data.lane.name}</span>
		{#if data.nodeCount > 0}
			<span class="lane-count">{data.nodeCount}</span>
		{/if}
	</div>

	<!-- Subtle grid pattern inside -->
	<div class="lane-body"></div>
</div>
{:else}
	<div class="swimlane-hidden"></div>
{/if}

<style>
	.swimlane-node {
		position: relative;
		background: color-mix(in srgb, var(--lane-color) calc(var(--lane-bg-opacity) * 100%), transparent);
		border: 1px dashed color-mix(in srgb, var(--lane-color) calc(var(--lane-border-opacity) * 100%), transparent);
		border-radius: 6px;
		pointer-events: all;
		cursor: pointer;
		transition: border-color 0.15s, box-shadow 0.15s;
	}

	.swimlane-node:hover {
		border-color: color-mix(in srgb, var(--lane-color) 70%, transparent);
	}

	.swimlane-node.selected {
		border-color: color-mix(in srgb, var(--lane-color) 80%, transparent);
		border-style: solid;
		box-shadow: 0 0 0 2px color-mix(in srgb, var(--lane-color) 30%, transparent);
	}

	.lane-header {
		position: absolute;
		top: 0;
		left: 0;
		display: flex;
		align-items: center;
		gap: 6px;
		padding: 6px 12px;
		background: color-mix(in srgb, var(--lane-color) calc(var(--lane-border-opacity) * 100%), transparent);
		border-radius: 6px 0 6px 0;
		pointer-events: none;
	}

	.lane-header.vertical {
		writing-mode: vertical-lr;
		text-orientation: mixed;
		top: 0;
		left: 0;
		padding: 12px 6px;
		border-radius: 6px 0 0 6px;
	}

	.lane-name {
		font-size: 11px;
		font-weight: 600;
		color: var(--text-primary, #1f2937);
		letter-spacing: 0.02em;
		text-transform: uppercase;
		white-space: nowrap;
		user-select: none;
	}

	.lane-count {
		font-size: 10px;
		font-weight: 500;
		color: var(--text-secondary, #6b7280);
		background: var(--bg-panel, white);
		padding: 0 5px;
		border-radius: 8px;
		line-height: 16px;
	}

	.lane-body {
		width: 100%;
		height: 100%;
	}

	.swimlane-hidden {
		display: none;
	}
</style>
