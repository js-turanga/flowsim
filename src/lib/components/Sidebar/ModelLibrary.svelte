<script lang="ts">
	import { onMount } from 'svelte';
	import { formatDate } from '$utils/format';
	import {
		listModels,
		loadModel,
		deleteModel,
		exportModelAsJSON,
		importModelFromJSON,
		saveModel,
		getVersionHistory,
		restoreVersion,
		listServerModels,
		loadModelFromServer,
		deleteServerModel,
		type ServerModelSummary,
	} from '$lib/persistence/model-store';
	import { processModel, loadModelIntoStore } from '$stores/model';
	import { get } from 'svelte/store';
	import type { ProcessFlowModel } from '$lib/types';

	interface ModelListItem {
		id: string;
		name: string;
		updatedAt: number;
		version: number;
	}

	interface HistoryItem {
		id: string;
		name: string;
		savedAt: number;
	}

	type Tab = 'local' | 'server';

	let tab = $state<Tab>('local');
	let models = $state<ModelListItem[]>([]);
	let serverModels = $state<ServerModelSummary[]>([]);
	let loading = $state(true);
	let serverLoading = $state(false);
	let serverAvailable = $state(false);
	let confirmDeleteId = $state<string | null>(null);
	let fileInput: HTMLInputElement;

	// EXP-004: Version history
	let showHistory = $state(false);
	let historyItems = $state<HistoryItem[]>([]);
	let historyLoading = $state(false);

	onMount(async () => {
		await refreshList();
		// Check if server is available
		checkServer();
	});

	async function checkServer() {
		try {
			const res = await fetch('/api/models', { method: 'HEAD' });
			serverAvailable = res.ok;
		} catch {
			serverAvailable = false;
		}
	}

	async function refreshList() {
		loading = true;
		try {
			models = await listModels();
		} catch (e) {
			console.error('Failed to list models:', e);
		}
		loading = false;
	}

	async function refreshServerList() {
		serverLoading = true;
		try {
			serverModels = await listServerModels();
		} catch {
			serverModels = [];
		}
		serverLoading = false;
	}

	function switchTab(t: Tab) {
		tab = t;
		if (t === 'server' && serverModels.length === 0) {
			refreshServerList();
		}
	}

	async function handleLoad(id: string) {
		const model = await loadModel(id);
		if (model) {
			loadModelIntoStore(model);
		}
	}

	async function handleLoadFromServer(id: string) {
		const model = await loadModelFromServer(id);
		if (model) {
			loadModelIntoStore(model);
			// Also refresh local list since we cached it
			await refreshList();
		}
	}

	async function handleDelete(id: string) {
		await deleteModel(id);
		confirmDeleteId = null;
		await refreshList();
	}

	async function handleDeleteFromServer(id: string) {
		const ok = await deleteServerModel(id);
		if (ok) {
			confirmDeleteId = null;
			await refreshServerList();
		}
	}

	function handleExport() {
		const model = get(processModel);
		if (model) {
			exportModelAsJSON(model);
		}
	}

	function triggerImport() {
		fileInput?.click();
	}

	async function handleImportFile(e: Event) {
		const target = e.target as HTMLInputElement;
		const file = target.files?.[0];
		if (!file) return;

		try {
			const model = await importModelFromJSON(file);
			await saveModel(model);
			loadModelIntoStore(model);
			await refreshList();
		} catch (err) {
			alert(err instanceof Error ? err.message : 'Import fehlgeschlagen');
		}
		target.value = '';
	}

	async function handleSave() {
		const model = get(processModel);
		if (model) {
			model.metadata.updatedAt = Date.now();
			model.metadata.version++;
			await saveModel(model);
			await refreshList();
		}
	}

	/** Push current model explicitly to server */
	async function handlePushToServer() {
		const model = get(processModel);
		if (!model) return;
		try {
			const res = await fetch(`/api/models/${model.id}`);
			if (res.ok) {
				await fetch(`/api/models/${model.id}`, {
					method: 'PUT',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({ name: model.name, description: model.description, model }),
				});
			} else {
				await fetch('/api/models', {
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({ id: model.id, name: model.name, description: model.description, model }),
				});
			}
			await refreshServerList();
		} catch {
			alert('Server nicht erreichbar.');
		}
	}

	// EXP-004: Version history
	async function toggleHistory() {
		showHistory = !showHistory;
		if (showHistory) {
			historyLoading = true;
			const currentModel = get(processModel);
			if (currentModel) {
				historyItems = await getVersionHistory(currentModel.id);
			}
			historyLoading = false;
		}
	}

	async function handleRestore(historyId: string) {
		if (!confirm('Möchten Sie diesen Speicherstand wiederherstellen? Aktuelle Änderungen gehen verloren.')) return;
		const model = await restoreVersion(historyId);
		if (model) {
			loadModelIntoStore(model);
		}
		showHistory = false;
	}
