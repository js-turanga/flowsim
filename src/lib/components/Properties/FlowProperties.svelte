<script lang="ts">
	import { updateFlow, removeFlow, nodes } from '$stores/model';
	import type { FrontendFlowConfig, ExtendedFlowOperator as FlowOperator, FrontendCondition, FrontendConditionGroup } from '$lib/types';

	type Props = { flow: FrontendFlowConfig };
	let { flow }: Props = $props();

	const sourceNode = $derived($nodes.find(n => n.id === flow.from));
	const targetNode = $derived($nodes.find(n => n.id === flow.to));

	const operators: { value: FlowOperator; label: string; desc: string }[] = [
		{ value: '=', label: '=', desc: 'Gleich' },
		{ value: '!=', label: '≠', desc: 'Ungleich' },
		{ value: '>', label: '>', desc: 'Grösser als' },
		{ value: '>=', label: '≥', desc: 'Grösser gleich' },
		{ value: '<', label: '<', desc: 'Kleiner als' },
		{ value: '<=', label: '≤', desc: 'Kleiner gleich' },
		{ value: 'in', label: 'in', desc: 'Ist einer von (kommagetrennt)' },
		{ value: 'contains', label: '∋', desc: 'Enthält (Text)' }
	];

	// ─── Simple condition toggle ──────────────────────────────────
	function toggleCondition() {
		if (flow.condition) {
			updateFlow(flow.id, { condition: undefined, conditions: undefined });
		} else {
			updateFlow(flow.id, {
				condition: { attribute: 'priority', operator: '>', value: 50 }
			});
		}
	}

	// ─── Multi-condition (AND/OR) (ED-041) ────────────────────────
	const hasMultiConditions = $derived(!!flow.conditions?.conditions?.length);

	function addConditionToGroup() {
		const group: FrontendConditionGroup = flow.conditions ?? {
			logic: 'AND',
			conditions: flow.condition ? [{ ...flow.condition }] : []
		};
		group.conditions.push({ attribute: '', operator: '=', value: '' });
		updateFlow(flow.id, { conditions: { ...group }, condition: undefined });
	}

	function updateConditionInGroup(index: number, updates: Partial<FrontendCondition>) {
		if (!flow.conditions) return;
		const conditions = [...flow.conditions.conditions];
		conditions[index] = { ...conditions[index], ...updates };
		updateFlow(flow.id, { conditions: { ...flow.conditions, conditions } });
	}

	function removeConditionFromGroup(index: number) {
		if (!flow.conditions) return;
		const conditions = flow.conditions.conditions.filter((_, i) => i !== index);
		if (conditions.length === 0) {
			updateFlow(flow.id, { conditions: undefined, condition: undefined });
		} else if (conditions.length === 1) {
			// Collapse back to simple condition
			updateFlow(flow.id, { condition: conditions[0], conditions: undefined });
		} else {
			updateFlow(flow.id, { conditions: { ...flow.conditions, conditions } });
		}
	}

	function toggleLogic() {
		if (!flow.conditions) return;
		updateFlow(flow.id, {
			conditions: { ...flow.conditions, logic: flow.conditions.logic === 'AND' ? 'OR' : 'AND' }
		});
	}
</script>

