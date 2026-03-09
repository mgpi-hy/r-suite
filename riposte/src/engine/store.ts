import { get, set, keys, del } from 'idb-keyval'
import type { Case, CaseMetadata, HierarchicalNode, EngineResult, ParadigmPreset } from './types'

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

export function loadTree(roots: HierarchicalNode[]): void {
  if (!engine) throw new Error('Engine not initialized')
  engine.load_hierarchical(JSON.stringify(roots))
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
