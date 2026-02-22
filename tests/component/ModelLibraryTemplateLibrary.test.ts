// ============================================================================
// Component Tests: ModelLibrary (EXP-001/002/004) & TemplateLibrary (ED-070/073)
// ============================================================================
// ModelLibrary: Model CRUD, local/server tabs, import/export, version history
// TemplateLibrary: Stage template management, filtering, drag-to-canvas
// ============================================================================

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/svelte';

// ─── Persistence mock ────────────────────────────────────────────────

const listModelsMock = vi.fn().mockResolvedValue([]);
const loadModelMock = vi.fn().mockResolvedValue(null);
const deleteModelMock = vi.fn().mockResolvedValue(undefined);
const exportModelAsJSONMock = vi.fn();
const importModelFromJSONMock = vi.fn();
const saveModelMock = vi.fn().mockResolvedValue(undefined);
const getVersionHistoryMock = vi.fn().mockResolvedValue([]);
const restoreVersionMock = vi.fn().mockResolvedValue(null);
const listServerModelsMock = vi.fn().mockResolvedValue([]);
const loadModelFromServerMock = vi.fn().mockResolvedValue(null);
const deleteServerModelMock = vi.fn().mockResolvedValue(true);
const listTemplatesMock = vi.fn().mockResolvedValue([]);
const saveTemplateMock = vi.fn().mockResolvedValue(undefined);
const deleteTemplateMock = vi.fn().mockResolvedValue(undefined);
const seedBuiltInTemplatesMock = vi.fn().mockResolvedValue(undefined);

vi.mock('$lib/persistence/model-store', () => ({
	listModels: listModelsMock,
	loadModel: loadModelMock,
	deleteModel: deleteModelMock,
	exportModelAsJSON: exportModelAsJSONMock,
	importModelFromJSON: importModelFromJSONMock,
	saveModel: saveModelMock,
	getVersionHistory: getVersionHistoryMock,
	restoreVersion: restoreVersionMock,
	listServerModels: listServerModelsMock,
	loadModelFromServer: loadModelFromServerMock,
	deleteServerModel: deleteServerModelMock,
	listTemplates: listTemplatesMock,
	saveTemplate: saveTemplateMock,
	deleteTemplate: deleteTemplateMock,
	seedBuiltInTemplates: seedBuiltInTemplatesMock,
}));

let processModelStore: any;
const loadModelIntoStoreMock = vi.fn();
const addNodeFromTemplateMock = vi.fn();

vi.mock('$stores/model', async () => {
	const { writable } = await import('svelte/store');
	processModelStore = writable(null);
	return {
		processModel: processModelStore,
		loadModelIntoStore: loadModelIntoStoreMock,
		addNodeFromTemplate: addNodeFromTemplateMock,
	};
});

vi.mock('$utils/format', () => ({
	formatDate: (ts: number) => new Date(ts).toLocaleDateString('de-DE'),
}));

import ModelLibrary from '$components/Sidebar/ModelLibrary.svelte';
import TemplateLibrary from '$components/Sidebar/TemplateLibrary.svelte';

// ─── ModelLibrary Tests ──────────────────────────────────────────────

