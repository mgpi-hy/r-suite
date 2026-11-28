import { useCallback, useRef, useState } from 'react'

const MAX_HISTORY = 100
const COALESCE_MS = 1200

/**
 * Undo/redo over whole snapshots. Typing into one field is coalesced into a
 * single step (same key within COALESCE_MS); structural edits always get
 * their own step. Call `reset` when switching documents so one case's
 * history can never be applied to another.
 */
export function useHistory<T>() {
  const past = useRef<T[]>([])
  const future = useRef<T[]>([])
  const last = useRef<{ key: string; at: number } | null>(null)
  const [counts, setCounts] = useState({ undo: 0, redo: 0 })
  const bump = () => setCounts({ undo: past.current.length, redo: future.current.length })

  const record = useCallback((snapshot: T, key?: string) => {
    const now = Date.now()
    const prev = last.current
    last.current = key ? { key, at: now } : null
    const hadFuture = future.current.length > 0
    future.current = []
    if (key && prev && prev.key === key && now - prev.at < COALESCE_MS) {
      if (hadFuture) bump()
      return
    }
    past.current = [...past.current, snapshot].slice(-MAX_HISTORY)
    bump()
  }, [])

  const undo = useCallback((current: T): T | null => {
    const prev = past.current.at(-1)
    if (prev === undefined) return null
    past.current = past.current.slice(0, -1)
    future.current = [...future.current, current].slice(-MAX_HISTORY)
    last.current = null
    bump()
    return prev
  }, [])

  const redo = useCallback((current: T): T | null => {
    const next = future.current.at(-1)
    if (next === undefined) return null
    future.current = future.current.slice(0, -1)
    past.current = [...past.current, current].slice(-MAX_HISTORY)
    last.current = null
    bump()
    return next
  }, [])

  const reset = useCallback(() => {
    past.current = []
    future.current = []
    last.current = null
    bump()
  }, [])

  return {
    record, undo, redo, reset,
    canUndo: counts.undo > 0,
    canRedo: counts.redo > 0,
  }
}
