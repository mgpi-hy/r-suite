// Turns a raw engine result into what the screen needs: per-node flags, the
// keystone of *your* case (not an opponent's answer), and in What-If mode
// the list of nodes that fell.

import type { Chokepoint, EngineResult, HierarchicalNode, NodeStatus, SpeechEntry, Vulnerability } from './types'
import { findNode, flattenTree, subtreeIds } from './tree'

export interface NodeFlags {
  status: NodeStatus | null
  keystone: boolean
  weak: boolean
  dead: boolean
  removed: boolean
  /** Was In before the What-If removals, is not now. */
  fell: boolean
}

export interface Summary {
  flags: Map<string, NodeFlags>
  keystone: Vulnerability | null
  /** The most critical "X rests on Y alone" finding in your case. */
  chokepoint: Chokepoint | null
  counts: { total: number; in: number; out: number; undecided: number; weak: number; dead: number }
  fallen: string[]
  removedCount: number
}

export function summarize(
  result: EngineResult | null,
  baseline: EngineResult | null,
  nodes: HierarchicalNode[],
  speeches: SpeechEntry[],
  removedRoots: Set<string>,
): Summary {
  const own = flattenTree(nodes).map(r => r.node)
  const ownIds = new Set(own.map(n => n.id))
  const removed = new Set<string>()
  for (const id of removedRoots) {
    const n = findNode(nodes, id) ?? speeches.map(s => findNode(s.nodes, id)).find(Boolean) ?? null
    if (n) subtreeIds(n, removed)
  }

  const weakIds = new Set<string>()
  for (const w of result?.weak_links ?? []) weakIds.add(w.source_id)
  const dead = new Set(result?.dead_nodes ?? [])

  // A root always "takes everything with it", which says nothing. The
  // keystone is the most damaging argument that something else rests on.
  const roots = new Set(nodes.map(n => n.id))
  const ranked = [...(result?.vulnerabilities ?? [])]
    .filter(v => ownIds.has(v.node_id) && !roots.has(v.node_id))
    .sort((a, b) => b.impact_score - a.impact_score)
  const keystone = ranked[0] ?? null
  const chokepoint = [...(result?.chokepoints ?? [])]
    .filter(c => ownIds.has(c.node_id) && ownIds.has(c.sole_supporter_id))
    .sort((a, b) => b.criticality - a.criticality)[0] ?? null

  const flags = new Map<string, NodeFlags>()
  const counts = { total: 0, in: 0, out: 0, undecided: 0, weak: 0, dead: 0 }
  const fallen: string[] = []
  const all = [...own, ...speeches.flatMap(s => flattenTree(s.nodes).map(r => r.node))]
  for (const n of all) {
    const isRemoved = removed.has(n.id)
    const status = isRemoved ? null : result?.labeling[n.id] ?? null
    const before = baseline?.labeling[n.id] ?? null
    const fell = removedRoots.size > 0 && before === 'In' && status !== 'In' && !isRemoved
    flags.set(n.id, {
      status,
      keystone: keystone?.node_id === n.id,
      weak: weakIds.has(n.id),
      // "Supports nothing" only means something for your own case.
      dead: dead.has(n.id) && ownIds.has(n.id),
      removed: isRemoved,
      fell,
    })
    if (!ownIds.has(n.id)) continue
    counts.total++
    if (status === 'In') counts.in++
    else if (status === 'Out') counts.out++
    else if (!isRemoved) counts.undecided++
    if (weakIds.has(n.id)) counts.weak++
    if (dead.has(n.id)) counts.dead++
    if (fell) fallen.push(n.id)
  }
  return { flags, keystone, chokepoint, counts, fallen, removedCount: removed.size }
}

/** "Contention 1 > Claim > Warrant" style breadcrumb. */
export function labelOf(nodes: HierarchicalNode[], speeches: SpeechEntry[], id: string): string {
  const n = findNode(nodes, id) ?? speeches.map(s => findNode(s.nodes, id)).find(Boolean) ?? null
  return n?.label.trim() || '(untitled)'
}
