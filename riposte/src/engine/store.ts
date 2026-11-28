import { get, set, keys, del, getMany } from 'idb-keyval'
import type {
  Case, CaseMetadata, HierarchicalNode, EngineResult, ParadigmPreset,
  ArgumentNode, Relation, CaseDocument, Block, GroupConstraint, SpeechEntry,
  NodeStatus, ParadigmWarning, RelationType,
} from './types'
import type { FlowthroughEngine } from '../wasm/flowthrough_engine'
import { normalizeCase, normalizeNodes } from './normalize'

export * from './tree'

// ============================================================
// WASM engine bridge
// ============================================================

let engine: FlowthroughEngine | null = null
let appliedParadigm: string | null = null
let booting: Promise<void> | null = null

/**
 * Idempotent, including when called twice at once (React StrictMode runs
 * effects twice): two concurrent instantiations leave the engine object
 * pointing into the wrong module's memory.
 */
export function initEngine(): Promise<void> {
  if (engine) return Promise.resolve()
  booting ??= (async () => {
    const mod = await import('../wasm/flowthrough_engine.js')
    await mod.default()
    engine = new mod.FlowthroughEngine()
  })().catch(err => {
    booting = null
    throw err
  })
  return booting
}

/** Tests (and anything else that instantiates the module itself) attach here. */
export function attachEngine(instance: FlowthroughEngine): void {
  engine = instance
  appliedParadigm = null
}

export function isEngineReady(): boolean {
  return engine !== null
}

function requireEngine(): FlowthroughEngine {
  if (!engine) throw new Error('Engine not initialized')
  return engine
}

export interface AnalysisInput {
  caseId: string
  domain: string
  nodes: HierarchicalNode[]
  speeches?: SpeechEntry[]
  /** Node ids removed in What-If mode; their subtrees go with them. */
  removed?: Set<string>
  /**
   * Minimal conflicts from the logic checker (node ids). Members of one
   * conflict attack each other: WMT's own Dung reading, "attack =
   * co-membership in an irreducible disagreement".
   */
  conflicts?: string[][]
}

/**
 * Build the flat CaseDocument the engine consumes: support edges from the
 * outline's nesting, attack edges from `metadata.attacks`, and AND/OR
 * constraints from the domain's conventions. Speech arguments join the same
 * graph so that the opponent's answers can actually knock nodes out.
 */
