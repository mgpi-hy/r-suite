import { useMemo, useState } from 'react'
import type { HierarchicalNode, SpeechEntry } from '../engine/types'
import { ATTACK_TYPES } from '../engine/types'
import type { Summary } from '../engine/summary'
import { createEmptyNode, flattenTree, mapNode, removeNode } from '../engine/tree'

interface RoundPanelProps {
  speeches: SpeechEntry[]
  caseNodes: HierarchicalNode[]
  caseSide: string
  domain: string
  summary: Summary
  selectedId: string | null
  through: number | null
  onSetThrough: (index: number | null) => void
  onSelect: (id: string) => void
  onCommit: (speeches: SpeechEntry[], coalesceKey?: string) => void
}

type Side = 'aff' | 'neg'
const SEQUENCES: Record<string, [string, Side][]> = {
  ld: [['AC', 'aff'], ['NC', 'neg'], ['1AR', 'aff'], ['NR', 'neg'], ['2AR', 'aff']],
  policy: [['1AC', 'aff'], ['1NC', 'neg'], ['2AC', 'aff'], ['2NC', 'neg'], ['1NR', 'neg'], ['1AR', 'aff'], ['2NR', 'neg'], ['2AR', 'aff']],
  pf: [['Pro case', 'aff'], ['Con case', 'neg'], ['Pro rebuttal', 'aff'], ['Con rebuttal', 'neg'], ['Pro summary', 'aff'], ['Con summary', 'neg'], ['Pro final focus', 'aff'], ['Con final focus', 'neg']],
  moot: [['Petitioner', 'aff'], ['Respondent', 'neg'], ['Rebuttal', 'aff']],
  legal_brief: [['Opening brief', 'aff'], ['Response brief', 'neg'], ['Reply brief', 'aff']],
  mock_trial: [['Opening (P)', 'aff'], ['Opening (D)', 'neg'], ['Case in chief (P)', 'aff'], ['Case in chief (D)', 'neg'], ['Closing (P)', 'aff'], ['Closing (D)', 'neg'], ['Rebuttal (P)', 'aff']],
  generic: [['Opening', 'aff'], ['Response', 'neg'], ['Reply', 'aff']],
}

const GLYPH = { In: '+', Out: 'x', Undecided: '?' } as const

