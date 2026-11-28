import { useState } from 'react'
import type { HierarchicalNode, ImpactWeights, SpeechEntry } from '../engine/types'
import { ATTACK_TYPES } from '../engine/types'
import type { NodeFlags } from '../engine/summary'
import { STANDING_CLASS, STANDING_HELP } from '../engine/summary'
import { getDomain } from '../engine/domains'
import { domainTypeOf } from '../engine/nodeTypes'
import { getAllSchemes } from '../engine/schemes'
import { flattenTree } from '../engine/tree'

interface NodeDetailProps {
  node: HierarchicalNode | null
  caseNodes: HierarchicalNode[]
  speeches: SpeechEntry[]
  domain: string
  flags: NodeFlags | null
  onUpdate: (update: Partial<HierarchicalNode>, coalesceKey?: string) => void
  onSetType: (domainTypeId: string | null) => void
  onDelete: () => void
  onSelect: (id: string) => void
}

const DIMS = ['magnitude', 'probability', 'timeframe', 'reversibility'] as const

export function NodeDetail({ node, caseNodes, speeches, domain, flags, onUpdate, onSetType, onDelete, onSelect }: NodeDetailProps) {
  const [confirming, setConfirming] = useState<string | null>(null)
  if (!node) {
    return (
      <div className="rp-detail">
        <div className="rp-section-head"><span>quick start</span></div>
        <ol className="rp-list">
          <li>Each line of the outline is one argument. A line nested under another supports it.</li>
          <li><kbd>Enter</kbd> adds a line, <kbd>Shift+Enter</kbd> a supporting line, <kbd>Tab</kbd> nests, <kbd>/</kbd> at the start picks a type (<kbd>/claim</kbd>, <kbd>/warrant</kbd>, <kbd>/card</kbd>…). Or paste a case from a doc.</li>
          <li>The verdict line names the keystone: the argument whose loss takes the most of your case down with it.</li>
          <li><kbd>what-if</kbd> lets you cut arguments and watch what falls with them.</li>
          <li>In <kbd>flow</kbd> (Ctrl+2), add each speech and type answers beside what they answer. Answered lines show <kbd>x</kbd>; lines with nothing left under them fall.</li>
          <li><kbd>logic</kbd> checks whether your own arguments contradict each other.</li>
        </ol>
        <p className="rp-hint">Select an argument to edit its text, type, card, source and links. <kbd>?</kbd> lists every key; <kbd>:</kbd> opens the command line.</p>
      </div>
    )
  }

  const types = getDomain(domain).nodeTypes
  const current = domainTypeOf(node, domain)
  const schemes = getAllSchemes()
  const scheme = schemes.find(s => s.id === node.metadata.scheme)
  const strength = node.relation_confidence * node.relation_authority
  const setMeta = (patch: Record<string, string | undefined>) => {
    const metadata = { ...node.metadata }
    for (const [k, v] of Object.entries(patch)) {
      if (v === undefined || v === '') delete metadata[k]
      else metadata[k] = v
    }
    onUpdate({ metadata })
  }
  const setWeight = (dim: typeof DIMS[number], value: number | null) => {
    const base: ImpactWeights = node.impact_weights ?? { magnitude: null, probability: null, timeframe: null, reversibility: null }
    onUpdate({ impact_weights: { ...base, [dim]: value } })
  }
  const targets = [
    { group: 'Case', rows: flattenTree(caseNodes) },
    ...speeches.map(s => ({ group: `${s.speech} (${s.side})`, rows: flattenTree(s.nodes) })),
  ]
  const isOwnCase = flattenTree(caseNodes).some(r => r.node.id === node.id)

  return (
    <div className="rp-detail">
      <div className="rp-detail-status">
        <span className={flags?.state ? STANDING_CLASS[flags.state] : 'rp-dim'}>{flags?.state ? STANDING_HELP[flags.state] : 'not analysed yet'}</span>
        {flags?.keystone && <span className="rp-key">keystone</span>}
        {flags?.weak && <span className="rp-warn">weak link</span>}
        {!isOwnCase && <span className="rp-dim">speech argument</span>}
      </div>

      <label className="rp-field">
        <span>tag / text</span>
        <input value={node.label} onChange={e => onUpdate({ label: e.target.value }, `label:${node.id}`)} placeholder="The argument, in a line" />
      </label>

      <label className="rp-field">
        <span>type</span>
        <select value={current?.id ?? ''} onChange={e => onSetType(e.target.value || null)}>
          <option value="">(untyped)</option>
          {types.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
        </select>
      </label>
      {current?.description && <p className="rp-hint">{current.description}</p>}

      <label className="rp-field">
        <span>card text / body</span>
        <textarea rows={4} value={node.body ?? ''} onChange={e => onUpdate({ body: e.target.value || null }, `body:${node.id}`)} placeholder="Card text, reasoning, quotation…" />
      </label>

      <label className="rp-field">
        <span>cite / source</span>
        <input value={node.source ?? ''} onChange={e => onUpdate({ source: e.target.value || null }, `source:${node.id}`)} placeholder="Author year, citation" />
      </label>

      <fieldset className="rp-fieldset">
        <legend>how well it supports the line above</legend>
        <label className="rp-range">
          <span>reasoning {node.relation_confidence.toFixed(1)}</span>
          <input type="range" min={0} max={1} step={0.1} value={node.relation_confidence}
            onChange={e => onUpdate({ relation_confidence: Number(e.target.value) }, `conf:${node.id}`)} />
        </label>
        <label className="rp-range">
          <span>source quality {node.relation_authority.toFixed(1)}</span>
          <input type="range" min={0} max={1} step={0.1} value={node.relation_authority}
            onChange={e => onUpdate({ relation_authority: Number(e.target.value) }, `auth:${node.id}`)} />
        </label>
        <div className="rp-meter" title="strength = reasoning × source quality; under the paradigm's threshold it shows as a weak link">
          <span>strength {strength.toFixed(2)}</span>
          <span className="rp-bar"><span style={{ width: `${strength * 100}%`, background: strength >= 0.7 ? 'var(--color-cyan)' : strength >= 0.4 ? 'var(--color-amber)' : 'var(--color-blood)' }} /></span>
        </div>
      </fieldset>

      {current?.role === 'Ultimate' && (
        <fieldset className="rp-fieldset">
          <legend>impact weighing (1–5)</legend>
          {DIMS.map(dim => {
            const val = node.impact_weights?.[dim] ?? null
            return (
              <div key={dim} className="rp-range">
                <span>{dim} {val ?? '·'}</span>
                <input type="range" min={1} max={5} step={1} value={val ?? 3} onChange={e => setWeight(dim, Number(e.target.value))} />
                <button type="button" className="rp-btn-inline" onClick={() => setWeight(dim, null)} disabled={val === null}>[clear]</button>
              </div>
            )
          })}
        </fieldset>
      )}

      <fieldset className="rp-fieldset">
        <legend>answers / attacks</legend>
        <select value={node.metadata.attacks ?? ''} onChange={e => setMeta({ attacks: e.target.value, attack_type: e.target.value ? node.metadata.attack_type ?? 'Rebuttal' : undefined, attack_origin: undefined })}>
          <option value="">(attacks nothing)</option>
          {targets.map(g => (
            <optgroup key={g.group} label={g.group}>
              {g.rows.filter(r => r.node.id !== node.id).map(r => (
                <option key={r.node.id} value={r.node.id}>{'· '.repeat(r.depth)}{r.node.label || '(untitled)'}</option>
              ))}
            </optgroup>
          ))}
        </select>
        {node.metadata.attacks && (
          <>
            <div className="rp-seg">
              {ATTACK_TYPES.map(a => (
                <button key={a.id} type="button" aria-pressed={(node.metadata.attack_type ?? 'Rebuttal') === a.id} title={a.description}
                  onClick={() => setMeta({ attack_type: a.id })}>{a.label}</button>
              ))}
            </div>
            <p className="rp-hint">
              {ATTACK_TYPES.find(a => a.id === (node.metadata.attack_type ?? 'Rebuttal'))?.description}.{' '}
              <button type="button" className="rp-ref" onClick={() => onSelect(node.metadata.attacks)}>go to target</button>
              {node.metadata.attack_origin && <span className="rp-dim"> · {node.metadata.attack_origin}</span>}
            </p>
          </>
        )}
      </fieldset>

      <label className="rp-field">
        <span>argument pattern (optional)</span>
        <select value={node.metadata.scheme ?? ''} onChange={e => setMeta({ scheme: e.target.value })}>
          <option value="">(none)</option>
          {schemes.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </label>
      {scheme && (
        <div className="rp-hint">
          <p>{scheme.description}</p>
          <ul className="rp-list">
            {scheme.criticalQuestions.map(cq => <li key={cq.id}>{cq.question} <span className="rp-dim">({cq.attackType})</span></li>)}
          </ul>
        </div>
      )}

      {node.metadata.formula && (
        <fieldset className="rp-fieldset">
          <legend>logic (Z3 reads it as)</legend>
          <p>{node.metadata.formula_render || '(formula saved; open the logic panel to render it)'}</p>
          {node.metadata.formula_source !== undefined && node.metadata.formula_source !== node.label && (
            <p className="rp-warn">The text changed after this was formalized. Re-formalize it in the logic panel.</p>
          )}
          <button type="button" className="rp-btn-inline" onClick={() => setMeta({ formula: undefined, formula_render: undefined, formula_back: undefined, formula_source: undefined })}>[remove formula]</button>
        </fieldset>
      )}

      <div className="rp-danger">
        {confirming === node.id ? (
          <>
            Delete this{node.children.length ? ` and the ${node.children.length} argument${node.children.length === 1 ? '' : 's'} under it` : ''}?{' '}
            <button type="button" className="rp-out" onClick={() => { setConfirming(null); onDelete() }}>[delete]</button>{' '}
            <button type="button" onClick={() => setConfirming(null)}>[keep]</button>
          </>
        ) : (
          <button type="button" className="rp-btn-inline" onClick={() => setConfirming(node.id)}>[delete argument]</button>
        )}
      </div>
    </div>
  )
}

export default NodeDetail
