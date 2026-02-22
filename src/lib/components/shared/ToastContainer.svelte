<script lang="ts">
	import { toasts, removeToast } from '$stores/ui';
</script>

{#if $toasts.length > 0}
	<div class="toast-container">
		{#each $toasts as toast (toast.id)}
			<div class="toast toast-{toast.type} fade-in" role="alert">
				<span class="toast-msg">{toast.message}</span>
				<button class="toast-close" onclick={() => removeToast(toast.id)}>×</button>
			</div>
		{/each}
	</div>
{/if}

<style>
	.toast-container {
		position: fixed; bottom: var(--space-4); right: var(--space-4);
		display: flex; flex-direction: column; gap: var(--space-2);
		z-index: 100; max-width: 360px;
	}
	.toast {
		display: flex; align-items: center; gap: var(--space-2);
		padding: var(--space-3) var(--space-4); border-radius: var(--radius-md);
		box-shadow: var(--shadow-lg); font-size: var(--text-sm);
	}
	.toast-success { background: color-mix(in srgb, var(--emerald-500) 12%, var(--bg-panel)); color: var(--emerald-600); border: 1px solid var(--emerald-300); }
	.toast-error { background: var(--bg-danger-subtle); color: var(--red-600); border: 1px solid var(--red-300); }
	.toast-warning { background: color-mix(in srgb, var(--amber-500) 12%, var(--bg-panel)); color: #d97706; border: 1px solid var(--amber-300); }
	.toast-info { background: var(--bg-blue-subtle); color: var(--blue-600); border: 1px solid var(--blue-300, #bfdbfe); }
	.toast-msg { flex: 1; }
	.toast-close {
		border: none; background: transparent; cursor: pointer;
		font-size: 16px; color: inherit; opacity: 0.6; padding: 0;
	}
	.toast-close:hover { opacity: 1; }
</style>
