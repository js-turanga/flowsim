<script lang="ts">
	/**
	 * ConfirmDialog – Wiederverwendbarer Bestätigungsdialog
	 * Ersetzt window.confirm() mit gestyltem Modal.
	 * Usage:
	 *   <ConfirmDialog bind:this={dialog} />
	 *   dialog.ask({ title, message, confirmLabel, danger }).then(ok => { ... })
	 */

	let open = $state(false);
	let title = $state('Bestätigen');
	let message = $state('');
	let confirmLabel = $state('Bestätigen');
	let cancelLabel = $state('Abbrechen');
	let danger = $state(false);
	let resolve: ((ok: boolean) => void) | null = null;

	export function ask(opts: {
		title?: string;
		message: string;
		confirmLabel?: string;
		cancelLabel?: string;
		danger?: boolean;
	}): Promise<boolean> {
		title = opts.title ?? 'Bestätigen';
		message = opts.message;
		confirmLabel = opts.confirmLabel ?? 'Bestätigen';
		cancelLabel = opts.cancelLabel ?? 'Abbrechen';
		danger = opts.danger ?? false;
		open = true;

		return new Promise<boolean>((res) => {
			resolve = res;
		});
	}

	function handleConfirm() {
		open = false;
		resolve?.(true);
		resolve = null;
	}

	function handleCancel() {
		open = false;
		resolve?.(false);
		resolve = null;
	}

	function handleKeydown(e: KeyboardEvent) {
		if (e.key === 'Escape') handleCancel();
		if (e.key === 'Enter') handleConfirm();
	}
</script>

{#if open}
	<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
	<div
		class="dialog-backdrop"
		role="dialog"
		aria-modal="true"
		aria-labelledby="confirm-title"
		aria-describedby="confirm-message"
		onkeydown={handleKeydown}
	>
		<!-- svelte-ignore a11y_no_static_element_interactions -->
		<div class="dialog-overlay" onclick={handleCancel}></div>
		<div class="dialog-card">
			<h3 id="confirm-title" class="dialog-title" class:danger>
				{#if danger}<span class="danger-icon">⚠</span>{/if}
				{title}
			</h3>
			<p id="confirm-message" class="dialog-message">{message}</p>
			<div class="dialog-actions">
				<button class="btn dialog-cancel" onclick={handleCancel}>
					{cancelLabel}
				</button>
				<button
					class="btn {danger ? 'btn-danger' : 'btn-primary'} dialog-confirm"
					onclick={handleConfirm}
				>
					{confirmLabel}
				</button>
			</div>
		</div>
	</div>
{/if}

<style>
	.dialog-backdrop {
		position: fixed;
		inset: 0;
		z-index: 500;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: var(--space-4);
	}

	.dialog-overlay {
		position: absolute;
		inset: 0;
		background: rgba(0, 0, 0, 0.45);
		backdrop-filter: blur(2px);
	}

	.dialog-card {
		position: relative;
		background: var(--bg-panel);
		border: 1px solid var(--border-color);
		border-radius: var(--radius-xl, 12px);
		padding: var(--space-5, 24px);
		max-width: 420px;
		width: 100%;
		box-shadow: 0 16px 48px rgba(0, 0, 0, 0.25);
		animation: dialog-in 0.15s ease-out;
	}

	@keyframes dialog-in {
		from { opacity: 0; transform: scale(0.96) translateY(8px); }
		to   { opacity: 1; transform: scale(1) translateY(0); }
	}

	.dialog-title {
		font-size: 1rem;
		font-weight: 600;
		color: var(--text-primary);
		margin: 0 0 var(--space-2);
		display: flex;
		align-items: center;
		gap: var(--space-2);
	}

	.dialog-title.danger { color: var(--red-500); }

	.danger-icon { font-size: 18px; }

	.dialog-message {
		font-size: var(--text-sm);
		color: var(--text-secondary);
		margin: 0 0 var(--space-5);
		line-height: 1.5;
	}

	.dialog-actions {
		display: flex;
		gap: var(--space-2);
		justify-content: flex-end;
	}

	.dialog-cancel {
		min-width: 80px;
	}

	.dialog-confirm {
		min-width: 100px;
		font-weight: 600;
	}
</style>
