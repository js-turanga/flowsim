<!--
  RES-014: Calendar Visualizer
  Shows resource availability as week bar or month grid view.
  Extracted from ResourceProperties inline calendar.
-->
<script lang="ts">
	import type { FrontendResourceConfig, ResourceException } from '$lib/types';

	type Props = {
		resource: FrontendResourceConfig;
	};

	let { resource }: Props = $props();

	type CalView = 'week' | 'month';
	let calView = $state<CalView>('week');
	let calMonth = $state(new Date().getMonth());
	let calYear = $state(new Date().getFullYear());

	const MONTH_NAMES = [
		'Januar', 'Februar', 'März', 'April', 'Mai', 'Juni',
		'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'
	];
	const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
	const WEEKDAY_LABELS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

	const currentAvail = $derived(resource.availability ?? []);

	function calDays() {
		const firstDay = new Date(calYear, calMonth, 1);
		let startDow = firstDay.getDay() - 1;
		if (startDow < 0) startDow = 6;
		const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();

		const cells: { day: number; inMonth: boolean; date: string; available: boolean; exception?: ResourceException }[] = [];
		for (let i = 0; i < startDow; i++) {
			cells.push({ day: 0, inMonth: false, date: '', available: false });
		}
		for (let d = 1; d <= daysInMonth; d++) {
			const dt = new Date(calYear, calMonth, d);
			const isoDate = dt.toISOString().slice(0, 10);
			const dayName = WEEKDAYS[dt.getDay() === 0 ? 6 : dt.getDay() - 1];
			const isAvail = currentAvail.some(a => a.day === dayName);
			const exc = (resource.exceptions ?? []).find(e => e.date === isoDate);
			cells.push({ day: d, inMonth: true, date: isoDate, available: isAvail && !exc, exception: exc });
		}
		return cells;
	}

	function prevMonth() {
		if (calMonth === 0) { calMonth = 11; calYear--; }
		else calMonth--;
	}
	function nextMonth() {
		if (calMonth === 11) { calMonth = 0; calYear++; }
		else calMonth++;
	}
</script>

