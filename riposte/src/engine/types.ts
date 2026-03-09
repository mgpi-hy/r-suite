// Re-export types from the WASM engine's TypeScript definitions
// These match the Rust types exactly via tsify

export type NodeStatus = 'In' | 'Out' | 'Undecided'
export type WeakDimension = 'Confidence' | 'Authority' | 'Both'
export type AggregationMode = 'And' | 'Or'
export type WeighingDimension = 'Magnitude' | 'Probability' | 'Timeframe' | 'Reversibility'
export type NodeRole = 'Ultimate' | 'Standard' | 'Structural' | 'Substantive' | 'Evidentiary' | 'Framing' | 'Procedural'

export type NodeType =
  | 'LdValue' | 'LdCriterion' | 'LdDefinition' | 'LdObservation'
  | 'LdContention' | 'LdClaim' | 'LdWarrant' | 'LdEvidence' | 'LdImpact' | 'LdFramework'
  | 'Claim' | 'Warrant' | 'Evidence' | 'Impact' | 'Framework' | 'Definition' | 'Observation'
  | { Custom: string }

// LD-specific types for display
export const LD_NODE_TYPES: NodeType[] = [
  'LdValue', 'LdCriterion', 'LdDefinition', 'LdObservation',
  'LdContention', 'LdClaim', 'LdWarrant', 'LdEvidence', 'LdImpact', 'LdFramework',
]

export const NODE_TYPE_LABELS: Record<string, string> = {
  LdValue: 'Value',
  LdCriterion: 'Criterion',
  LdDefinition: 'Definition',
  LdObservation: 'Observation',
  LdContention: 'Contention',
  LdClaim: 'Claim',
  LdWarrant: 'Warrant',
  LdEvidence: 'Evidence',
  LdImpact: 'Impact',
  LdFramework: 'Framework',
  Claim: 'Claim',
  Warrant: 'Warrant',
  Evidence: 'Evidence',
  Impact: 'Impact',
  Framework: 'Framework',
  Definition: 'Definition',
  Observation: 'Observation',
}

export const NODE_TYPE_COLORS: Record<string, string> = {
  LdValue: 'var(--color-amber)',
  LdCriterion: 'var(--color-amber)',
  LdDefinition: 'var(--color-fg-dim)',
  LdObservation: 'var(--color-fg-dim)',
  LdContention: 'var(--color-cyan)',
  LdClaim: 'var(--color-fg-bright)',
  LdWarrant: 'var(--color-pine-bright)',
  LdEvidence: 'var(--color-sage)',
  LdImpact: 'var(--color-rust-bright)',
  LdFramework: 'var(--color-amber)',
}

export function getNodeTypeLabel(t: NodeType | null): string {
  if (!t) return 'untyped'
  if (typeof t === 'string') return NODE_TYPE_LABELS[t] ?? t
  return t.Custom
}

export function getNodeTypeColor(t: NodeType | null): string {
  if (!t) return 'var(--color-fg-dim)'
  if (typeof t === 'string') return NODE_TYPE_COLORS[t] ?? 'var(--color-fg)'
  return 'var(--color-fg)'
}

export interface ImpactWeights {
  magnitude: number | null
  probability: number | null
  timeframe: number | null
  reversibility: number | null
}

export interface HierarchicalNode {
  id: string
  node_type: NodeType | null
  label: string
  body: string | null
  source: string | null
  impact_weights: ImpactWeights | null
  metadata: Record<string, string>
  relation_confidence: number
  relation_authority: number
  children: HierarchicalNode[]
}

export interface EngineResult {
  labeling: Record<string, NodeStatus>
  keystone: KeystoneResult | null
  vulnerabilities: Vulnerability[]
  dead_nodes: string[]
  weak_links: WeakLink[]
  linear_chains: LinearChain[]
  chokepoints: Chokepoint[]
  paradigm_warnings: ParadigmWarning[]
  constraint_violations: ConstraintViolation[]
  computation_ms: number
}

export interface KeystoneResult {
  node_id: string
  impact_score: number
  impact_count: number
  affected_nodes: string[]
  description: string
}

export interface Vulnerability {
  node_id: string
  impact_score: number
  impact_count: number
  affected_nodes: string[]
  description: string
}

export interface WeakLink {
  relation_id: string
  source_id: string
  target_id: string
  effective_strength: number
  weak_dimension: WeakDimension
  description: string
}

export interface LinearChain {
  path: string[]
  threatened_ultimates: string[]
  description: string
}

export interface Chokepoint {
  node_id: string
  sole_supporter_id: string
  criticality: number
  description: string
}

export interface ParadigmWarning {
  warning_type: string
  description: string
}

export interface ConstraintViolation {
  parent_id: string
  failed_children: string[]
  mode: AggregationMode
  description: string
}

export interface ParadigmPreset {
  id: string
  name: string
  description: string
}

// Case metadata for the case list
export interface CaseMetadata {
  id: string
  title: string
  domain: string
  side: string
  paradigm?: string
  createdAt: string
  updatedAt: string
}

export interface Case {
  meta: CaseMetadata
  nodes: HierarchicalNode[]
}
