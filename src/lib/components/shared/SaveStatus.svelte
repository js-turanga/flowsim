<script lang="ts">
	import type { SaveStatus } from '$lib/persistence/model-store';

	type Props = {
		status: SaveStatus;
	};

	let { status }: Props = $props();

	const labels: Record<SaveStatus, string> = {
		idle: '',
		saving: 'Speichert…',
		saved: 'Gespeichert ✓',
		error: 'Nicht gespeichert ●',
	};
</script>

{#if status !== 'idle'}
	<span class="save-status {status}">
		{labels[status]}
	</span>
{/if}

<style>
	.save-status {
		font-size: var(--text-xs);
		padding: 2px 8px;
		border-radius: var(--radius-sm);
		transition: opacity 0.3s;
	}
	.saving { color: var(--text-tertiary); }
	.saved { color: var(--green-600); opacity: 0.8; }
	.error { color: var(--red-600); }
</style>
