/* tslint:disable */
/* eslint-disable */
/**
 * A constraint on how child nodes must relate to a parent\'s status.
 */
export interface GroupConstraint {
    /**
     * The parent node this constraint applies to.
     */
    parent: Uuid;
    /**
     * How child nodes must relate to the parent\'s status.
     */
    mode: AggregationMode;
    /**
     * Which roles this constraint applies to among children.
     * Empty = all children.
     */
    applies_to_roles?: NodeRole[];
}

/**
 * A constraint violation (e.g., mock trial element not proven).
 */
export interface ConstraintViolation {
    parent_id: Uuid;
    failed_children: Uuid[];
    mode: AggregationMode;
    description: string;
}

/**
 * A hierarchical node from the frontend.
 *
 * Represents a node in the outliner\'s nested structure.
 * Children become supporters of their parent when flattened.
 */
export interface HierarchicalNode {
    id: Uuid;
    node_type: NodeType | null;
    label: string;
    body: string | null;
    source: string | null;
    impact_weights: ImpactWeights | null;
    metadata?: Record<string, string>;
    /**
     * Confidence of this node\'s support relation to its parent (0.0-1.0).
     * How well does this node actually support its parent?
     */
    relation_confidence?: number;
    /**
     * Authority of this node\'s support relation to its parent (0.0-1.0).
     * How credible is the source backing this relation?
     */
    relation_authority?: number;
    children?: HierarchicalNode[];
}

/**
 * A node in the argument graph.
 *
 * Nodes represent claims, warrants, evidence, values, criteria, etc.
 * The optional `node_type` field maps to a functional role for engine
 * computation; untyped nodes use positional heuristics.
 */
export interface ArgumentNode {
    id: Uuid;
    node_type: NodeType | null;
    label: string;
    body: string | null;
    source: string | null;
    impact_weights: ImpactWeights | null;
    metadata?: Record<string, string>;
}

/**
 * A node whose removal causes significant structural damage.
 */
export interface Vulnerability {
    node_id: Uuid;
    impact_score: number;
    impact_count: number;
    affected_nodes: Uuid[];
    description: string;
}

/**
 * A node with only one supporter - a single point of failure.
 *
 * If the supporter is defeated or removed, this node loses all support.
 */
export interface Chokepoint {
    node_id: Uuid;
    /**
     * The sole supporter of this node
     */
    sole_supporter_id: Uuid;
    /**
     * How critical is this chokepoint (based on descendants that depend on it)
     */
    criticality: number;
    description: string;
}

/**
 * A paradigm preset defining an evaluative framework.
 */
export interface ParadigmPreset {
    id: string;
    name: string;
    description: string;
    /**
     * Roles that must be filled (In) for structural completeness.
     */
    required_roles: NodeRole[];
    /**
     * Specific node types required (stricter than roles).
     */
    required_types: NodeType[];
    /**
     * Structural hierarchy constraints (e.g., Criterion must support Value).
     */
    structural_constraints?: StructuralConstraint[];
    /**
     * Weighing priority for competing surviving impacts.
     */
    weighing_priority: WeighingDimension[];
    /**
     * Whether Standard-role nodes are evaluated before substance.
     */
    standard_first: boolean;
    /**
     * Threshold below which a relation is flagged as weak.
     */
    weakness_threshold?: number;
}

/**
 * A path with no redundancy leading to an Ultimate.
 */
export interface LinearChain {
    path: Uuid[];
    threatened_ultimates: Uuid[];
    description: string;
}

/**
 * A relation with effective strength below the paradigm threshold.
 */
export interface WeakLink {
    relation_id: Uuid;
    source_id: Uuid;
    target_id: Uuid;
    effective_strength: number;
    weak_dimension: WeakDimension;
    description: string;
}

/**
 * A single case document containing nodes and relations.
 *
 * In debate: one side\'s constructive speech.
 * In law: a filing or brief.
 */
export interface CaseDocument {
    id: Uuid;
    title: string;
    domain: string;
    nodes: ArgumentNode[];
    relations: Relation[];
    constraints?: GroupConstraint[];
}

/**
 * A warning about paradigm requirements.
 */
export interface ParadigmWarning {
    warning_type: ParadigmWarningType;
    description: string;
}

/**
 * Aggregation mode for group constraints.
 */
export type AggregationMode = "And" | "Or";

/**
 * An edge in the argument graph.
 *
 * Relations connect nodes. The primary relation type is Support;
 * attack relations (Rebuttal, Undercut, Turn, Kritik, Outweighs)
 * are defined but not activated until Phase 2.
 *
 * Edge direction: source supports/attacks target.
 * In hierarchical ingestion: child (source) supports parent (target).
 */
