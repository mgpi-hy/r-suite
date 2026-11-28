import { useMemo, useReducer } from 'react'
import type { HierarchicalNode } from '../engine/types'
import { EditHistory } from '../engine/history'

export function useHistory(caseId: string | undefined) {
  const history = useMemo(() => new EditHistory<HierarchicalNode[]>(), [caseId])
  const [, refresh] = useReducer((n: number) => n + 1, 0)
  return {
    pushState(nodes: HierarchicalNode[]) { history.push(nodes); refresh() },
    undo(nodes: HierarchicalNode[]) { const value = history.undo(nodes); refresh(); return value },
    redo(nodes: HierarchicalNode[]) { const value = history.redo(nodes); refresh(); return value },
    canUndo: history.canUndo,
    canRedo: history.canRedo,
  }
}
