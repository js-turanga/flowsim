<script lang="ts">
	import '../app.css';
	import Sidebar from '$components/Sidebar/Sidebar.svelte';
	import PropertiesPanel from '$components/Properties/PropertiesPanel.svelte';
	import ToastContainer from '$components/shared/ToastContainer.svelte';
	import SaveStatus from '$components/shared/SaveStatus.svelte';
	import SyncStatus from '$components/shared/SyncStatus.svelte';
	import PanelDivider from '$components/shared/PanelDivider.svelte';
	import WelcomeScreen from '$components/shared/WelcomeScreen.svelte';
	import ValidationBar from '$components/shared/ValidationBar.svelte';
	import KeyboardShortcutsHelp from '$components/shared/KeyboardShortcutsHelp.svelte';
	import { showSidebar, showProperties, editorMode, theme, clipboard, addToast, sidebarWidth, propertiesWidth } from '$stores/ui';
	import {
		model, canUndo, canRedo, undo, redo, resetModel,
		exportModelJSON, importModelJSON, duplicateModel,
		selectedNodeId, selectedFlowId,
		nodes as modelNodes, flows as modelFlows,
		addNode, addFlow, removeNode, removeFlow, nodePositions
	} from '$stores/model';
	import { simulationState } from '$stores/simulation';
	import { validationErrors } from '$stores/model';
	import { scheduleAutoSave, cancelAutoSave, type SaveStatus as SaveStatusType } from '$lib/persistence/model-store';
	import { onDestroy, onMount } from 'svelte';
	import { get } from 'svelte/store';

	let { children } = $props();
	let saveStatus = $state<SaveStatusType>('idle');
	let showWelcome = $state(false);
	let showShortcuts = $state(false);

	onMount(() => {
		const dismissed = localStorage.getItem('synamo:welcome-dismissed');
		if (!dismissed) {
			showWelcome = true;
		}
	});

	// Auto-save on model changes
	const unsubscribe = model.subscribe(($m) => {
		scheduleAutoSave($m, (s) => {
			saveStatus = s;
			if (s === 'saved') {
				setTimeout(() => { saveStatus = 'idle'; }, 2000);
			}
		});
	});

	onDestroy(() => {
		unsubscribe();
		cancelAutoSave();
	});

	// ─── Keyboard Shortcuts ───────────────────────────────────────────
	function handleKeydown(e: KeyboardEvent) {
		const meta = e.ctrlKey || e.metaKey;
		const target = e.target as HTMLElement;
		const isInput = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT';

		// Undo/Redo (always)
		if (meta && e.key === 'z' && !e.shiftKey) { e.preventDefault(); undo(); return; }
		if (meta && e.key === 'z' && e.shiftKey) { e.preventDefault(); redo(); return; }
		if (meta && e.key === 'y') { e.preventDefault(); redo(); return; }

		// Skip remaining shortcuts when in input fields
		if (isInput) return;

		// New model
		if (meta && e.key === 'n') {
			e.preventDefault();
			if (confirm('Neues Modell erstellen? Ungespeicherte Änderungen gehen verloren.')) resetModel();
			return;
		}
		// Export
		if (meta && e.key === 'e') { e.preventDefault(); handleExport(); return; }

		// Copy (ED-004)
		if (meta && e.key === 'c') {
			e.preventDefault();
			handleCopy();
			return;
		}
		// Paste (ED-004)
		if (meta && e.key === 'v') {
			e.preventDefault();
			handlePaste();
			return;
		}

		// Escape – deselect all (NAV-006)
		if (e.key === 'Escape') {
			selectedNodeId.set(null);
			selectedFlowId.set(null);
			return;
		}

		// Ctrl+0 – Fit to View (ED-002)
		if (meta && e.key === '0') {
			e.preventDefault();
			// Dispatch custom event for FlowCanvas to handle
			window.dispatchEvent(new CustomEvent('synamo:fit-view'));
			return;
		}

		// ? – Tastenkürzel-Hilfe
		if (e.key === '?') {
			showShortcuts = !showShortcuts;
			return;
		}
	}

	// ─── Copy/Paste Logic (ED-004) ────────────────────────────────────
	function handleCopy() {
		const nodeId = $selectedNodeId;
		if (!nodeId) return;
		const node = $modelNodes.find(n => n.id === nodeId);
		if (!node) return;
		const relatedFlows = $modelFlows.filter(f => f.from === nodeId || f.to === nodeId);
		clipboard.set({ nodes: [{ ...node }], flows: relatedFlows.map(f => ({ ...f })) });
		addToast('info', 'Kopiert');
	}

	function handlePaste() {
		const clip = get(clipboard);
		if (!clip?.nodes?.length) return;
		for (const node of clip.nodes) {
			const pos = $nodePositions[node.id];
			addNode(node.type, node.name + ' (Kopie)', pos ? { x: pos.x + 40, y: pos.y + 40 } : undefined);
		}
		addToast('success', 'Eingefügt');
	}

	// ─── Export/Import ────────────────────────────────────────────────
	function handleExport() {
		const json = exportModelJSON();
		const blob = new Blob([json], { type: 'application/json' });
		const url = URL.createObjectURL(blob);
		const a = document.createElement('a');
		a.href = url;
		a.download = `${$model.name.toLowerCase().replace(/\s+/g, '-')}.synamo.json`;
		a.click();
		URL.revokeObjectURL(url);
		addToast('success', 'Modell exportiert.');
	}

	async function handleImport() {
		const input = document.createElement('input');
		input.type = 'file';
		input.accept = '.json,.synamo.json';
		input.onchange = async () => {
			const file = input.files?.[0];
			if (!file) return;
			try {
				const text = await file.text();
				const data = JSON.parse(text);
				// Basic structural validation
				const modelData = data.model ?? data;
				if (!modelData.nodes || !Array.isArray(modelData.nodes)) {
					addToast('error', 'Ungültige Datei: Keine Prozessschritte gefunden.');
					return;
				}
				if (!modelData.flows || !Array.isArray(modelData.flows)) {
					addToast('error', 'Ungültige Datei: Keine Verbindungen gefunden.');
					return;
				}
				importModelJSON(text);
				addToast('success', `Modell "${modelData.name || 'Importiert'}" erfolgreich geladen.`);
			} catch (e) {
				addToast('error', 'Import fehlgeschlagen: Ungültiges JSON-Format.');
			}
		};
		input.click();
	}

	function handleDuplicate() {
		const dupe = duplicateModel();
		addToast('success', `Modell dupliziert: "${dupe.name}"`);
	}

	const modeLabels = { modeling: 'Modellierung', simulation: 'Simulation', analysis: 'Analyse' };
