// ============================================================================
// Example Models – Pre-configured models for onboarding & templates
// ============================================================================

import type { ProcessFlowModel } from '$lib/types';

/** Simple 5-stage production line */
function createProductionLine(): ProcessFlowModel {
  return {
    id: crypto.randomUUID(),
    name: 'Einfache Produktionslinie',
    description: 'Eine lineare Produktionslinie mit 5 Stationen. Ideal zum Kennenlernen.',
    simulationConfig: {
      interval: '1h',
      steps: '7d',
      warmup: '1d',
      startDay: 'Monday',
      startTime: '08:00',
    },
    nodes: [
      { id: 'source', name: 'Auftragseingang', type: 'entry', position: { x: 50, y: 200 }, leanCategory: 'unclassified' },
      {
        id: 'cutting', name: 'Zuschnitt', type: 'atomic', position: { x: 300, y: 200 },
        leanCategory: 'value-add',
        processingDistribution: { type: 'normal', mean: 2, stdDev: 0.4 },
        processor: { resourceIds: ['machines'], wipLimit: 3 },
        inputQueue: { strategy: 'FIFO', capacity: 20 },
      },
      {
        id: 'assembly', name: 'Montage', type: 'atomic', position: { x: 550, y: 200 },
        leanCategory: 'value-add',
        processingDistribution: { type: 'triangular', min: 2, mode: 4, max: 7 },
        processor: { resourceIds: ['workers'], wipLimit: 5 },
        inputQueue: { strategy: 'FIFO', capacity: 30 },
      },
      {
        id: 'qc', name: 'Qualitätsprüfung', type: 'atomic', position: { x: 800, y: 200 },
        leanCategory: 'necessary-nva',
        processingDistribution: { type: 'normal', mean: 1, stdDev: 0.3 },
        processor: { resourceIds: ['inspectors'], wipLimit: 2 },
        inputQueue: { strategy: 'FIFO', capacity: 15 },
      },
      {
        id: 'packaging', name: 'Verpackung', type: 'atomic', position: { x: 1050, y: 200 },
        leanCategory: 'non-value-add',
        processingDistribution: { type: 'uniform', min: 1, max: 3 },
        processor: { resourceIds: ['workers'], wipLimit: 4 },
        inputQueue: { strategy: 'FIFO', capacity: 20 },
      },
      { id: 'done', name: 'Fertig', type: 'exit', position: { x: 1300, y: 200 }, leanCategory: 'unclassified' },
    ],
    flows: [
      { id: 'f1', from: 'source', to: 'cutting' },
      { id: 'f2', from: 'cutting', to: 'assembly' },
      { id: 'f3', from: 'assembly', to: 'qc' },
      { id: 'f4', from: 'qc', to: 'packaging' },
      { id: 'f5', from: 'packaging', to: 'done' },
    ],
    resources: [
      { id: 'machines', name: 'CNC-Maschinen', type: 'machine', count: 2 },
      { id: 'workers', name: 'Facharbeiter', type: 'human', count: 4 },
      { id: 'inspectors', name: 'Prüfer', type: 'human', count: 1 },
    ],
    entities: [
      {
        id: 'orders',
        type: 'Auftrag',
        count: 60,
        priority: 50,
        complexity: 8,
        arrivalDistribution: { type: 'exponential', mean: 3 },
      },
    ],
    lanes: [],
    metadata: {
      createdAt: Date.now(),
      updatedAt: Date.now(),
      version: 1,
      viewMode: 'standard',
    },
  };
}

