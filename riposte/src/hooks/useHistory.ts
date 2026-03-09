import { useState, useCallback, useRef } from 'react'
import type { HierarchicalNode } from '../engine/types'

const MAX_HISTORY = 50

export function useHistory(_initialNodes: HierarchicalNode[]) {
  const [past, setPast] = useState<HierarchicalNode[][]>([])
  const [future, setFuture] = useState<HierarchicalNode[][]>([])
  const lastPushed = useRef<string>('')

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

  const undo = useCallback((): HierarchicalNode[] | null => {
    if (past.length === 0) return null
    const prev = past[past.length - 1]
    setPast(p => p.slice(0, -1))
    return prev
  }, [past])

  const redo = useCallback((): HierarchicalNode[] | null => {
    if (future.length === 0) return null
    const next = future[future.length - 1]
    setFuture(f => f.slice(0, -1))
    return next
  }, [future])

  const prepareUndo = useCallback((currentNodes: HierarchicalNode[]) => {
    setFuture(f => {
      const next = [...f, currentNodes]
      if (next.length > MAX_HISTORY) next.shift()
      return next
    })
  }, [])

  return {
    pushState,
    undo,
    redo,
    prepareUndo,
    canUndo: past.length > 0,
    canRedo: future.length > 0,
  }
}
