// Pure tree operations for the outliner. Every function returns a new tree
// and never mutates its input, so each result can go straight onto the undo
// stack.

import type { HierarchicalNode } from './types'

export const MAX_DEPTH = 5 // 0-indexed, so six levels

export function createEmptyNode(overrides: Partial<HierarchicalNode> = {}): HierarchicalNode {
  return {
    id: crypto.randomUUID(),
    node_type: null,
    label: '',
    body: null,
    source: null,
    impact_weights: null,
    metadata: {},
    relation_confidence: 1.0,
    relation_authority: 1.0,
    children: [],
    ...overrides,
  }
}

export function findNode(nodes: HierarchicalNode[], id: string): HierarchicalNode | null {
  for (const n of nodes) {
    if (n.id === id) return n
    const found = findNode(n.children, id)
    if (found) return found
  }
  return null
}

export interface Location {
  parent: HierarchicalNode | null
  siblings: HierarchicalNode[]
  index: number
  depth: number
}

export function locate(nodes: HierarchicalNode[], id: string, parent: HierarchicalNode | null = null, depth = 0): Location | null {
  for (let i = 0; i < nodes.length; i++) {
    if (nodes[i].id === id) return { parent, siblings: nodes, index: i, depth }
    const found = locate(nodes[i].children, id, nodes[i], depth + 1)
    if (found) return found
  }
  return null
}

/** Replace the sibling list that contains `id`. */
function withSiblings(
  nodes: HierarchicalNode[],
  id: string,
  updater: (siblings: HierarchicalNode[], index: number) => HierarchicalNode[],
): HierarchicalNode[] | null {
  const idx = nodes.findIndex(n => n.id === id)
  if (idx >= 0) return updater(nodes, idx)
  for (let i = 0; i < nodes.length; i++) {
    const inner = withSiblings(nodes[i].children, id, updater)
    if (inner) return nodes.map((n, j) => (j === i ? { ...n, children: inner } : n))
  }
  return null
}

// These return the input array itself when no node matched, so callers
// (and the undo stack) can tell a real edit from a no-op by identity.

export function updateNode(nodes: HierarchicalNode[], id: string, update: Partial<HierarchicalNode>): HierarchicalNode[] {
  return mapNode(nodes, id, n => ({ ...n, ...update }))
}

export function mapNode(nodes: HierarchicalNode[], id: string, fn: (n: HierarchicalNode) => HierarchicalNode): HierarchicalNode[] {
  let changed = false
  const out = nodes.map(n => {
    if (n.id === id) { changed = true; return fn(n) }
    if (!n.children.length) return n
    const children = mapNode(n.children, id, fn)
    if (children === n.children) return n
    changed = true
    return { ...n, children }
  })
  return changed ? out : nodes
}

export function removeNode(nodes: HierarchicalNode[], id: string): HierarchicalNode[] {
  let changed = false
  const out: HierarchicalNode[] = []
  for (const n of nodes) {
    if (n.id === id) { changed = true; continue }
    const children = n.children.length ? removeNode(n.children, id) : n.children
    if (children !== n.children) { changed = true; out.push({ ...n, children }) } else out.push(n)
  }
  return changed ? out : nodes
}

export function insertAfter(nodes: HierarchicalNode[], id: string, node: HierarchicalNode): HierarchicalNode[] {
  return withSiblings(nodes, id, (sibs, i) => [...sibs.slice(0, i + 1), node, ...sibs.slice(i + 1)]) ?? [...nodes, node]
}

export function insertAfterMany(nodes: HierarchicalNode[], id: string, added: HierarchicalNode[]): HierarchicalNode[] {
  return withSiblings(nodes, id, (sibs, i) => [...sibs.slice(0, i + 1), ...added, ...sibs.slice(i + 1)]) ?? [...nodes, ...added]
}

export function appendChild(nodes: HierarchicalNode[], parentId: string, child: HierarchicalNode): HierarchicalNode[] {
  return mapNode(nodes, parentId, n => ({ ...n, children: [...n.children, child] }))
}

