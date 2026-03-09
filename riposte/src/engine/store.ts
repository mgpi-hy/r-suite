import { get, set, keys, del } from 'idb-keyval'
import type {
  Case, CaseMetadata, HierarchicalNode, EngineResult, ParadigmPreset,
  ArgumentNode, Relation, CaseDocument, Block,
} from './types'

// ============================================================
// WASM Engine Wrapper
// ============================================================

let engine: any = null
let wasmModule: any = null

export async function initEngine(): Promise<void> {
  if (engine) return
  wasmModule = await import('../wasm/flowthrough_engine.js')
  await wasmModule.default()
  engine = new wasmModule.FlowthroughEngine()
}

export function isEngineReady(): boolean {
  return engine !== null
}

export function loadTree(roots: HierarchicalNode[], caseId?: string, domain?: string): void {
  if (!engine) throw new Error('Engine not initialized')
  // Check if any node has attack metadata; if so, use flat document API
  const hasAttacks = hasAttackMetadata(roots)
  if (hasAttacks) {
    const doc = buildFlatDocument(roots, caseId ?? crypto.randomUUID(), domain ?? 'ld')
    engine.load(JSON.stringify(doc))
  } else {
    engine.load_hierarchical(JSON.stringify(roots))
  }
}

function hasAttackMetadata(nodes: HierarchicalNode[]): boolean {
  for (const n of nodes) {
    if (n.metadata?.attacks) return true
    if (hasAttackMetadata(n.children)) return true
  }
  return false
}

export function buildFlatDocument(
  roots: HierarchicalNode[],
  caseId: string,
  domain: string,
): CaseDocument {
  const nodes: ArgumentNode[] = []
  const relations: Relation[] = []

  function walkTree(node: HierarchicalNode, parentId: string | null) {
    nodes.push({
      id: node.id,
      node_type: node.node_type,
      label: node.label,
      body: node.body,
      source: node.source,
      impact_weights: node.impact_weights,
      metadata: node.metadata,
    })

    // Support relation: child supports parent
    if (parentId) {
      relations.push({
        id: crypto.randomUUID(),
        source: node.id,
        target: parentId,
        relation_type: 'Support',
        label: null,
        weight: 1.0,
        confidence: node.relation_confidence ?? 1.0,
        authority: node.relation_authority ?? 1.0,
      })
    }

    // Attack relation from metadata
    if (node.metadata?.attacks) {
      const attackType = node.metadata.attack_type ?? 'Rebuttal'
      let relationType: any = attackType
      if (attackType === 'Turn') {
        relationType = { Turn: { coopted_warrant: node.metadata.turn_warrant ?? node.id } }
      } else if (attackType === 'Kritik') {
        const deps = node.metadata.kritik_deps ? node.metadata.kritik_deps.split(',') : []
        relationType = { Kritik: { framework_dependent_nodes: deps } }
      }

      relations.push({
        id: crypto.randomUUID(),
        source: node.id,
        target: node.metadata.attacks,
        relation_type: relationType,
        label: `${attackType}: ${node.label}`,
        weight: 1.0,
        confidence: node.relation_confidence ?? 1.0,
        authority: node.relation_authority ?? 1.0,
      })
    }

    for (const child of node.children) {
      walkTree(child, node.id)
    }
  }

  for (const root of roots) {
    walkTree(root, null)
  }

  return {
    id: caseId,
    title: '',
    domain,
    nodes,
    relations,
  }
}

export function evaluate(): EngineResult {
  if (!engine) throw new Error('Engine not initialized')
  return engine.evaluate() as EngineResult
}

export function simulateRemoval(nodeId: string): EngineResult {
  if (!engine) throw new Error('Engine not initialized')
  return engine.simulate_removal(nodeId) as EngineResult
}

export function setParadigmById(id: string): void {
  if (!engine) throw new Error('Engine not initialized')
  engine.set_paradigm_by_id(id)
}

export function setParadigmCustom(paradigmJson: string): void {
  if (!engine) throw new Error('Engine not initialized')
  engine.set_paradigm(paradigmJson)
}

export function getParadigmsForDomain(domain: string): ParadigmPreset[] {
  if (!engine) return []
  return engine.get_paradigms_for_domain(domain) as ParadigmPreset[]
}

// ============================================================
// IndexedDB Persistence
// ============================================================