/** Production line with rework/quality loop */
function createReworkModel(): ProcessFlowModel {
  return {
    id: crypto.randomUUID(),
    name: 'Produktion mit Rework',
    description: 'Produktionslinie mit Qualitätsprüfung und Nacharbeit-Schleife (20% Rework-Rate).',
    simulationConfig: {
      interval: '1h',
      steps: '7d',
      warmup: '1d',
      startDay: 'Monday',
      startTime: '08:00',
    },
    nodes: [
      { id: 'source', name: 'Auftragseingang', type: 'entry', position: { x: 50, y: 200 }, leanCategory: 'unclassified' },
      {
        id: 'prep', name: 'Vorbereitung', type: 'atomic', position: { x: 300, y: 200 },
        leanCategory: 'value-add',
        processingDistribution: { type: 'uniform', min: 1, max: 3 },
        processor: { resourceIds: ['team'], wipLimit: 4 },
        inputQueue: { strategy: 'FIFO', capacity: 25 },
      },
      {
        id: 'production', name: 'Fertigung', type: 'atomic', position: { x: 550, y: 200 },
        leanCategory: 'value-add',
        processingDistribution: { type: 'triangular', min: 3, mode: 5, max: 9 },
        processor: { resourceIds: ['team', 'machines'], wipLimit: 3 },
        inputQueue: { strategy: 'FIFO', capacity: 20 },
      },
      {
        id: 'inspection', name: 'Prüfung', type: 'atomic', position: { x: 800, y: 200 },
        leanCategory: 'necessary-nva',
        processingDistribution: { type: 'normal', mean: 1.5, stdDev: 0.3 },
        reworkRate: 20,
        processor: { resourceIds: ['qc-team'], wipLimit: 2 },
        inputQueue: { strategy: 'FIFO', capacity: 15 },
      },
      {
        id: 'rework', name: 'Nacharbeit', type: 'atomic', position: { x: 650, y: 400 },
        leanCategory: 'non-value-add',
        processingDistribution: { type: 'normal', mean: 3, stdDev: 1 },
        processor: { resourceIds: ['team'], wipLimit: 2 },
        inputQueue: { strategy: 'FIFO', capacity: 10 },
      },
      { id: 'done', name: 'Fertig', type: 'exit', position: { x: 1050, y: 200 }, leanCategory: 'unclassified' },
      { id: 'scrap', name: 'Ausschuss', type: 'exit', position: { x: 1050, y: 400 }, leanCategory: 'unclassified' },
    ],
    flows: [
      { id: 'f1', from: 'source', to: 'prep' },
      { id: 'f2', from: 'prep', to: 'production' },
      { id: 'f3', from: 'production', to: 'inspection' },
      {
        id: 'f4', from: 'inspection', to: 'done',
        isDefault: true, label: 'OK',
      },
      {
        id: 'f5', from: 'inspection', to: 'rework',
        condition: { attribute: 'quality', operator: '=', value: 'failed' },
        label: 'Nacharbeit (20%)',
        probability: 20,
      },
      { id: 'f6', from: 'rework', to: 'inspection' },
    ],
    resources: [
      { id: 'team', name: 'Fertigungsteam', type: 'human', count: 5 },
      { id: 'machines', name: 'Maschinen', type: 'machine', count: 2 },
      { id: 'qc-team', name: 'QS-Team', type: 'human', count: 2 },
    ],
    entities: [
      {
        id: 'products',
        type: 'Produkt',
        count: 50,
        priority: 50,
        complexity: 10,
        arrivalDistribution: { type: 'exponential', mean: 4 },
      },
    ],
    lanes: [],
    metadata: {
      createdAt: Date.now(),
      updatedAt: Date.now(),
      version: 1,
      viewMode: 'standard',
    },
  };
}