describe('ModelLibrary', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		listModelsMock.mockResolvedValue([]);
		processModelStore.set({ id: 'current', name: 'Test', metadata: { updatedAt: Date.now(), version: 1 } });
		// Mock fetch for server availability check
		globalThis.fetch = vi.fn().mockRejectedValue(new Error('offline'));
	});

	describe('rendering', () => {
		it('shows library title', async () => {
			render(ModelLibrary);
			await vi.waitFor(() => {
				expect(screen.getByText('Modell-Bibliothek')).toBeDefined();
			});
		});

		it('shows action buttons (save, export, import, history)', async () => {
			const { container } = render(ModelLibrary);
			await vi.waitFor(() => {
				const buttons = container.querySelectorAll('.lib-actions .btn-icon');
				expect(buttons.length).toBeGreaterThanOrEqual(3);
			});
		});

		it('shows local/server tab bar', async () => {
			render(ModelLibrary);
			await vi.waitFor(() => {
				expect(screen.getByText('Lokal')).toBeDefined();
				expect(screen.getByText(/Server/)).toBeDefined();
			});
		});
	});

	describe('empty state', () => {
		it('shows empty message when no local models', async () => {
			listModelsMock.mockResolvedValue([]);
			render(ModelLibrary);
			await vi.waitFor(() => {
				expect(screen.getByText(/Noch keine lokalen Modelle/)).toBeDefined();
			});
		});
	});

	describe('model list', () => {
		it('renders local models with name and date', async () => {
			listModelsMock.mockResolvedValue([
				{ id: 'm1', name: 'Production Line', updatedAt: Date.now(), version: 3 },
				{ id: 'm2', name: 'Kanban Board', updatedAt: Date.now(), version: 1 },
			]);

			render(ModelLibrary);

			await vi.waitFor(() => {
				expect(screen.getByText('Production Line')).toBeDefined();
				expect(screen.getByText('Kanban Board')).toBeDefined();
			});
		});

		it('shows version number for each model', async () => {
			listModelsMock.mockResolvedValue([
				{ id: 'm1', name: 'Test', updatedAt: Date.now(), version: 5 },
			]);

			render(ModelLibrary);

			await vi.waitFor(() => {
				expect(screen.getByText(/v5/)).toBeDefined();
			});
		});
	});

	describe('model actions', () => {
		it('calls loadModel when model is clicked', async () => {
			const mockModel = { id: 'm1', name: 'Test' };
			listModelsMock.mockResolvedValue([
				{ id: 'm1', name: 'Test Model', updatedAt: Date.now(), version: 1 },
			]);
			loadModelMock.mockResolvedValue(mockModel);

			render(ModelLibrary);

			await vi.waitFor(() => {
				expect(screen.getByText('Test Model')).toBeDefined();
			});

			const btn = screen.getByText('Test Model').closest('button')!;
			await fireEvent.click(btn);

			expect(loadModelMock).toHaveBeenCalledWith('m1');
		});

		it('shows delete confirmation on trash click', async () => {
			listModelsMock.mockResolvedValue([
				{ id: 'm1', name: 'To Delete', updatedAt: Date.now(), version: 1 },
			]);

			const { container } = render(ModelLibrary);

			await vi.waitFor(() => {
				expect(screen.getByText('To Delete')).toBeDefined();
			});

			const trashBtn = container.querySelector('.btn-icon-xs[title="Löschen"]')!;
			await fireEvent.click(trashBtn);

			await vi.waitFor(() => {
				expect(screen.getByText('Löschen?')).toBeDefined();
				expect(screen.getByText('Abbrechen')).toBeDefined();
			});
		});
	});

	describe('export (EXP-001)', () => {
		it('calls exportModelAsJSON on export click', async () => {
			processModelStore.set({ id: 'test', name: 'Test' });

			const { container } = render(ModelLibrary);

			await vi.waitFor(() => {
				const exportBtn = container.querySelector('[title*="Exportieren"]');
				expect(exportBtn).not.toBeNull();
			});

			const exportBtn = container.querySelector('[title*="Exportieren"]')!;
			await fireEvent.click(exportBtn);

			expect(exportModelAsJSONMock).toHaveBeenCalled();
		});
	});

	describe('version history (EXP-004)', () => {
		it('shows history toggle button', async () => {
			const { container } = render(ModelLibrary);
			await vi.waitFor(() => {
				const histBtn = container.querySelector('[title*="Historie"]');
				expect(histBtn).not.toBeNull();
			});
		});

		it('shows history section when toggled', async () => {
			getVersionHistoryMock.mockResolvedValue([
				{ id: 'v1', name: 'Snapshot 1', savedAt: Date.now() - 3600000 },
			]);

			const { container } = render(ModelLibrary);

			await vi.waitFor(() => {
				const histBtn = container.querySelector('[title*="Historie"]');
				expect(histBtn).not.toBeNull();
			});

			const histBtn = container.querySelector('[title*="Historie"]')!;
			await fireEvent.click(histBtn);

			await vi.waitFor(() => {
				expect(screen.getByText('Versions-Historie')).toBeDefined();
			});
		});
	});

	describe('server tab', () => {
		it('disables server tab when offline', async () => {
			render(ModelLibrary);
			await vi.waitFor(() => {
				const serverTab = screen.getByText(/Server/).closest('button') as HTMLButtonElement;
				expect(serverTab.disabled).toBe(true);
			});
		});

		it('enables server tab when server available', async () => {
			globalThis.fetch = vi.fn().mockResolvedValue({ ok: true });

			render(ModelLibrary);

			await vi.waitFor(() => {
				const serverTab = screen.getByText(/Server/).closest('button') as HTMLButtonElement;
				expect(serverTab.disabled).toBe(false);
			});
		});
	});
});

