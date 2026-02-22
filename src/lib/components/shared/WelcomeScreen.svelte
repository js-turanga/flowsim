<script lang="ts">
	import { loadExample } from '$stores/model';

	type Props = {
		onDismiss: () => void;
	};

	let { onDismiss }: Props = $props();

	const examples = [
		{
			id: 'simple-production',
			name: 'Einfache Produktionslinie',
			desc: '5 lineare Prozessschritte – ideal zum Kennenlernen',
			icon: '🏭',
			tags: ['Linear', '5 Stages']
		},
		{
			id: 'quality-rework',
			name: 'Produktion mit Qualitätsschleife',
			desc: 'Qualitätsprüfung mit Nacharbeit-Rework-Loop',
			icon: '🔄',
			tags: ['Rework', 'Qualität']
		},
		{
			id: 'complex-value-stream',
			name: 'Komplexer Value Stream',
			desc: 'Parallele Pfade, mehrere Ressourcen, Prioritäts-Routing',
			icon: '🌐',
			tags: ['Parallel', 'Komplex']
		}
	];

	function handleLoadExample(exampleId: string) {
		loadExample(exampleId);
		onDismiss();
	}

	function handleNewModel() {
		onDismiss();
	}
</script>

<div class="welcome-backdrop">
	<div class="welcome-card">
		<div class="welcome-header">
			<h1 class="welcome-title">Willkommen bei SYNAMO</h1>
			<p class="welcome-subtitle">Prozess-Modellierung & Simulation</p>
		</div>

		<!-- Quick Start Steps -->
		<div class="quickstart">
			<h3 class="section-title">Schnellstart in 3 Schritten</h3>
			<div class="steps">
				<div class="step">
					<span class="step-number">1</span>
					<div class="step-content">
						<strong>Modellieren</strong>
						<span class="step-desc">Prozessschritte per Drag & Drop auf den Canvas ziehen und verbinden</span>
					</div>
				</div>
				<div class="step">
					<span class="step-number">2</span>
					<div class="step-content">
						<strong>Konfigurieren</strong>
						<span class="step-desc">Prozesszeiten, Ressourcen und Warteschlangen einstellen</span>
					</div>
				</div>
				<div class="step">
					<span class="step-number">3</span>
					<div class="step-content">
						<strong>Simulieren</strong>
						<span class="step-desc">▶ Starten drücken und Engpässe in Echtzeit erkennen</span>
					</div>
				</div>
			</div>
		</div>

		<!-- Example Models -->
		<div class="examples">
			<h3 class="section-title">Beispiel-Modelle</h3>
			<div class="example-grid">
				{#each examples as ex}
					<button class="example-card" onclick={() => handleLoadExample(ex.id)}>
						<span class="example-icon">{ex.icon}</span>
						<div class="example-info">
							<span class="example-name">{ex.name}</span>
							<span class="example-desc">{ex.desc}</span>
							<div class="example-tags">
								{#each ex.tags as tag}
									<span class="tag">{tag}</span>
								{/each}
							</div>
						</div>
					</button>
				{/each}
			</div>
		</div>

		<!-- Actions -->
		<div class="welcome-actions">
			<button class="btn btn-primary btn-lg" onclick={handleNewModel}>
				Leeres Modell starten
			</button>
			<button class="btn btn-lg" onclick={onDismiss}>
				Überspringen
			</button>
		</div>

		<label class="dismiss-check">
			<input type="checkbox" onchange={() => {
				localStorage.setItem('synamo:welcome-dismissed', 'true');
			}} />
			<span>Nicht mehr anzeigen</span>
		</label>
	</div>
</div>

<style>
	.welcome-backdrop {
		position: fixed;
		inset: 0;
		background: rgba(0, 0, 0, 0.5);
		z-index: 300;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: var(--space-4);
	}

	.welcome-card {
		background: var(--bg-panel);
		border: 1px solid var(--border-color);
		border-radius: var(--radius-xl, 16px);
		padding: var(--space-6, 32px);
		max-width: 640px;
		width: 100%;
		max-height: 90vh;
		overflow-y: auto;
		box-shadow: var(--shadow-xl, 0 20px 40px rgba(0,0,0,0.2));
	}

	.welcome-header {
		text-align: center;
		margin-bottom: var(--space-5);
	}

	.welcome-title {
		font-size: 1.75rem;
		font-weight: 700;
		color: var(--text-primary);
		margin: 0;
	}

	.welcome-subtitle {
		font-size: var(--text-sm);
		color: var(--text-secondary);
		margin: var(--space-1) 0 0;
	}

	.section-title {
		font-size: var(--text-sm);
		font-weight: 600;
		color: var(--text-secondary);
		text-transform: uppercase;
		letter-spacing: 0.05em;
		margin: 0 0 var(--space-3) 0;
	}

	/* Steps */
	.quickstart {
		margin-bottom: var(--space-5);
	}

	.steps {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
	}

	.step {
		display: flex;
		align-items: flex-start;
		gap: var(--space-3);
		padding: var(--space-2) var(--space-3);
		background: var(--bg-subtle);
		border-radius: var(--radius-md);
	}

	.step-number {
		flex-shrink: 0;
		width: 28px;
		height: 28px;
		display: flex;
		align-items: center;
		justify-content: center;
		background: var(--blue-500, #3b82f6);
		color: white;
		border-radius: 50%;
		font-weight: 700;
		font-size: var(--text-sm);
	}

	.step-content {
		display: flex;
		flex-direction: column;
		gap: 2px;
	}

	.step-content strong {
		font-size: var(--text-sm);
		color: var(--text-primary);
	}

	.step-desc {
		font-size: 12px;
		color: var(--text-tertiary);
	}

	/* Examples */
	.examples {
		margin-bottom: var(--space-5);
	}

	.example-grid {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
	}

	.example-card {
		display: flex;
		align-items: flex-start;
		gap: var(--space-3);
		padding: var(--space-3);
		background: var(--bg-subtle);
		border: 1px solid var(--border-color);
		border-radius: var(--radius-md);
		cursor: pointer;
		text-align: left;
		transition: border-color 0.15s, background 0.15s;
		width: 100%;
	}

	.example-card:hover {
		border-color: var(--blue-400, #60a5fa);
		background: var(--bg-blue-subtle, rgba(59, 130, 246, 0.05));
	}

	.example-icon {
		font-size: 1.5rem;
		flex-shrink: 0;
		margin-top: 2px;
	}

	.example-info {
		display: flex;
		flex-direction: column;
		gap: 2px;
		min-width: 0;
	}

	.example-name {
		font-weight: 600;
		font-size: var(--text-sm);
		color: var(--text-primary);
	}

	.example-desc {
		font-size: 12px;
		color: var(--text-tertiary);
	}

	.example-tags {
		display: flex;
		gap: var(--space-1);
		margin-top: 4px;
	}

	.tag {
		font-size: 10px;
		padding: 1px 6px;
		background: var(--bg-badge, rgba(0,0,0,0.06));
		border-radius: 99px;
		color: var(--text-secondary);
	}

	/* Actions */
	.welcome-actions {
		display: flex;
		gap: var(--space-2);
		justify-content: center;
		margin-bottom: var(--space-3);
	}

	.btn-lg {
		padding: var(--space-2) var(--space-5);
		font-size: var(--text-sm);
		font-weight: 600;
		border-radius: var(--radius-md);
	}

	.dismiss-check {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: var(--space-2);
		font-size: 12px;
		color: var(--text-tertiary);
		cursor: pointer;
	}

	.dismiss-check input {
		cursor: pointer;
	}
</style>
