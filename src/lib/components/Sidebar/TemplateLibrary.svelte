<script lang="ts">
	import { onMount } from 'svelte';
	import {
		listTemplates,
		saveTemplate,
		deleteTemplate,
		seedBuiltInTemplates,
		type StageTemplate
	} from '$lib/persistence/model-store';
	import { addNodeFromTemplate } from '$stores/model';
	import type { FrontendNodeConfig } from '$lib/types';

	let templates = $state<StageTemplate[]>([]);
	let loading = $state(true);
	let filterTag = $state('');
	let confirmDeleteId = $state<string | null>(null);

	// Save-as-template dialog
	let showSaveDialog = $state(false);
	let saveName = $state('');
	let saveTags = $state('');

	/** Exposed for NodeProperties to call */
	export function openSaveDialog(node: FrontendNodeConfig) {
		pendingNode = structuredClone(node);
		saveName = node.name + ' (Vorlage)';
		saveTags = node.leanCategory === 'value-add' ? 'Wertschöpfung' :
			node.leanCategory === 'non-value-add' ? 'NVA' : '';
		showSaveDialog = true;
	}

	let pendingNode: FrontendNodeConfig | null = null;

	onMount(async () => {
		await seedBuiltInTemplates();
		await refresh();
	});

	async function refresh() {
		loading = true;
		templates = await listTemplates();
		loading = false;
	}

	function allTags(): string[] {
		const set = new Set<string>();
		templates.forEach(t => t.tags.forEach(tag => set.add(tag)));
		return [...set].sort();
	}

	let filteredTemplates = $derived(
		filterTag
			? templates.filter(t => t.tags.some(tag => tag.toLowerCase().includes(filterTag.toLowerCase())))
			: templates
	);

	function handleDrop(tpl: StageTemplate) {
		// Create a new node from template
		addNodeFromTemplate(tpl.node);
	}

	async function handleSaveTemplate() {
		if (!pendingNode || !saveName.trim()) return;
		const tpl: StageTemplate = {
			id: `tpl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
			name: saveName.trim(),
			tags: saveTags.split(',').map(t => t.trim()).filter(Boolean),
			node: { ...structuredClone(pendingNode), id: '', position: undefined },
			createdAt: Date.now(),
			updatedAt: Date.now(),
		};
		await saveTemplate(tpl);
		await refresh();
		showSaveDialog = false;
		pendingNode = null;
		saveName = '';
		saveTags = '';
	}

	async function handleDelete(id: string) {
		await deleteTemplate(id);
		confirmDeleteId = null;
		await refresh();
	}

	function dragStart(e: DragEvent, tpl: StageTemplate) {
		e.dataTransfer?.setData('application/synamo-template', JSON.stringify(tpl));
		e.dataTransfer!.effectAllowed = 'copy';
	}

	const typeIcons: Record<string, string> = {
		entry: '📥',
		atomic: '⚙️',
		composite: '📦',
		exit: '📤',
		queue: '⏳',
	};
</script>

<div class="tpl-lib">
	<div class="tpl-header">
		<h3 class="tpl-title">Meine Vorlagen</h3>
		<span class="tpl-count">{templates.length}</span>
	</div>

	<!-- Filter -->
	{#if allTags().length > 0}
		<div class="tpl-filter">
			<input
				class="input input-xs"
				type="text"
				placeholder="Nach Tag filtern…"
				bind:value={filterTag}
			/>
		</div>
	{/if}

	<!-- Template List -->
	{#if loading}
		<div class="tpl-empty">Lade…</div>
	{:else if filteredTemplates.length === 0}
		<div class="tpl-empty">
			{filterTag ? 'Keine Vorlagen mit diesem Tag.' : 'Noch keine Vorlagen gespeichert.'}
			<br/>
			<span class="text-xs text-tertiary">Tipp: Klicken Sie auf 📌 in den Stage-Properties um eine Vorlage zu erstellen.</span>
		</div>
	{:else}
		<ul class="tpl-list">
			{#each filteredTemplates as tpl (tpl.id)}
				<li
					class="tpl-item"
					draggable="true"
					ondragstart={(e) => dragStart(e, tpl)}
					title="Auf Canvas ziehen oder klicken zum Hinzufügen"
				>
					<button class="tpl-btn" onclick={() => handleDrop(tpl)}>
						<span class="tpl-icon">{typeIcons[tpl.node.type] ?? '⚙️'}</span>
						<div class="tpl-info">
							<span class="tpl-name">{tpl.name}</span>
							{#if tpl.tags.length > 0}
								<span class="tpl-tags">
									{#each tpl.tags.slice(0, 3) as tag}
										<span class="tpl-tag">{tag}</span>
									{/each}
								</span>
							{/if}
						</div>
						{#if tpl.isBuiltIn}
							<span class="tpl-badge">Standard</span>
						{/if}
					</button>
					<div class="tpl-actions">
						{#if confirmDeleteId === tpl.id}
							<button class="btn-xs danger" onclick={() => handleDelete(tpl.id)}>Ja</button>
							<button class="btn-xs" onclick={() => (confirmDeleteId = null)}>Nein</button>
						{:else}
							<button class="btn-icon-xs" title="Löschen" onclick={() => (confirmDeleteId = tpl.id)}>🗑</button>
						{/if}
					</div>
				</li>
			{/each}
		</ul>
	{/if}

	<!-- Save Template Dialog -->
	{#if showSaveDialog}
		<div class="tpl-dialog-overlay" onclick={() => showSaveDialog = false}>
			<!-- svelte-ignore a11y_click_events_have_key_events -->
			<div class="tpl-dialog" role="dialog" onclick={(e) => e.stopPropagation()}>
				<h4>Als Vorlage speichern</h4>
				<label class="label">
					Name
					<input class="input" type="text" bind:value={saveName} />
				</label>
				<label class="label">
					Tags (kommagetrennt)
					<input class="input" type="text" bind:value={saveTags} placeholder="z.B. Qualität, Prüfung" />
				</label>
				<div class="tpl-dialog-actions">
					<button class="btn btn-sm" onclick={() => showSaveDialog = false}>Abbrechen</button>
					<button class="btn btn-sm btn-primary" onclick={handleSaveTemplate} disabled={!saveName.trim()}>Speichern</button>
				</div>
			</div>
		</div>
	{/if}
</div>

<style>
	.tpl-lib { padding: var(--space-3); border-top: 1px solid var(--border-color); }

	.tpl-header {
		display: flex; justify-content: space-between; align-items: center;
		margin-bottom: var(--space-2);
	}
	.tpl-title { font-size: var(--text-sm); font-weight: 600; color: var(--text-secondary); }
	.tpl-count {
		font-size: 10px; background: var(--gray-200); color: var(--text-secondary);
		padding: 1px 6px; border-radius: 10px; font-weight: 600;
	}

	.tpl-filter { margin-bottom: var(--space-2); }
	.input-xs { font-size: var(--text-xs); padding: 4px 8px; }

	.tpl-empty {
		text-align: center; padding: var(--space-3); color: var(--text-tertiary);
		font-size: var(--text-xs); line-height: 1.5;
	}

	.tpl-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 2px; }

	.tpl-item {
		display: flex; align-items: center; gap: var(--space-1);
		border-radius: var(--radius-sm); cursor: grab;
		transition: background 0.1s;
	}
	.tpl-item:hover { background: var(--bg-hover); }
	.tpl-item:active { cursor: grabbing; }

	.tpl-btn {
		flex: 1; border: none; background: transparent; text-align: left;
		padding: var(--space-1) var(--space-2); cursor: pointer;
		display: flex; align-items: center; gap: var(--space-2);
		font-family: var(--font-body);
	}

	.tpl-icon { font-size: 14px; flex-shrink: 0; }
	.tpl-info { display: flex; flex-direction: column; gap: 1px; min-width: 0; }
	.tpl-name { font-size: var(--text-xs); font-weight: 500; color: var(--text-primary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
	.tpl-tags { display: flex; gap: 3px; flex-wrap: wrap; }
	.tpl-tag {
		font-size: 9px; padding: 0 4px; border-radius: 3px;
		background: var(--blue-100, #dbeafe); color: var(--blue-700, #1d4ed8);
	}
	.tpl-badge {
		font-size: 9px; padding: 0 4px; border-radius: 3px;
		background: var(--gray-100); color: var(--text-tertiary); flex-shrink: 0;
	}

	.tpl-actions { display: flex; gap: 2px; padding-right: var(--space-1); }
	.btn-icon-xs {
		width: 22px; height: 22px; border: none; background: transparent;
		border-radius: var(--radius-sm); cursor: pointer; font-size: 11px;
		display: flex; align-items: center; justify-content: center;
	}
	.btn-icon-xs:hover { background: var(--bg-hover); }
	/* .btn-xs, .btn-xs.danger → now in app.css (global) */

	/* Save dialog */
	.tpl-dialog-overlay {
		position: fixed; inset: 0; background: rgba(0,0,0,0.4); z-index: 200;
		display: flex; align-items: center; justify-content: center;
	}
	.tpl-dialog {
		background: var(--bg-panel); border-radius: var(--radius-lg);
		padding: var(--space-4); width: 320px; max-width: 90vw;
		box-shadow: var(--shadow-lg); display: flex; flex-direction: column; gap: var(--space-3);
	}
	.tpl-dialog h4 { margin: 0; font-size: var(--text-base); }
	.tpl-dialog .label { font-size: var(--text-xs); display: flex; flex-direction: column; gap: 4px; }
	.tpl-dialog .input { font-size: var(--text-sm); }
	.tpl-dialog-actions { display: flex; gap: var(--space-2); justify-content: flex-end; }
</style>
