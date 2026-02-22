<script lang="ts">
	import { onMount, onDestroy } from 'svelte';

	type ServerStatus = 'unknown' | 'online' | 'offline' | 'syncing';

	let serverStatus = $state<ServerStatus>('unknown');
	let checkInterval: ReturnType<typeof setInterval> | null = null;

	onMount(() => {
		checkServer();
		checkInterval = setInterval(checkServer, 30_000); // Check every 30s
	});

	onDestroy(() => {
		if (checkInterval) clearInterval(checkInterval);
	});

	async function checkServer() {
		try {
			const res = await fetch('/api/stats');
			if (res.ok) {
				serverStatus = 'online';
			} else {
				serverStatus = 'offline';
			}
		} catch {
			serverStatus = 'offline';
		}
	}

	const labels: Record<ServerStatus, string> = {
		unknown: '⋯',
		online: '☁️',
		offline: '☁️',
		syncing: '⟳',
	};

	const titles: Record<ServerStatus, string> = {
		unknown: 'Server-Status wird geprüft…',
		online: 'Server verbunden – Daten werden synchronisiert',
		offline: 'Server nicht erreichbar – nur lokale Speicherung',
		syncing: 'Synchronisiert mit Server…',
	};
</script>

<span
	class="sync-indicator {serverStatus}"
	title={titles[serverStatus]}
>
	{labels[serverStatus]}
</span>

<style>
	.sync-indicator {
		font-size: 12px;
		padding: 2px 4px;
		border-radius: var(--radius-sm);
		cursor: default;
		opacity: 0.7;
		transition: opacity 0.2s;
	}
	.sync-indicator:hover { opacity: 1; }
	.online { opacity: 0.8; }
	.offline { opacity: 0.4; filter: grayscale(1); }
	.syncing { animation: spin 1s linear infinite; }
	@keyframes spin { to { transform: rotate(360deg); } }
</style>
