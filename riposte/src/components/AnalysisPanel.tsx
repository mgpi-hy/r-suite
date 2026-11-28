import { useMemo, useState } from 'react'
import type { EngineResult, HierarchicalNode, SpeechEntry } from '../engine/types'
import type { Summary } from '../engine/summary'
import { labelOf } from '../engine/summary'
import { flattenTree } from '../engine/tree'
import { generateGapAnalysis } from '../engine/schemes'
import { hasModelConfig, suggestGaps, inferRelations } from '../engine/llm'

interface AnalysisPanelProps {
  result: EngineResult | null
  summary: Summary
  nodes: HierarchicalNode[]
  speeches: SpeechEntry[]
  onSelect: (id: string) => void
  onCut: (id: string) => void
  onAcceptAttack: (sourceId: string, targetId: string, attackType: string) => void
}

function Section({ title, count, open, children }: { title: string; count: number; open?: boolean; children: React.ReactNode }) {
  return (
    <details className="rp-section" open={open}>
      <summary><span>{title}</span><span className={count ? '' : 'rp-dim'}>{count}</span></summary>
      <div className="rp-section-body">{count === 0 ? <p className="rp-dim">none</p> : children}</div>
    </details>
  )
}

export function AnalysisPanel({ result, summary, nodes, speeches, onSelect, onCut, onAcceptAttack }: AnalysisPanelProps) {
  const own = useMemo(() => new Set(flattenTree(nodes).map(r => r.node.id)), [nodes])
  const gapResults = useMemo(() => flattenTree(nodes)
    .filter(r => r.node.metadata.scheme)
    .map(r => ({ node: r.node, gaps: generateGapAnalysis(nodes, r.node.metadata.scheme, r.node.id) }))
    .filter(r => r.gaps.length > 0), [nodes])

  if (!result) return <p className="rp-pad rp-dim">Analysing…</p>

  const ref = (id: string) => (
    <button type="button" className="rp-ref" onClick={() => onSelect(id)}>{labelOf(nodes, speeches, id)}</button>
  )
  const vulns = result.vulnerabilities.filter(v => own.has(v.node_id)).sort((a, b) => b.impact_score - a.impact_score)
  const chokepoints = result.chokepoints.filter(c => own.has(c.node_id)).sort((a, b) => b.criticality - a.criticality)
  const totalGaps = gapResults.reduce((n, r) => n + r.gaps.filter(g => g.status === 'gap').length, 0)

  return (
    <div className="rp-analysis">
      {summary.keystone && (
        <div className="rp-card">
          <div className="rp-key">KEYSTONE</div>
          <div>{ref(summary.keystone.node_id)}</div>
          <p className="rp-dim">If it falls, these fall with it: {summary.keystone.falls.map((id, i) => <span key={id}>{i > 0 && ', '}{ref(id)}</span>)}.</p>
          <button type="button" className="rp-btn-inline" onClick={() => onCut(summary.keystone!.node_id)}>[try it in what-if]</button>
        </div>
      )}

      <Section title="single points of failure" count={chokepoints.length} open={chokepoints.length > 0}>
        <ul className="rp-list">
          {chokepoints.map(c => (
            <li key={`${c.node_id}-${c.sole_supporter_id}`}>
              {ref(c.node_id)} rests on {ref(c.sole_supporter_id)} alone
              <span className="rp-dim"> · criticality {c.criticality.toFixed(2)}</span>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="most damaging to lose" count={vulns.length}>
        <ol className="rp-list">
          {vulns.map(v => (
            <li key={v.node_id}>
              {ref(v.node_id)} <span className="rp-dim">· score {v.impact_score.toFixed(1)}, takes {v.impact_count}</span>{' '}
              <button type="button" className="rp-btn-inline" onClick={() => onCut(v.node_id)}>[cut]</button>
            </li>
          ))}
        </ol>
      </Section>

      <Section title="weak links" count={result.weak_links.length}>
        <ul className="rp-list">
          {result.weak_links.map(w => (
            <li key={`${w.source_id}-${w.target_id}`}>
              {ref(w.source_id)} → {ref(w.target_id)}
              <span className="rp-dim"> · {w.effective_strength.toFixed(2)}, low {w.weak_dimension.toLowerCase()}</span>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="unbroken chains" count={result.linear_chains.length}>
        <ul className="rp-list">
          {result.linear_chains.map(c => (
            <li key={c.path.join('>')}>
              {c.path.map((id, i) => <span key={id}>{i > 0 && ' → '}{ref(id)}</span>)}
            </li>
          ))}
        </ul>
      </Section>

      <Section title="dead weight" count={result.dead_nodes.length}>
        <ul className="rp-list">{result.dead_nodes.map(id => <li key={id}>{ref(id)}</li>)}</ul>
      </Section>

      <Section title="paradigm warnings" count={result.paradigm_warnings.length} open={result.paradigm_warnings.length > 0}>
        <ul className="rp-list">
          {result.paradigm_warnings.map((w, i) => <li key={i}><span className="rp-warn">{w.warning_type}</span> {w.description}</li>)}
        </ul>
      </Section>

      {result.constraint_violations.length > 0 && (
        <Section title="unmet requirements" count={result.constraint_violations.length} open>
          <ul className="rp-list">
            {result.constraint_violations.map((v, i) => (
              <li key={i}>{ref(v.parent_id)}: <span className="rp-out">{v.description}</span></li>
            ))}
          </ul>
        </Section>
      )}

      {gapResults.length > 0 && (
        <Section title="scheme gaps" count={totalGaps} open={totalGaps > 0}>
          {gapResults.map(({ node, gaps }) => (
            <div key={node.id} className="rp-gap">
              <div>{ref(node.id)} <span className="rp-dim">({node.metadata.scheme})</span></div>
              <ul className="rp-list">
                {gaps.map(g => (
                  <li key={g.questionId}>
                    <span className={g.status === 'gap' ? 'rp-warn' : 'rp-in'}>{g.status === 'gap' ? 'GAP' : 'ok'}</span> {g.question}
                    {g.status === 'addressed' && g.addressedBy && <span className="rp-dim"> · by {ref(g.addressedBy)}</span>}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </Section>
      )}

      {hasModelConfig() && <AiSection nodes={nodes} speeches={speeches} onSelect={onSelect} onAccept={onAcceptAttack} />}
    </div>
  )
}

function AiSection({ nodes, speeches, onSelect, onAccept }: {
  nodes: HierarchicalNode[]
  speeches: SpeechEntry[]
  onSelect: (id: string) => void
  onAccept: (s: string, t: string, type: string) => void
}) {
  const [gaps, setGaps] = useState<string[]>([])
  const [suggestions, setSuggestions] = useState<{ sourceId: string; targetId: string; attackType: string }[]>([])
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const all = [...nodes, ...speeches.flatMap(s => s.nodes)]
  const known = new Set(flattenTree(all).map(r => r.node.id))

  async function run(kind: 'gaps' | 'attacks') {
    setBusy(kind)
    setError(null)
    try {
      if (kind === 'gaps') setGaps(await suggestGaps(nodes, ''))
      else setSuggestions((await inferRelations(all)).filter(s => known.has(s.sourceId) && known.has(s.targetId) && s.sourceId !== s.targetId))
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
    setBusy(null)
  }

  return (
    <Section title="ai suggestions" count={gaps.length + suggestions.length} open>
      <p className="rp-hint">Guesses from a language model. Nothing changes until you accept it; for checked contradictions use the logic panel.</p>
      <div className="rp-row-buttons">
        <button type="button" className="rp-btn" disabled={!!busy} onClick={() => void run('gaps')}>{busy === 'gaps' ? 'thinking…' : 'find gaps'}</button>
        <button type="button" className="rp-btn" disabled={!!busy} onClick={() => void run('attacks')}>{busy === 'attacks' ? 'thinking…' : 'suggest attacks'}</button>
      </div>
      {error && <p className="rp-out">{error}</p>}
      {gaps.length > 0 && <ul className="rp-list">{gaps.map((g, i) => <li key={i}>{g}</li>)}</ul>}
      {suggestions.length > 0 && (
        <ul className="rp-list">
          {suggestions.map(s => (
            <li key={`${s.sourceId}-${s.targetId}`}>
              <button type="button" className="rp-ref" onClick={() => onSelect(s.sourceId)}>{labelOf(nodes, speeches, s.sourceId)}</button>
              <span className="rp-out"> {s.attackType} </span>
              <button type="button" className="rp-ref" onClick={() => onSelect(s.targetId)}>{labelOf(nodes, speeches, s.targetId)}</button>{' '}
              <button type="button" className="rp-btn-inline" onClick={() => { onAccept(s.sourceId, s.targetId, s.attackType); setSuggestions(p => p.filter(x => x !== s)) }}>[accept]</button>
              <button type="button" className="rp-btn-inline" onClick={() => setSuggestions(p => p.filter(x => x !== s))}>[reject]</button>
            </li>
          ))}
        </ul>
      )}
    </Section>
  )
}

export default AnalysisPanel
