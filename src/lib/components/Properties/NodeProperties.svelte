<script lang="ts">
	import { updateNode, removeNode, resources, nodes as allNodes, lanes } from '$stores/model';
	import { NODE_VISUALS } from '$converters/model-converter';
	import DistributionEditor from './DistributionEditor.svelte';
	import FieldHint from '$components/shared/FieldHint.svelte';
	import { saveTemplate, type StageTemplate } from '$lib/persistence/model-store';
	import { addToast } from '$stores/ui';
	import type { FrontendNodeConfig, QueueStrategy, FrontendDistribution, LeanCategory, SuccessType, OverflowStrategy } from '$lib/types';

	type Props = { node: FrontendNodeConfig };
	let { node }: Props = $props();

	const visuals = $derived(NODE_VISUALS[node.type] ?? NODE_VISUALS['atomic']);

	const queueStrategies: { value: QueueStrategy; label: string; hint: string }[] = [
		{ value: 'FIFO', label: 'FIFO', hint: 'First In, First Out — Wer zuerst kommt, wird zuerst bedient' },
		{ value: 'LIFO', label: 'LIFO', hint: 'Last In, First Out — Neueste Aufträge zuerst (Stapel)' },
		{ value: 'HPF', label: 'Höchste Priorität', hint: 'Aufträge mit der höchsten Priorität werden bevorzugt' },
		{ value: 'LPF', label: 'Niedrigste Priorität', hint: 'Aufträge mit der niedrigsten Priorität zuerst' },
		{ value: 'SJF', label: 'Kürzester Auftrag', hint: 'Aufträge mit der kürzesten Bearbeitungszeit zuerst' },
		{ value: 'EDD', label: 'Früheste Fälligkeit', hint: 'Aufträge nach Fälligkeitsdatum sortiert' }
	];

	const defaultDist: FrontendDistribution = { type: 'constant', value: 1 };

	function toggleResource(resId: string) {
		const current = node.processor?.resourceIds ?? [];
		const updated = current.includes(resId)
			? current.filter(id => id !== resId)
			: [...current, resId];
		updateNode(node.id, {
			processor: { ...node.processor!, resourceIds: updated }
		});
	}

	async function handleSaveAsTemplate() {
		const tpl: StageTemplate = {
			id: `tpl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
			name: node.name + ' (Vorlage)',
			tags: node.leanCategory && node.leanCategory !== 'unclassified'
				? [node.leanCategory === 'value-add' ? 'Wertschöpfung' : node.leanCategory === 'non-value-add' ? 'NVA' : 'Notwendig']
				: [],
			node: { ...structuredClone(node), id: '', position: undefined },
			createdAt: Date.now(),
			updatedAt: Date.now(),
		};
		await saveTemplate(tpl);
		addToast('success', `"${node.name}" als Vorlage gespeichert`);
	}

	// ─── Required Skills (RES-004) ────────────────────────────
	let newReqSkill = $state('');

	function addRequiredSkill() {
		const s = newReqSkill.trim();
		if (!s) return;
		const skills = [...(node.requiredSkills ?? [])];
		if (!skills.includes(s)) {
			skills.push(s);
			updateNode(node.id, { requiredSkills: skills });
		}
		newReqSkill = '';
	}

	function removeRequiredSkill(skill: string) {
		const skills = (node.requiredSkills ?? []).filter(sk => sk !== skill);
		updateNode(node.id, { requiredSkills: skills });
	}

	// Available skills from all resources (for autocomplete hints)
	const allResourceSkills = $derived(
		[...new Set($resources.flatMap(r => r.skills ?? []))]
	);
</script>

<div class="node-props fade-in">
	<!-- Header -->
	<div class="panel-header">
		<span style:color={visuals.color}>{visuals.icon}</span>
		{visuals.label} Eigenschaften
		<div style="display:flex; gap:4px; margin-left:auto">
			<button
				class="btn btn-sm btn-icon"
				onclick={handleSaveAsTemplate}
				title="Als Vorlage speichern (ED-070)"
				aria-label="Als Vorlage speichern"
			>📌</button>
			<button
				class="btn btn-sm btn-icon btn-danger"
				onclick={() => removeNode(node.id)}
				title="Prozessschritt löschen"
				aria-label="Löschen"
			>🗑</button>
		</div>
	</div>

	<!-- Name -->
	<div class="panel-section">
		<label class="label" for="node-name">
			Name
			<FieldHint text="Anzeigename des Prozessschritts im Flow-Diagramm" />
		</label>
		<input
			id="node-name"
			class="input"
			type="text"
			value={node.name}
			onchange={(e) => updateNode(node.id, { name: e.currentTarget.value })}
		/>
	</div>

	<!-- Lean Category (ED-030, ED-032) -->
	<div class="panel-section">
		<label class="label" for="lean-cat">
			Lean-Kategorie
			<FieldHint text="Klassifiziert diesen Schritt nach Lean-Methodik: Wertschöpfend (grün), Nicht-Wertschöpfend (rot), oder Notwendig aber nicht wertschöpfend (orange)" />
		</label>
		<select
			id="lean-cat"
			class="input select"
			value={node.leanCategory ?? 'unclassified'}
			onchange={(e) => updateNode(node.id, { leanCategory: e.currentTarget.value as LeanCategory })}
		>
			<option value="unclassified">Nicht klassifiziert</option>
			<option value="value-add">🟢 Value-Add (Wertschöpfend)</option>
			<option value="non-value-add">🔴 Non-Value-Add (Verschwendung)</option>
			<option value="necessary-nva">🟠 Notwendig Non-VA</option>
		</select>
	</div>

	<!-- ED-053: Lane Assignment -->
	{#if $lanes.length > 0}
		<div class="panel-section">
			<label class="label" for="lane-assign">
				Swimlane
				<FieldHint text="Weist diesen Prozessschritt einer Swimlane zu (Verantwortungsbereich). Alternativ: Node per Drag in die Lane ziehen." />
			</label>
			<select
				id="lane-assign"
				class="input select"
				value={node.laneId ?? ''}
				onchange={(e) => updateNode(node.id, { laneId: e.currentTarget.value || undefined })}
			>
				<option value="">— Keine Lane —</option>
				{#each $lanes.sort((a, b) => a.order - b.order) as lane}
					<option value={lane.id}>
						{lane.name}
					</option>
				{/each}
			</select>
		</div>
	{/if}

	<!-- ═══════ ENTRY-specific fields ═══════ -->
	{#if node.type === 'entry'}
		<div class="panel-section">
			<label class="label" for="max-entities">
				Max. Aufträge
				<FieldHint text="Maximale Gesamtanzahl zu erzeugender Aufträge. Leer = unbegrenzt." />
			</label>
			<input
				id="max-entities"
				class="input mono"
				type="number"
				min="1"
				value={node.maxEntities ?? ''}
				placeholder="Unbegrenzt"
				onchange={(e) => updateNode(node.id, {
					maxEntities: e.currentTarget.value ? parseInt(e.currentTarget.value) : undefined
				})}
			/>
		</div>
		<div class="panel-section">
			<label class="check-item">
				<input
					type="checkbox"
					checked={node.excludeFromWarmup ?? false}
					onchange={(e) => updateNode(node.id, { excludeFromWarmup: e.currentTarget.checked })}
				/>
				<span>Warm-up-Phase ausschliessen</span>
				<FieldHint text="Aufträge aus der Warm-up-Phase werden nicht in Statistiken gezählt" />
			</label>
		</div>
	{/if}

	<!-- ═══════ EXIT-specific fields ═══════ -->
	{#if node.type === 'exit'}
		<div class="panel-section">
			<label class="label" for="success-type">
				Abschlusstyp
				<FieldHint text="Klassifiziert die Art des Auftragsabschlusses: Erfolgreich, Ausschuss oder Storniert." />
			</label>
			<select
				id="success-type"
				class="input select"
				value={node.successType ?? 'success'}
				onchange={(e) => updateNode(node.id, { successType: e.currentTarget.value as SuccessType })}
			>
				<option value="success">✅ Erfolgreich abgeschlossen</option>
				<option value="scrap">🗑 Ausschuss</option>
				<option value="cancelled">❌ Storniert</option>
			</select>
		</div>
	{/if}

	<!-- ═══════ PROCESSOR (Atomic/Composite) ═══════ -->
	{#if (node.type === 'atomic' || node.type === 'composite') && node.processor}

		<!-- Processing Time Distribution -->
		<div class="panel-section">
			<label class="label">
				Prozesszeit (Verteilung)
				<FieldHint text="Wie lange dauert die Bearbeitung eines Auftrags? Z.B. 'Konstant 2h' oder 'Normal verteilt um 1.5h'. Die Einheit wird durch das Simulations-Intervall bestimmt." />
			</label>
			{#if !node.processingDistribution}
				<div class="inline-hint warning">
					⚠ Nicht gesetzt — Default (konstant 1) wird verwendet
				</div>
			{/if}
			<DistributionEditor
				value={node.processingDistribution ?? defaultDist}
				onChange={(dist) => updateNode(node.id, { processingDistribution: dist })}
			/>
		</div>

		<!-- Resources (RES-020, RES-021) -->
		<div class="panel-section">
			<span class="label">
				Zugewiesene Ressourcen
				<FieldHint text="Welche Ressourcen werden für diesen Schritt benötigt? Die Simulation matched automatisch verfügbare Ressourcen." />
			</span>
			{#if $resources.length === 0}
				<p class="text-xs text-tertiary">Keine Ressourcen definiert. Fügen Sie welche in der Sidebar hinzu.</p>
			{:else}
				<div class="resource-checklist">
					{#each $resources as res (res.id)}
						<label class="check-item">
							<input
								type="checkbox"
								checked={node.processor.resourceIds.includes(res.id)}
								onchange={() => toggleResource(res.id)}
							/>
							<span>{res.name}</span>
							<span class="badge badge-blue mono">{res.count}</span>
						</label>
					{/each}
				</div>
			{/if}
		</div>

		<!-- Required Skills (RES-004) -->
		<div class="panel-section">
			<span class="label">
				Benötigte Skills
				<FieldHint text="Welche Fähigkeiten werden für diesen Prozessschritt benötigt? Nur Ressourcen mit den passenden Skills werden automatisch zugeordnet." />
			</span>
			<div class="skill-tags">
				{#each node.requiredSkills ?? [] as skill}
					<span class="skill-tag req-skill">
						{skill}
						{#if !allResourceSkills.includes(skill)}
							<span class="skill-warn" title="Keine Ressource hat diesen Skill">⚠</span>
						{/if}
						<button class="skill-remove" onclick={() => removeRequiredSkill(skill)} aria-label="Skill-Anforderung entfernen">×</button>
					</span>
				{/each}
			</div>
			<div class="skill-add">
				<input
					class="input"
					type="text"
					placeholder="Skill hinzufügen..."
					bind:value={newReqSkill}
					list="available-skills"
					onkeydown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addRequiredSkill(); } }}
				/>
				<datalist id="available-skills">
					{#each allResourceSkills as skill}
						<option value={skill}>{skill}</option>
					{/each}
				</datalist>
				<button class="btn btn-sm" onclick={addRequiredSkill} disabled={!newReqSkill.trim()}>+</button>
			</div>
		</div>

		<!-- WIP Limit -->
		<div class="panel-section">
			<label class="label" for="wip-limit">
				WIP-Limit
				<FieldHint text="Maximale Anzahl Aufträge die gleichzeitig bearbeitet werden. Begrenzt die parallele Arbeit (Pull-Prinzip aus Lean/Kanban)." />
			</label>
			<input
				id="wip-limit"
				class="input mono"
				type="number"
				min="1"
				value={node.processor.wipLimit ?? ''}
				placeholder="Kein Limit"
				onchange={(e) => updateNode(node.id, {
					processor: {
						...node.processor!,
						wipLimit: e.currentTarget.value ? parseInt(e.currentTarget.value) : undefined
					}
				})}
			/>
		</div>

		<!-- Batch Size -->
		<div class="panel-section">
			<label class="label" for="batch-size">
				Batch-Grösse
				<FieldHint text="Aufträge die zusammen als Gruppe verarbeitet werden. Standard: 1 (Einzelbearbeitung). Z.B. 10 bei Batch-Produktion." />
			</label>
			<input
				id="batch-size"
				class="input mono"
				type="number"
				min="1"
				value={node.processor.batchProcessing?.minBatchSize ?? 1}
				onchange={(e) => {
					const val = parseInt(e.currentTarget.value) || 1;
					updateNode(node.id, {
						processor: {
							...node.processor!,
							batchProcessing: val > 1 ? {
								minBatchSize: val,
								maxWaitTime: node.processor!.batchProcessing?.maxWaitTime ?? 7200
							} : undefined
						}
					});
				}}
			/>
		</div>

		<!-- Rework Rate -->
		<div class="panel-section">
			<label class="label" for="rework-rate">
				Rework-Rate (%)
				<FieldHint text="Anteil der Aufträge die nach Abschluss nochmals in diesen Schritt zurückkommen (Nacharbeit). 0% = kein Rework. Z.B. 15% bei Qualitätsprüfung." />
			</label>
			<div class="field-row">
				<input
					id="rework-rate"
					class="input mono"
					type="number"
					min="0"
					max="100"
					step="1"
					value={node.reworkRate ?? 0}
					onchange={(e) => updateNode(node.id, {
						reworkRate: parseFloat(e.currentTarget.value) || 0
					})}
				/>
				<span class="text-xs text-secondary" style="flex-shrink:0; padding-top:6px">%</span>
			</div>
		</div>

		<!-- Queue Config (ED-060 — ED-063) -->
		<div class="panel-section">
			<span class="label">
				Warteschlange (Input Queue)
				<FieldHint text="Wie werden wartende Aufträge priorisiert und wieviele passen in die Warteschlange?" />
			</span>
			<div class="field-row">
				<div class="field" style="flex:1">
					<label class="label" for="queue-strategy">Strategie</label>
					<select
						id="queue-strategy"
						class="input select"
						value={node.inputQueue?.strategy ?? 'FIFO'}
						onchange={(e) => updateNode(node.id, {
							inputQueue: {
								...node.inputQueue,
								strategy: e.currentTarget.value as QueueStrategy
							}
						})}
					>
						{#each queueStrategies as s}
							<option value={s.value} title={s.hint}>{s.label}</option>
						{/each}
					</select>
				</div>
				<div class="field" style="flex:1">
					<label class="label" for="queue-cap">Kapazität</label>
					<input
						id="queue-cap"
						class="input mono"
						type="number"
						min="1"
						value={node.inputQueue?.capacity ?? ''}
						placeholder="∞"
						onchange={(e) => updateNode(node.id, {
							inputQueue: {
								...node.inputQueue!,
								capacity: e.currentTarget.value ? parseInt(e.currentTarget.value) : undefined
							}
						})}
					/>
				</div>
			</div>

			<!-- Overflow Strategy (ED-062) -->
			<div class="field" style="margin-top:var(--space-2)">
				<label class="label" for="overflow-strat">
					Bei Überlauf
					<FieldHint text="Was passiert wenn die Warteschlange voll ist? Blockieren: Vorgelagerte Stage wartet. Drop: Auftrag wird verworfen. Umleiten: Alternativer Pfad." />
				</label>
				<select
					id="overflow-strat"
					class="input select"
					value={node.inputQueue?.overflowStrategy ?? 'blocking'}
					onchange={(e) => updateNode(node.id, {
						inputQueue: {
							...node.inputQueue!,
							overflowStrategy: e.currentTarget.value as OverflowStrategy
						}
					})}
				>
					<option value="blocking">Blockieren (Standard)</option>
					<option value="drop">Verwerfen (Drop)</option>
					<option value="reroute">Umleiten (Reroute)</option>
				</select>
			</div>
		</div>
	{/if}

	<!-- ═══════ COMPOSITE: Child Nodes (ED-020–022) ═══════ -->
	{#if node.type === 'composite'}
		<div class="panel-section">
			<span class="label">
				Sub-Prozesse
				<FieldHint text="Welche Prozessschritte gehören zu diesem Komposit-Schritt? Sub-Schritte werden inline im Canvas angezeigt wenn der Node expandiert ist." />
			</span>
			{#if (node.childNodeIds ?? []).length > 0}
				<div class="child-list">
					{#each node.childNodeIds ?? [] as childId (childId)}
						{@const childNode = $allNodes.find(n => n.id === childId)}
						{#if childNode}
							<div class="child-row">
								<span class="child-row-name">{childNode.name}</span>
								<button
									class="btn btn-remove btn-icon"
									title="Entfernen"
									onclick={() => {
										const updated = (node.childNodeIds ?? []).filter(id => id !== childId);
										updateNode(node.id, { childNodeIds: updated });
									}}
								>✕</button>
							</div>
						{/if}
					{/each}
				</div>
			{:else}
				<p class="text-xs text-tertiary">Keine Sub-Schritte zugewiesen.</p>
			{/if}

			<!-- Add child selector -->
			{@const available = $allNodes.filter(n =>
				n.id !== node.id &&
				n.type === 'atomic' &&
				!(node.childNodeIds ?? []).includes(n.id)
			)}
			{#if available.length > 0}
				<select
					class="input select"
					onchange={(e) => {
						const val = e.currentTarget.value;
						if (!val) return;
						const updated = [...(node.childNodeIds ?? []), val];
						updateNode(node.id, { childNodeIds: updated });
						e.currentTarget.value = '';
					}}
				>
					<option value="">+ Sub-Schritt hinzufügen…</option>
					{#each available as avNode (avNode.id)}
						<option value={avNode.id}>{avNode.name}</option>
					{/each}
				</select>
			{/if}
		</div>
	{/if}

	<!-- Description -->
	<div class="panel-section">
		<label class="label" for="node-desc">Beschreibung</label>
		<textarea
			id="node-desc"
			class="input"
			rows="2"
			placeholder="Optionale Notiz für diesen Prozessschritt..."
			value={node.description ?? ''}
			onchange={(e) => updateNode(node.id, { description: e.currentTarget.value || undefined })}
		></textarea>
	</div>

	<!-- Node ID (read-only) -->
	<div class="panel-section">
		<span class="label">ID</span>
		<span class="text-xs mono text-tertiary">{node.id}</span>
	</div>
</div>

<style>
	.field-row {
		display: flex;
		gap: var(--space-2);
	}

	.resource-checklist {
		display: flex;
		flex-direction: column;
		gap: 4px;
		margin-top: var(--space-1);
	}

	/* .check-item base → now in app.css (global) */
	.check-item { padding: 3px 0; }
	.check-item span:first-of-type { flex: 1; }

	textarea {
		resize: vertical;
		font-family: inherit;
	}

	/* Composite child management */
	.child-list {
		display: flex;
		flex-direction: column;
		gap: 2px;
		margin-bottom: 6px;
	}
	.child-row {
		display: flex;
		align-items: center;
		gap: 4px;
		padding: 3px 6px;
		background: var(--gray-50, #f9fafb);
		border-radius: var(--radius-sm);
		border-left: 2px solid var(--blue-400);
	}
	.child-row-name {
		flex: 1;
		font-size: var(--text-xs);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.btn-remove {
		padding: 0 4px;
		font-size: 10px;
		line-height: 1.4;
		border: none;
		background: transparent;
		cursor: pointer;
		color: var(--text-tertiary);
	}
	.btn-remove:hover { color: var(--red-500); }

	/* Required skills (RES-004) */
	.skill-tags {
		display: flex;
		flex-wrap: wrap;
		gap: 4px;
		margin-bottom: var(--space-2);
		min-height: 8px;
	}
	.skill-tag {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		padding: 2px 8px;
		background: var(--bg-blue-subtle);
		color: var(--blue-600);
		font-size: var(--text-xs);
		border-radius: var(--radius-full);
		font-weight: 500;
	}
	.req-skill { background: var(--amber-100, #fef3c7); color: var(--amber-700, #b45309); }
	.skill-warn { color: var(--red-500); font-size: 10px; }
	.skill-remove {
		border: none;
		background: none;
		color: var(--amber-400, #f59e0b);
		cursor: pointer;
		font-size: 13px;
		line-height: 1;
		padding: 0;
	}
	.skill-remove:hover { color: var(--red-500); }
	.skill-add {
		display: flex;
		gap: var(--space-2);
	}
	.skill-add .input { flex: 1; }

	/* Inline hints/warnings */
	.inline-hint {
		font-size: var(--text-xs);
		padding: 4px 8px;
		border-radius: var(--radius-sm);
		margin-bottom: 4px;
	}
	.inline-hint.warning {
		background: color-mix(in srgb, var(--amber-400) 12%, transparent);
		color: var(--amber-700, #b45309);
		border-left: 3px solid var(--amber-400);
	}
</style>
