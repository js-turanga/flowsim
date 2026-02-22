// ============================================================================
// Tests: Model Validation – All Rules (ED-042, UX-020–024, RES-022)
// ============================================================================

import { describe, it, expect } from 'vitest';
import { validateModel } from '$lib/services/simulation-runner';
import type { ProcessFlowModel, FrontendNodeConfig, FrontendFlowConfig } from '$lib/types';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function minimalValidModel(): ProcessFlowModel {
  return {
    id: 'test',
    name: 'Test',
    simulationConfig: {
      interval: '1h',
      steps: '7d',
      warmup: '1d',
      startDay: 'Monday',
      startTime: '09:00',
    },
    nodes: [
      { id: 'source', name: 'Eingang', type: 'entry', position: { x: 0, y: 0 }, leanCategory: 'unclassified' },
      { id: 'work', name: 'Arbeit', type: 'atomic', position: { x: 200, y: 0 }, leanCategory: 'value-add', processor: { resourceIds: ['team'] } },
      { id: 'done', name: 'Fertig', type: 'exit', position: { x: 400, y: 0 }, leanCategory: 'unclassified' },
    ] as FrontendNodeConfig[],
    flows: [
      { id: 'f1', from: 'source', to: 'work' },
      { id: 'f2', from: 'work', to: 'done' },
    ] as FrontendFlowConfig[],
    resources: [{ id: 'team', name: 'Team', type: 'human', count: 3 }] as any[],
    entities: [{ type: 'Task', count: 10, arrivalDistribution: { type: 'constant', value: 3600 } }] as any[],
    metadata: { createdAt: Date.now(), updatedAt: Date.now(), version: 1 },
  };
}

function getErrors(model: ProcessFlowModel) {
  return validateModel(model).filter(m => m.level === 'error');
}
function getWarnings(model: ProcessFlowModel) {
  return validateModel(model).filter(m => m.level === 'warning');
}
function getInfos(model: ProcessFlowModel) {
  return validateModel(model).filter(m => m.level === 'info');
}

// ---------------------------------------------------------------------------
// Grundlegende Validierung
// ---------------------------------------------------------------------------

