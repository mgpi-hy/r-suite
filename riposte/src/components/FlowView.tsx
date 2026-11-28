import type { HierarchicalNode, SpeechEntry } from '../engine/types'
import type { Summary } from '../engine/summary'
import { labelOf } from '../engine/summary'
import { flattenTree } from '../engine/tree'
import { typeColor, typeLabel } from '../engine/nodeTypes'

interface FlowViewProps {
  nodes: HierarchicalNode[]
  speeches: SpeechEntry[]
  domain: string
  summary: Summary
  selectedId: string | null
  isWhatIfActive: boolean
  removedNodeIds: Set<string>
  onSelect: (id: string) => void
  onToggleRemove: (id: string) => void
}

const GLYPH = { In: '+', Out: 'x', Undecided: '?' } as const

/**
 * A debate flow: one column per speech, the case first. Selecting an
 * argument lights up what it answers and what answers it.
 */
export function FlowView({ nodes, speeches, domain, summary, selectedId, isWhatIfActive, removedNodeIds, onSelect, onToggleRemove }: FlowViewProps) {
  const columns = [
    { id: 'case', title: 'case', rows: flattenTree(nodes) },
    ...speeches.map(s => ({ id: s.id, title: `${s.speech} · ${s.side}`, rows: flattenTree(s.nodes) })),
  ]
  const all = columns.flatMap(c => c.rows.map(r => r.node))
  const selected = all.find(n => n.id === selectedId)
  const related = new Set<string>()
  if (selected) {
    if (selected.metadata.attacks) related.add(selected.metadata.attacks)
    for (const n of all) if (n.metadata.attacks === selected.id) related.add(n.id)
  }

  return (
    <div className="rp-flow" style={{ gridTemplateColumns: `repeat(${columns.length}, minmax(220px, 1fr))` }}>
      {columns.map(col => (
        <section key={col.id} className="rp-flow-col" aria-label={col.title}>
          <h3>{col.title}</h3>
          {col.rows.length === 0 && <p className="rp-dim">(nothing yet)</p>}
          {col.rows.map(({ node, depth }) => {
            const f = summary.flags.get(node.id)
            const cls = [
              'rp-flow-card',
              selectedId === node.id ? 'is-selected' : '',
              related.has(node.id) ? 'is-related' : '',
              f?.removed ? 'is-removed' : '',
              f?.status === 'Out' ? 'is-out' : '',
              f?.keystone ? 'is-keystone' : '',
            ].filter(Boolean).join(' ')
            return (
              <div key={node.id} className={cls} style={{ marginLeft: `${Math.min(depth, 4) * 10}px` }} onClick={() => onSelect(node.id)}>
                <div className="rp-flow-meta">
                  <span className={f?.status === 'In' ? 'rp-in' : f?.status === 'Out' ? 'rp-out' : 'rp-dim'}>{f?.status ? GLYPH[f.status] : ' '}</span>
                  <span style={{ color: typeColor(node, domain) }}>{node.node_type ? typeLabel(node, domain) : node.metadata.attacks ? 'answer' : 'argument'}</span>
                  {f?.keystone && <span className="rp-key">keystone</span>}
                  {isWhatIfActive && (
                    <button type="button" className="rp-btn-inline" onClick={e => { e.stopPropagation(); onToggleRemove(node.id) }}>
                      {removedNodeIds.has(node.id) ? '[restore]' : '[cut]'}
                    </button>
                  )}
                </div>
                <div>{node.label || '(untitled)'}</div>
                {node.metadata.attacks && (
                  <div className="rp-out rp-small">{node.metadata.attack_type ?? 'Rebuttal'} → {labelOf(nodes, speeches, node.metadata.attacks)}</div>
                )}
                {node.source && <div className="rp-dim rp-small">{node.source}</div>}
              </div>
            )
          })}
        </section>
      ))}
    </div>
  )
}

export default FlowView