export function buildEngineDocument(input: AnalysisInput): CaseDocument {
  const removed = input.removed ?? new Set<string>()
  const nodes: ArgumentNode[] = []
  const relations: Relation[] = []
  const present = new Set<string>()
  const pendingAttacks: HierarchicalNode[] = []

  function walk(node: HierarchicalNode, parentId: string | null) {
    if (removed.has(node.id)) return
    present.add(node.id)
    nodes.push({
      id: node.id,
      node_type: node.node_type,
      label: node.label,
      body: node.body,
      source: node.source,
      impact_weights: node.impact_weights,
      metadata: node.metadata,
    })
    if (parentId) {
      relations.push({
        id: crypto.randomUUID(),
        source: node.id,
        target: parentId,
        relation_type: 'Support',
        label: null,
        weight: 1.0,
        confidence: node.relation_confidence,
        authority: node.relation_authority,
      })
    }
    if (node.metadata?.attacks) pendingAttacks.push(node)
    for (const child of node.children) walk(child, node.id)
  }

  for (const root of input.nodes) walk(root, null)
  for (const speech of input.speeches ?? []) for (const root of speech.nodes) walk(root, null)

  for (const node of pendingAttacks) {
    const target = node.metadata.attacks
    if (!present.has(target) || target === node.id) continue
    const attackType = node.metadata.attack_type ?? 'Rebuttal'
    let relationType: RelationType = 'Rebuttal'
    if (attackType === 'Turn') {
      relationType = { Turn: { coopted_warrant: node.metadata.turn_warrant && present.has(node.metadata.turn_warrant) ? node.metadata.turn_warrant : node.id } }
    } else if (attackType === 'Kritik') {
      const deps = (node.metadata.kritik_deps ?? '').split(',').map(s => s.trim()).filter(id => present.has(id))
      relationType = { Kritik: { framework_dependent_nodes: deps } }
    } else if (attackType === 'Undercut' || attackType === 'Outweighs' || attackType === 'Rebuttal') {
      relationType = attackType
    }
    relations.push({
      id: crypto.randomUUID(),
      source: node.id,
      target,
      relation_type: relationType,
      label: `${attackType}: ${node.label}`,
      weight: 1.0,
      confidence: node.relation_confidence,
      authority: node.relation_authority,
    })
  }

  const seenPairs = new Set<string>()
  for (const conflict of input.conflicts ?? []) {
    const members = conflict.filter(id => present.has(id))
    // A conflict with a member removed in What-If no longer binds the rest.
    if (members.length !== conflict.length || members.length < 2) continue
    for (const a of members) for (const b of members) {
      if (a === b || seenPairs.has(`${a}>${b}`)) continue
      seenPairs.add(`${a}>${b}`)
      relations.push({
        id: crypto.randomUUID(), source: a, target: b, relation_type: 'Rebuttal',
        label: 'Logic: cannot both hold', weight: 1.0, confidence: 1.0, authority: 1.0,
      })
    }
  }

  const constraints: GroupConstraint[] = []
  for (const root of input.nodes) generateConstraints(root, input.domain, removed, constraints)

  return {
    id: input.caseId,
    title: '',
    domain: input.domain,
    nodes,
    relations,
    constraints: constraints.length > 0 ? constraints : undefined,
  }
}

/**
 * Domain conventions as engine constraints.
 * Mock Trial: every element under a cause of action must be proven (AND).
 * Policy: any one advantage under the plan can win the round (OR).
 * Moot Court / Legal Brief: every part of an issue must hold (AND).
 */
function generateConstraints(node: HierarchicalNode, domain: string, removed: Set<string>, out: GroupConstraint[]): void {
  if (removed.has(node.id)) return
  const dt = node.metadata?.domain_type
  const kids = node.children.filter(c => !removed.has(c.id))
  if (domain === 'mock_trial' && dt === 'mt_cause_of_action'
    && kids.filter(c => c.metadata?.domain_type === 'mt_element').length > 1) {
    out.push({ parent: node.id, mode: 'And', applies_to_roles: ['Structural'] })
  }
  if (domain === 'policy' && dt === 'cx_plan'
    && kids.filter(c => c.metadata?.domain_type === 'cx_advantage').length > 1) {
    out.push({ parent: node.id, mode: 'Or', applies_to_roles: ['Structural'] })
  }
  if ((domain === 'moot' || domain === 'legal_brief') && (dt === 'mc_issue' || dt === 'lb_issue') && kids.length > 1) {
    out.push({ parent: node.id, mode: 'And' })
  }
  for (const child of node.children) generateConstraints(child, domain, removed, out)
}

function describeWarningType(t: unknown): string {
  if (typeof t === 'string') return t.replace(/([a-z])([A-Z])/g, '$1 $2')
  if (t && typeof t === 'object') {
    const [k, v] = Object.entries(t as Record<string, unknown>)[0] ?? []
    if (k) return `${k.replace(/([a-z])([A-Z])/g, '$1 $2')}: ${typeof v === 'string' ? v : JSON.stringify(v)}`
  }
  return 'Warning'
}

/**
 * The engine returns `labeling` as a JS Map (serde_wasm_bindgen's HashMap
 * encoding) and warning types as tagged objects; the UI wants plain records
 * and strings.
 */