describe('Grundlegende Modell-Validierung', () => {
  it('valid minimal model has no errors', () => {
    const model = minimalValidModel();
    const errors = getErrors(model);
    expect(errors).toHaveLength(0);
  });

  it('empty model reports error', () => {
    const model = minimalValidModel();
    model.nodes = [];
    model.flows = [];
    const errors = getErrors(model);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors[0].message).toContain('keine Prozessschritte');
  });

  it('model without entry node reports error', () => {
    const model = minimalValidModel();
    model.nodes = model.nodes.filter(n => n.type !== 'entry');
    const errors = getErrors(model);
    expect(errors.some(e => e.message.includes('Eingangs-Node'))).toBe(true);
  });

  it('model without exit node reports error', () => {
    const model = minimalValidModel();
    model.nodes = model.nodes.filter(n => n.type !== 'exit');
    const errors = getErrors(model);
    expect(errors.some(e => e.message.includes('Ausgangs-Node'))).toBe(true);
  });

  it('model without entities reports error', () => {
    const model = minimalValidModel();
    model.entities = [];
    const errors = getErrors(model);
    expect(errors.some(e => e.message.includes('Aufträge'))).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Verbindungs-Validierung (UX-021)
// ---------------------------------------------------------------------------

describe('Verbindungs-Validierung (UX-021)', () => {
  it('non-entry node without incoming flow reports error', () => {
    const model = minimalValidModel();
    // Remove flow to 'work' node
    model.flows = model.flows.filter(f => f.to !== 'work');
    const errors = getErrors(model);
    expect(errors.some(e => e.message.includes('keine eingehende Verbindung') && e.nodeId === 'work')).toBe(true);
  });

  it('non-exit node without outgoing flow reports error', () => {
    const model = minimalValidModel();
    // Remove flow from 'work' node
    model.flows = model.flows.filter(f => f.from !== 'work');
    const errors = getErrors(model);
    expect(errors.some(e => e.message.includes('keine ausgehende Verbindung') && e.nodeId === 'work')).toBe(true);
  });

  it('entry node without incoming flow is OK', () => {
    const model = minimalValidModel();
    const errors = getErrors(model);
    // Source has no incoming – should not be an error
    expect(errors.some(e => e.nodeId === 'source' && e.message.includes('eingehende'))).toBe(false);
  });

  it('exit node without outgoing flow is OK', () => {
    const model = minimalValidModel();
    const errors = getErrors(model);
    expect(errors.some(e => e.nodeId === 'done' && e.message.includes('ausgehende'))).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Flow-Referenz-Validierung
// ---------------------------------------------------------------------------

describe('Flow-Referenz-Validierung', () => {
  it('flow referencing non-existent source node reports error', () => {
    const model = minimalValidModel();
    model.flows.push({ id: 'bad', from: 'nonexistent', to: 'work' } as FrontendFlowConfig);
    const errors = getErrors(model);
    expect(errors.some(e => e.message.includes('unbekannten Source-Node'))).toBe(true);
  });

  it('flow referencing non-existent target node reports error', () => {
    const model = minimalValidModel();
    model.flows.push({ id: 'bad', from: 'work', to: 'nonexistent' } as FrontendFlowConfig);
    const errors = getErrors(model);
    expect(errors.some(e => e.message.includes('unbekannten Target-Node'))).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Ressourcen-Validierung (UX-021, UX-022)
// ---------------------------------------------------------------------------

describe('Ressourcen-Validierung', () => {
  it('atomic node without resources reports warning', () => {
    const model = minimalValidModel();
    const work = model.nodes.find(n => n.id === 'work') as FrontendNodeConfig;
    work.processor = undefined as any;
    const warnings = getWarnings(model);
    expect(warnings.some(w => w.message.includes('keine Ressourcen'))).toBe(true);
  });

  it('atomic node with empty resourceIds reports warning', () => {
    const model = minimalValidModel();
    const work = model.nodes.find(n => n.id === 'work') as FrontendNodeConfig;
    work.processor = { resourceIds: [] };
    const warnings = getWarnings(model);
    expect(warnings.some(w => w.message.includes('keine Ressourcen'))).toBe(true);
  });

  it('atomic node referencing non-existent resource reports error', () => {
    const model = minimalValidModel();
    const work = model.nodes.find(n => n.id === 'work') as FrontendNodeConfig;
    work.processor = { resourceIds: ['nonexistent-resource'] };
    const errors = getErrors(model);
    expect(errors.some(e => e.message.includes('unbekannte Ressource'))).toBe(true);
  });

  it('unused resource reports info', () => {
    const model = minimalValidModel();
    model.resources.push({ id: 'unused', name: 'Idle Team', type: 'human', count: 2 } as any);
    const infos = getInfos(model);
    expect(infos.some(i => i.message.includes('wird von keinem Prozessschritt verwendet'))).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Routing-Validierung (ED-042)
// ---------------------------------------------------------------------------

describe('Routing-Validierung (ED-042)', () => {
  it('conditional flows without default reports error', () => {
    const model = minimalValidModel();
    // Add a second path from 'work' with condition but no default
    model.nodes.push({
      id: 'rework',
      name: 'Nacharbeit',
      type: 'atomic',
      position: { x: 300, y: 100 },
      leanCategory: 'non-value-add',
      processor: { resourceIds: ['team'] },
    } as FrontendNodeConfig);

    // Remove existing outgoing flow from work
    model.flows = model.flows.filter(f => f.from !== 'work');

    // Add conditional flows without default
    model.flows.push({
      id: 'cond1',
      from: 'work',
      to: 'done',
      condition: { attribute: 'quality', operator: '>', value: 80 },
    } as FrontendFlowConfig);
    model.flows.push({
      id: 'cond2',
      from: 'work',
      to: 'rework',
      condition: { attribute: 'quality', operator: '<=', value: 80 },
    } as FrontendFlowConfig);
    // Add incoming flow for rework
    model.flows.push({ id: 'rw-out', from: 'rework', to: 'work' } as FrontendFlowConfig);

    const errors = getErrors(model);
    expect(errors.some(e => e.message.includes('keinen Default-Flow'))).toBe(true);
  });

  it('conditional flows with default is OK', () => {
    const model = minimalValidModel();
    model.nodes.push({
      id: 'rework',
      name: 'Nacharbeit',
      type: 'atomic',
      position: { x: 300, y: 100 },
      leanCategory: 'non-value-add',
      processor: { resourceIds: ['team'] },
    } as FrontendNodeConfig);

    model.flows = model.flows.filter(f => f.from !== 'work');
    model.flows.push({
      id: 'cond1',
      from: 'work',
      to: 'rework',
      condition: { attribute: 'quality', operator: '<', value: 80 },
    } as FrontendFlowConfig);
    model.flows.push({
      id: 'default1',
      from: 'work',
      to: 'done',
      isDefault: true,
    } as FrontendFlowConfig);
    model.flows.push({ id: 'rw-out', from: 'rework', to: 'work' } as FrontendFlowConfig);

    const errors = getErrors(model);
    expect(errors.some(e => e.message.includes('keinen Default-Flow'))).toBe(false);
  });

  it('single unconditional outgoing flow is OK (no default needed)', () => {
    const model = minimalValidModel();
    const errors = getErrors(model);
    expect(errors.some(e => e.message.includes('Default-Flow'))).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// WIP-Limit Warning (UX-022)
// ---------------------------------------------------------------------------

describe('WIP-Limit Warning (UX-022)', () => {
  it('WIP-limit without queue capacity reports warning', () => {
    const model = minimalValidModel();
    const work = model.nodes.find(n => n.id === 'work') as FrontendNodeConfig;
    work.processor = { resourceIds: ['team'], wipLimit: 5 };
    // No inputQueue or unlimited capacity
    const warnings = getWarnings(model);
    expect(warnings.some(w => w.message.includes('WIP-Limit') && w.message.includes('Queue-Kapazität'))).toBe(true);
  });

  it('WIP-limit with queue capacity is OK', () => {
    const model = minimalValidModel();
    const work = model.nodes.find(n => n.id === 'work') as FrontendNodeConfig;
    work.processor = { resourceIds: ['team'], wipLimit: 5 };
    work.inputQueue = { strategy: 'FIFO', capacity: 20 };
    const warnings = getWarnings(model);
    expect(warnings.some(w => w.message.includes('WIP-Limit') && w.message.includes('Queue-Kapazität'))).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Skill Conflict (RES-022)
// ---------------------------------------------------------------------------

describe('Skill-Konflikt (RES-022)', () => {
  it('node requiring skill not present in resource reports error', () => {
    const model = minimalValidModel();
    const work = model.nodes.find(n => n.id === 'work') as FrontendNodeConfig;
    (work as any).requiredSkills = ['Schweissen'];
    // Team has no skills defined
    model.resources = [{ id: 'team', name: 'Team', type: 'human', count: 3, skills: [] }] as any[];
    const errors = getErrors(model);
    expect(errors.some(e => e.message.includes('Skill') && e.message.includes('Schweissen'))).toBe(true);
  });

  it('node requiring skill present in resource is OK', () => {
    const model = minimalValidModel();
    const work = model.nodes.find(n => n.id === 'work') as FrontendNodeConfig;
    (work as any).requiredSkills = ['Schweissen'];
    model.resources = [{ id: 'team', name: 'Team', type: 'human', count: 3, skills: ['Schweissen', 'Montage'] }] as any[];
    const errors = getErrors(model);
    expect(errors.some(e => e.message.includes('Skill') && e.message.includes('Schweissen'))).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Processing Distribution Warning
// ---------------------------------------------------------------------------

describe('Prozesszeit-Warnung', () => {
  it('atomic node without processingDistribution reports warning', () => {
    const model = minimalValidModel();
    const work = model.nodes.find(n => n.id === 'work') as FrontendNodeConfig;
    delete (work as any).processingDistribution;
    const warnings = getWarnings(model);
    expect(warnings.some(w => w.message.includes('Prozesszeit'))).toBe(true);
  });

  it('atomic node with processingDistribution has no such warning', () => {
    const model = minimalValidModel();
    const work = model.nodes.find(n => n.id === 'work') as FrontendNodeConfig;
    (work as any).processingDistribution = { type: 'constant', value: 3600 };
    const warnings = getWarnings(model);
    expect(warnings.some(w => w.nodeId === 'work' && w.message.includes('Prozesszeit'))).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Entity Arrival Distribution Warning
// ---------------------------------------------------------------------------

describe('Ankunftsrate-Warnung', () => {
  it('entity without arrivalDistribution reports warning', () => {
    const model = minimalValidModel();
    model.entities = [{ type: 'Task', count: 10 }] as any[];
    const warnings = getWarnings(model);
    expect(warnings.some(w => w.message.includes('Ankunftsrate'))).toBe(true);
  });

  it('entity with arrivalDistribution has no such warning', () => {
    const model = minimalValidModel();
    const warnings = getWarnings(model);
    expect(warnings.some(w => w.message.includes('Ankunftsrate'))).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Complex Model Scenarios
// ---------------------------------------------------------------------------

describe('Komplexe Modell-Szenarien', () => {
  it('linear pipeline with 5 stages validates clean', () => {
    const model = minimalValidModel();
    model.resources = [{ id: 'team', name: 'Team', type: 'human', count: 5 }] as any[];

    model.nodes = [
      { id: 'in', name: 'Eingang', type: 'entry', position: { x: 0, y: 0 }, leanCategory: 'unclassified' },
      { id: 's1', name: 'Schneiden', type: 'atomic', position: { x: 200, y: 0 }, leanCategory: 'value-add', processor: { resourceIds: ['team'] }, processingDistribution: { type: 'constant', value: 60 } },
      { id: 's2', name: 'Biegen', type: 'atomic', position: { x: 400, y: 0 }, leanCategory: 'value-add', processor: { resourceIds: ['team'] }, processingDistribution: { type: 'constant', value: 120 } },
      { id: 's3', name: 'Schweissen', type: 'atomic', position: { x: 600, y: 0 }, leanCategory: 'value-add', processor: { resourceIds: ['team'] }, processingDistribution: { type: 'normal', mean: 90, stdDev: 15 } },
      { id: 'out', name: 'Versand', type: 'exit', position: { x: 800, y: 0 }, leanCategory: 'unclassified' },
    ] as FrontendNodeConfig[];

    model.flows = [
      { id: 'f1', from: 'in', to: 's1' },
      { id: 'f2', from: 's1', to: 's2' },
      { id: 'f3', from: 's2', to: 's3' },
      { id: 'f4', from: 's3', to: 'out' },
    ] as FrontendFlowConfig[];

    const errors = getErrors(model);
    expect(errors).toHaveLength(0);
  });

  it('model with rework loop validates correctly', () => {
    const model = minimalValidModel();
    model.resources = [{ id: 'team', name: 'Team', type: 'human', count: 3 }] as any[];

    model.nodes = [
      { id: 'in', name: 'Eingang', type: 'entry', position: { x: 0, y: 0 }, leanCategory: 'unclassified' },
      { id: 'prod', name: 'Produktion', type: 'atomic', position: { x: 200, y: 0 }, leanCategory: 'value-add', processor: { resourceIds: ['team'] }, processingDistribution: { type: 'constant', value: 60 } },
      { id: 'qa', name: 'Qualität', type: 'atomic', position: { x: 400, y: 0 }, leanCategory: 'value-add', processor: { resourceIds: ['team'] }, processingDistribution: { type: 'constant', value: 30 } },
      { id: 'out', name: 'Fertig', type: 'exit', position: { x: 600, y: 0 }, leanCategory: 'unclassified' },
    ] as FrontendNodeConfig[];

    model.flows = [
      { id: 'f1', from: 'in', to: 'prod' },
      { id: 'f2', from: 'prod', to: 'qa' },
      { id: 'f3', from: 'qa', to: 'prod', condition: { attribute: 'quality', operator: '<', value: 80 } },
      { id: 'f4', from: 'qa', to: 'out', isDefault: true },
    ] as FrontendFlowConfig[];

    const errors = getErrors(model);
    expect(errors).toHaveLength(0);
  });

  it('model with multiple entity types validates', () => {
    const model = minimalValidModel();
    model.entities = [
      { type: 'Feature', count: 40, priority: 70, arrivalDistribution: { type: 'exponential', mean: 5 } },
      { type: 'Bug', count: 30, priority: 90, arrivalDistribution: { type: 'exponential', mean: 3 } },
      { type: 'TechDebt', count: 20, priority: 30, arrivalDistribution: { type: 'uniform', min: 2, max: 8 } },
    ] as any[];

    const errors = getErrors(model);
    expect(errors).toHaveLength(0);
  });
});
