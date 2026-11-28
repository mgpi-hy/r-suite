// Turns the engine's result into what a debater needs to see.
//
// The engine labels arguments by attacks alone (grounded semantics), so on
// its own a claim stays In after every warrant under it has been answered or
// cut. Debate logic runs the other way too: a line whose supports have all
// fallen falls with them. This module adds that upward step, and the
// keystone is ranked by it: the argument whose loss brings down the most of
// what rests on it.

import type { EngineResult, HierarchicalNode, NodeStatus, SpeechEntry } from './types'
import { findNode, flattenTree, subtreeIds } from './tree'

/** What the screen says about an argument. */
export type Standing = 'standing' | 'answered' | 'contested' | 'fallen' | 'cut'

export const STANDING_GLYPH: Record<Standing, string> = { standing: '+', answered: 'x', contested: '?', fallen: '-', cut: ' ' }
export const STANDING_HELP: Record<Standing, string> = {
  standing: 'standing: nothing has beaten it',
  answered: 'answered: an answer to it is still standing',
  contested: 'contested: answers go both ways and nothing settles it',
  fallen: 'fallen: everything under it is gone',
  cut: 'cut in What-If',
}
export const STANDING_CLASS: Record<Standing, string> = { standing: 'rp-in', answered: 'rp-out', contested: 'rp-warn', fallen: 'rp-out', cut: 'rp-dim' }

export interface NodeFlags {
  /** The engine's own label, before support is considered. */
  status: NodeStatus | null
  state: Standing | null
  keystone: boolean
  weak: boolean
  dead: boolean
  removed: boolean
  /** Standing before the What-If cuts, not standing now. */
  fell: boolean
}

export interface Keystone {
  node_id: string
  /** Lines above it that fall when it does, nearest first. */
  falls: string[]
  /** Everything that goes with it: its own support plus what falls above. */
  total: number
}

export interface Summary {
  flags: Map<string, NodeFlags>
  keystone: Keystone | null
  counts: { total: number; standing: number; answered: number; contested: number; fallen: number; cut: number; weak: number }
  fallen: string[]
  removedCount: number
}

const DOWN: Standing[] = ['answered', 'fallen', 'cut']
const isDown = (s: Standing | null | undefined) => !!s && DOWN.includes(s)

/** Standing for every node of a forest, bottom-up. */
function standings(nodes: HierarchicalNode[], labeling: Record<string, NodeStatus> | null, removed: Set<string>, out: Map<string, Standing | null>) {
  const visit = (n: HierarchicalNode): Standing | null => {
    const kids = n.children.map(visit)
    let s: Standing | null
    if (removed.has(n.id)) s = 'cut'
    else {
      const base = labeling?.[n.id] ?? null
      if (base === 'Out') s = 'answered'
      else if (base && kids.length && kids.every(isDown)) s = 'fallen'
      else if (base === 'Undecided') s = 'contested'
      else if (base === 'In') s = 'standing'
      else s = null
    }
    out.set(n.id, s)
    return s
  }
  nodes.forEach(visit)
}

/**
 * If this argument were gone, which lines above it would fall? Walks up
 * while every other support of the parent is already down.
 */
function fallsAbove(id: string, parentOf: Map<string, HierarchicalNode | null>, state: Map<string, Standing | null>): string[] {
  const gone = new Set([id])
  const out: string[] = []
  let parent = parentOf.get(id) ?? null
  while (parent) {
    const allDown = parent.children.every(c => gone.has(c.id) || isDown(state.get(c.id)))
    if (!allDown || isDown(state.get(parent.id))) break
    gone.add(parent.id)
    out.push(parent.id)
    parent = parentOf.get(parent.id) ?? null
  }
  return out
}

export function summarize(
  result: EngineResult | null,
  baseline: EngineResult | null,
  nodes: HierarchicalNode[],
  speeches: SpeechEntry[],
  removedRoots: Set<string>,
): Summary {
  const forests = [nodes, ...speeches.map(s => s.nodes)]
  const own = flattenTree(nodes).map(r => r.node)
  const ownIds = new Set(own.map(n => n.id))
  const removed = new Set<string>()
  for (const id of removedRoots) {
    const n = forests.map(f => findNode(f, id)).find(Boolean)
    if (n) subtreeIds(n, removed)
  }

  const now = new Map<string, Standing | null>()
  const before = new Map<string, Standing | null>()
  for (const f of forests) {
    standings(f, result?.labeling ?? null, removed, now)
    standings(f, baseline?.labeling ?? null, new Set(), before)
  }

  // Keystone: your own non-root argument whose loss brings down the most
  // levels above it; then the most in all; then the earliest line.
  const parentOf = new Map<string, HierarchicalNode | null>()
  const walk = (list: HierarchicalNode[], parent: HierarchicalNode | null) => list.forEach(n => { parentOf.set(n.id, parent); walk(n.children, n) })
  walk(nodes, null)
  // The trunk (a root and any chain of only children under it, like
  // value > criterion) holds everything by construction; naming it says
  // nothing a debater doesn't know.
  const trunk = new Set<string>()
  const climb = (list: HierarchicalNode[]) => { if (list.length === 1) { trunk.add(list[0].id); climb(list[0].children) } }
  for (const root of nodes) { trunk.add(root.id); climb(root.children) }
  let keystone: Keystone | null = null
  if (result) {
    for (const n of own) {
      if (trunk.has(n.id) || isDown(now.get(n.id))) continue
      const falls = fallsAbove(n.id, parentOf, now)
      if (!falls.length) continue
      const total = subtreeIds(n).size + falls.length
      if (!keystone || falls.length > keystone.falls.length || (falls.length === keystone.falls.length && total > keystone.total)) {
        keystone = { node_id: n.id, falls, total }
      }
    }
  }

  const weakIds = new Set((result?.weak_links ?? []).map(w => w.source_id))
  const dead = new Set(result?.dead_nodes ?? [])
  const flags = new Map<string, NodeFlags>()
  const counts = { total: 0, standing: 0, answered: 0, contested: 0, fallen: 0, cut: 0, weak: 0 }
  const fallen: string[] = []
  const all = [...own, ...speeches.flatMap(s => flattenTree(s.nodes).map(r => r.node))]
  for (const n of all) {
    const state = now.get(n.id) ?? null
    const fell = removedRoots.size > 0 && before.get(n.id) === 'standing' && state !== 'standing' && state !== 'cut'
    flags.set(n.id, {
      status: removed.has(n.id) ? null : result?.labeling[n.id] ?? null,
      state,
      keystone: keystone?.node_id === n.id,
      weak: weakIds.has(n.id),
      dead: dead.has(n.id) && ownIds.has(n.id),
      removed: removed.has(n.id),
      fell,
    })
    if (!ownIds.has(n.id)) continue
    counts.total++
    if (state) counts[state]++
    if (weakIds.has(n.id)) counts.weak++
    if (fell) fallen.push(n.id)
  }
  return { flags, keystone, counts, fallen, removedCount: removed.size }
}

/** A node's label for prose; a half-typed "/type" reads as untitled. */
export function labelOf(nodes: HierarchicalNode[], speeches: SpeechEntry[], id: string): string {
  const n = findNode(nodes, id) ?? speeches.map(s => findNode(s.nodes, id)).find(Boolean) ?? null
  const label = n?.label.trim() ?? ''
  return label && !label.startsWith('/') ? label : '(untitled)'
}
