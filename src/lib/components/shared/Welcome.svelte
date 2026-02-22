<script lang="ts">
	import { EXAMPLE_MODELS } from '$lib/models/examples';
	import { loadModel } from '$stores/model';
	import { saveModel } from '$lib/persistence/model-store';
	import type { ProcessFlowModel } from '$lib/types';

	type Props = {
		onDismiss: () => void;
	};

	let { onDismiss }: Props = $props();

	async function loadExample(factory: () => ProcessFlowModel) {
		const model = factory();
		await saveModel(model);
		loadModel(model);
		onDismiss();
	}

	function startEmpty() {
		onDismiss();
	}
</script>

<div class="welcome-overlay">
	<div class="welcome-card">
		<div class="welcome-header">
			<h1 class="welcome-logo">SYNAMO</h1>
			<p class="welcome-subtitle">Prozess-Simulation & Analyse</p>
		</div>

		<div class="welcome-body">
			<h2 class="section-title">Schnellstart</h2>
			<p class="section-desc">Wählen Sie ein Beispiel-Modell oder starten Sie mit einem leeren Canvas.</p>

			<div class="examples-grid">
				{#each EXAMPLE_MODELS as example}
					<button class="example-card" onclick={() => loadExample(example.factory)}>
						<span class="example-name">{example.name}</span>
						<span class="example-desc">{example.description}</span>
					</button>
				{/each}
			</div>

			<div class="actions">
				<button class="btn btn-primary" onclick={startEmpty}>
					Leeres Modell starten
				</button>
			</div>
		</div>

		<div class="welcome-footer">
			<p>
				<strong>3 Schritte:</strong>
				Prozessschritte anlegen → Verbindungen ziehen → Simulation starten
			</p>
		</div>
	</div>
</div>

<style>
	.welcome-overlay {
		position: fixed; inset: 0; z-index: 100;
		background: rgba(0, 0, 0, 0.4);
		display: flex; align-items: center; justify-content: center;
		padding: var(--space-6);
	}

	.welcome-card {
		background: var(--bg-panel);
		border-radius: var(--radius-xl);
		box-shadow: 0 20px 60px rgba(0, 0, 0, 0.2);
		max-width: 600px;
		width: 100%;
		overflow: hidden;
	}

	.welcome-header {
		text-align: center;
		padding: var(--space-8) var(--space-6) var(--space-4);
		background: linear-gradient(135deg, var(--blue-500) 0%, var(--violet-500) 100%);
		color: white;
	}

	.welcome-logo {
		font-family: var(--font-mono);
		font-size: var(--text-3xl);
		font-weight: 700;
		letter-spacing: 0.1em;
		margin-bottom: var(--space-1);
	}

	.welcome-subtitle {
		font-size: var(--text-sm);
		opacity: 0.85;
	}

	.welcome-body {
		padding: var(--space-6);
	}

	.section-title {
		font-size: var(--text-lg);
		font-weight: 600;
		margin-bottom: var(--space-1);
	}

	.section-desc {
		font-size: var(--text-sm);
		color: var(--text-tertiary);
		margin-bottom: var(--space-4);
	}

	.examples-grid {
		display: flex; flex-direction: column;
		gap: var(--space-2); margin-bottom: var(--space-5);
	}

	.example-card {
		display: flex; flex-direction: column; gap: 2px;
		padding: var(--space-3) var(--space-4);
		border: 1px solid var(--border-color);
		border-radius: var(--radius-md);
		background: var(--bg-app);
		cursor: pointer;
		text-align: left;
		font-family: var(--font-body);
		transition: all 0.12s;
	}
	.example-card:hover {
		border-color: var(--blue-600);
		background: var(--bg-blue-subtle);
	}
	.example-name { font-weight: 600; font-size: var(--text-sm); }
	.example-desc { font-size: var(--text-xs); color: var(--text-tertiary); }

	.actions { text-align: center; }

	.welcome-footer {
		padding: var(--space-3) var(--space-6);
		background: var(--bg-input);
		font-size: var(--text-xs);
		color: var(--text-tertiary);
		text-align: center;
	}
</style>
