<script lang="ts">
	import FlowCanvas from '$components/FlowEditor/FlowCanvas.svelte';
	import SimulationOverlay from '$components/Simulation/SimulationOverlay.svelte';
	import AnalyticsDashboard from '$components/Analytics/AnalyticsDashboard.svelte';
	import { editorMode } from '$stores/ui';
</script>

{#if $editorMode === 'modeling' || $editorMode === 'simulation'}
	<FlowCanvas />
	{#if $editorMode === 'simulation'}
		<SimulationOverlay />
	{/if}
{:else if $editorMode === 'analysis'}
	<AnalyticsDashboard />
{/if}
