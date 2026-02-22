<script lang="ts">
	import { updateResource, removeResource } from '$stores/model';
	import type { FrontendResourceConfig, ResourceType, ScheduleTemplate, ResourceException } from '$lib/types';
	import CalendarVisualizer from './CalendarVisualizer.svelte';

	type Props = { resource: FrontendResourceConfig };
	let { resource }: Props = $props();

	const types: { value: ResourceType; label: string; icon: string }[] = [
		{ value: 'human', label: 'Mensch', icon: '👤' },
		{ value: 'machine', label: 'Maschine', icon: '⚙' },
		{ value: 'system', label: 'System', icon: '🖥' }
	];

	const scheduleTemplates = [
		{ value: '24-7', label: '24/7 (Immer verfügbar)' },
		{ value: 'fulltime', label: 'Vollzeit (Mo–Fr, 8–17 Uhr)' },
		{ value: 'shift-early', label: 'Frühschicht (Mo–Fr, 6–14 Uhr)' },
		{ value: 'shift-late', label: 'Spätschicht (Mo–Fr, 14–22 Uhr)' },
		{ value: 'custom', label: 'Benutzerdefiniert' }
	];

	const weekdays = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
	const dayKeys = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

	// ─── Skills management (RES-001, RES-003) ─────────────────────
	let newSkill = $state('');

	function addSkill() {
		const s = newSkill.trim();
		if (!s) return;
		const skills = [...(resource.skills ?? [])];
		if (!skills.includes(s)) {
			skills.push(s);
			updateResource(resource.id, { skills });
		}
		newSkill = '';
	}

	function removeSkill(skill: string) {
		const skills = (resource.skills ?? []).filter(s => s !== skill);
		updateResource(resource.id, { skills });
	}

	// ─── Schedule template (RES-010, RES-011) ─────────────────────
	function applyTemplate(template: string) {
		updateResource(resource.id, { scheduleTemplate: template as ScheduleTemplate });
		if (template === '24-7') {
			updateResource(resource.id, { availability: undefined });
		} else if (template === 'fulltime') {
			updateResource(resource.id, {
				availability: dayKeys.slice(0, 5).map(day => ({ day, startTime: '08:00', endTime: '17:00' }))
			});
		} else if (template === 'shift-early') {
			updateResource(resource.id, {
				availability: dayKeys.slice(0, 5).map(day => ({ day, startTime: '06:00', endTime: '14:00' }))
			});
		} else if (template === 'shift-late') {
			updateResource(resource.id, {
				availability: dayKeys.slice(0, 5).map(day => ({ day, startTime: '14:00', endTime: '22:00' }))
			});
		}
		// custom: keep current availability
	}

	// ─── Custom availability (RES-010) ────────────────────────────
	function toggleDay(dayKey: string) {
		const avail = [...(resource.availability ?? [])];
		const idx = avail.findIndex(a => a.day === dayKey);
		if (idx >= 0) {
			avail.splice(idx, 1);
		} else {
			avail.push({ day: dayKey, startTime: '08:00', endTime: '17:00' });
		}
		updateResource(resource.id, { availability: avail, scheduleTemplate: 'custom' });
	}

	function updateDayTime(dayKey: string, field: 'startTime' | 'endTime', value: string) {
		const avail = (resource.availability ?? []).map(a =>
			a.day === dayKey ? { ...a, [field]: value } : a
		);
		updateResource(resource.id, { availability: avail, scheduleTemplate: 'custom' });
	}

	const isCustom = $derived(resource.scheduleTemplate === 'custom');
	const currentAvail = $derived(resource.availability ?? []);

	// ─── Calendar Visualizer (RES-014) — now in CalendarVisualizer.svelte

	// ─── Exceptions management (RES-012) ──────────────────────
	let newExcDate = $state('');
	let newExcDesc = $state('');
	let newExcType = $state<ResourceException['type']>('holiday');

	function addException() {
		if (!newExcDate) return;
		const exceptions = [...(resource.exceptions ?? [])];
		if (exceptions.some(e => e.date === newExcDate)) return;
		exceptions.push({ date: newExcDate, description: newExcDesc || 'Abwesend', type: newExcType });
		exceptions.sort((a, b) => a.date.localeCompare(b.date));
		updateResource(resource.id, { exceptions });
		newExcDate = '';
		newExcDesc = '';
	}

	function removeException(date: string) {
		const exceptions = (resource.exceptions ?? []).filter(e => e.date !== date);
		updateResource(resource.id, { exceptions });
	}
</script>

