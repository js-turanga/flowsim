<script lang="ts">
	import { updateEntity, removeEntity } from '$stores/model';
	import DistributionEditor from './DistributionEditor.svelte';
	import type { FrontendEntityConfig } from '$lib/types';

	type Props = { entity: FrontendEntityConfig; index: number };
	let { entity, index }: Props = $props();
</script>

<div class="entity-props fade-in">
	<div class="panel-header">
		Auftragstyp
		<button class="btn btn-sm btn-icon btn-danger" onclick={() => removeEntity(index)} title="Löschen">🗑</button>
	</div>

	<!-- Type & Count -->
	<div class="panel-section">
		<div class="field">
			<label class="label" for="ent-type">
				Typ-Bezeichnung
				<span class="hint" title="Name des Auftragstyps (z.B. 'Feature', 'Bug', 'Eilauftrag'). Wird für Routing-Regeln und Auswertungen verwendet.">?</span>
			</label>
			<input
				id="ent-type"
				class="input"
				type="text"
				value={entity.type}
				onchange={(e) => updateEntity(index, { type: e.currentTarget.value })}
				placeholder="z.B. Feature, Bug, Auftrag"
			/>
		</div>

		<div class="field-row">
			<div class="field" style="flex:1">
				<label class="label" for="ent-count">
					Anzahl
					<span class="hint" title="Gesamtzahl der Aufträge dieses Typs, die während der Simulation erzeugt werden.">?</span>
				</label>
				<input
					id="ent-count"
					class="input mono"
					type="number"
					min="1"
					value={entity.count}
					onchange={(e) => updateEntity(index, { count: parseInt(e.currentTarget.value) || 1 })}
				/>
			</div>
			<div class="field" style="flex:1">
				<label class="label" for="ent-prio">Priorität
					<span class="hint" title="Priorität 0–100 (höher = wichtiger). Beeinflusst die Queue-Reihenfolge bei HPF-Strategie und kann in Routing-Regeln verwendet werden.">?</span>
				</label>
				<input
					id="ent-prio"
					class="input mono"
					type="number"
					min="0"
					max="100"
					value={entity.priority ?? 50}
					onchange={(e) => updateEntity(index, { priority: parseInt(e.currentTarget.value) || 50 })}
				/>
			</div>
		</div>

		<div class="field">
			<label class="label" for="ent-complexity">Komplexität
				<span class="hint" title="Arbeitsmenge pro Auftrag in abstrakten Einheiten. Höhere Werte = längere Bearbeitungszeit bei gleichem Ressourcen-Einsatz. Z.B. 100 für Standard, 200 für komplex.">?</span>
			</label>
			<input
				id="ent-complexity"
				class="input mono"
				type="number"
				min="1"
				value={entity.complexity ?? 100}
				onchange={(e) => updateEntity(index, { complexity: parseInt(e.currentTarget.value) || 100 })}
			/>
		</div>
	</div>

	<!-- Arrival Distribution -->
	<div class="panel-section">
		<div class="section-title">Ankunftsverteilung
			<span class="hint" title="Wie oft kommen neue Aufträge an? 'Exponential' simuliert zufällige Ankünfte (realistisch). 'Konstant' = gleichmässiger Takt. Die Einheit bezieht sich auf Simulations-Intervalle.">?</span>
		</div>
		{#if entity.arrivalDistribution}
			<DistributionEditor
				value={entity.arrivalDistribution}
				onChange={(d) => updateEntity(index, { arrivalDistribution: d })}
			/>
		{/if}
	</div>

	<!-- ID Info -->
	<div class="panel-section">
		<span class="label">ID</span>
		<span class="text-xs mono text-tertiary">{entity.id ?? `entity-${index}`}</span>
	</div>
</div>

<style>
	.field-row {
		display: flex;
		gap: var(--space-2);
	}

	.section-title {
		font-size: var(--text-sm);
		font-weight: 600;
		color: var(--text-secondary);
		margin-bottom: var(--space-2);
	}

	.hint {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 14px;
		height: 14px;
		border-radius: 50%;
		background: var(--gray-200);
		color: var(--gray-600);
		font-size: 10px;
		cursor: help;
		margin-left: 4px;
		font-weight: 400;
	}
</style>