export interface Relation {
    id: Uuid;
    source: Uuid;
    target: Uuid;
    relation_type: RelationType;
    label: string | null;
    /**
     * Structural weight. Default 1.0.
     */
    weight?: number;
    /**
     * Inferential confidence: how well does the source actually
     * support/attack the target? High authority + low confidence =
     * \"strong source, bad argument.\
     */
    confidence?: number;
    /**
     * Source authority: how credible is the backing for this link?
     * Low authority + high confidence = \"good argument, weak source.\
     */
    authority?: number;
}

/**
 * Dimensions for weighing competing impacts.
 */
export type WeighingDimension = "Magnitude" | "Probability" | "Timeframe" | "Reversibility";

/**
 * Domain-specific node types.
 *
 * Every domain defines its own node types. The engine stores these
 * as tags but operates on roles. The UI uses types for display,
 * validation, and slash commands.
 */
export type NodeType = "LdValue" | "LdCriterion" | "LdDefinition" | "LdObservation" | "LdContention" | "LdClaim" | "LdWarrant" | "LdEvidence" | "LdImpact" | "LdFramework" | "PolicyPlan" | "PolicyAdvantage" | "PolicyDisadvantage" | "PolicyCounterplan" | "PolicyInherency" | "PolicyHarms" | "PolicySolvency" | "PolicySignificance" | "PolicyUniqueness" | "PolicyLink" | "PolicyInternalLink" | "PolicyImpact" | "PolicyTopicality" | "PolicyFramework" | "PolicyEvidence" | "PfContention" | "PfClaim" | "PfWarrant" | "PfEvidence" | "PfImpact" | "PfFramework" | "PfDefinition" | "McIssue" | "McRule" | "McApplication" | "McConclusion" | "McStandardOfReview" | "McPrecedent" | "McStatute" | "McConstitutional" | "McPolicyArg" | "McStandingArg" | "McJurisdiction" | "McAmicus" | "MtTheoryOfCase" | "MtCauseOfAction" | "MtElement" | "MtAffirmativeDefense" | "MtDefenseElement" | "MtTestimony" | "MtExhibit" | "MtStipulation" | "MtJuryInstruction" | "MtBurdenOfProof" | "MtFoundation" | "MtObjectionBasis" | "MtVerdict" | "Claim" | "Warrant" | "Evidence" | "Impact" | "Framework" | "Definition" | "Observation" | { Custom: string };

/**
 * Full engine analysis result.
 */
export interface EngineResult {
    labeling: Record<Uuid, NodeStatus>;
    keystone: KeystoneResult | null;
    vulnerabilities: Vulnerability[];
    dead_nodes: Uuid[];
    weak_links: WeakLink[];
    linear_chains: LinearChain[];
    chokepoints: Chokepoint[];
    paradigm_warnings: ParadigmWarning[];
    constraint_violations: ConstraintViolation[];
    computation_ms: number;
}

/**
 * Functional roles that the engine operates on.
 *
 * Every domain node type maps to exactly one role. The engine uses roles for:
 * - Keystone weighting (Ultimate/Standard nodes worth more)
 * - Paradigm validation (checking required roles are present)
 * - Dead node detection (nodes with no path to an Ultimate)
 * - Display hints (survival coloring semantics)
 */
export type NodeRole = "Ultimate" | "Standard" | "Structural" | "Substantive" | "Evidentiary" | "Framing" | "Procedural";

/**
 * Impact weights for terminal nodes (values, impacts, verdicts).
 *
 * Used for weighing competing surviving impacts in paradigm evaluation.
 */
export interface ImpactWeights {
    /**
     * 1-5 scale. Higher = greater magnitude of impact.
     */
    magnitude: number | null;
    /**
     * 1-5 scale. Higher = more likely to occur.
     */
    probability: number | null;
    /**
     * 1-5 scale. Higher = more immediate.
     */
    timeframe: number | null;
    /**
     * 1-5 scale. Higher = less reversible.
     */
    reversibility: number | null;
}

/**
 * Node status after grounded semantics labeling.
 */
export type NodeStatus = "In" | "Out" | "Undecided";

/**
 * Relation types.
 *
 * Phase 1 activates only Support. All variants defined for stability.
 */
export type RelationType = "Support" | "Rebuttal" | "Undercut" | { Turn: { coopted_warrant: Uuid } } | { Kritik: { framework_dependent_nodes: Uuid[] } } | "Outweighs";

