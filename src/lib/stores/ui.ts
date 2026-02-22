/**
 * UI Store
 * 
 * Manages editor mode, panel visibility, theme, and UI preferences.
 * Panel state and theme are persisted to localStorage.
 */
import { writable } from 'svelte/store';
import type { EditorMode, FrontendNodeConfig, FrontendFlowConfig } from '$lib/types';

// ─── Helpers: localStorage with fallback ──────────────────────────────────
function stored<T>(key: string, initial: T) {
	const store = writable<T>(initial);
	if (typeof window !== 'undefined') {
		try {
			const saved = localStorage.getItem(`synamo:${key}`);
			if (saved !== null) store.set(JSON.parse(saved));
		} catch { /* ignore parse errors */ }
		store.subscribe(v => {
			try { localStorage.setItem(`synamo:${key}`, JSON.stringify(v)); } catch { /* quota */ }
		});
	}
	return store;
}

// ─── Core UI State ────────────────────────────────────────────────────────
export const editorMode = writable<EditorMode>('modeling');
export const showSidebar = stored('showSidebar', true);
export const showProperties = stored('showProperties', true);
export const showMiniMap = stored('showMiniMap', true);
export const showGrid = stored('showGrid', true);
export const showLanes = stored('showLanes', false);
export const layoutDirection = stored<'LR' | 'TB'>('layoutDirection', 'LR');
export const laneOrientation = stored<'horizontal' | 'vertical'>('laneOrientation', 'horizontal');

// ─── Theme (NAV-004, UX-001/002/003) ─────────────────────────────────────
function createThemeStore() {
	let initial: 'light' | 'dark' = 'light';
	if (typeof window !== 'undefined') {
		try {
			const saved = localStorage.getItem('synamo:theme');
			if (saved === '"dark"' || saved === '"light"') {
				initial = JSON.parse(saved);
			} else if (window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
				initial = 'dark';
			}
		} catch { /* */ }
	}
	const store = writable<'light' | 'dark'>(initial);

	if (typeof window !== 'undefined') {
		store.subscribe(t => {
			document.documentElement.setAttribute('data-theme', t);
			document.documentElement.classList.toggle('dark', t === 'dark');
			try { localStorage.setItem('synamo:theme', JSON.stringify(t)); } catch { /* */ }
		});
	}

	return {
		...store,
		toggle() { store.update(t => t === 'light' ? 'dark' : 'light'); }
	};
}
export const theme = createThemeStore();

// ─── Clipboard (ED-004: Copy/Paste) ──────────────────────────────────────
interface ClipboardContent {
	nodes: FrontendNodeConfig[];
	flows: FrontendFlowConfig[];
}
export const clipboard = writable<ClipboardContent | null>(null);

// ─── Toast notifications ─────────────────────────────────────────────────
export interface Toast {
	id: string;
	type: 'success' | 'error' | 'warning' | 'info';
	message: string;
	duration?: number;
}

export const toasts = writable<Toast[]>([]);

export function addToast(type: Toast['type'], message: string, duration = 3000): void {
	const id = crypto.randomUUID();
	toasts.update(t => [...t, { id, type, message, duration }]);
	if (duration > 0) {
		setTimeout(() => removeToast(id), duration);
	}
}

export function removeToast(id: string): void {
	toasts.update(t => t.filter(toast => toast.id !== id));
}

// ─── Keyboard shortcut overlay ───────────────────────────────────────────
export const showShortcuts = writable(false);

// ─── Panel widths (NAV-007: resizable panels) ────────────────────────────
export const sidebarWidth = stored('sidebarWidth', 240);
export const propertiesWidth = stored('propertiesWidth', 300);

// ─── Notation mode (ED-050: Standard/VSM/BPMN) ─────────────────────────
export type NotationMode = 'standard' | 'vsm' | 'bpmn';
export const notationMode = stored<NotationMode>('notationMode', 'standard');

// ─── Composite expand/collapse (ED-020–022) ─────────────────────────────
export const expandedComposites = writable<Set<string>>(new Set());

export function toggleCompositeExpanded(nodeId: string): void {
	expandedComposites.update(s => {
		const next = new Set(s);
		if (next.has(nodeId)) next.delete(nodeId);
		else next.add(nodeId);
		return next;
	});
}
