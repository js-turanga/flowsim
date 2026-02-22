<script lang="ts">
	import { versionHistory } from '$stores/version-history';
	import { loadModelSilent, model, nodePositions } from '$stores/model';
	import { addToast } from '$stores/ui';
	import type { ModelSnapshot } from '$stores/version-history';
	import { formatDate, formatRelative } from '$utils/format';
	import ConfirmDialog from '$components/shared/ConfirmDialog.svelte';

	let confirmDialog: ConfirmDialog;
	let editingId = $state<string | null>(null);
	let editLabel = $state('');
	}

	function triggerIcon(trigger: ModelSnapshot['trigger']): string {
		switch (trigger) {
			case 'auto': return '🔄';
			case 'manual': return '📌';
			case 'before-import': return '📥';
			case 'before-load': return '📂';
		}
	}

	async function handleRestore(snap: ModelSnapshot) {
		const ok = await confirmDialog.ask({
			title: 'Version wiederherstellen',
			message: `Möchten Sie den Zustand "${snap.label}" wiederherstellen? Aktuelle Änderungen werden zuerst als Snapshot gespeichert.`,
			confirmLabel: 'Wiederherstellen',
		});
		if (!ok) return;

		// Capture current state before restoring
		versionHistory.capture($model, $nodePositions, 'auto', 'Vor Wiederherstellung');

		const data = versionHistory.getSnapshot(snap.id);
		if (data) {
			loadModelSilent(data.model);
			nodePositions.set(data.positions);
			addToast('success', `Version "${snap.label}" wiederhergestellt`);
		} else {
			addToast('error', 'Snapshot konnte nicht geladen werden');
		}
	}

	function handleCreateManual() {
		versionHistory.capture($model, $nodePositions, 'manual');
		addToast('success', 'Manueller Snapshot erstellt');
	}

	function startRename(snap: ModelSnapshot) {
		editingId = snap.id;
		editLabel = snap.label;
	}

	function commitRename() {
		if (editingId && editLabel.trim()) {
			versionHistory.rename(editingId, editLabel.trim());
		}
		editingId = null;
	}

	async function handleClear() {
		const ok = await confirmDialog.ask({
			title: 'History löschen',
			message: 'Alle Auto-Snapshots löschen? Manuell gepinnte Snapshots bleiben erhalten.',
			confirmLabel: 'Löschen',
			danger: true
		});
		if (ok) {
			versionHistory.clearAuto();
			addToast('info', 'Auto-Snapshots gelöscht');
		}
	}
</script>

<ConfirmDialog bind:this={confirmDialog} />

<div class="history-panel">
	<div class="history-header">
		<span class="section-label">Versions-History</span>
		<div class="history-actions">
			<button class="btn-xs" onclick={handleCreateManual} title="Manuellen Snapshot erstellen">
				📌 Snapshot
			</button>
			{#if $versionHistory.length > 0}
				<button class="btn-xs btn-muted" onclick={handleClear} title="Auto-Snapshots löschen">
					🗑
				</button>
			{/if}
		</div>
	</div>

	{#if $versionHistory.length === 0}
		<p class="history-empty">Noch keine Snapshots vorhanden.</p>
	{:else}
		<div class="history-list">
			{#each $versionHistory as snap (snap.id)}
				<div class="history-item" class:manual={snap.trigger === 'manual'}>
					<div class="item-header">
						<span class="item-icon" title={snap.trigger}>{triggerIcon(snap.trigger)}</span>
						{#if editingId === snap.id}
							<input
								class="rename-input"
								type="text"
								bind:value={editLabel}
								onblur={commitRename}
								onkeydown={(e) => { if (e.key === 'Enter') commitRename(); if (e.key === 'Escape') { editingId = null; } }}
							/>
						{:else}
							<span class="item-label" title={snap.label}>{snap.label}</span>
						{/if}
					</div>
					<div class="item-meta">
						<span class="item-time" title={formatDate(snap.timestamp)}>{formatRelative(snap.timestamp)}</span>
						<span class="item-stats">{snap.nodeCount} Schritte · {snap.flowCount} Flows</span>
					</div>
					<div class="item-actions">
						<button class="btn-xs" onclick={() => handleRestore(snap)} title="Wiederherstellen">↩</button>
						<button class="btn-xs" onclick={() => startRename(snap)} title="Umbenennen">✎</button>
						<button class="btn-xs btn-muted" onclick={() => versionHistory.remove(snap.id)} title="Löschen">×</button>
					</div>
				</div>
			{/each}
		</div>
	{/if}
</div>

<style>
	.history-panel {
		border-bottom: 1px solid var(--border-color);
	}

	.history-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 10px 14px 6px;
	}

	.section-label {
		font-size: var(--text-xs);
		font-weight: 600;
		text-transform: uppercase;
		letter-spacing: 0.06em;
		color: var(--text-tertiary);
	}

	.history-actions {
		display: flex;
		gap: 4px;
	}

	.history-empty {
		padding: 10px 14px 14px;
		font-size: var(--text-xs);
		color: var(--text-tertiary);
		font-style: italic;
	}

	.history-list {
		max-height: 260px;
		overflow-y: auto;
		padding: 0 10px 10px;
	}

	.history-item {
		padding: 6px 8px;
		border: 1px solid var(--border-color);
		border-radius: var(--radius-md);
		margin-bottom: 4px;
		transition: border-color 0.12s;
	}
	.history-item:hover {
		border-color: var(--border-strong);
	}
	.history-item.manual {
		border-color: var(--border-blue-subtle, rgba(56,139,253,0.25));
		background: var(--bg-blue-subtle, rgba(59,130,246,0.04));
	}

	.item-header {
		display: flex;
		align-items: center;
		gap: 4px;
	}

	.item-icon {
		font-size: 12px;
		flex-shrink: 0;
	}

	.item-label {
		flex: 1;
		font-size: var(--text-xs);
		font-weight: 500;
		color: var(--text-primary);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.rename-input {
		flex: 1;
		font-size: var(--text-xs);
		padding: 1px 4px;
		border: 1px solid var(--blue-500);
		border-radius: var(--radius-sm);
		background: var(--bg-input);
		color: var(--text-primary);
		outline: none;
		font-family: var(--font-sans);
	}

	.item-meta {
		display: flex;
		justify-content: space-between;
		padding: 2px 0 0 18px;
	}

	.item-time, .item-stats {
		font-size: 10px;
		color: var(--text-tertiary);
	}

	.item-actions {
		display: flex;
		gap: 2px;
		justify-content: flex-end;
		padding-top: 3px;
		opacity: 0;
		transition: opacity 0.12s;
	}
	.history-item:hover .item-actions { opacity: 1; }

	/* .btn-xs → now in app.css (global) */
	.btn-muted { opacity: 0.5; }
	.btn-muted:hover { opacity: 1; }
</style>
