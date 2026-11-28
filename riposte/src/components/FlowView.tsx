import { useMemo, useState } from 'react'
import type { HierarchicalNode, SpeechEntry } from '../engine/types'
import type { Summary } from '../engine/summary'
import { createEmptyNode, flattenTree, mapNode, removeNode } from '../engine/tree'
import { typeLabel } from '../engine/nodeTypes'
import { caseColumnIndex, caseSpeechName, nextSpeech } from '../engine/rounds'
import { STANDING_CLASS, STANDING_GLYPH, STANDING_HELP } from '../engine/summary'

interface FlowViewProps {
  nodes: HierarchicalNode[]
  speeches: SpeechEntry[]
  domain: string
  caseSide: string
  summary: Summary
  selectedId: string | null
  isWhatIfActive: boolean
  removedNodeIds: Set<string>
  onSelect: (id: string) => void
  onToggleRemove: (id: string) => void
  onCommit: (nodes: HierarchicalNode[], coalesceKey?: string) => void
  /** Update the full speech list (the view may show only part of the round). */
  onUpdateSpeeches: (fn: (all: SpeechEntry[]) => SpeechEntry[], coalesceKey?: string) => void
}

interface Column { key: string; title: string; side: string; speechId: string | null; items: { node: HierarchicalNode; depth: number }[] }
interface Row { cells: Map<string, { node: HierarchicalNode; depth: number }[]> }


/**
 * The round as a paper flow: one column per speech, the case in its own
 * speech's place, and every answer on the row of what it answers, so a
 * thread reads left to right. Type into any column; click an argument and
 * answer it in the next speech's column on the same row.
 */