export function RoundPanel({ speeches, caseNodes, caseSide, domain, summary, selectedId, through, onSetThrough, onSelect, onCommit }: RoundPanelProps) {
  const sequence = SEQUENCES[domain] ?? SEQUENCES.generic
  // The case itself is its side's first constructive.
  const caseSpeech = sequence.find(([, side]) => side === caseSide)?.[0]
  const next = sequence.find(([name]) => name !== caseSpeech && !speeches.some(s => s.speech === name))
  const [custom, setCustom] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const current = open ?? speeches.at(-1)?.id ?? null

  // Everything that can be answered: the case, then each speech.
  const sources = useMemo(() => [
    { id: 'case', label: `${caseSpeech ?? 'Case'} (${caseSide}, your case)`, side: caseSide, rows: flattenTree(caseNodes) },
    ...speeches.map(s => ({ id: s.id, label: `${s.speech} (${s.side})`, side: s.side, rows: flattenTree(s.nodes) })),
  ], [caseNodes, caseSide, caseSpeech, speeches])
  const answered = useMemo(() => {
    const out = new Set<string>()
    for (const s of sources) for (const r of s.rows) if (r.node.metadata.attacks) out.add(r.node.metadata.attacks)
    return out
  }, [sources])

  const addSpeech = (name: string, side: Side) => {
    const entry: SpeechEntry = { id: crypto.randomUUID(), speech: name, side, nodes: [], timestamp: new Date().toISOString() }
    onCommit([...speeches, entry])
    setOpen(entry.id)
  }
  const updateSpeech = (id: string, fn: (s: SpeechEntry) => SpeechEntry, key?: string) =>
    onCommit(speeches.map(s => (s.id === id ? fn(s) : s)), key)

  return (
    <div className="rp-round">
      <p className="rp-hint">
        Record each speech's arguments and what they answer. Answers count as attacks, so the outline shows what is still standing.
      </p>

      <div className="rp-row-buttons">
        {next && <button type="button" className="rp-btn" onClick={() => addSpeech(next[0], next[1])}>[+ {next[0]}]</button>}
        <form className="rp-inline-form" onSubmit={e => {
          e.preventDefault()
          if (!custom.trim()) return
          addSpeech(custom.trim(), speeches.at(-1)?.side === 'aff' ? 'neg' : 'aff')
          setCustom('')
        }}>
          <input value={custom} onChange={e => setCustom(e.target.value)} placeholder="other speech…" aria-label="Speech name" />
        </form>
      </div>

      {speeches.length > 0 && (
        <div className="rp-through" role="group" aria-label="Evaluate the round through">
          <span className="rp-dim">through</span>
          {speeches.map((s, i) => (
            <button key={s.id} type="button" aria-pressed={through === i} onClick={() => onSetThrough(through === i ? null : i)}>{s.speech}</button>
          ))}
          <button type="button" aria-pressed={through === null} onClick={() => onSetThrough(null)}>all</button>
        </div>
      )}

      {speeches.map((s, index) => {
        const rows = flattenTree(s.nodes)
        const isOpen = current === s.id
        const inactive = through !== null && index > through
        const targets = sources.filter(src => src.id !== s.id && src.side !== s.side)
        return (
          <div key={s.id} className={`rp-speech ${inactive ? 'is-inactive' : ''}`}>
            <div className="rp-speech-head">
              <button type="button" className="rp-speech-name" onClick={() => setOpen(isOpen ? '' : s.id)} aria-expanded={isOpen}>
                {isOpen ? '▾' : '▸'} <span className={s.side === 'aff' ? 'rp-in' : 'rp-out'}>{s.speech}</span>{' '}
                <span className="rp-dim">{s.side} · {rows.length} arg{rows.length === 1 ? '' : 's'}{inactive ? ' · not yet given' : ''}</span>
              </button>
              <button type="button" className="rp-btn-inline" onClick={() => updateSpeech(s.id, sp => ({ ...sp, side: sp.side === 'aff' ? 'neg' : 'aff' }))}>[side]</button>
              <button type="button" className="rp-btn-inline" onClick={() => onCommit(speeches.filter(x => x.id !== s.id))}>[del]</button>
            </div>
            {isOpen && (
              <div className="rp-speech-body">
                {rows.map(({ node }) => {
                  const f = summary.flags.get(node.id)
                  return (
                    <div key={node.id} className={`rp-speech-arg ${selectedId === node.id ? 'is-selected' : ''}`}>
                      <span className={`rp-glyph ${f?.status === 'In' ? 'rp-in' : f?.status === 'Out' ? 'rp-out' : 'rp-dim'}`}>{f?.status ? GLYPH[f.status] : ' '}</span>
                      <input
                        value={node.label}
                        aria-label="Argument"
                        onFocus={() => onSelect(node.id)}
                        onChange={e => updateSpeech(s.id, sp => ({ ...sp, nodes: mapNode(sp.nodes, node.id, n => ({ ...n, label: e.target.value })) }), `label:${node.id}`)}
                        onKeyDown={e => {
                          if (e.key === 'Backspace' && !node.label) {
                            e.preventDefault()
                            updateSpeech(s.id, sp => ({ ...sp, nodes: removeNode(sp.nodes, node.id) }))
                          }
                        }}
                      />
                      <select
                        aria-label="Answers"
                        value={node.metadata.attacks ?? ''}
                        onChange={e => updateSpeech(s.id, sp => ({
                          ...sp,
                          nodes: mapNode(sp.nodes, node.id, n => {
                            const metadata = { ...n.metadata }
                            if (e.target.value) { metadata.attacks = e.target.value; metadata.attack_type ??= 'Rebuttal' }
                            else { delete metadata.attacks; delete metadata.attack_type }
                            return { ...n, metadata }
                          }),
                        }))}
                      >
                        <option value="">(new argument)</option>
                        {targets.map(src => (
                          <optgroup key={src.id} label={`answers ${src.label}`}>
                            {src.rows.map(r => <option key={r.node.id} value={r.node.id}>{'· '.repeat(r.depth)}{r.node.label || '(untitled)'}</option>)}
                          </optgroup>
                        ))}
                      </select>
                      {node.metadata.attacks && (
                        <select aria-label="How" value={node.metadata.attack_type ?? 'Rebuttal'} onChange={e => updateSpeech(s.id, sp => ({
                          ...sp, nodes: mapNode(sp.nodes, node.id, n => ({ ...n, metadata: { ...n.metadata, attack_type: e.target.value } })),
                        }))}>
                          {ATTACK_TYPES.map(a => <option key={a.id} value={a.id}>{a.label}</option>)}
                        </select>
                      )}
                    </div>
                  )
                })}
                <QuickAdd
                  speech={s}
                  defaultTarget={selectedId && targets.some(t => t.rows.some(r => r.node.id === selectedId)) ? selectedId : ''}
                  onAdd={(label, target) => {
                    const n = createEmptyNode({ label, metadata: target ? { attacks: target, attack_type: 'Rebuttal' } : {} })
                    updateSpeech(s.id, sp => ({ ...sp, nodes: [...sp.nodes, n] }))
                  }}
                />
              </div>
            )}
          </div>
        )
      })}

      {speeches.length > 0 && (
        <Unanswered sources={sources} caseSide={caseSide} answered={answered} onSelect={onSelect} />
      )}
    </div>
  )
}

