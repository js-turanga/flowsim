// ============================================================================
// SYNAMO Frontend Types
// Re-exports actual SYNAMO types + frontend-specific additions
// ============================================================================

// ---------------------------------------------------------------------------
// Re-export all SYNAMO types directly
// When synamo is linked as a local package, these come from dist/types/
// ---------------------------------------------------------------------------
export type {
  // Simulation
  SimulationConfig,
  SimulationStart,
  SimulationState,
  WeekDay,
  WIPDataPoint,
  ValidationResult,

  // Entity
  EntityConfig,
  EntityTypeConfig,
  EntityStats,
  EntitySnapshot,
  TimeDistribution,

  // Node
  NodeConfig,
  NodeType,
  NodeMetrics,
  NodeSnapshot,

  // Processor
  ProcessorConfig,
  BatchProcessingConfig,
  PreemptionConfig,
  ReworkConfig,
  EntityProgress,
  ProcessorSnapshot,

  // Queue
  QueueConfig,
  QueueStrategy,
  AgingConfig,
  QueueSnapshot,

  // Resource
  ResourceConfig,
  AvailabilityConfig,
  TimeBlock,
  ResourceAllocation,
  ResourceMetrics,
  ResourceSnapshot,

  // Flow
  FlowConfig,
  FlowCondition,
  FlowOperator,
  FlowSnapshot,

  // Snapshot
  Snapshot,
  SnapshotDelta,
  CompressedSnapshot,
  TimelineConfig,
  TimelineExport,

  // Analytics
  AggregationType,
  TimeUnit,
  Unit,
  PercentileResult,
  GroupedResult,
  DistributionResult,
  StatisticsResult,
  ComparisonResult,
  CollectedMetric,
  SimulationMetrics,
} from 'synamo';

// These types are not re-exported from synamo's main index, define locally
// (SimulationEvent / EventListener types removed – unused, recreatable from SYNAMO API)

// ---------------------------------------------------------------------------
// Frontend-specific types (NOT in SYNAMO)
// ---------------------------------------------------------------------------

/** Process flow model as stored in the frontend editor */
export interface ProcessFlowModel {
  id: string;
  name: string;
  description?: string;
  simulationConfig: FrontendSimulationConfig;
  nodes: FrontendNodeConfig[];
  flows: FrontendFlowConfig[];
  resources: FrontendResourceConfig[];
  entities: FrontendEntityConfig[];
  lanes: SwimLane[];
  metadata: ModelMetadata;
}

/** ED-053: Swim Lane – horizontal or vertical container for grouping stages */
export interface SwimLane {
  id: string;
  name: string;
  color?: string;               // hex color for the lane background
  order: number;                 // display order (0-based)
}

export type SwimLaneOrientation = 'horizontal' | 'vertical';

/** Frontend simulation config – always stores time strings */
export interface FrontendSimulationConfig {
  interval: string;           // e.g. '1h'
  steps: string;              // e.g. '7d'
  warmup: string;             // e.g. '1d'
  startDay: string;           // WeekDay
  startTime: string;          // 'HH:MM'
  seed?: number;
}

/** Frontend node config – extends SYNAMO NodeConfig with position & lean meta */
export interface FrontendNodeConfig {
  id: string;
  name: string;
  type: 'entry' | 'atomic' | 'composite' | 'exit' | 'queue';
  processor?: {
    resourceIds: string[];
    wipLimit?: number;
    batchProcessing?: { minBatchSize: number; maxWaitTime: number };
  };
  inputQueue?: {
    strategy?: 'FIFO' | 'LIFO' | 'HPF' | 'LPF' | 'SJF' | 'EDD';
    capacity?: number;
    overflowStrategy?: 'blocking' | 'drop' | 'reroute';
  };
  childNodeIds?: string[];
  // Processing configuration (atomic/composite)
  processingDistribution?: FrontendDistribution;
  reworkRate?: number;              // 0–100 percent
  // Source-node specifics (entry)
  maxEntities?: number;             // null = unlimited
  excludeFromWarmup?: boolean;
  // Sink-node specifics (exit)
  successType?: SuccessType;
  // Frontend-only fields
  position?: { x: number; y: number };
  leanCategory?: LeanCategory;
  description?: string;
  /** ED-053: Swimlane assignment */
  laneId?: string;
  /** RES-004: Skill requirements for resource matching */
  requiredSkills?: string[];
}

