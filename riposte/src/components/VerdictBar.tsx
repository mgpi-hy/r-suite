import type { HierarchicalNode, SpeechEntry } from '../engine/types'
import type { Summary } from '../engine/summary'
import { labelOf } from '../engine/summary'

interface VerdictBarProps {
  nodes: HierarchicalNode[]
  speeches: SpeechEntry[]
  summary: Summary
  whatIf: boolean
  error: string | null
  paradigmRejected: boolean
  computationMs: number | null
  throughLabel: string | null
  onSelect: (id: string) => void
  onCutKeystone: (id: string) => void
  onExitWhatIf: () => void
  onRestoreAll: () => void
}

function NodeRef({ id, nodes, speeches, onSelect }: { id: string; nodes: HierarchicalNode[]; speeches: SpeechEntry[]; onSelect: (id: string) => void }) {
  return (
    <button type="button" className="rp-ref" onClick={() => onSelect(id)}>
      {labelOf(nodes, speeches, id)}
    </button>
  )
}

/**
 * The one line that says what the engine found, in words: which argument
 * the case rests on, and in What-If mode, what fell.
 */
export function VerdictBar({
  nodes, speeches, summary, whatIf, error, paradigmRejected, computationMs, throughLabel,
  onSelect, onCutKeystone, onExitWhatIf, onRestoreAll,
}: VerdictBarProps) {
  const { keystone, counts } = summary
  const ref = (id: string) => <NodeRef id={id} nodes={nodes} speeches={speeches} onSelect={onSelect} />
  const affected = keystone?.affected_nodes ?? []

  return (
    <div className="rp-verdict" role="status" aria-live="polite">
      {error ? (
        <div className="rp-out">engine error: {error}</div>
      ) : whatIf ? (
        <div>
          <span className="rp-tag rp-warn">what-if</span>{' '}
          {summary.removedCount === 0
            ? <>Cut an argument (<kbd>Alt+R</kbd> or <span className="rp-dim">[cut]</span>) to see what falls with it.</>
            : <>
                {summary.removedCount} argument{summary.removedCount === 1 ? '' : 's'} cut
                {summary.fallen.length > 0
                  ? <>; {summary.fallen.length} more fell: {summary.fallen.slice(0, 4).map((id, i) => <span key={id}>{i > 0 && ', '}{ref(id)}</span>)}{summary.fallen.length > 4 && '…'}</>
                  : '; nothing else changed status.'}
                {' '}<button type="button" className="rp-btn-inline" onClick={onRestoreAll}>[restore all]</button>
              </>}
          {' '}<button type="button" className="rp-btn-inline" onClick={onExitWhatIf}>[exit]</button>
        </div>
      ) : keystone ? (
        <div>
          <span className="rp-tag rp-key">keystone</span>{' '}
          {ref(keystone.node_id)}
          {affected.length > 0
            ? <>: lose it and {affected.length} argument{affected.length === 1 ? '' : 's'} go with it{' '}
                <span className="rp-dim">({affected.slice(0, 3).map(id => labelOf(nodes, speeches, id)).join(', ')}{affected.length > 3 ? '…' : ''})</span></>
            : <span className="rp-dim">: {keystone.description}</span>}
          {' '}<button type="button" className="rp-btn-inline" onClick={() => onCutKeystone(keystone.node_id)}>[cut it]</button>
        </div>
      ) : null}
      {!error && !whatIf && summary.chokepoint && (
        <div>
          <span className="rp-tag rp-warn">rests on one</span>{' '}
          {ref(summary.chokepoint.node_id)} depends entirely on {ref(summary.chokepoint.sole_supporter_id)}
        </div>
      )}
      {!error && !whatIf && !keystone && (counts.total > 0 ? (
        <div className="rp-dim">No single argument holds the case up. Nothing is a keystone.</div>
      ) : (
        <div className="rp-dim">Add arguments to see what the case rests on.</div>
      ))}
      <div className="rp-counts">
        <span>{counts.total} args</span>
        <span className="rp-in">{counts.in} in</span>
        <span className={counts.out ? 'rp-out' : 'rp-dim'}>{counts.out} out</span>
        {counts.undecided > 0 && <span>{counts.undecided} undecided</span>}
        <span className={counts.weak ? 'rp-warn' : 'rp-dim'}>{counts.weak} weak</span>
        <span className="rp-dim">{counts.dead} dead</span>
        {throughLabel && <span className="rp-warn">through {throughLabel}</span>}
        {paradigmRejected && <span className="rp-out">paradigm rejected; using tabula rasa</span>}
        {computationMs !== null && <span className="rp-dim">{computationMs < 10 ? computationMs.toFixed(1) : Math.round(computationMs)}ms</span>}
      </div>
    </div>
  )
}