export function prependChild(nodes: HierarchicalNode[], parentId: string, child: HierarchicalNode): HierarchicalNode[] {
  return mapNode(nodes, parentId, n => ({ ...n, children: [child, ...n.children] }))
}

/** Make the node the last child of its previous sibling. */
export function indent(nodes: HierarchicalNode[], id: string): HierarchicalNode[] | null {
  const loc = locate(nodes, id)
  if (!loc || loc.index === 0) return null
  if (loc.depth + subtreeHeight(loc.siblings[loc.index]) >= MAX_DEPTH) return null
  const prev = loc.siblings[loc.index - 1]
  const current = loc.siblings[loc.index]
  return withSiblings(nodes, id, sibs =>
    sibs
      .filter(n => n.id !== id)
      .map(n => (n.id === prev.id ? { ...n, children: [...n.children, current] } : n)),
  )
}

/** Move the node up one level, directly after its parent. */
export function outdent(nodes: HierarchicalNode[], id: string): HierarchicalNode[] | null {
  const loc = locate(nodes, id)
  if (!loc || !loc.parent) return null
  const parentId = loc.parent.id
  const current = loc.siblings[loc.index]
  // Later siblings stay with the parent: outdenting one warrant should not
  // silently change what its neighbours support.
  const detached = mapNode(nodes, parentId, p => ({ ...p, children: p.children.filter(c => c.id !== id) }))
  return insertAfter(detached, parentId, current)
}

export function moveAmongSiblings(nodes: HierarchicalNode[], id: string, dir: -1 | 1): HierarchicalNode[] | null {
  const loc = locate(nodes, id)
  if (!loc) return null
  const target = loc.index + dir
  if (target < 0 || target >= loc.siblings.length) return null
  return withSiblings(nodes, id, sibs => {
    const next = [...sibs]
    ;[next[loc.index], next[target]] = [next[target], next[loc.index]]
    return next
  })
}

function subtreeHeight(node: HierarchicalNode): number {
  if (!node.children.length) return 0
  return 1 + Math.max(...node.children.map(subtreeHeight))
}

export function flattenTree(nodes: HierarchicalNode[], depth = 0): { node: HierarchicalNode; depth: number }[] {
  const out: { node: HierarchicalNode; depth: number }[] = []
  for (const n of nodes) {
    out.push({ node: n, depth })
    out.push(...flattenTree(n.children, depth + 1))
  }
  return out
}

export interface VisibleRow {
  node: HierarchicalNode
  depth: number
  /** For each ancestor level: does that ancestor have later siblings? (draws │) */
  guides: boolean[]
  isLast: boolean
  parentId: string | null
}

/** Rows as they appear on screen, honouring collapsed nodes. */
export function visibleRows(nodes: HierarchicalNode[], collapsed: Set<string>): VisibleRow[] {
  const out: VisibleRow[] = []
  function walk(list: HierarchicalNode[], depth: number, guides: boolean[], parentId: string | null) {
    list.forEach((node, i) => {
      const isLast = i === list.length - 1
      out.push({ node, depth, guides, isLast, parentId })
      if (node.children.length && !collapsed.has(node.id)) {
        walk(node.children, depth + 1, [...guides, !isLast], node.id)
      }
    })
  }
  walk(nodes, 0, [], null)
  return out
}

export function countNodes(nodes: HierarchicalNode[]): number {
  let n = 0
  for (const node of nodes) n += 1 + countNodes(node.children)
  return n
}

export function subtreeIds(node: HierarchicalNode, out = new Set<string>()): Set<string> {
  out.add(node.id)
  for (const c of node.children) subtreeIds(c, out)
  return out
}

/** Path of labels from a root down to (and including) the node. */
export function pathTo(nodes: HierarchicalNode[], id: string): HierarchicalNode[] {
  for (const n of nodes) {
    if (n.id === id) return [n]
    const inner = pathTo(n.children, id)
    if (inner.length) return [n, ...inner]
  }
  return []
}
