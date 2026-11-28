// Everything that enters the app from outside (IndexedDB from older builds,
// JSON imports, the AI extractor, saved blocks, domain scaffolds) goes
// through here, so the rest of the code can trust the shape of a node.

import type { Case, CaseLogic, HierarchicalNode, LogicSignature, SpeechEntry } from './types'
import { canonicalNodeType } from './nodeTypes'
import { hasDomain } from './domains'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_RE.test(value)
}

function clamp01(value: unknown, fallback = 1): number {
  const n = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(n)) return fallback
  return Math.min(1, Math.max(0, n))
}

function stringOrNull(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null
}

function cleanMetadata(value: unknown): Record<string, string> {
  if (!value || typeof value !== 'object') return {}
  const out: Record<string, string> = {}
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (typeof v === 'string') out[k] = v
    else if (typeof v === 'number' || typeof v === 'boolean') out[k] = String(v)
  }
  return out
}

/**
 * Normalize a forest. `idMap` collects old->new ids for any id that had to
 * be replaced (the engine only accepts UUIDs), so attack references can be
 * rewritten afterwards. `fresh` forces new ids for every node (inserting a
 * copy of a block, a scaffold, etc.).
 */
function normalizeForest(
  raw: unknown,
  idMap: Map<string, string>,
  seen: Set<string>,
  fresh: boolean,
): HierarchicalNode[] {
  if (!Array.isArray(raw)) return []
  const out: HierarchicalNode[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const n = item as Record<string, unknown>
    const oldId = typeof n.id === 'string' ? n.id : ''
    let id = oldId
    if (fresh || !isUuid(id) || seen.has(id)) {
      id = crypto.randomUUID()
      // A duplicate keeps references pointing at the first copy; only ids
      // that were replaced wholesale (non-UUID, or a fresh copy) are remapped.
      if (oldId && (fresh || !isUuid(oldId)) && !idMap.has(oldId)) idMap.set(oldId, id)
    }
    seen.add(id)
    const metadata = cleanMetadata(n.metadata)
    const partial = {
      node_type: (n.node_type ?? null) as HierarchicalNode['node_type'],
      metadata,
    } as HierarchicalNode
    const typed = canonicalNodeType(partial)
    if (typed.domain_type) metadata.domain_type = typed.domain_type
    const iw = n.impact_weights as Record<string, unknown> | null | undefined
    out.push({
      id,
      node_type: typed.node_type,
      label: typeof n.label === 'string' ? n.label : String(n.label ?? ''),
      body: stringOrNull(n.body),
      source: stringOrNull(n.source),
      impact_weights: iw && typeof iw === 'object'
        ? {
            magnitude: typeof iw.magnitude === 'number' ? iw.magnitude : null,
            probability: typeof iw.probability === 'number' ? iw.probability : null,
            timeframe: typeof iw.timeframe === 'number' ? iw.timeframe : null,
            reversibility: typeof iw.reversibility === 'number' ? iw.reversibility : null,
          }
        : null,
      metadata,
      relation_confidence: clamp01(n.relation_confidence),
      relation_authority: clamp01(n.relation_authority),
      children: normalizeForest(n.children, idMap, seen, fresh),
    })
  }
  return out
}

function rewriteAttackRefs(nodes: HierarchicalNode[], idMap: Map<string, string>): HierarchicalNode[] {
  if (idMap.size === 0) return nodes
  const remap = (id: string) => idMap.get(id) ?? id
  return nodes.map(n => {
    const m = n.metadata
    const metadata = { ...m }
    if (m.attacks) metadata.attacks = remap(m.attacks)
    if (m.turn_warrant) metadata.turn_warrant = remap(m.turn_warrant)
    if (m.kritik_deps) metadata.kritik_deps = m.kritik_deps.split(',').map(x => remap(x.trim())).join(',')
    return { ...n, metadata, children: rewriteAttackRefs(n.children, idMap) }
  })
}

/** Normalize a list of nodes; ids stay put unless they are not UUIDs. */
export function normalizeNodes(raw: unknown, opts: { freshIds?: boolean } = {}): HierarchicalNode[] {
  const idMap = new Map<string, string>()
  const nodes = normalizeForest(raw, idMap, new Set(), !!opts.freshIds)
  return rewriteAttackRefs(nodes, idMap)
}

/** Copy a subtree with new ids; attacks inside the copy follow the copy. */
export function cloneNodes(nodes: HierarchicalNode[]): HierarchicalNode[] {
  return normalizeNodes(nodes, { freshIds: true })
}

/** Normalize a whole case, including speeches (they share one id space). */
export function normalizeCase(raw: unknown): Case | null {
  if (!raw || typeof raw !== 'object') return null
  const c = raw as Record<string, unknown>
  const meta = c.meta as Record<string, unknown> | undefined
  if (!meta || typeof meta !== 'object') return null
  const idMap = new Map<string, string>()
  const seen = new Set<string>()
  const nodes = normalizeForest(c.nodes, idMap, seen, false)
  const speeches: SpeechEntry[] = Array.isArray(c.speeches)
    ? (c.speeches as Record<string, unknown>[]).filter(s => s && typeof s === 'object').map(s => ({
        id: isUuid(s.id) ? s.id : crypto.randomUUID(),
        speech: typeof s.speech === 'string' ? s.speech : 'speech',
        side: s.side === 'neg' ? 'neg' : 'aff',
        nodes: normalizeForest(s.nodes, idMap, seen, false),
        timestamp: typeof s.timestamp === 'string' ? s.timestamp : new Date().toISOString(),
      }))
    : []
  const now = new Date().toISOString()
  const domain = typeof meta.domain === 'string' && hasDomain(meta.domain) ? meta.domain : 'generic'
  return {
    meta: {
      id: isUuid(meta.id) ? meta.id : crypto.randomUUID(),
      title: typeof meta.title === 'string' && meta.title.trim() ? meta.title : 'Untitled case',
      domain,
      side: meta.side === 'neg' ? 'neg' : 'aff',
      paradigm: typeof meta.paradigm === 'string' ? meta.paradigm : undefined,
      createdAt: typeof meta.createdAt === 'string' ? meta.createdAt : now,
      updatedAt: typeof meta.updatedAt === 'string' ? meta.updatedAt : now,
    },
    nodes: rewriteAttackRefs(nodes, idMap),
    speeches: speeches.map(s => ({ ...s, nodes: rewriteAttackRefs(s.nodes, idMap) })),
    logic: normalizeLogic(c.logic),
  }
}

function normalizeLogic(raw: unknown): CaseLogic | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const l = raw as Record<string, unknown>
  const v = (l.vocab ?? {}) as Record<string, unknown>
  const sigs = (x: unknown): LogicSignature[] => (Array.isArray(x) ? x : [])
    .filter(s => s && typeof s.name === 'string' && Array.isArray(s.args))
    .map(s => ({ name: s.name, args: s.args.map(String), ...(s.ret ? { ret: String(s.ret) } : {}), ...(s.gloss ? { gloss: String(s.gloss) } : {}) }))
  const check = l.check as CaseLogic['check'] | undefined
  return {
    vocab: {
      sorts: Array.isArray(v.sorts) ? v.sorts.filter((s): s is string => typeof s === 'string') : [],
      preds: sigs(v.preds),
      funcs: sigs(v.funcs),
    },
    check: check && typeof check.irKey === 'string' && Array.isArray(check.conflicts) ? check : null,
    useAsAttacks: l.useAsAttacks !== false,
  }
}