<div class="calendar-viz">
	<div class="calendar-header">
		<span>Verfügbarkeit</span>
		<div class="cal-view-toggle">
			<button class="btn btn-xs" class:active={calView === 'week'} onclick={() => calView = 'week'}>Woche</button>
			<button class="btn btn-xs" class:active={calView === 'month'} onclick={() => calView = 'month'}>Monat</button>
		</div>
	</div>

	{#if calView === 'week'}
		<div class="calendar-row calendar-labels">
			<span class="cal-label"></span>
			{#each Array.from({ length: 24 }, (_, i) => i) as h}
				{#if h % 4 === 0}
					<span class="cal-hour-label">{h}</span>
				{/if}
			{/each}
		</div>
		{#each WEEKDAYS as day, i}
			{@const entry = currentAvail.find(a => a.day === day)}
			<div class="calendar-row">
				<span class="cal-label">{WEEKDAY_LABELS[i]}</span>
				<div class="cal-bar">
					{#if entry}
						{@const startH = parseInt(entry.startTime.split(':')[0]) + parseInt(entry.startTime.split(':')[1]) / 60}
						{@const endH = parseInt(entry.endTime.split(':')[0]) + parseInt(entry.endTime.split(':')[1]) / 60}
						<div
							class="cal-fill"
							style="left: {(startH / 24) * 100}%; width: {((endH - startH) / 24) * 100}%"
							title="{WEEKDAY_LABELS[i]}: {entry.startTime}–{entry.endTime}"
						></div>
					{/if}
				</div>
			</div>
		{/each}
	{:else}
		<div class="cal-month-nav">
			<button class="btn btn-xs btn-icon" onclick={prevMonth}>◀</button>
			<span class="cal-month-title">{MONTH_NAMES[calMonth]} {calYear}</span>
			<button class="btn btn-xs btn-icon" onclick={nextMonth}>▶</button>
		</div>
		<div class="cal-month-grid">
			{#each WEEKDAY_LABELS as d}
				<span class="cal-dow">{d}</span>
			{/each}
			{#each calDays() as cell}
				{#if !cell.inMonth}
					<span class="cal-cell cal-empty"></span>
				{:else}
					<span
						class="cal-cell"
						class:cal-available={cell.available}
						class:cal-unavailable={!cell.available && !cell.exception}
						class:cal-exception={!!cell.exception}
						title={cell.exception ? `${cell.exception.description} (${cell.exception.type === 'holiday' ? 'Feiertag' : cell.exception.type === 'maintenance' ? 'Wartung' : 'Abwesenheit'})` : cell.available ? 'Verfügbar' : 'Nicht verfügbar'}
					>
						{cell.day}
					</span>
				{/if}
			{/each}
		</div>
		<div class="cal-legend">
			<span class="cal-legend-item"><span class="cal-dot cal-dot-green"></span> Verfügbar</span>
			<span class="cal-legend-item"><span class="cal-dot cal-dot-gray"></span> Nicht verf.</span>
			<span class="cal-legend-item"><span class="cal-dot cal-dot-red"></span> Ausnahme</span>
		</div>
	{/if}
</div>

<style>
	.calendar-viz {
		margin-top: var(--space-3);
		border: 1px solid var(--border-color);
		border-radius: var(--radius-md);
		padding: 6px 8px;
		background: var(--bg-canvas);
	}
	.calendar-header {
		display: flex; align-items: center; justify-content: space-between;
		font-size: 9px; text-transform: uppercase; letter-spacing: 0.05em;
		color: var(--text-tertiary); margin-bottom: 4px;
	}
	.cal-view-toggle { display: flex; gap: 2px; }
	.cal-view-toggle .active { background: var(--bg-blue-subtle); color: var(--blue-600); }

	.calendar-row { display: flex; align-items: center; gap: 4px; height: 14px; }
	.calendar-row.calendar-labels { height: 12px; margin-bottom: 2px; }
	.cal-label {
		width: 22px; font-size: 9px; font-weight: 600;
		color: var(--text-secondary); flex-shrink: 0; text-align: right;
	}
	.cal-hour-label {
		font-size: 7px; color: var(--text-tertiary);
		width: calc(100% / 6); text-align: left; padding-left: 1px;
	}
	.cal-bar {
		flex: 1; height: 10px; background: var(--gray-100);
		border-radius: 2px; position: relative; overflow: hidden;
	}
	.cal-fill {
		position: absolute; top: 0; height: 100%;
		background: var(--emerald-500); border-radius: 2px; opacity: 0.8;
	}

	.cal-month-nav {
		display: flex; align-items: center; justify-content: center;
		gap: var(--space-2); margin-bottom: 6px;
	}
	.cal-month-title {
		font-size: var(--text-xs); font-weight: 600;
		color: var(--text-primary); min-width: 100px; text-align: center;
	}
	.cal-month-grid { display: grid; grid-template-columns: repeat(7, 1fr); gap: 2px; }
	.cal-dow {
		font-size: 8px; font-weight: 600; color: var(--text-tertiary);
		text-align: center; padding-bottom: 2px;
	}
	.cal-cell {
		aspect-ratio: 1; display: flex; align-items: center; justify-content: center;
		font-size: 9px; border-radius: 3px; cursor: default;
		font-weight: 500; min-height: 20px;
	}
	.cal-empty { background: transparent; }
	.cal-available { background: var(--emerald-100, #d1fae5); color: var(--emerald-700, #047857); }
	.cal-unavailable { background: var(--gray-100); color: var(--text-tertiary); }
	.cal-exception { background: var(--red-100, #fee2e2); color: var(--red-600, #dc2626); font-weight: 700; }

	.cal-legend { display: flex; gap: var(--space-3); margin-top: 6px; justify-content: center; }
	.cal-legend-item { display: flex; align-items: center; gap: 3px; font-size: 8px; color: var(--text-tertiary); }
	.cal-dot { width: 8px; height: 8px; border-radius: 2px; }
	.cal-dot-green { background: var(--emerald-500); }
	.cal-dot-gray { background: var(--gray-300); }
	.cal-dot-red { background: var(--red-400); }
</style>