/**
 * The most impactful node to remove.
 */
export interface KeystoneResult {
    node_id: Uuid;
    /**
     * Weighted by NodeRole keystone multipliers.
     */
    impact_score: number;
    impact_count: number;
    affected_nodes: Uuid[];
    description: string;
}

/**
 * Types of paradigm warnings.
 */
export type ParadigmWarningType = { MissingRequiredRole: NodeRole } | { MissingRequiredType: NodeType } | "UntaggedNodes" | "DegradedToStructuralAnalysis" | "StructuralViolation";

/**
 * Which dimension is causing a link to be weak.
 */
export type WeakDimension = "Confidence" | "Authority" | "Both";


/**
 * The main engine interface for WASM.
 */
export class FlowthroughEngine {
    free(): void;
    [Symbol.dispose](): void;
    /**
     * Get the number of edges in the loaded graph.
     */
    edge_count(): number;
    /**
     * Run full analysis. Returns EngineResult as JSON.
     */
    evaluate(): any;
    /**
     * Get current paradigm as JSON.
     */
    get_paradigm(): any;
    /**
     * Get available paradigms for a domain.
     */
    get_paradigms_for_domain(domain: string): any;
    /**
     * Load a CaseDocument from JSON. Builds the internal graph.
     */
    load(case_json: string): void;
    /**
     * Load from hierarchical nodes (tree structure).
     */
    load_hierarchical(roots_json: string): void;
    /**
     * Create a new engine instance with default (Tabula Rasa) paradigm.
     */
    constructor();
    /**
     * Get the number of nodes in the loaded graph.
     */
    node_count(): number;
    /**
     * Set the active paradigm from JSON.
     */
    set_paradigm(paradigm_json: string): void;
    /**
     * Set paradigm by ID (built-in paradigms only).
     */
    set_paradigm_by_id(paradigm_id: string): void;
    /**
     * Simulate removal of a single node. Returns EngineResult as JSON.
     */
    simulate_removal(node_id: string): any;
}

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
    readonly memory: WebAssembly.Memory;
    readonly __wbg_flowthroughengine_free: (a: number, b: number) => void;
    readonly flowthroughengine_edge_count: (a: number) => number;
    readonly flowthroughengine_evaluate: (a: number) => [number, number, number];
    readonly flowthroughengine_get_paradigm: (a: number) => [number, number, number];
    readonly flowthroughengine_get_paradigms_for_domain: (a: number, b: number, c: number) => [number, number, number];
    readonly flowthroughengine_load: (a: number, b: number, c: number) => [number, number];
    readonly flowthroughengine_load_hierarchical: (a: number, b: number, c: number) => [number, number];
    readonly flowthroughengine_new: () => number;
    readonly flowthroughengine_node_count: (a: number) => number;
    readonly flowthroughengine_set_paradigm: (a: number, b: number, c: number) => [number, number];
    readonly flowthroughengine_set_paradigm_by_id: (a: number, b: number, c: number) => [number, number];
    readonly flowthroughengine_simulate_removal: (a: number, b: number, c: number) => [number, number, number];
    readonly __wbindgen_malloc: (a: number, b: number) => number;
    readonly __wbindgen_realloc: (a: number, b: number, c: number, d: number) => number;
    readonly __wbindgen_exn_store: (a: number) => void;
    readonly __externref_table_alloc: () => number;
    readonly __wbindgen_externrefs: WebAssembly.Table;
    readonly __externref_table_dealloc: (a: number) => void;
    readonly __wbindgen_start: () => void;
}

export type SyncInitInput = BufferSource | WebAssembly.Module;

/**
 * Instantiates the given `module`, which can either be bytes or
 * a precompiled `WebAssembly.Module`.
 *
 * @param {{ module: SyncInitInput }} module - Passing `SyncInitInput` directly is deprecated.
 *
 * @returns {InitOutput}
 */
export function initSync(module: { module: SyncInitInput } | SyncInitInput): InitOutput;

/**
 * If `module_or_path` is {RequestInfo} or {URL}, makes a request and
 * for everything else, calls `WebAssembly.instantiate` directly.
 *
 * @param {{ module_or_path: InitInput | Promise<InitInput> }} module_or_path - Passing `InitInput` directly is deprecated.
 *
 * @returns {Promise<InitOutput>}
 */
export default function __wbg_init (module_or_path?: { module_or_path: InitInput | Promise<InitInput> } | InitInput | Promise<InitInput>): Promise<InitOutput>;
