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

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many)

/**
 * One line that says what the case rests on, in a debater's words; in
 * What-If, what fell. Then the tally.
 */
export function VerdictBar({
  nodes, speeches, summary, whatIf, error, paradigmRejected, computationMs, throughLabel,
  onSelect, onCutKeystone, onExitWhatIf, onRestoreAll,
}: VerdictBarProps) {
  const { keystone, counts } = summary
  const ref = (id: string) => (
    <button key={id} type="button" className="rp-ref" onClick={() => onSelect(id)}>{labelOf(nodes, speeches, id)}</button>
  )
  const list = (ids: string[]) => ids.map((id, i) => <span key={id}>{i > 0 && (i === ids.length - 1 ? ' and ' : ', ')}{ref(id)}</span>)

  let line: React.ReactNode
  if (error) {
    line = <span className="rp-out">engine error: {error}</span>
  } else if (whatIf) {
    line = (
      <>
        <span className="rp-tag rp-warn">what-if</span>{' '}
        {summary.removedCount === 0
          ? <>cut an argument (<kbd>Alt+R</kbd> or <span className="rp-dim">[cut]</span>) to see what falls with it.</>
          : <>
              {summary.removedCount} {plural(summary.removedCount, 'argument', 'arguments')} cut;{' '}
              {summary.fallen.length > 0
                ? <>{summary.fallen.length} more {plural(summary.fallen.length, 'falls', 'fall')} with {plural(summary.removedCount, 'it', 'them')}: {list(summary.fallen.slice(0, 3))}{summary.fallen.length > 3 && '…'}</>
                : 'nothing above falls: every line it touched has other support.'}
              {' '}<button type="button" className="rp-btn-inline" onClick={onRestoreAll}>[restore all]</button>
            </>}
        {' '}<button type="button" className="rp-btn-inline" onClick={onExitWhatIf}>[exit]</button>
      </>
    )
  } else if (keystone) {
    const top = keystone.falls.slice(-1)
    const between = keystone.falls.length - 1
    line = (
      <>
        <span className="rp-tag rp-key">keystone</span>{' '}
        {ref(keystone.node_id)}: if it falls, {list(top)} falls with it
        {between > 0 && <span className="rp-dim"> (and {between} {plural(between, 'line', 'lines')} between)</span>}.
        {' '}<button type="button" className="rp-btn-inline" onClick={() => onCutKeystone(keystone.node_id)}>[try it]</button>
      </>
    )
  } else if (counts.total > 1) {
    line = <span className="rp-dim">No single argument holds a line up: everything with support has more than one.</span>
  } else {
    line = <span className="rp-dim">Add arguments to see what the case rests on.</span>
  }

  const tally: [number, string, string][] = [
    [counts.answered, 'answered', 'rp-out'],
    [counts.contested, 'contested', 'rp-warn'],
    [counts.fallen, 'fallen', 'rp-out'],
    [counts.cut, 'cut', 'rp-dim'],
    [counts.weak, counts.weak === 1 ? 'weak link' : 'weak links', 'rp-warn'],
  ]

  return (
    <div className="rp-verdict" role="status" aria-live="polite">
      <div>{line}</div>
      <div className="rp-counts">
        <span>{counts.total} {plural(counts.total, 'argument', 'arguments')}</span>
        <span className="rp-in">{counts.standing} standing</span>
        {tally.filter(([n]) => n > 0).map(([n, label, cls]) => <span key={label} className={cls}>{n} {label}</span>)}
        {throughLabel && <span className="rp-warn">round shown through {throughLabel}</span>}
        {paradigmRejected && <span className="rp-out">paradigm rejected; using tabula rasa</span>}
        {computationMs !== null && <span className="rp-faint">{computationMs < 10 ? computationMs.toFixed(1) : Math.round(computationMs)}ms</span>}
      </div>
    </div>
  )
}