/** Distribution used for processing time on nodes */
export interface FrontendDistribution {
  type: 'constant' | 'uniform' | 'exponential' | 'normal' | 'triangular';
  value?: number;
  min?: number;
  max?: number;
  mean?: number;
  stdDev?: number;
  mode?: number;
}

/** Frontend flow config – extends SYNAMO FlowConfig with display hints */
export interface FrontendFlowConfig {
  id: string;
  from: string;
  to: string;
  condition?: FrontendCondition;
  conditions?: FrontendConditionGroup;    // AND/OR compound conditions
  isDefault?: boolean;
  transportTime?: number | string;
  // Frontend-only
  probability?: number;        // 0–100, visual display
  label?: string;
}

export interface FrontendCondition {
  attribute: string;
  operator: '=' | '!=' | '>' | '<' | '>=' | '<=' | 'in' | 'contains';
  value: unknown;
}

export interface FrontendConditionGroup {
  logic: 'AND' | 'OR';
  conditions: FrontendCondition[];
}

/** Frontend resource config */
export type ScheduleTemplate = 'fulltime' | 'shift-early' | 'shift-late' | '24-7' | 'custom';

export interface ResourceException {
  date: string;           // ISO date: '2025-03-17'
  description: string;    // e.g. 'Feiertag', 'Wartung'
  type: 'holiday' | 'maintenance' | 'absence';
}

export interface FrontendResourceConfig {
  id: string;
  name: string;
  type: 'human' | 'machine' | 'system';
  count: number;
  costPerHour?: number;
  skills?: string[];
  /** RES-002: Team/group name for allocation pools */
  group?: string;
  availability?: {
    day: string;
    startTime: string;
    endTime: string;
  }[];
  scheduleTemplate?: ScheduleTemplate;
  /** RES-012: Calendar exceptions (holidays, maintenance, absences) */
  exceptions?: ResourceException[];
}

/** Frontend entity config – has a local id for list management */
export interface FrontendEntityConfig {
  id: string;
  type: string;
  count: number;
  priority?: number;
  complexity?: number;
  arrivalDistribution: {
    type: 'constant' | 'uniform' | 'exponential' | 'normal' | 'triangular';
    value?: number;
    min?: number;
    max?: number;
    mean?: number;
    stdDev?: number;
    mode?: number;
  };
  attributes?: Record<string, unknown>;
}

/** Model metadata */
export interface ModelMetadata {
  createdAt: number;
  updatedAt: number;
  version: number;
  viewMode: 'standard' | 'vsm' | 'bpmn';
  /** ED-053: Swimlane orientation */
  laneOrientation?: SwimLaneOrientation;
}

// ---------------------------------------------------------------------------
// SvelteFlow UI Data Types (passed as node.data / edge.data)
// ---------------------------------------------------------------------------

export interface NodePosition {
  x: number;
  y: number;
}

export interface UINodeData {
  config: FrontendNodeConfig;
  position: NodePosition;
  snapshot?: NodeSnapshot;
  selected?: boolean;
}

export interface UIEdgeData {
  config: FrontendFlowConfig;
  animated?: boolean;
  entityCount?: number;
  /** SIM-014: Dominant entity type color for dots */
  entityDotColor?: string;
}

export type ResourceType = 'human' | 'machine' | 'system';
export type ExtendedFlowOperator = '=' | '!=' | '>' | '<' | '>=' | '<=' | 'in' | 'contains';
export type LeanCategory = 'value-add' | 'non-value-add' | 'necessary-nva' | 'unclassified';
export type SuccessType = 'success' | 'scrap' | 'cancelled';
export type OverflowStrategy = 'blocking' | 'drop' | 'reroute';

// ---------------------------------------------------------------------------
// UI State Types
// ---------------------------------------------------------------------------

export type EditorMode = 'modeling' | 'simulation' | 'analysis';
export type LayoutDirection = 'LR' | 'TB' | 'RL' | 'BT';

export interface ValidationMessage {
  level: 'error' | 'warning' | 'info';
  message: string;
  nodeId?: string;
  flowId?: string;
  resourceId?: string;
}

export interface Toast {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  message: string;
  duration: number;
}

// ---------------------------------------------------------------------------
// Simulation Runner Types
// ---------------------------------------------------------------------------

export type RunnerState =
  | 'idle'
  | 'configuring'
  | 'validating'
  | 'running'
  | 'paused'
  | 'completed'
  | 'error';

// ---------------------------------------------------------------------------
// Undo/Redo Command
// ---------------------------------------------------------------------------

export interface Command {
  type: string;
  description: string;
  execute: () => void;
  undo: () => void;
}