</script>

<svelte:window onkeydown={handleKeydown} />

<div class="app-layout">
	<!-- ─── Header ──────────────────────────────────────────────────────── -->
	<header class="app-header">
		<div class="header-left">
			<span class="app-logo">SYNAMO</span>
			<span class="header-sep"></span>
			<input
				class="model-name-input"
				type="text"
				bind:value={$model.name}
				spellcheck="false"
			/>
			<SaveStatus status={saveStatus} />
			<SyncStatus />
		</div>

		<div class="header-center">
			{#each (['modeling', 'simulation', 'analysis'] as const) as mode}
				<button
					class="mode-tab"
					class:active={$editorMode === mode}
					onclick={() => editorMode.set(mode)}
					disabled={mode === 'simulation' && $simulationState === 'running'}
					aria-label="Modus: {modeLabels[mode]}"
				>
					{modeLabels[mode]}
				</button>
			{/each}
		</div>

		<div class="header-right">
			<!-- Keyboard shortcuts help -->
			<button
				class="btn btn-icon btn-sm"
				onclick={() => (showShortcuts = true)}
				title="Tastenkürzel (?)"
				aria-label="Tastenkürzel anzeigen"
			>
				⌨
			</button>
			<!-- Theme toggle (NAV-004) -->
			<button
				class="btn btn-icon btn-sm"
				onclick={() => theme.toggle()}
				title={$theme === 'light' ? 'Dark Mode' : 'Light Mode'}
				aria-label="Theme wechseln"
			>
				{$theme === 'light' ? '🌙' : '☀'}
			</button>
			<span class="header-sep"></span>
			<button class="btn btn-icon btn-sm" onclick={() => showSidebar.update(v => !v)} title="Sidebar ein-/ausblenden" aria-label="Sidebar toggle" class:toggled={$showSidebar}>
				☰
			</button>
			<button class="btn btn-icon btn-sm" onclick={() => showProperties.update(v => !v)} title="Properties ein-/ausblenden" aria-label="Properties toggle" class:toggled={$showProperties}>
				⚙
			</button>
			<span class="header-sep"></span>
			<button class="btn btn-icon btn-sm" onclick={undo} disabled={!$canUndo} title="Undo (Ctrl+Z)" aria-label="Rückgängig">
				↶
			</button>
			<button class="btn btn-icon btn-sm" onclick={redo} disabled={!$canRedo} title="Redo (Ctrl+Shift+Z)" aria-label="Wiederholen">
				↷
			</button>
			<span class="header-sep"></span>
			<button class="btn btn-sm" onclick={handleImport}>Import</button>
			<button class="btn btn-sm" onclick={handleExport}>Export</button>
			<button class="btn btn-sm" onclick={handleDuplicate} title="Modell duplizieren (für Szenario-Vergleich)">Duplizieren</button>
		</div>
	</header>

	<!-- ─── Main Content ────────────────────────────────────────────────── -->
	<div class="app-body">
		{#if $showSidebar}
			<aside class="app-sidebar" style:width="{$sidebarWidth}px">
				<Sidebar />
			</aside>
			<PanelDivider widthStore={sidebarWidth} side="left" />
		{/if}

		<main class="app-canvas">
			{@render children()}
		</main>

		{#if $showProperties}
			<PanelDivider widthStore={propertiesWidth} side="right" />
			<aside class="app-properties" style:width="{$propertiesWidth}px">
				<PropertiesPanel />
			</aside>
		{/if}
	</div>

	<!-- ─── Bottom Validation Bar (UX-020) ─────────────────────────────── -->
	{#if $editorMode === 'modeling'}
		<ValidationBar onNavigate={(nodeId) => { selectedNodeId.set(nodeId); }} />
	{/if}

	<ToastContainer />
</div>

{#if showWelcome}
	<WelcomeScreen onDismiss={() => showWelcome = false} />
{/if}

<KeyboardShortcutsHelp bind:open={showShortcuts} />

<style>
	.app-layout {
		display: flex;
		flex-direction: column;
		height: 100vh;
		width: 100vw;
		overflow: hidden;
	}

	/* ─── Header ───────────────────────────────────────────────────── */

	.app-header {
		height: var(--header-height);
		border-bottom: 1px solid var(--border-color);
		background: var(--bg-panel);
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 0 var(--space-4);
		flex-shrink: 0;
	}

	.header-left,
	.header-center,
	.header-right {
		display: flex;
		align-items: center;
		gap: var(--space-2);
	}

	.app-logo {
		font-family: var(--font-mono);
		font-weight: 600;
		font-size: var(--text-md);
		letter-spacing: 0.08em;
		color: var(--blue-600);
	}

	.header-sep {
		width: 1px;
		height: 18px;
		background: var(--border-color);
		margin: 0 var(--space-2);
	}

	.model-name-input {
		border: none;
		background: transparent;
		font-family: var(--font-display);
		font-size: var(--text-md);
		font-weight: 500;
		color: var(--text-primary);
		padding: 2px 6px;
		border-radius: var(--radius-sm);
		width: 200px;
	}

	.model-name-input:hover {
		background: var(--bg-hover);
	}

	.model-name-input:focus {
		outline: none;
		background: var(--bg-panel);
		box-shadow: 0 0 0 2px rgba(59, 130, 246, 0.15);
	}

	.mode-tab {
		padding: 4px 14px;
		border: 1px solid transparent;
		border-radius: var(--radius-sm);
		background: transparent;
		font-family: var(--font-body);
		font-size: var(--text-sm);
		font-weight: 500;
		color: var(--text-secondary);
		cursor: pointer;
		transition: all 0.12s;
	}

	.mode-tab:hover {
		color: var(--text-primary);
		background: var(--bg-hover);
	}

	.mode-tab.active {
		color: var(--blue-600);
		background: var(--bg-blue-subtle);
		border-color: var(--border-blue-subtle);
	}

	.mode-tab:disabled {
		opacity: 0.4;
		cursor: not-allowed;
	}

	:global(.btn.toggled) {
		color: var(--blue-600);
		background: var(--bg-blue-subtle);
	}

	/* ─── Body ────────────────────────────────────────────────────── */

	.app-body {
		display: flex;
		flex: 1;
		overflow: hidden;
	}

	.app-sidebar {
		border-right: 1px solid var(--border-color);
		background: var(--bg-panel);
		overflow-y: auto;
		flex-shrink: 0;
	}

	.app-canvas {
		flex: 1;
		overflow: hidden;
		position: relative;
	}

	.app-properties {
		border-left: 1px solid var(--border-color);
		background: var(--bg-panel);
		overflow-y: auto;
		flex-shrink: 0;
	}
</style>