function QuickAdd({ speech, defaultTarget, onAdd }: { speech: SpeechEntry; defaultTarget: string; onAdd: (label: string, target: string) => void }) {
  const [text, setText] = useState('')
  return (
    <form className="rp-quick-add" onSubmit={e => {
      e.preventDefault()
      if (!text.trim()) return
      onAdd(text.trim(), defaultTarget)
      setText('')
    }}>
      <span className="rp-dim">+</span>
      <input value={text} onChange={e => setText(e.target.value)}
        placeholder={defaultTarget ? `answer the selected argument in ${speech.speech}… (Enter)` : `add an argument to ${speech.speech}… (Enter)`}
        aria-label={`Add an argument to ${speech.speech}`} />
    </form>
  )
}

function Unanswered({ sources, caseSide, answered, onSelect }: {
  sources: { id: string; label: string; side: string; rows: { node: HierarchicalNode; depth: number }[] }[]
  caseSide: string
  answered: Set<string>
  onSelect: (id: string) => void
}) {
  const open = (side: string) => sources.filter(s => s.side === side).flatMap(s => s.rows.map(r => r.node)).filter(n => !answered.has(n.id) && n.label.trim())
  const mine = open(caseSide)
  const theirs = open(caseSide === 'aff' ? 'neg' : 'aff')
  const list = (nodes: HierarchicalNode[]) => (
    <ul className="rp-list">
      {nodes.slice(0, 12).map(n => <li key={n.id}><button type="button" className="rp-ref" onClick={() => onSelect(n.id)}>{n.label}</button></li>)}
      {nodes.length > 12 && <li className="rp-dim">…and {nodes.length - 12} more</li>}
    </ul>
  )
  return (
    <div className="rp-unanswered">
      <details open={theirs.length > 0}>
        <summary><span>theirs you haven't answered</span><span className={theirs.length ? 'rp-warn' : 'rp-dim'}>{theirs.length}</span></summary>
        {theirs.length ? list(theirs) : <p className="rp-dim">none</p>}
      </details>
      <details>
        <summary><span>yours they dropped</span><span className={mine.length ? 'rp-in' : 'rp-dim'}>{mine.length}</span></summary>
        {mine.length ? list(mine) : <p className="rp-dim">none</p>}
      </details>
    </div>
  )
}

export default RoundPanel