export async function loadCase(caseId: string): Promise<Case | null> {
  try {
    return (await get<Case>(`case:${caseId}`)) ?? null
  } catch {
    return null
  }
}

export async function saveCase(caseData: Case): Promise<void> {
  caseData.meta.updatedAt = new Date().toISOString()
  await set(`case:${caseData.meta.id}`, caseData)
}

export async function deleteCase(caseId: string): Promise<void> {
  await del(`case:${caseId}`)
}

export async function listCases(): Promise<CaseMetadata[]> {
  const allKeys = await keys()
  const caseKeys = (allKeys as string[]).filter(k => k.startsWith('case:'))
  const cases: CaseMetadata[] = []
  for (const key of caseKeys) {
    const data = await get<Case>(key)
    if (data) cases.push(data.meta)
  }
  cases.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
  return cases
}

// ============================================================
// Block Library Persistence
// ============================================================

export async function saveBlock(block: Block): Promise<void> {
  await set(`block:${block.id}`, block)
}

export async function loadBlock(blockId: string): Promise<Block | null> {
  try {
    return (await get<Block>(`block:${blockId}`)) ?? null
  } catch {
    return null
  }
}

export async function deleteBlock(blockId: string): Promise<void> {
  await del(`block:${blockId}`)
}

export async function listBlocks(): Promise<Block[]> {
  const allKeys = await keys()
  const blockKeys = (allKeys as string[]).filter(k => k.startsWith('block:'))
  const blocks: Block[] = []
  for (const key of blockKeys) {
    const data = await get<Block>(key)
    if (data) blocks.push(data)
  }
  blocks.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
  return blocks
}

// ============================================================
// Custom Paradigm Persistence
// ============================================================

export async function saveCustomParadigm(paradigm: ParadigmPreset & { custom?: boolean }): Promise<void> {
  await set(`paradigm:${paradigm.id}`, paradigm)
}

export async function listCustomParadigms(): Promise<ParadigmPreset[]> {
  const allKeys = await keys()
  const pKeys = (allKeys as string[]).filter(k => k.startsWith('paradigm:'))
  const paradigms: ParadigmPreset[] = []
  for (const key of pKeys) {
    const data = await get<ParadigmPreset>(key)
    if (data) paradigms.push(data)
  }
  return paradigms
}

export async function deleteCustomParadigm(id: string): Promise<void> {
  await del(`paradigm:${id}`)
}

// ============================================================
// Node Tree Helpers
// ============================================================

export function findNode(nodes: HierarchicalNode[], id: string): HierarchicalNode | null {
  for (const n of nodes) {
    if (n.id === id) return n
    const found = findNode(n.children, id)
    if (found) return found
  }
  return null
}

export function updateNodeInTree(
  nodes: HierarchicalNode[],
  id: string,
  update: Partial<HierarchicalNode>,
): HierarchicalNode[] {
  return nodes.map(n => {
    if (n.id === id) return { ...n, ...update }
    return { ...n, children: updateNodeInTree(n.children, id, update) }
  })
}

export function addChildToNode(
  nodes: HierarchicalNode[],
  parentId: string,
  child: HierarchicalNode,
): HierarchicalNode[] {
  return nodes.map(n => {
    if (n.id === parentId) return { ...n, children: [...n.children, child] }
    return { ...n, children: addChildToNode(n.children, parentId, child) }
  })
}

export function removeNodeFromTree(
  nodes: HierarchicalNode[],
  id: string,
): HierarchicalNode[] {
  return nodes
    .filter(n => n.id !== id)
    .map(n => ({ ...n, children: removeNodeFromTree(n.children, id) }))
}

export function flattenTree(
  nodes: HierarchicalNode[],
  depth: number = 0,
): { node: HierarchicalNode; depth: number }[] {
  const result: { node: HierarchicalNode; depth: number }[] = []
  for (const n of nodes) {
    result.push({ node: n, depth })
    result.push(...flattenTree(n.children, depth + 1))
  }
  return result
}

export function createEmptyNode(nodeType: string | null = null): HierarchicalNode {
  return {
    id: crypto.randomUUID(),
    node_type: nodeType as any,
    label: '',
    body: null,
    source: null,
    impact_weights: null,
    metadata: {},
    relation_confidence: 1.0,
    relation_authority: 1.0,
    children: [],
  }
}
