import { useState, useCallback, useRef } from 'react'
import type { HierarchicalNode } from '../engine/types'

const MAX_HISTORY = 50

export function useHistory(_initialNodes: HierarchicalNode[]) {
  const [past, setPast] = useState<HierarchicalNode[][]>([])
  const [future, setFuture] = useState<HierarchicalNode[][]>([])
  const lastPushed = useRef<string>('')

  // Push state to past stack (for normal edits). Clears future.
  const pushState = useCallback((nodes: HierarchicalNode[]) => {
    const key = JSON.stringify(nodes.map(n => n.id))
    if (key === lastPushed.current) return
    lastPushed.current = key

    setPast(prev => {
      const next = [...prev, nodes]
      if (next.length > MAX_HISTORY) next.shift()
      return next
    })
    setFuture([])
  }, [])

  // Undo: pop from past, push current to future, return previous state
  const undo = useCallback((currentNodes: HierarchicalNode[]): HierarchicalNode[] | null => {
    if (past.length === 0) return null
    const prev = past[past.length - 1]
    setPast(p => p.slice(0, -1))
    setFuture(f => {
      const next = [...f, currentNodes]
      if (next.length > MAX_HISTORY) next.shift()
      return next
    })
    lastPushed.current = ''
    return prev
  }, [past])

  // Redo: pop from future, push current to past, return next state
  const redo = useCallback((currentNodes: HierarchicalNode[]): HierarchicalNode[] | null => {
    if (future.length === 0) return null
    const next = future[future.length - 1]
    setFuture(f => f.slice(0, -1))
    setPast(p => {
      const updated = [...p, currentNodes]
      if (updated.length > MAX_HISTORY) updated.shift()
      return updated
    })
    lastPushed.current = ''
    return next
  }, [future])

  return {
    pushState,
    undo,
    redo,
    canUndo: past.length > 0,
    canRedo: future.length > 0,
  }
}