/** Complex value stream with parallel paths */
function createComplexValueStream(): ProcessFlowModel {
  return {
    id: crypto.randomUUID(),
    name: 'Komplexer Value Stream',
    description: 'Value Stream mit parallelen Pfaden, Prioritäts-Routing und mehreren Auftragstypen.',
    simulationConfig: {
      interval: '1h',
      steps: '14d',
      warmup: '2d',
      startDay: 'Monday',
      startTime: '08:00',
    },
    nodes: [
      { id: 'intake', name: 'Aufnahme', type: 'entry', position: { x: 50, y: 300 }, leanCategory: 'unclassified' },
      {
        id: 'triage', name: 'Triage', type: 'atomic', position: { x: 300, y: 300 },
        leanCategory: 'necessary-nva',
        processingDistribution: { type: 'constant', value: 0.5 },
        processor: { resourceIds: ['coordinators'], wipLimit: 3 },
        inputQueue: { strategy: 'HPF', capacity: 50 },
      },
      {
        id: 'express', name: 'Express-Bearbeitung', type: 'atomic', position: { x: 600, y: 120 },
        leanCategory: 'value-add',
        processingDistribution: { type: 'normal', mean: 3, stdDev: 0.5 },
        processor: { resourceIds: ['senior-team'], wipLimit: 2 },
        inputQueue: { strategy: 'HPF', capacity: 10 },
      },
      {
        id: 'standard', name: 'Standard-Bearbeitung', type: 'atomic', position: { x: 600, y: 300 },
        leanCategory: 'value-add',
        processingDistribution: { type: 'triangular', min: 4, mode: 8, max: 14 },
        processor: { resourceIds: ['team'], wipLimit: 5 },
        inputQueue: { strategy: 'FIFO', capacity: 30 },
      },
      {
        id: 'batch', name: 'Batch-Verarbeitung', type: 'atomic', position: { x: 600, y: 480 },
        leanCategory: 'value-add',
        processingDistribution: { type: 'constant', value: 2 },
        processor: { resourceIds: ['team'], wipLimit: 8, batchProcessing: { minBatchSize: 3, maxWaitTime: 7200 } },
        inputQueue: { strategy: 'FIFO', capacity: 40 },
      },
      {
        id: 'review', name: 'Review', type: 'atomic', position: { x: 900, y: 300 },
        leanCategory: 'necessary-nva',
        processingDistribution: { type: 'normal', mean: 2, stdDev: 0.5 },
        processor: { resourceIds: ['senior-team'], wipLimit: 3 },
        inputQueue: { strategy: 'HPF', capacity: 20 },
      },
      { id: 'complete', name: 'Abgeschlossen', type: 'exit', position: { x: 1200, y: 300 }, leanCategory: 'unclassified' },
    ],
    flows: [
      { id: 'f1', from: 'intake', to: 'triage' },
      {
        id: 'f2', from: 'triage', to: 'express',
        condition: { attribute: 'priority', operator: '>', value: 80 },
        label: 'Prio > 80',
      },
      {
        id: 'f3', from: 'triage', to: 'batch',
        condition: { attribute: 'priority', operator: '<', value: 30 },
        label: 'Prio < 30',
      },
      { id: 'f4', from: 'triage', to: 'standard', isDefault: true, label: 'Standard' },
      { id: 'f5', from: 'express', to: 'review' },
      { id: 'f6', from: 'standard', to: 'review' },
      { id: 'f7', from: 'batch', to: 'review' },
      { id: 'f8', from: 'review', to: 'complete' },
    ],
    resources: [
      { id: 'coordinators', name: 'Koordinatoren', type: 'human', count: 2 },
      { id: 'senior-team', name: 'Senior-Team', type: 'human', count: 3 },
      { id: 'team', name: 'Bearbeitungs-Team', type: 'human', count: 6 },
    ],
    entities: [
      {
        id: 'urgent',
        type: 'Eilauftrag',
        count: 15,
        priority: 90,
        complexity: 6,
        arrivalDistribution: { type: 'exponential', mean: 10 },
      },
      {
        id: 'standard',
        type: 'Standardauftrag',
        count: 40,
        priority: 50,
        complexity: 10,
        arrivalDistribution: { type: 'exponential', mean: 3 },
      },
      {
        id: 'bulk',
        type: 'Massenauftrag',
        count: 30,
        priority: 20,
        complexity: 4,
        arrivalDistribution: { type: 'exponential', mean: 2.5 },
      },
    ],
    lanes: [],
    metadata: {
      createdAt: Date.now(),
      updatedAt: Date.now(),
      version: 1,
      viewMode: 'standard',
    },
  };
}

/** All example models */
export const EXAMPLE_MODELS = [
  { id: 'simple-production', name: 'Einfache Produktionslinie', description: '5 Stationen, linear', factory: createProductionLine },
  { id: 'quality-rework', name: 'Produktion mit Rework', description: 'Qualitätsprüfung + Nacharbeit-Schleife', factory: createReworkModel },
  { id: 'complex-value-stream', name: 'Komplexer Value Stream', description: 'Parallele Pfade + Prioritäts-Routing', factory: createComplexValueStream },
];
