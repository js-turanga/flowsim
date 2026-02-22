<script lang="ts">
	import NodeProperties from './NodeProperties.svelte';
	import FlowProperties from './FlowProperties.svelte';
	import ResourceProperties from './ResourceProperties.svelte';
	import EntityProperties from './EntityProperties.svelte';
	import SwimLaneProperties from './SwimLaneProperties.svelte';
	import ValidationPanel from './ValidationPanel.svelte';
	import ContextHelp from '$lib/components/shared/ContextHelp.svelte';
	import {
		selectedNode,
		selectedFlow,
		selectedResource,
		selectedEntity,
		selectedEntityIndex,
		selectedLane,
		selectedNodeId,
		selectedFlowId,
		selectedResourceId,
		selectedLaneId,
		validationErrors
	} from '$stores/model';
</script>

<div class="properties">
	{#if $selectedNode}
		<NodeProperties node={$selectedNode} />
		<ContextHelp />
	{:else if $selectedFlow}
		<FlowProperties flow={$selectedFlow} />
		<ContextHelp />
	{:else if $selectedResource}
		<ResourceProperties resource={$selectedResource} />
	{:else if $selectedEntity && $selectedEntityIndex !== null}
		<EntityProperties entity={$selectedEntity} index={$selectedEntityIndex} />
		<ContextHelp />
	{:else if $selectedLane}
		<SwimLaneProperties />
	{:else}
		<div class="empty-state">
			<div class="empty-icon">◇</div>
			<p class="empty-title">Keine Auswahl</p>
			<p class="empty-desc">Wählen Sie einen Prozessschritt, Flow, Ressource oder Auftragstyp um Eigenschaften zu bearbeiten.</p>
		</div>

		{#if $validationErrors.length > 0}
			<ValidationPanel errors={$validationErrors} />
		{/if}
	{/if}
</div>

<style>
	.properties {
		height: 100%;
		overflow-y: auto;
	}

	/* .empty-state base → app.css; local overrides: */
	.empty-state { padding: var(--space-8) var(--space-4); }
	.empty-title { font-size: var(--text-md); margin-bottom: var(--space-1); }
	.empty-desc { font-size: var(--text-xs); line-height: 1.4; }
</style>
