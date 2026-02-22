<!-- =====================================================================
     KeyboardShortcutsHelp.svelte
     Zeigt alle verfügbaren Tastenkürzel in einem Modal-Dialog.
     Trigger: "?" Taste drücken
     ===================================================================== -->
<script lang="ts">
	let { open = $bindable(false) }: { open: boolean } = $props();

	const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.userAgent);
	const mod = isMac ? '⌘' : 'Ctrl';

	const sections = [
		{
			title: 'Allgemein',
			shortcuts: [
				{ keys: `${mod}+Z`, label: 'Rückgängig (Undo)' },
				{ keys: `${mod}+Shift+Z`, label: 'Wiederherstellen (Redo)' },
				{ keys: `${mod}+Y`, label: 'Wiederherstellen (Redo)' },
				{ keys: `${mod}+N`, label: 'Neues Modell' },
				{ keys: `${mod}+E`, label: 'Modell exportieren (JSON)' },
				{ keys: '?', label: 'Tastenkürzel anzeigen' },
			],
		},
		{
			title: 'Canvas-Editor',
			shortcuts: [
				{ keys: `${mod}+C`, label: 'Stage kopieren' },
				{ keys: `${mod}+V`, label: 'Stage einfügen' },
				{ keys: 'Entf / ⌫', label: 'Selektierte Stage/Edge löschen' },
				{ keys: 'Escape', label: 'Selektion aufheben' },
				{ keys: 'Leertaste', label: 'Pan-Modus (gedrückt halten)' },
				{ keys: `${mod}+0`, label: 'Fit to View' },
				{ keys: 'Mausrad', label: 'Zoom' },
				{ keys: 'Doppelklick', label: 'Schnell-Hinzufügen (leerer Canvas)' },
			],
		},
		{
			title: 'Simulation',
			shortcuts: [
				{ keys: 'Toolbar', label: 'Start / Pause / Stop / Step' },
				{ keys: 'Slider', label: 'Geschwindigkeit: 0.5x – Max' },
				{ keys: 'Seek', label: 'Zeitachse scrubben (nach Abschluss)' },
			],
		},
	];

	function handleKeydown(e: KeyboardEvent) {
		if (e.key === 'Escape') open = false;
	}
</script>

{#if open}
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div class="shortcuts-overlay" onkeydown={handleKeydown}>
		<!-- svelte-ignore a11y_click_events_have_key_events -->
		<div class="shortcuts-backdrop" onclick={() => (open = false)}></div>
		<div class="shortcuts-dialog" role="dialog" aria-label="Tastenkürzel">
			<div class="shortcuts-header">
				<h2>Tastenkürzel</h2>
				<button class="btn btn-icon btn-sm" onclick={() => (open = false)} title="Schließen">✕</button>
			</div>

			<div class="shortcuts-body">
				{#each sections as section}
					<div class="shortcut-section">
						<h3>{section.title}</h3>
						<div class="shortcut-list">
							{#each section.shortcuts as shortcut}
								<div class="shortcut-row">
									<kbd class="shortcut-keys">{shortcut.keys}</kbd>
									<span class="shortcut-label">{shortcut.label}</span>
								</div>
							{/each}
						</div>
					</div>
				{/each}
			</div>

			<div class="shortcuts-footer">
				Drücke <kbd>?</kbd> zum Ein-/Ausblenden
			</div>
		</div>
	</div>
{/if}

<style>
	.shortcuts-overlay {
		position: fixed;
		inset: 0;
		z-index: 9999;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.shortcuts-backdrop {
		position: absolute;
		inset: 0;
		background: rgba(0, 0, 0, 0.4);
	}

	.shortcuts-dialog {
		position: relative;
		width: 480px;
		max-height: 80vh;
		background: var(--bg-panel);
		border: 1px solid var(--border-color);
		border-radius: var(--radius-lg);
		box-shadow: var(--shadow-lg);
		display: flex;
		flex-direction: column;
		overflow: hidden;
	}

	.shortcuts-header {
		padding: var(--space-4) var(--space-5);
		border-bottom: 1px solid var(--border-color);
		display: flex;
		align-items: center;
		justify-content: space-between;
	}

	.shortcuts-header h2 {
		font-size: var(--text-lg);
		font-weight: 600;
		color: var(--text-primary);
	}

	.shortcuts-body {
		padding: var(--space-4) var(--space-5);
		overflow-y: auto;
		display: flex;
		flex-direction: column;
		gap: var(--space-5);
	}

	.shortcut-section h3 {
		font-size: var(--text-xs);
		font-weight: 600;
		color: var(--text-secondary);
		text-transform: uppercase;
		letter-spacing: 0.06em;
		margin-bottom: var(--space-2);
	}

	.shortcut-list {
		display: flex;
		flex-direction: column;
		gap: 6px;
	}

	.shortcut-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-3);
	}

	.shortcut-keys {
		font-family: var(--font-mono);
		font-size: var(--text-xs);
		background: var(--bg-hover);
		border: 1px solid var(--border-color);
		border-radius: var(--radius-sm);
		padding: 2px 8px;
		min-width: 80px;
		text-align: center;
		color: var(--text-primary);
		white-space: nowrap;
	}

	.shortcut-label {
		font-size: var(--text-sm);
		color: var(--text-secondary);
		flex: 1;
		text-align: right;
	}

	.shortcuts-footer {
		padding: var(--space-3) var(--space-5);
		border-top: 1px solid var(--border-color);
		text-align: center;
		font-size: var(--text-xs);
		color: var(--text-tertiary);
	}

	.shortcuts-footer kbd {
		font-family: var(--font-mono);
		background: var(--bg-hover);
		border: 1px solid var(--border-color);
		border-radius: 3px;
		padding: 1px 5px;
		font-size: var(--text-xs);
	}
</style>