</script>

<div class="model-lib">
	<div class="lib-header">
		<h3 class="lib-title">Modell-Bibliothek</h3>
		<div class="lib-actions">
			<button class="btn-icon" title="Speichern" onclick={handleSave}>💾</button>
			{#if serverAvailable}
				<button class="btn-icon" title="Zum Server hochladen" onclick={handlePushToServer}>☁️</button>
			{/if}
			<button class="btn-icon" title="Exportieren (JSON)" onclick={handleExport}>📤</button>
			<button class="btn-icon" title="Importieren (JSON)" onclick={triggerImport}>📥</button>
			<button class="btn-icon" title="Versions-Historie" onclick={toggleHistory} class:active-icon={showHistory}>🕐</button>
		</div>
	</div>

	<!-- Tab toggle: Local / Server -->
	<div class="tab-bar">
		<button class="tab-btn" class:tab-active={tab === 'local'} onclick={() => switchTab('local')}>
			Lokal
		</button>
		<button class="tab-btn" class:tab-active={tab === 'server'} onclick={() => switchTab('server')} disabled={!serverAvailable}>
			Server {#if !serverAvailable}<span class="tab-offline">(offline)</span>{/if}
		</button>
	</div>

	<input
		bind:this={fileInput}
		type="file"
		accept=".json,.synamo.json"
		style="display:none"
		onchange={handleImportFile}
	/>

	<!-- LOCAL models -->
	{#if tab === 'local'}
		{#if loading}
			<div class="loading">Lade...</div>
		{:else if models.length === 0}
			<div class="empty-lib">
				<p class="empty-text">Noch keine lokalen Modelle.</p>
				<p class="empty-hint">Erstellen Sie ein Modell im Editor und speichern Sie es hier.</p>
			</div>
		{:else}
			<ul class="model-list">
				{#each models as m}
					<li class="model-item">
						<button class="model-btn" onclick={() => handleLoad(m.id)}>
							<span class="model-name">{m.name}</span>
							<span class="model-meta">{formatDate(m.updatedAt)} · v{m.version}</span>
						</button>
						<div class="model-actions">
							{#if confirmDeleteId === m.id}
								<button class="btn-xs danger" onclick={() => handleDelete(m.id)}>Löschen?</button>
								<button class="btn-xs" onclick={() => (confirmDeleteId = null)}>Abbrechen</button>
							{:else}
								<button class="btn-icon-xs" title="Löschen" onclick={() => (confirmDeleteId = m.id)}>🗑</button>
							{/if}
						</div>
					</li>
				{/each}
			</ul>
		{/if}

	<!-- SERVER models -->
	{:else}
		{#if serverLoading}
			<div class="loading">Lade vom Server...</div>
		{:else if serverModels.length === 0}
			<div class="empty-lib">
				<p class="empty-text">Keine Modelle auf dem Server.</p>
				<p class="empty-hint">Nutzen Sie ☁️ um das aktuelle Modell hochzuladen.</p>
			</div>
		{:else}
			<div class="server-refresh">
				<button class="btn-xs" onclick={refreshServerList}>⟳ Aktualisieren</button>
			</div>
			<ul class="model-list">
				{#each serverModels as m}
					<li class="model-item">
						<button class="model-btn" onclick={() => handleLoadFromServer(m.id)}>
							<span class="model-name">{m.name}</span>
							<span class="model-meta">{formatDate(m.updated_at)} · v{m.version}</span>
						</button>
						<div class="model-actions">
							{#if confirmDeleteId === m.id}
								<button class="btn-xs danger" onclick={() => handleDeleteFromServer(m.id)}>Löschen?</button>
								<button class="btn-xs" onclick={() => (confirmDeleteId = null)}>Abbrechen</button>
							{:else}
								<button class="btn-icon-xs" title="Vom Server löschen" onclick={() => (confirmDeleteId = m.id)}>🗑</button>
							{/if}
						</div>
					</li>
				{/each}
			</ul>
		{/if}
	{/if}

	<!-- EXP-004: Version History Panel -->
	{#if showHistory}
		<div class="history-section">
			<div class="history-header">
				<h4 class="history-title">Versions-Historie</h4>
				<button class="btn-icon-xs" onclick={() => showHistory = false}>✕</button>
			</div>
			{#if historyLoading}
				<div class="loading">Lade...</div>
			{:else if historyItems.length === 0}
				<p class="empty-text" style="padding: var(--space-2)">Keine Versionen gespeichert.</p>
			{:else}
				<ul class="history-list">
					{#each historyItems as h}
						<li class="model-item">
							<button class="model-btn" onclick={() => handleRestore(h.id)}>
								<span class="model-name">{h.name}</span>
								<span class="model-meta">{formatDate(h.savedAt)}</span>
							</button>
						</li>
					{/each}
				</ul>
			{/if}
		</div>
	{/if}
</div>

<style>
	.model-lib { padding: var(--space-3); }

	.lib-header {
		display: flex; justify-content: space-between; align-items: center;
		margin-bottom: var(--space-3); padding-bottom: var(--space-2);
		border-bottom: 1px solid var(--border-color);
	}
	.lib-title { font-size: var(--text-sm); font-weight: 600; color: var(--text-secondary); }
	.lib-actions { display: flex; gap: var(--space-1); }

	.btn-icon {
		width: 28px; height: 28px; border: none; background: transparent;
		border-radius: var(--radius-sm); cursor: pointer; font-size: 14px;
		display: flex; align-items: center; justify-content: center;
	}
	.btn-icon:hover { background: var(--bg-hover); }

	.loading { text-align: center; padding: var(--space-4); color: var(--text-tertiary); font-size: var(--text-sm); }

	.empty-lib { text-align: center; padding: var(--space-4); }
	.empty-text { font-size: var(--text-sm); color: var(--text-secondary); margin-bottom: var(--space-1); }
	.empty-hint { font-size: var(--text-xs); color: var(--text-tertiary); }

	.model-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: var(--space-1); }

	.model-item {
		display: flex; align-items: center; gap: var(--space-2);
		border-radius: var(--radius-md);
		transition: background 0.1s;
	}
	.model-item:hover { background: var(--bg-hover); }

	.model-btn {
		flex: 1; border: none; background: transparent; text-align: left;
		padding: var(--space-2); cursor: pointer; display: flex; flex-direction: column;
		gap: 2px; font-family: var(--font-body);
	}
	.model-name { font-size: var(--text-sm); font-weight: 500; color: var(--text-primary); }
	.model-meta { font-size: var(--text-xs); color: var(--text-tertiary); }

	.model-actions { display: flex; gap: var(--space-1); padding-right: var(--space-2); }
	.btn-icon-xs {
		width: 24px; height: 24px; border: none; background: transparent;
		border-radius: var(--radius-sm); cursor: pointer; font-size: 12px;
		display: flex; align-items: center; justify-content: center;
	}
	.btn-icon-xs:hover { background: var(--bg-hover); }
	/* .btn-xs, .btn-xs.danger → now in app.css (global) */

	.active-icon { background: var(--bg-blue-subtle) !important; }

	.tab-bar {
		display: flex; gap: 2px; margin-bottom: var(--space-3);
		background: var(--bg-secondary); border-radius: var(--radius-md); padding: 2px;
	}
	.tab-btn {
		flex: 1; padding: var(--space-1) var(--space-2); border: none;
		background: transparent; border-radius: var(--radius-sm);
		font-size: var(--text-xs); font-weight: 500; cursor: pointer;
		color: var(--text-secondary); font-family: var(--font-body);
		transition: background 0.15s, color 0.15s;
	}
	.tab-btn:hover:not(:disabled) { color: var(--text-primary); }
	.tab-btn:disabled { opacity: 0.5; cursor: not-allowed; }
	.tab-active { background: var(--bg-panel); color: var(--text-primary); box-shadow: var(--shadow-sm); }
	.tab-offline { font-size: var(--text-xs); color: var(--text-tertiary); }

	.server-refresh {
		display: flex; justify-content: flex-end; margin-bottom: var(--space-2);
	}

	.history-section {
		margin-top: var(--space-3);
		padding-top: var(--space-3);
		border-top: 1px solid var(--border-color);
	}
	.history-header {
		display: flex; justify-content: space-between; align-items: center;
		margin-bottom: var(--space-2);
	}
	.history-title { font-size: var(--text-xs); font-weight: 600; color: var(--text-secondary); text-transform: uppercase; letter-spacing: 0.05em; }
	.history-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: var(--space-1); }
</style>
