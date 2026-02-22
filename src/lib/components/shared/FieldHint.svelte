<!-- =====================================================================
     FieldHint.svelte – UX-010/011
     Klickbarer (?) Hinweis neben Formularfeldern.
     Zeigt kontextsensitive Hilfe in Lean-Terminologie.
     ===================================================================== -->
<script lang="ts">
	let { text }: { text: string } = $props();
	let show = $state(false);
	let hintRef = $state<HTMLElement | null>(null);

	function toggle(e: MouseEvent) {
		e.stopPropagation();
		show = !show;
	}

	function handleClickOutside(e: MouseEvent) {
		if (hintRef && !hintRef.contains(e.target as Node)) {
			show = false;
		}
	}
</script>

<svelte:window onclick={handleClickOutside} />

<span class="field-hint-wrapper" bind:this={hintRef}>
	<!-- svelte-ignore a11y_click_events_have_key_events -->
	<span
		class="field-hint-trigger"
		role="button"
		tabindex="-1"
		aria-label="Hilfe"
		onclick={toggle}
		onmouseenter={() => show = true}
		onmouseleave={() => show = false}
	>?</span>

	{#if show}
		<div class="field-hint-popup" role="tooltip">
			<div class="field-hint-arrow"></div>
			<div class="field-hint-text">{text}</div>
		</div>
	{/if}
</span>

<style>
	.field-hint-wrapper {
		position: relative;
		display: inline-flex;
		align-items: center;
		margin-left: 4px;
	}

	.field-hint-trigger {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 14px;
		height: 14px;
		border-radius: 50%;
		background: var(--gray-200);
		color: var(--gray-600);
		font-size: 10px;
		font-weight: 600;
		cursor: help;
		transition: background 0.15s, color 0.15s;
		user-select: none;
		line-height: 1;
	}

	.field-hint-trigger:hover {
		background: var(--blue-500);
		color: white;
	}

	.field-hint-popup {
		position: absolute;
		bottom: calc(100% + 8px);
		left: 50%;
		transform: translateX(-50%);
		z-index: 1000;
		width: 240px;
		padding: 8px 10px;
		background: var(--gray-900);
		color: var(--gray-50);
		font-size: var(--text-xs);
		line-height: 1.5;
		border-radius: var(--radius-md);
		box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
		pointer-events: none;
		animation: hint-in 0.15s ease-out;
	}

	.field-hint-arrow {
		position: absolute;
		top: 100%;
		left: 50%;
		transform: translateX(-50%);
		width: 0;
		height: 0;
		border-left: 6px solid transparent;
		border-right: 6px solid transparent;
		border-top: 6px solid var(--gray-900);
	}

	.field-hint-text {
		white-space: normal;
	}

	@keyframes hint-in {
		from { opacity: 0; transform: translateX(-50%) translateY(4px); }
		to { opacity: 1; transform: translateX(-50%) translateY(0); }
	}
</style>