export function FlowView({
  nodes, speeches, domain, caseSide, summary, selectedId, isWhatIfActive, removedNodeIds,
  onSelect, onToggleRemove, onCommit, onUpdateSpeeches,
}: FlowViewProps) {
  const [answering, setAnswering] = useState<{ row: number; col: string } | null>(null)

  const columns: Column[] = useMemo(() => {
    const caseCol: Column = { key: 'case', title: `${caseSpeechName(domain, caseSide)} · your case`, side: caseSide, speechId: null, items: flattenTree(nodes) }
    const speechCols = speeches.map<Column>(s => ({ key: s.id, title: s.speech, side: s.side, speechId: s.id, items: flattenTree(s.nodes) }))
    const at = caseColumnIndex(domain, caseSide, speeches)
    return [...speechCols.slice(0, at), caseCol, ...speechCols.slice(at)]
  }, [nodes, speeches, domain, caseSide])

  // Rows: each argument starts a row unless it answers something already
  // on the flow, in which case it joins that row.
  const rows: Row[] = useMemo(() => {
    const out: Row[] = []
    const rowOf = new Map<string, number>()
    for (const col of columns) {
      for (const item of col.items) {
        const target = item.node.metadata.attacks
        let r = target !== undefined ? rowOf.get(target) : undefined
        if (r === undefined) { r = out.length; out.push({ cells: new Map() }) }
        const cell = out[r].cells.get(col.key) ?? []
        cell.push(item)
        out[r].cells.set(col.key, cell)
        rowOf.set(item.node.id, r)
      }
    }
    return out
  }, [columns])

  /** The argument a new entry in this cell would answer: the row's latest one from the other side. */
  function answerTarget(row: Row, colIndex: number): HierarchicalNode | null {
    const side = columns[colIndex].side
    for (let i = colIndex - 1; i >= 0; i--) {
      const cell = row.cells.get(columns[i].key)
      if (cell?.length && columns[i].side !== side) return cell[cell.length - 1].node
    }
    return null
  }

  /**
   * Empty cell where this speech should have answered the other side and
   * didn't. Only for finished speeches (a later one exists); while a speech
   * is still being flowed its empty cells are just room to write.
   */
  function isDrop(row: Row, colIndex: number): boolean {
    if (colIndex === columns.length - 1) return false
    if (row.cells.get(columns[colIndex].key)?.length) return false
    let last = -1
    for (let i = colIndex - 1; i >= 0; i--) if (row.cells.get(columns[i].key)?.length) { last = i; break }
    if (last < 0 || columns[last].side === columns[colIndex].side) return false
    for (let i = last + 1; i < colIndex; i++) if (columns[i].side === columns[colIndex].side) return false
    return true
  }

  function addTo(col: Column, label: string, attacks?: string) {
    const n = createEmptyNode({ label, metadata: attacks ? { attacks, attack_type: 'Rebuttal' } : {} })
    if (col.speechId) onUpdateSpeeches(all => all.map(s => (s.id === col.speechId ? { ...s, nodes: [...s.nodes, n] } : s)))
    else onCommit([...nodes, n])
    return n.id
  }

  function editLabel(col: Column, id: string, label: string) {
    if (col.speechId) onUpdateSpeeches(all => all.map(s => (s.id === col.speechId ? { ...s, nodes: mapNode(s.nodes, id, n => ({ ...n, label })) } : s)), `label:${id}`)
    else onCommit(mapNode(nodes, id, n => ({ ...n, label })), `label:${id}`)
  }

  function remove(col: Column, node: HierarchicalNode) {
    if (node.children.length) return
    if (col.speechId) onUpdateSpeeches(all => all.map(s => (s.id === col.speechId ? { ...s, nodes: removeNode(s.nodes, node.id) } : s)))
    else onCommit(removeNode(nodes, node.id))
  }

  const next = nextSpeech(domain, caseSide, speeches)
  const addSpeech = () => {
    if (!next) return
    onUpdateSpeeches(all => [...all, { id: crypto.randomUUID(), speech: next[0], side: next[1], nodes: [], timestamp: new Date().toISOString() }])
  }

  return (
    <div className="rp-flow2" style={{ gridTemplateColumns: `repeat(${columns.length}, minmax(24ch, 1fr)) auto` }}>
      {columns.map(col => (
        <div key={col.key} className={`rp-flow2-head ${col.side === 'aff' ? 'is-aff' : 'is-neg'}`}>
          {col.title} <span className="rp-dim">{col.side}</span>
        </div>
      ))}
      <div className="rp-flow2-head">
        {next && <button type="button" className="rp-btn" onClick={addSpeech}>+ {next[0]}</button>}
      </div>

      {rows.map((row, r) => (
        <div key={r} className="rp-flow2-row" style={{ display: 'contents' }}>
          {columns.map((col, c) => {
            const cell = row.cells.get(col.key) ?? []
            const target = !cell.length && col.speechId ? answerTarget(row, c) : null
            const open = answering?.row === r && answering.col === col.key
            return (
              <div key={col.key} className="rp-flow2-cell">
                {cell.map(({ node, depth }) => {
                  const f = summary.flags.get(node.id)
                  const cls = ['rp-flow2-card', selectedId === node.id ? 'is-selected' : '', f?.state === 'answered' || f?.state === 'fallen' ? 'is-out' : '', f?.removed ? 'is-removed' : '', f?.keystone ? 'is-keystone' : ''].filter(Boolean).join(' ')
                  return (
                    <div key={node.id} className={cls} style={col.speechId ? undefined : { paddingLeft: `${Math.min(depth, 5)}ch` }}>
                      <span className={`rp-glyph ${f?.state ? STANDING_CLASS[f.state] : 'rp-dim'}`} title={f?.state ? STANDING_HELP[f.state] : ''}>{f?.state ? STANDING_GLYPH[f.state] : ' '}</span>
                      <input
                        value={node.label}
                        aria-label={`${col.title} argument`}
                        placeholder="(empty)"
                        title={node.label}
                        onFocus={() => onSelect(node.id)}
                        onChange={e => editLabel(col, node.id, e.target.value)}
                        onKeyDown={e => {
                          if (e.key === 'Backspace' && !node.label) { e.preventDefault(); remove(col, node) }
                          if (e.key === 'Enter' && e.altKey) {
                            e.preventDefault()
                            const nextCol = columns.findIndex((x, i) => i > c && x.side !== col.side && !!x.speechId)
                            if (nextCol >= 0) setAnswering({ row: r, col: columns[nextCol].key })
                          }
                        }}
                      />
                      {!col.speechId && node.node_type && <span className="rp-flow2-type">{typeLabel(node, domain)}</span>}
                      {node.metadata.attacks && node.metadata.attack_type && node.metadata.attack_type !== 'Rebuttal' && <span className="rp-flow2-type rp-out">{node.metadata.attack_type.toLowerCase()}</span>}
                      {f?.keystone && <span className="rp-key">key</span>}
                      {isWhatIfActive && (
                        <button type="button" className="rp-btn-inline" onClick={() => onToggleRemove(node.id)}>{removedNodeIds.has(node.id) ? '[restore]' : '[cut]'}</button>
                      )}
                    </div>
                  )
                })}
                {open && target ? (
                  <form className="rp-flow2-answer" onSubmit={e => {
                    e.preventDefault()
                    const input = e.currentTarget.elements.namedItem('answer') as HTMLInputElement
                    if (input.value.trim()) onSelect(addTo(col, input.value.trim(), target.id))
                    setAnswering(null)
                  }}>
                    <input name="answer" autoFocus placeholder={`answer "${target.label.slice(0, 30)}"…`} aria-label="Answer"
                      onKeyDown={e => { if (e.key === 'Escape') setAnswering(null) }}
                      onBlur={e => { if (!e.currentTarget.value.trim()) setAnswering(null) }} />
                  </form>
                ) : target ? (
                  <button type="button" className={`rp-flow2-slot ${isDrop(row, c) ? 'is-drop' : ''}`} onClick={() => setAnswering({ row: r, col: col.key })}
                    title={`Answer "${target.label}" in ${col.title}`}>
                    {isDrop(row, c) ? 'dropped' : '+'}
                  </button>
                ) : null}
              </div>
            )
          })}
          <div className="rp-flow2-cell" />
        </div>
      ))}

      {columns.map(col => (
        <form key={col.key} className="rp-flow2-add" onSubmit={e => {
          e.preventDefault()
          const input = e.currentTarget.elements.namedItem('add') as HTMLInputElement
          if (!input.value.trim()) return
          onSelect(addTo(col, input.value.trim()))
          input.value = ''
        }}>
          <input name="add" placeholder={`add to ${col.title.split(' · ')[0]}…`} aria-label={`Add an argument to ${col.title}`} />
        </form>
      ))}
      <div />
      {rows.length === 0 && <p className="rp-pad rp-dim" style={{ gridColumn: '1 / -1' }}>Nothing on the flow yet.</p>}
    </div>
  )
}

export default FlowView