<div class="res-props fade-in">
	<div class="panel-header">
		Ressourcen-Eigenschaften
		<button class="btn btn-sm btn-icon btn-danger" onclick={() => removeResource(resource.id)} title="Löschen" aria-label="Ressource löschen">🗑</button>
	</div>

	<!-- Name -->
	<div class="panel-section">
		<label class="label" for="res-name">
			Name
			<span class="hint-icon" title="Anzeigename der Ressource, z.B. 'Montage-Team' oder 'CNC-Maschine'">?</span>
		</label>
		<input id="res-name" class="input" type="text" value={resource.name}
			onchange={(e) => updateResource(resource.id, { name: e.currentTarget.value })} />
	</div>

	<!-- Type -->
	<div class="panel-section">
		<label class="label" for="res-type">
			Typ
			<span class="hint-icon" title="Art der Ressource: Mensch, Maschine oder System">?</span>
		</label>
		<select id="res-type" class="input select" value={resource.type}
			onchange={(e) => updateResource(resource.id, { type: e.currentTarget.value as ResourceType })}>
			{#each types as t}
				<option value={t.value}>{t.icon} {t.label}</option>
			{/each}
		</select>
	</div>

	<!-- Count -->
	<div class="panel-section">
		<label class="label" for="res-count">
			Anzahl
			<span class="hint-icon" title="Wie viele Einheiten dieser Ressource verfügbar sind, z.B. 5 Personen im Team oder 2 Maschinen">?</span>
		</label>
		<input id="res-count" class="input mono" type="number" min="1" value={resource.count}
			onchange={(e) => updateResource(resource.id, { count: parseInt(e.currentTarget.value) || 1 })} />
	</div>

	<!-- Group (RES-002) -->
	<div class="panel-section">
		<label class="label" for="res-group">
			Gruppe / Team
			<span class="hint-icon" title="Ordnen Sie die Ressource einem Team oder einer Gruppe zu (z.B. 'Montage-Team', 'Schicht A'). Gruppen dienen als Allocation-Pool in Prozessschritten.">?</span>
		</label>
		<input id="res-group" class="input" type="text" value={resource.group ?? ''}
			placeholder="z.B. Montage-Team, Schicht A"
			onchange={(e) => updateResource(resource.id, { group: e.currentTarget.value || undefined })} />
	</div>

	<!-- Cost -->
	<div class="panel-section">
		<label class="label" for="res-cost">
			Kosten / Stunde
			<span class="hint-icon" title="Stundensatz für Kostenberechnung (optional)">?</span>
		</label>
		<input id="res-cost" class="input mono" type="number" min="0" step="10" value={resource.costPerHour ?? ''}
			placeholder="Optional"
			onchange={(e) => updateResource(resource.id, {
				costPerHour: e.currentTarget.value ? parseFloat(e.currentTarget.value) : undefined
			})} />
	</div>

	<!-- ═══════ Skills (RES-001, RES-003, RES-004) ═══════ -->
	<div class="panel-section">
		<span class="label">
			Skills / Fähigkeiten
			<span class="hint-icon" title="Frei definierbare Skills dieser Ressource. Prozessschritte können über Skill-Anforderungen automatisch passende Ressourcen zugeordnet werden.">?</span>
		</span>
		<div class="skill-tags">
			{#each resource.skills ?? [] as skill}
				<span class="skill-tag">
					{skill}
					<button class="skill-remove" onclick={() => removeSkill(skill)} aria-label="Skill entfernen">×</button>
				</span>
			{/each}
		</div>
		<div class="skill-add">
			<input
				class="input"
				type="text"
				placeholder="Neuer Skill (z.B. Schweissen)..."
				bind:value={newSkill}
				onkeydown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addSkill(); } }}
			/>
			<button class="btn btn-sm" onclick={addSkill} disabled={!newSkill.trim()}>+</button>
		</div>
	</div>

	<!-- ═══════ Schedule (RES-010, RES-011, RES-012) ═══════ -->
	<div class="panel-section">
		<span class="label">
			Arbeitszeit / Verfügbarkeit
			<span class="hint-icon" title="Wann ist diese Ressource verfügbar? Wählen Sie ein Schicht-Template oder definieren Sie benutzerdefinierte Zeiten.">?</span>
		</span>

		<!-- Template selector -->
		<select
			class="input select"
			value={resource.scheduleTemplate ?? '24-7'}
			onchange={(e) => applyTemplate(e.currentTarget.value)}
		>
			{#each scheduleTemplates as t}
				<option value={t.value}>{t.label}</option>
			{/each}
		</select>

		<!-- Custom schedule grid -->
		{#if isCustom || currentAvail.length > 0}
			<div class="schedule-grid">
				{#each dayKeys as day, i}
					{@const entry = currentAvail.find(a => a.day === day)}
					<div class="schedule-row">
						<label class="check-item schedule-day">
							<input type="checkbox" checked={!!entry} onchange={() => toggleDay(day)} />
							<span>{weekdays[i].slice(0, 2)}</span>
						</label>
						{#if entry}
							<input class="input mono schedule-time" type="time" value={entry.startTime}
								onchange={(e) => updateDayTime(day, 'startTime', e.currentTarget.value)} />
							<span class="text-xs text-tertiary">–</span>
							<input class="input mono schedule-time" type="time" value={entry.endTime}
								onchange={(e) => updateDayTime(day, 'endTime', e.currentTarget.value)} />
						{:else}
							<span class="text-xs text-tertiary" style="grid-column: span 3">Nicht verfügbar</span>
						{/if}
					</div>
				{/each}
			</div>
		{/if}

		<!-- Calendar Visualizer (RES-014) -->
		{#if currentAvail.length > 0}
			<CalendarVisualizer {resource} />
		{/if}

		<!-- Exceptions / Holidays (RES-012) -->
		<div class="panel-section">
			<span class="label">
				Ausnahmen / Feiertage
				<span class="hint-icon" title="Definieren Sie Tage, an denen diese Ressource nicht verfügbar ist: Feiertage, geplante Wartungen oder individuelle Abwesenheiten.">?</span>
			</span>
			{#if (resource.exceptions ?? []).length > 0}
				<div class="exc-list">
					{#each resource.exceptions ?? [] as exc}
						<div class="exc-item">
							<span class="exc-date mono">{exc.date}</span>
							<span class="exc-desc">{exc.description}</span>
							<span class="exc-type-badge" class:exc-holiday={exc.type === 'holiday'} class:exc-maint={exc.type === 'maintenance'} class:exc-absence={exc.type === 'absence'}>
								{exc.type === 'holiday' ? '🗓' : exc.type === 'maintenance' ? '🔧' : '👤'}
							</span>
							<button class="skill-remove" onclick={() => removeException(exc.date)} aria-label="Ausnahme entfernen">×</button>
						</div>
					{/each}
				</div>
			{/if}
			<div class="exc-add">
				<input class="input mono exc-input-date" type="date" bind:value={newExcDate} />
				<input class="input exc-input-desc" type="text" placeholder="Beschreibung" bind:value={newExcDesc} />
				<select class="input select exc-input-type" bind:value={newExcType}>
					<option value="holiday">Feiertag</option>
					<option value="maintenance">Wartung</option>
					<option value="absence">Abwesenheit</option>
				</select>
				<button class="btn btn-sm" onclick={addException} disabled={!newExcDate}>+</button>
			</div>
		</div>
	</div>

	<!-- ID -->
	<div class="panel-section">
		<span class="label">ID</span>
		<span class="text-xs mono text-tertiary">{resource.id}</span>
	</div>
</div>

<style>
	/* ─── Skills ───────────────────────────────────────────────── */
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

	.skill-remove {
		border: none;
		background: none;
		color: var(--blue-400);
		cursor: pointer;
		font-size: 13px;
		line-height: 1;
		padding: 0;
	}

	.skill-remove:hover {
		color: var(--red-500);
	}

	.skill-add {
		display: flex;
		gap: var(--space-2);
	}

	.skill-add .input {
		flex: 1;
	}

	/* ─── Schedule ────────────────────────────────────────────── */
	.schedule-grid {
		display: flex;
		flex-direction: column;
		gap: 4px;
		margin-top: var(--space-2);
	}

	.schedule-row {
		display: flex;
		align-items: center;
		gap: 6px;
	}

	.schedule-day {
		width: 54px;
		flex-shrink: 0;
	}

	.schedule-time {
		width: 76px;
		flex-shrink: 0;
		font-size: var(--text-xs) !important;
		padding: 2px 4px !important;
	}

	/* .check-item → now in app.css (global) */

	/* .hint-icon → now in app.css (global) */

	/* ─── Calendar Visualizer (RES-014) — styles now in CalendarVisualizer.svelte ─── */

	/* Exceptions */
	.exc-list {
		display: flex;
		flex-direction: column;
		gap: 3px;
		margin-bottom: var(--space-2);
	}
	.exc-item {
		display: flex;
		align-items: center;
		gap: 6px;
		padding: 3px 6px;
		background: var(--bg-canvas);
		border: 1px solid var(--border-color);
		border-radius: var(--radius-sm);
		font-size: var(--text-xs);
	}
	.exc-date {
		flex-shrink: 0;
		color: var(--text-secondary);
		font-size: 10px;
	}
	.exc-desc {
		flex: 1;
		color: var(--text-primary);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.exc-type-badge {
		font-size: 12px;
		flex-shrink: 0;
	}
	.exc-add {
		display: flex;
		gap: 4px;
		flex-wrap: wrap;
	}
	.exc-input-date {
		width: 110px;
		flex-shrink: 0;
		font-size: var(--text-xs) !important;
		padding: 2px 4px !important;
	}
	.exc-input-desc {
		flex: 1;
		min-width: 80px;
		font-size: var(--text-xs) !important;
		padding: 2px 4px !important;
	}
	.exc-input-type {
		width: 90px;
		flex-shrink: 0;
		font-size: var(--text-xs) !important;
		padding: 2px 4px !important;
	}
</style>