export function normalizeResult(raw: unknown): EngineResult {
  const r = (raw ?? {}) as Record<string, unknown>
  const labeling: Record<string, NodeStatus> = {}
  const lab = r.labeling
  if (lab instanceof Map) for (const [k, v] of lab) labeling[String(k)] = v as NodeStatus
  else if (lab && typeof lab === 'object') Object.assign(labeling, lab)
  const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : [])
  return {
    labeling,
    keystone: (r.keystone as EngineResult['keystone']) ?? null,
    vulnerabilities: arr(r.vulnerabilities),
    dead_nodes: arr(r.dead_nodes),
    weak_links: arr(r.weak_links),
    linear_chains: arr(r.linear_chains),
    chokepoints: arr(r.chokepoints),
    paradigm_warnings: arr<{ warning_type: unknown; description: string }>(r.paradigm_warnings)
      .map(w => ({ warning_type: describeWarningType(w.warning_type), description: w.description } as ParadigmWarning)),
    constraint_violations: arr(r.constraint_violations),
    computation_ms: typeof r.computation_ms === 'number' ? r.computation_ms : 0,
  }
}

/** Apply a paradigm (built-in id, or a custom definition). Returns false if the engine refused it. */
export function applyParadigm(id: string, custom: ParadigmPreset[] = []): boolean {
  const e = requireEngine()
  const def = custom.find(p => p.id === id)
  const key = def ? `custom:${JSON.stringify(def)}` : id
  if (key === appliedParadigm) return true
  try {
    if (def) e.set_paradigm(JSON.stringify(def))
    else e.set_paradigm_by_id(id)
    appliedParadigm = key
    return true
  } catch {
    return false
  }
}

export function analyze(input: AnalysisInput): EngineResult {
  const e = requireEngine()
  e.load(JSON.stringify(buildEngineDocument(input)))
  return normalizeResult(e.evaluate())
}

export function getParadigmsForDomain(domain: string): ParadigmPreset[] {
  if (!engine) return []
  return engine.get_paradigms_for_domain(domain) as ParadigmPreset[]
}

// ============================================================
// IndexedDB persistence
// ============================================================

export async function loadCase(caseId: string): Promise<Case | null> {
  try {
    return normalizeCase(await get(`case:${caseId}`))
  } catch {
    return null
  }
}

export async function saveCase(caseData: Case): Promise<CaseMetadata> {
  const meta = { ...caseData.meta, updatedAt: new Date().toISOString() }
  await set(`case:${meta.id}`, { ...caseData, meta })
  return meta
}

export async function deleteCase(caseId: string): Promise<void> {
  await del(`case:${caseId}`)
}

export async function listCases(): Promise<CaseMetadata[]> {
  const caseKeys = ((await keys()) as string[]).filter(k => typeof k === 'string' && k.startsWith('case:'))
  const values = await getMany<Case>(caseKeys)
  const cases = values.filter(Boolean).map(c => normalizeCase(c)?.meta).filter((m): m is CaseMetadata => !!m)
  cases.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
  return cases
}

// ============================================================
// Block library persistence
// ============================================================

export async function saveBlock(block: Block): Promise<void> {
  await set(`block:${block.id}`, block)
}

export async function deleteBlock(blockId: string): Promise<void> {
  await del(`block:${blockId}`)
}

export async function listBlocks(): Promise<Block[]> {
  const blockKeys = ((await keys()) as string[]).filter(k => typeof k === 'string' && k.startsWith('block:'))
  const blocks = (await getMany<Block>(blockKeys)).filter(Boolean)
    .map(b => ({ ...b, nodes: normalizeNodes(b.nodes) }))
  blocks.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
  return blocks
}

// ============================================================
// Custom paradigm persistence
// ============================================================

export async function saveCustomParadigm(paradigm: ParadigmPreset): Promise<void> {
  await set(`paradigm:${paradigm.id}`, paradigm)
}

export async function listCustomParadigms(): Promise<ParadigmPreset[]> {
  const pKeys = ((await keys()) as string[]).filter(k => typeof k === 'string' && k.startsWith('paradigm:'))
  return (await getMany<ParadigmPreset>(pKeys)).filter(Boolean)
}

export async function deleteCustomParadigm(id: string): Promise<void> {
  await del(`paradigm:${id}`)
}
