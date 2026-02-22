<script lang="ts">
	import { selectedNodeId, selectedFlowId, selectedEntityIndex, nodes } from '$stores/model';

	let showHelp = $state(false);

	// Determine help context from selection
	let helpContext = $derived.by(() => {
		if ($selectedNodeId) {
			const node = $nodes.find(n => n.id === $selectedNodeId);
			if (!node) return null;
			return { type: 'node' as const, nodeType: node.type, name: node.name };
		}
		if ($selectedFlowId) {
			return { type: 'flow' as const, nodeType: 'flow', name: 'Verbindung' };
		}
		if ($selectedEntityIndex !== null && $selectedEntityIndex >= 0) {
			return { type: 'entity' as const, nodeType: 'entity', name: 'Auftragstyp' };
		}
		return null;
	});

	const helpTexts: Record<string, { title: string; tips: string[] }> = {
		entry: {
			title: 'Quelle (Auftragseingang)',
			tips: [
				'Definiert wo und wie Aufträge in den Prozess eintreten.',
				'Exponential-Verteilung simuliert realistische zufällige Ankünfte.',
				'Tipp: Beginnen Sie mit wenigen Aufträgen und erhöhen Sie die Anzahl schrittweise.',
				'Best Practice: Mehrere Quellen für verschiedene Auftragstypen (z.B. Features, Bugs).',
			]
		},
		atomic: {
			title: 'Prozessschritt (Atomar)',
			tips: [
				'Ein einzelner Verarbeitungsschritt im Prozess.',
				'WIP-Limit begrenzt parallele Arbeit – Kern des Kanban-Prinzips.',
				'Tipp: WIP-Limit auf Anzahl Ressourcen setzen für optimale Auslastung.',
				'Best Practice: Lean-Kategorie setzen für Value-Stream-Analyse.',
				'Hohe Auslastung (>90%) ≠ gut – sie erzeugt lange Wartezeiten (Little\'s Law)!',
			]
		},
		composite: {
			title: 'Zusammengesetzter Prozessschritt',
			tips: [
				'Enthält mehrere Sub-Schritte als verschachtelter Unterprozess.',
				'Ideal für wiederverwendbare Teilprozesse.',
				'Tipp: Kollabiert zeigt der Node aggregierte Metriken.',
			]
		},
		exit: {
			title: 'Senke (Auftragsausgang)',
			tips: [
				'Hier verlassen Aufträge den Prozess (fertig, Ausschuss, storniert).',
				'Cycle Time und Lead Time werden beim Eintritt in die Senke berechnet.',
				'Tipp: Separate Senken für "Erfolg" und "Ausschuss" ermöglichen differenzierte Analyse.',
			]
		},
		flow: {
			title: 'Verbindung (Edge)',
			tips: [
				'Definiert den Weg der Aufträge zwischen Prozessschritten.',
				'Regeln auf Edges ermöglichen Routing nach Typ, Priorität oder Attributen.',
				'Tipp: Eine "Default"-Verbindung pro Stage fängt alle undefinierten Fälle ab.',
				'Best Practice: Halten Sie Routing-Regeln einfach – AND/OR für komplexe Fälle.',
			]
		},
		entity: {
			title: 'Auftragstyp',
			tips: [
				'Repräsentiert eine Kategorie von Arbeitsaufträgen.',
				'Verschiedene Typen können unterschiedliche Prioritäten und Komplexitäten haben.',
				'Tipp: Priorität beeinflusst die Warteschlange bei HPF-Strategie.',
				'Best Practice: Erstellen Sie separate Typen für deutlich verschiedene Aufträge.',
			]
		},
	};

	let currentHelp = $derived(
		helpContext ? helpTexts[helpContext.nodeType] ?? null : null
	);
</script>

{#if helpContext && currentHelp}
	<div class="context-help">
		<button class="help-toggle" onclick={() => showHelp = !showHelp}>
			{showHelp ? '▾' : '▸'} Hilfe: {currentHelp.title}
		</button>
		{#if showHelp}
			<ul class="help-tips">
				{#each currentHelp.tips as tip}
					<li>{tip}</li>
				{/each}
			</ul>
		{/if}
	</div>
{/if}

<style>
	.context-help {
		border-top: 1px solid var(--border-color);
		padding: var(--space-2) var(--space-3);
		background: var(--bg-blue-subtle, #eff6ff);
	}

	.help-toggle {
		border: none;
		background: transparent;
		font-family: var(--font-body);
		font-size: var(--text-xs);
		font-weight: 600;
		color: var(--blue-700, #1d4ed8);
		cursor: pointer;
		padding: 0;
		width: 100%;
		text-align: left;
	}
	.help-toggle:hover { text-decoration: underline; }

	.help-tips {
		margin: var(--space-2) 0 0 0;
		padding-left: var(--space-4);
		font-size: var(--text-xs);
		color: var(--text-secondary);
		line-height: 1.6;
		list-style: disc;
	}
	.help-tips li { margin-bottom: 4px; }
</style>
