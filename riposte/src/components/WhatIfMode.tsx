import { useState, useCallback, useEffect, useRef } from 'react'
import type { HierarchicalNode, EngineResult } from '../engine/types'

export interface WhatIfState {
  isWhatIfActive: boolean
  removedNodeIds: Set<string>
  toggleWhatIf: () => void
  removeNode: (id: string) => void
  restoreNode: (id: string) => void
  restoreAll: () => void
}

/**
 * Filter out removed nodes from the tree, returning a new tree
 * with those nodes (and their subtrees) excluded.
 */
function filterNodes(
  nodes: HierarchicalNode[],
  removedIds: Set<string>,
): HierarchicalNode[] {
  return nodes
    .filter(n => !removedIds.has(n.id))
    .map(n => ({
      ...n,
      children: filterNodes(n.children, removedIds),
    }))
}

/**
 * Custom hook for What-If mode.
 *
 * Manages ephemeral removal state. When nodes are "removed," they're
 * filtered out of the tree before re-evaluation via onEvaluate.
 *
 * @param nodes - current case nodes
 * @param onEvaluate - callback that loads a filtered tree into the engine and returns the result
 */
export function useWhatIf(
  nodes: HierarchicalNode[],
  onEvaluate: (filteredNodes: HierarchicalNode[]) => EngineResult | null,
): WhatIfState {
  const [isWhatIfActive, setIsWhatIfActive] = useState(false)
  const [removedNodeIds, setRemovedNodeIds] = useState<Set<string>>(new Set())
  const undoStack = useRef<string[]>([])

  const toggleWhatIf = useCallback(() => {
    setIsWhatIfActive(prev => {
      if (prev) {
        // exiting: restore everything
        setRemovedNodeIds(new Set())
        undoStack.current = []
        // re-evaluate with full tree
        onEvaluate(nodes)
      }
      return !prev
    })
  }, [nodes, onEvaluate])

  const removeNode = useCallback((id: string) => {
    if (!isWhatIfActive) return
    setRemovedNodeIds(prev => {
      const next = new Set(prev)
      next.add(id)
      return next
    })
    undoStack.current.push(id)
  }, [isWhatIfActive])

  const restoreNode = useCallback((id: string) => {
    if (!isWhatIfActive) return
    setRemovedNodeIds(prev => {
      const next = new Set(prev)
      next.delete(id)
      return next
    })
    undoStack.current = undoStack.current.filter(x => x !== id)
  }, [isWhatIfActive])

  const restoreAll = useCallback(() => {
    setRemovedNodeIds(new Set())
    undoStack.current = []
    onEvaluate(nodes)
  }, [nodes, onEvaluate])

  // Re-evaluate whenever removedNodeIds changes while active
  useEffect(() => {
    if (!isWhatIfActive) return
    const filtered = filterNodes(nodes, removedNodeIds)
    onEvaluate(filtered)
  }, [removedNodeIds, isWhatIfActive, nodes, onEvaluate])

  // Keyboard: Escape exits, Ctrl/Cmd+Z undoes last removal
  useEffect(() => {
    if (!isWhatIfActive) return

    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault()
        setIsWhatIfActive(false)
        setRemovedNodeIds(new Set())
        undoStack.current = []
        onEvaluate(nodes)
        return
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
        e.preventDefault()
        const last = undoStack.current.pop()
        if (last) {
          setRemovedNodeIds(prev => {
            const next = new Set(prev)
            next.delete(last)
            return next
          })
        }
      }
    }

    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [isWhatIfActive, nodes, onEvaluate])

  return {
    isWhatIfActive,
    removedNodeIds,
    toggleWhatIf,
    removeNode,
    restoreNode,
    restoreAll,
  }
}

/**
 * What-If mode toggle button + badge.
 * Place this in the header or analysis panel.
 */
export function WhatIfToggle({
  isActive,
  removedCount,
  onToggle,
  onRestoreAll,
}: {
  isActive: boolean
  removedCount: number
  onToggle: () => void
  onRestoreAll: () => void
}) {
  return (
    <div className="flex items-center gap-2">
      <button
        onClick={onToggle}
        className={`px-3 py-1 text-[11px] uppercase tracking-widest border cursor-pointer transition-colors ${
          isActive
            ? 'border-amber text-amber bg-amber/10'
            : 'border-border text-fg-dim hover:text-cyan hover:border-cyan'
        }`}
      >
        what-if
      </button>
      {isActive && removedCount > 0 && (
        <>
          <span className="text-[10px] text-amber tabular-nums">
            {removedCount} removed
          </span>
          <button
            onClick={onRestoreAll}
            className="text-[10px] text-fg-dim hover:text-cyan cursor-pointer underline"
          >
            restore all
          </button>
        </>
      )}
      {isActive && (
        <span className="text-[9px] text-fg-dim opacity-60">
          esc to exit
        </span>
      )}
    </div>
  )
}

/**
 * Utility: given a node id, return the CSS classes for ghost rendering.
 * Use this in Outliner/FlowView/DependencyGraph to style removed nodes.
 */
export function ghostClasses(
  nodeId: string,
  removedIds: Set<string>,
  isWhatIfActive: boolean,
): string {
  if (!isWhatIfActive || !removedIds.has(nodeId)) return ''
  return 'opacity-30 line-through pointer-events-auto'
}
