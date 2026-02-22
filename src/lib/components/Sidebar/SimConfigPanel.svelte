<script lang="ts">
	import { model, updateSimulationConfig } from '$stores/model';
	import FieldHint from '$components/shared/FieldHint.svelte';

	let config = $derived($model.simulationConfig);

	function updateDescription(desc: string) {
		model.update(m => ({ ...m, description: desc || undefined }));
	}

	const days = [
		{ value: 'Monday', label: 'Montag' },
		{ value: 'Tuesday', label: 'Dienstag' },
		{ value: 'Wednesday', label: 'Mittwoch' },
		{ value: 'Thursday', label: 'Donnerstag' },
		{ value: 'Friday', label: 'Freitag' },
		{ value: 'Saturday', label: 'Samstag' },
		{ value: 'Sunday', label: 'Sonntag' }
	];
</script>

<div class="panel-section">
	<div class="panel-header">Simulations-Konfiguration</div>
	<div class="config-form">
		<div class="field">
			<label class="label" for="sim-desc">Beschreibung
				<FieldHint text="Optionale Beschreibung des Modells. Wird beim Export und in der Modell-Bibliothek angezeigt." />
			</label>
			<textarea
				id="sim-desc"
				class="input"
				rows="2"
				value={$model.description ?? ''}
				onchange={(e) => updateDescription(e.currentTarget.value)}
				placeholder="Beschreibung des Modells…"
			></textarea>
		</div>

		<div class="field">
			<label class="label" for="sim-interval">Intervall
				<FieldHint text="Zeitschritt der Simulation (Takt). z.B. '1h' = jede Stunde ein Berechnungsschritt. Kleinere Intervalle sind genauer, aber langsamer. Gängig: '30m', '1h', '8h' (Schicht)." />
			</label>
			<input
				id="sim-interval"
				class="input mono"
				type="text"
				value={config.interval}
				onchange={(e) => updateSimulationConfig({ interval: e.currentTarget.value })}
				placeholder="1h"
			/>
		</div>

		<div class="field">
			<label class="label" for="sim-steps">Dauer
				<FieldHint text="Gesamtdauer der Simulation. Verwenden Sie Zeitangaben: '7d' = 7 Tage, '30d' = 30 Tage, '4w' = 4 Wochen. Längere Simulationen liefern stabilere Statistiken." />
			</label>
			<input
				id="sim-steps"
				class="input mono"
				type="text"
				value={config.steps}
				onchange={(e) => updateSimulationConfig({ steps: e.currentTarget.value })}
				placeholder="7d"
			/>
		</div>

		<div class="field">
			<label class="label" for="sim-warmup">Warmup
				<FieldHint text="Einschwingphase – das System braucht Zeit um sich zu „füllen". Daten aus dieser Phase werden nicht in die Statistiken einbezogen. Faustregel: 10–20% der Gesamtdauer." />
			</label>
			<input
				id="sim-warmup"
				class="input mono"
				type="text"
				value={config.warmup}
				onchange={(e) => updateSimulationConfig({ warmup: e.currentTarget.value })}
				placeholder="1d"
			/>
		</div>

		<div class="field-row">
			<div class="field" style="flex:1">
				<label class="label" for="sim-day">Starttag
					<FieldHint text="An welchem Wochentag beginnt die Simulation? Relevant wenn Ressourcen Wochenpläne haben (z.B. Mo–Fr Schichtbetrieb)." />
				</label>
				<select
					id="sim-day"
					class="input select"
					value={config.startDay}
					onchange={(e) => updateSimulationConfig({ startDay: e.currentTarget.value })}
				>
					{#each days as d}
						<option value={d.value}>{d.label}</option>
					{/each}
				</select>
			</div>
			<div class="field" style="flex:1">
				<label class="label" for="sim-time">Startzeit
					<FieldHint text="Uhrzeit des Simulationsbeginns (24h-Format, z.B. 09:00). Bestimmt den Takt der Intervalle und welche Schichten aktiv sind." />
				</label>
				<input
					id="sim-time"
					class="input mono"
					type="text"
					value={config.startTime}
					onchange={(e) => updateSimulationConfig({ startTime: e.currentTarget.value })}
					placeholder="09:00"
				/>
			</div>
		</div>

		<div class="field">
			<label class="label" for="sim-seed">Seed
				<FieldHint text="Zufallszahl für exakt reproduzierbare Ergebnisse. Gleicher Seed + gleiches Modell = identisches Ergebnis. Leer lassen für zufällige Variation bei jedem Run." />
			</label>
			<input
				id="sim-seed"
				class="input mono"
				type="number"
				value={config.seed ?? ''}
				onchange={(e) => updateSimulationConfig({
					seed: e.currentTarget.value ? parseInt(e.currentTarget.value) : undefined
				})}
				placeholder="Zufällig"
			/>
		</div>
	</div>
</div>

<style>
	.config-form {
		padding: var(--space-3) var(--space-4);
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
	}

	.field-row {
		display: flex;
		gap: var(--space-2);
	}
</style>
