// ============================================================================
// Tests: UI Store – Theme, Toasts, Editor Modes, Panel State
// ============================================================================

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { get } from 'svelte/store';
import {
  editorMode,
  showSidebar,
  showProperties,
  showMiniMap,
  showGrid,
  showLanes,
  layoutDirection,
  laneOrientation,
  clipboard,
  toasts,
  addToast,
  removeToast,
  showShortcuts,
  sidebarWidth,
  propertiesWidth,
  notationMode,
  expandedComposites,
} from '$stores/ui';

// ---------------------------------------------------------------------------
// Editor Mode
// ---------------------------------------------------------------------------

describe('editorMode', () => {
  it('starts in modeling mode', () => {
    expect(get(editorMode)).toBe('modeling');
  });

  it('can be set to simulation mode', () => {
    editorMode.set('simulation');
    expect(get(editorMode)).toBe('simulation');
  });

  it('can be set to analytics mode', () => {
    editorMode.set('analytics');
    expect(get(editorMode)).toBe('analytics');
  });

  it('can switch back to modeling', () => {
    editorMode.set('simulation');
    editorMode.set('modeling');
    expect(get(editorMode)).toBe('modeling');
  });
});

// ---------------------------------------------------------------------------
// Panel Toggles
// ---------------------------------------------------------------------------

describe('Panel Toggles', () => {
  it('sidebar defaults to visible', () => {
    expect(get(showSidebar)).toBe(true);
  });

  it('properties panel defaults to visible', () => {
    expect(get(showProperties)).toBe(true);
  });

  it('minimap defaults to visible', () => {
    expect(get(showMiniMap)).toBe(true);
  });

  it('grid defaults to visible', () => {
    expect(get(showGrid)).toBe(true);
  });

  it('lanes default to hidden', () => {
    expect(get(showLanes)).toBe(false);
  });

  it('toggles can be switched', () => {
    showSidebar.set(false);
    expect(get(showSidebar)).toBe(false);
    showSidebar.set(true);
    expect(get(showSidebar)).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Layout & Notation
// ---------------------------------------------------------------------------

describe('Layout & Notation', () => {
  it('layout direction defaults to LR', () => {
    expect(get(layoutDirection)).toBe('LR');
  });

  it('layout direction can be set to TB', () => {
    layoutDirection.set('TB');
    expect(get(layoutDirection)).toBe('TB');
  });

  it('lane orientation defaults to horizontal', () => {
    expect(get(laneOrientation)).toBe('horizontal');
  });

  it('notation mode defaults to standard', () => {
    expect(get(notationMode)).toBe('standard');
  });

  it('notation mode can be set to vsm or bpmn', () => {
    notationMode.set('vsm');
    expect(get(notationMode)).toBe('vsm');
    notationMode.set('bpmn');
    expect(get(notationMode)).toBe('bpmn');
  });
});

// ---------------------------------------------------------------------------
// Panel Dimensions
// ---------------------------------------------------------------------------

describe('Panel Dimensions', () => {
  it('sidebar width has a default', () => {
    expect(get(sidebarWidth)).toBe(240);
  });

  it('properties width has a default', () => {
    expect(get(propertiesWidth)).toBe(300);
  });

  it('widths can be changed', () => {
    sidebarWidth.set(280);
    expect(get(sidebarWidth)).toBe(280);
    propertiesWidth.set(400);
    expect(get(propertiesWidth)).toBe(400);
  });
});

// ---------------------------------------------------------------------------
// Clipboard
// ---------------------------------------------------------------------------

describe('Clipboard', () => {
  it('starts empty', () => {
    expect(get(clipboard)).toBeNull();
  });

  it('can store node data', () => {
    const data = {
      type: 'nodes' as const,
      nodes: [{ id: 'n1', name: 'Test', type: 'atomic' }],
      flows: [],
    };
    clipboard.set(data);
    expect(get(clipboard)?.type).toBe('nodes');
    expect(get(clipboard)?.nodes).toHaveLength(1);
  });

  it('can be cleared', () => {
    clipboard.set({ type: 'nodes', nodes: [], flows: [] });
    clipboard.set(null);
    expect(get(clipboard)).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// Toast Notifications
// ---------------------------------------------------------------------------

describe('Toast Notifications', () => {
  beforeEach(() => {
    toasts.set([]);
  });

  it('starts with no toasts', () => {
    expect(get(toasts)).toHaveLength(0);
  });

  it('addToast adds a toast with correct type', () => {
    addToast('success', 'Model gespeichert');
    const t = get(toasts);
    expect(t).toHaveLength(1);
    expect(t[0].type).toBe('success');
    expect(t[0].message).toBe('Model gespeichert');
  });

  it('addToast assigns unique IDs', () => {
    addToast('info', 'First');
    addToast('info', 'Second');
    const t = get(toasts);
    expect(t[0].id).not.toBe(t[1].id);
  });

  it('addToast supports different types', () => {
    addToast('success', 'ok');
    addToast('error', 'fail');
    addToast('info', 'note');
    addToast('warning', 'warn');
    const types = get(toasts).map(t => t.type);
    expect(types).toContain('success');
    expect(types).toContain('error');
    expect(types).toContain('info');
    expect(types).toContain('warning');
  });

  it('removeToast removes specific toast', () => {
    addToast('info', 'First');
    addToast('info', 'Second');
    const firstId = get(toasts)[0].id;
    removeToast(firstId);
    const remaining = get(toasts);
    expect(remaining).toHaveLength(1);
    expect(remaining[0].message).toBe('Second');
  });

  it('removeToast does nothing for non-existent ID', () => {
    addToast('info', 'Test');
    removeToast('non-existent');
    expect(get(toasts)).toHaveLength(1);
  });
});

// ---------------------------------------------------------------------------
// Expanded Composites
// ---------------------------------------------------------------------------

describe('expandedComposites', () => {
  it('starts empty', () => {
    expect(get(expandedComposites).size).toBe(0);
  });

  it('can add composite IDs', () => {
    expandedComposites.update(s => { s.add('comp-1'); return new Set(s); });
    expect(get(expandedComposites).has('comp-1')).toBe(true);
  });

  it('can remove composite IDs', () => {
    expandedComposites.update(s => { s.add('comp-1'); return new Set(s); });
    expandedComposites.update(s => { s.delete('comp-1'); return new Set(s); });
    expect(get(expandedComposites).has('comp-1')).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Show Shortcuts
// ---------------------------------------------------------------------------

describe('showShortcuts', () => {
  it('defaults to false', () => {
    expect(get(showShortcuts)).toBe(false);
  });

  it('can be toggled', () => {
    showShortcuts.set(true);
    expect(get(showShortcuts)).toBe(true);
    showShortcuts.set(false);
    expect(get(showShortcuts)).toBe(false);
  });
});