<div class="flow-props fade-in">
	<div class="panel-header">
		Flow-Eigenschaften
		<button class="btn btn-sm btn-icon btn-danger" onclick={() => removeFlow(flow.id)} title="Löschen" aria-label="Flow löschen">🗑</button>
	</div>

	<!-- Route display -->
	<div class="panel-section">
		<div class="flow-route">
			<span class="route-node">{sourceNode?.name ?? flow.from}</span>
			<span class="route-arrow">→</span>
			<span class="route-node">{targetNode?.name ?? flow.to}</span>
		</div>
	</div>

	<!-- Condition (ED-040, ED-041) -->
	<div class="panel-section">
		<label class="check-item">
			<input type="checkbox" checked={!!flow.condition || hasMultiConditions} onchange={toggleCondition} />
			<span>Routing-Bedingung</span>
			<span class="hint-icon" title="Bestimmt welche Aufträge diesen Weg nehmen. Ohne Bedingung werden alle Aufträge weitergeleitet.">?</span>
		</label>

		<!-- Simple single condition -->
		{#if flow.condition && !hasMultiConditions}
			<div class="condition-row">
				<input
					class="input" type="text" placeholder="Attribut"
					value={flow.condition.attribute}
					onchange={(e) => updateFlow(flow.id, {
						condition: { ...flow.condition!, attribute: e.currentTarget.value }
					})}
				/>
				<select
					class="input select"
					value={flow.condition.operator}
					onchange={(e) => updateFlow(flow.id, {
						condition: { ...flow.condition!, operator: e.currentTarget.value as FlowOperator }
					})}
				>
					{#each operators as op}
						<option value={op.value} title={op.desc}>{op.label}</option>
					{/each}
				</select>
				<input
					class="input mono" type="text" placeholder="Wert"
					value={String(flow.condition.value ?? '')}
					onchange={(e) => {
						const raw = e.currentTarget.value;
						const val = isNaN(Number(raw)) ? raw : Number(raw);
						updateFlow(flow.id, {
							condition: { ...flow.condition!, value: val }
						});
					}}
				/>
			</div>
			<button class="btn btn-sm" style="margin-top:var(--space-1)" onclick={addConditionToGroup}>
				+ AND/OR Bedingung
			</button>
		{/if}

		<!-- Multi-condition group (ED-041) -->
		{#if hasMultiConditions && flow.conditions}
			<div class="condition-group">
				<button class="logic-toggle" onclick={toggleLogic}>
					{flow.conditions.logic}
				</button>
				{#each flow.conditions.conditions as cond, i}
					<div class="condition-row">
						<input
							class="input" type="text" placeholder="Attribut"
							value={cond.attribute}
							onchange={(e) => updateConditionInGroup(i, { attribute: e.currentTarget.value })}
						/>
						<select
							class="input select"
							value={cond.operator}
							onchange={(e) => updateConditionInGroup(i, { operator: e.currentTarget.value as FlowOperator })}
						>
							{#each operators as op}
								<option value={op.value}>{op.label}</option>
							{/each}
						</select>
						<input
							class="input mono" type="text" placeholder="Wert"
							value={String(cond.value ?? '')}
							onchange={(e) => {
								const raw = e.currentTarget.value;
								const val = isNaN(Number(raw)) ? raw : Number(raw);
								updateConditionInGroup(i, { value: val });
							}}
						/>
						<button class="btn btn-sm btn-icon btn-danger" onclick={() => removeConditionFromGroup(i)} aria-label="Bedingung entfernen">×</button>
					</div>
				{/each}
				<button class="btn btn-sm" onclick={addConditionToGroup}>+ Bedingung</button>
			</div>
		{/if}
	</div>

	<!-- Default Flow (ED-044) -->
	<div class="panel-section">
		<label class="check-item">
			<input
				type="checkbox"
				checked={flow.isDefault ?? false}
				onchange={(e) => updateFlow(flow.id, { isDefault: e.currentTarget.checked })}
			/>
			<span>Default-Flow (Fallback)</span>
			<span class="hint-icon" title="Dieser Flow wird gewählt wenn keine andere Routing-Bedingung zutrifft. Nur einer pro Stage erlaubt.">?</span>
		</label>
	</div>

	<!-- Transport Time -->
	<div class="panel-section">
		<label class="label" for="transport-time">
			Transportzeit (Sekunden)
			<span class="hint-icon" title="Zeit die ein Auftrag benötigt um von einer Stage zur nächsten zu gelangen. 0 = sofort.">?</span>
		</label>
		<input
			id="transport-time"
			class="input mono"
			type="number"
			min="0"
			step="60"
			value={flow.transportTime ?? 0}
			onchange={(e) => updateFlow(flow.id, { transportTime: parseInt(e.currentTarget.value) || 0 })}
		/>
	</div>

	<!-- Label -->
	<div class="panel-section">
		<label class="label" for="flow-label">
			Label
			<span class="hint-icon" title="Optionaler Text der auf der Verbindungslinie angezeigt wird, z.B. 'Eilauftrag' oder '30%'">?</span>
		</label>
		<input
			id="flow-label"
			class="input"
			type="text"
			value={flow.label ?? ''}
			placeholder="Optional"
			onchange={(e) => updateFlow(flow.id, { label: e.currentTarget.value || undefined })}
		/>
	</div>

	<div class="panel-section">
		<span class="label">ID</span>
		<span class="text-xs mono text-tertiary">{flow.id}</span>
	</div>
</div>

<style>
	.flow-route {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		padding: var(--space-1) 0;
	}
	.route-node {
		padding: 3px 8px;
		background: var(--gray-100);
		border-radius: var(--radius-sm);
		font-size: var(--text-sm);
		font-weight: 500;
	}
	.route-arrow {
		color: var(--text-tertiary);
		font-size: var(--text-lg);
	}
	.condition-row {
		display: flex;
		gap: var(--space-1);
		margin-top: var(--space-2);
	}
	.condition-row .input { flex: 1; font-size: var(--text-sm); }
	.condition-row .select { flex: 0 0 60px; }
	.condition-group {
		margin-top: var(--space-2);
		padding: var(--space-2);
		border: 1px solid var(--border-color);
		border-radius: var(--radius-md);
		display: flex;
		flex-direction: column;
		gap: var(--space-1);
	}
	.logic-toggle {
		align-self: flex-start;
		padding: 2px 10px;
		border: 1px solid var(--blue-400);
		border-radius: var(--radius-full);
		background: var(--bg-blue-subtle);
		color: var(--blue-600);
		font-size: var(--text-xs);
		font-weight: 700;
		cursor: pointer;
	}
	.logic-toggle:hover { background: var(--blue-100, var(--bg-hover)); }
	/* .check-item → now in app.css (global) */
	/* .hint-icon → now in app.css (global) */
</style>
