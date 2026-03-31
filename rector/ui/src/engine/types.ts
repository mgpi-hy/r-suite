// Pipeline stage names
export type StageName =
  | 'scanner'
  | 'classifier'
  | 'memory'
  | 'router'
  | 'sensors'
  | 'verification_gate'
  | 'tracks'
  | 'integrator'
  | 'stall_retry';

export type StageStatus = 'pending' | 'running' | 'complete' | 'skipped' | 'error';

export type SpecialistName =
  | 'planner'
  | 'executor'
  | 'critic'
  | 'researcher'
  | 'debugger'
  | 'synthesizer';

export type SpecialistModel = 'sonnet' | 'opus';

export type SpecialistStatus = 'running' | 'complete' | 'error';

// WebSocket event types
export interface TaskStartedEvent {
  type: 'task_started';
  task: string;
  ts: number;
}

export interface StageEvent {
  type: 'stage';
  name: StageName;
  status: StageStatus;
  [key: string]: unknown;
}

export interface SpecialistEvent {
  type: 'specialist';
  name: SpecialistName;
  status: SpecialistStatus;
  model: SpecialistModel;
  output?: string;
}

export interface ResultEvent {
  type: 'result';
  response: string;
  mode: string;
  specialists: string[];
  escalated: boolean;
  tension: number;
  usage?: {
    total_calls?: number;
    model_counts?: Record<string, number>;
    [key: string]: unknown;
  };
}

export interface TaskCompleteEvent {
  type: 'task_complete';
  task: string;
  mode: string;
  specialists: string[];
  [key: string]: unknown;
}

export interface ErrorEvent {
  type: 'error';
  message: string;
}

// Multi-agent graph events
export interface GraphStartedEvent {
  type: 'graph_started';
  summary: Record<string, unknown>;
}

export interface AgentStartedEvent {
  type: 'agent_started';
  node_id: string;
  agent: string;
  task: string;
}

export interface AgentCompleteEvent {
  type: 'agent_complete';
  node_id: string;
  response_preview: string;
}

export interface AgentErrorEvent {
  type: 'agent_error';
  node_id: string;
  error: string;
}

export interface GraphCompleteEvent {
  type: 'graph_complete';
  summary: Record<string, unknown>;
}

export type ServerEvent =
  | TaskStartedEvent
  | StageEvent
  | SpecialistEvent
  | ResultEvent
  | TaskCompleteEvent
  | ErrorEvent
  | GraphStartedEvent
  | AgentStartedEvent
  | AgentCompleteEvent
  | AgentErrorEvent
  | GraphCompleteEvent;

// Client messages
export interface SubmitAction {
  action: 'submit';
  task: string;
  project_dir?: string;
}

export interface CancelAction {
  action: 'cancel';
}

export interface HistoryAction {
  action: 'history';
}

export type ClientAction = SubmitAction | CancelAction | HistoryAction;

// Application state
export interface StageState {
  name: StageName;
  label: string;
  status: StageStatus;
  data?: Record<string, unknown>;
}

export interface SpecialistState {
  name: SpecialistName;
  model: SpecialistModel;
  status: SpecialistStatus;
  output: string;
}

export interface AgentNode {
  node_id: string;
  agent: string;
  task: string;
  status: 'running' | 'complete' | 'error';
  response_preview?: string;
  error?: string;
}

export interface PipelineState {
  connected: boolean;
  running: boolean;
  currentTask: string | null;
  startedAt: number | null;
  stages: StageState[];
  specialists: SpecialistState[];
  result: ResultEvent | null;
  error: string | null;
  agents: AgentNode[];
  graphSummary: Record<string, unknown> | null;
}

export interface HistoryEntry {
  task: string;
  ts: number;
  mode: string;
  specialists: string[];
  response_preview?: string;
  escalated?: boolean;
  tension?: number;
}

// Themes
export type ThemeName = 'default' | 'gruvbox' | 'dracula' | 'bloodmoon' | 'seraph';

export const THEMES: ThemeName[] = ['default', 'gruvbox', 'dracula', 'bloodmoon', 'seraph'];

export const STAGE_DEFINITIONS: { name: StageName; label: string }[] = [
  { name: 'scanner', label: 'Scan' },
  { name: 'classifier', label: 'Class' },
  { name: 'memory', label: 'Mem' },
  { name: 'router', label: 'Route' },
  { name: 'sensors', label: 'Sens' },
  { name: 'verification_gate', label: 'Verify' },
  { name: 'tracks', label: 'Track' },
  { name: 'integrator', label: 'Integ' },
  { name: 'stall_retry', label: 'Retry' },
];
