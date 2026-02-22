// ============================================================================
// Model Version History (EXP-004)
// Auto-snapshots of model state with browse & restore capability
// ============================================================================

import { writable, get } from 'svelte/store';
import type { ProcessFlowModel } from '$lib/types';

export interface ModelSnapshot {
	id: string;
	timestamp: number;
	label: string;           // auto-generated or user-set
	modelJSON: string;       // serialized model
	positionsJSON: string;   // serialized node positions
	trigger: 'auto' | 'manual' | 'before-import' | 'before-load';
	nodeCount: number;
	flowCount: number;
}

const MAX_SNAPSHOTS = 30;
const STORAGE_KEY = 'synamo:version-history';

function createVersionHistory() {
	let initial: ModelSnapshot[] = [];
	try {
		const stored = localStorage.getItem(STORAGE_KEY);
		if (stored) initial = JSON.parse(stored);
	} catch { /* empty */ }

	const store = writable<ModelSnapshot[]>(initial);

	// Persist to localStorage on every change
	store.subscribe(snapshots => {
		try {
			localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshots));
		} catch { /* quota exceeded — trim older */ }
	});

	return {
		subscribe: store.subscribe,

		/**
		 * Create a snapshot of the current model state
		 */
		capture(
			model: ProcessFlowModel,
			positions: Map<string, { x: number; y: number }>,
			trigger: ModelSnapshot['trigger'] = 'auto',
			label?: string
		): string {
			const id = crypto.randomUUID();
			const now = Date.now();

			const autoLabel = label ?? generateLabel(trigger, now, model);

			const snapshot: ModelSnapshot = {
				id,
				timestamp: now,
				label: autoLabel,
				modelJSON: JSON.stringify(model),
				positionsJSON: JSON.stringify(Object.fromEntries(positions)),
				trigger,
				nodeCount: model.nodes.length,
				flowCount: model.flows.length,
			};

			store.update(list => {
				const updated = [snapshot, ...list];
				// Trim to MAX_SNAPSHOTS, but always keep manual snapshots
				if (updated.length > MAX_SNAPSHOTS) {
					const manual = updated.filter(s => s.trigger === 'manual');
					const auto = updated.filter(s => s.trigger !== 'manual');
					const trimmedAuto = auto.slice(0, MAX_SNAPSHOTS - manual.length);
					return [...manual, ...trimmedAuto]
						.sort((a, b) => b.timestamp - a.timestamp)
						.slice(0, MAX_SNAPSHOTS);
				}
				return updated;
			});

			return id;
		},

		/**
		 * Get a snapshot by ID and parse it
		 */
		getSnapshot(id: string): { model: ProcessFlowModel; positions: Map<string, { x: number; y: number }> } | null {
			const list = get(store);
			const snap = list.find(s => s.id === id);
			if (!snap) return null;

			try {
				const model = JSON.parse(snap.modelJSON) as ProcessFlowModel;
				const posObj = JSON.parse(snap.positionsJSON) as Record<string, { x: number; y: number }>;
				const positions = new Map(Object.entries(posObj));
				return { model, positions };
			} catch {
				return null;
			}
		},

		/**
		 * Rename a snapshot
		 */
		rename(id: string, label: string): void {
			store.update(list =>
				list.map(s => s.id === id ? { ...s, label } : s)
			);
		},

		/**
		 * Delete a snapshot
		 */
		remove(id: string): void {
			store.update(list => list.filter(s => s.id !== id));
		},

		/**
		 * Clear all auto-snapshots (keep manual ones)
		 */
		clearAuto(): void {
			store.update(list => list.filter(s => s.trigger === 'manual'));
		},

		/**
		 * Clear all snapshots
		 */
		clearAll(): void {
			store.set([]);
		},
	};
}

function generateLabel(
	trigger: ModelSnapshot['trigger'],
	timestamp: number,
	model: ProcessFlowModel
): string {
	const time = new Date(timestamp).toLocaleString('de-DE', {
		day: '2-digit', month: '2-digit',
		hour: '2-digit', minute: '2-digit'
	});

	switch (trigger) {
		case 'auto':
			return `Auto-Speicherung ${time}`;
		case 'manual':
			return `Manuell ${time}`;
		case 'before-import':
			return `Vor Import ${time}`;
		case 'before-load':
			return `Vor Laden: ${model.name} (${time})`;
		default:
			return `Snapshot ${time}`;
	}
}

export const versionHistory = createVersionHistory();