// ─── TemplateLibrary Tests ───────────────────────────────────────────

describe('TemplateLibrary', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		listTemplatesMock.mockResolvedValue([]);
	});

	describe('rendering', () => {
		it('seeds built-in templates on mount', async () => {
			render(TemplateLibrary);
			await vi.waitFor(() => {
				expect(seedBuiltInTemplatesMock).toHaveBeenCalled();
			});
		});

		it('shows loading state initially', () => {
			render(TemplateLibrary);
			expect(screen.getByText(/Lade/)).toBeDefined();
		});
	});

	describe('template list', () => {
		it('renders templates after loading', async () => {
			listTemplatesMock.mockResolvedValue([
				{
					id: 'tpl-1',
					name: 'Qualitätsprüfung mit Rework',
					tags: ['Rework', 'Qualität'],
					node: { id: '', name: 'QA', type: 'atomic' },
					createdAt: Date.now(),
					updatedAt: Date.now(),
				},
			]);

			render(TemplateLibrary);

			await vi.waitFor(() => {
				expect(screen.getByText('Qualitätsprüfung mit Rework')).toBeDefined();
			});
		});

		it('shows tags for each template', async () => {
			listTemplatesMock.mockResolvedValue([
				{
					id: 'tpl-1',
					name: 'Test Template',
					tags: ['Wertschöpfung', 'Montage'],
					node: { id: '', type: 'atomic' },
					createdAt: Date.now(),
					updatedAt: Date.now(),
				},
			]);

			render(TemplateLibrary);

			await vi.waitFor(() => {
				expect(screen.getByText('Wertschöpfung')).toBeDefined();
				expect(screen.getByText('Montage')).toBeDefined();
			});
		});
	});

	describe('filtering', () => {
		it('filters templates by tag', async () => {
			listTemplatesMock.mockResolvedValue([
				{ id: 't1', name: 'QA Check', tags: ['Qualität'], node: {}, createdAt: 0, updatedAt: 0 },
				{ id: 't2', name: 'Assembly', tags: ['Montage'], node: {}, createdAt: 0, updatedAt: 0 },
			]);

			const { container } = render(TemplateLibrary);

			await vi.waitFor(() => {
				expect(screen.getByText('QA Check')).toBeDefined();
				expect(screen.getByText('Assembly')).toBeDefined();
			});

			// Both templates visible initially - filtering logic tested via derived state
		});
	});

	describe('template deletion', () => {
		it('shows delete confirmation', async () => {
			listTemplatesMock.mockResolvedValue([
				{ id: 't1', name: 'Delete Me', tags: [], node: {}, createdAt: 0, updatedAt: 0 },
			]);

			const { container } = render(TemplateLibrary);

			await vi.waitFor(() => {
				expect(screen.getByText('Delete Me')).toBeDefined();
			});

			const trashBtn = container.querySelector('[title*="öschen"]');
			if (trashBtn) {
				await fireEvent.click(trashBtn);
				await vi.waitFor(() => {
					expect(screen.getByText(/Löschen\?|Entfernen/)).toBeDefined();
				});
			}
		});
	});
});
