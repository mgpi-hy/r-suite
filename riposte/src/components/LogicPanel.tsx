import { useEffect, useMemo, useRef, useState } from 'react'
import type { Case, HierarchicalNode } from '../engine/types'
import { findNode, mapNode } from '../engine/tree'
import { saveCase } from '../engine/store'
import { labelOf } from '../engine/summary'
import { hasModelConfig, completeText } from '../engine/llm'
import {
  allCaseNodes, buildIR, checkCase, emptyLogic, enableSolver, formalizationPrompt, irKey,
  parseFormalization, solverAvailable, type ParsedFormalization,
} from '../logic/wmt'

interface LogicPanelProps {
  currentCase: Case
  selectedNode: HierarchicalNode | null
  onSelect: (id: string) => void
  onCommit: (fn: (c: Case) => Case, coalesceKey?: string) => void
}

type Stage =
  | { kind: 'idle' }
  | { kind: 'prompt'; nodes: HierarchicalNode[]; prompt: string }
  | { kind: 'review'; nodes: HierarchicalNode[]; parsed: ParsedFormalization; accept: Set<string> }

function updateEverywhere(c: Case, id: string, fn: (n: HierarchicalNode) => HierarchicalNode): Case {
  if (findNode(c.nodes, id)) return { ...c, nodes: mapNode(c.nodes, id, fn) }
  return { ...c, speeches: (c.speeches ?? []).map(s => (findNode(s.nodes, id) ? { ...s, nodes: mapNode(s.nodes, id, fn) } : s)) }
}

export function LogicPanel({ currentCase, selectedNode, onSelect, onCommit }: LogicPanelProps) {
  const [stage, setStage] = useState<Stage>({ kind: 'idle' })
  const [reply, setReply] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const abort = useRef<AbortController | null>(null)
  useEffect(() => () => abort.current?.abort(), [])
  const caseId = currentCase.meta.id
  /** Commit only into the case this work started in. */
  const commitHere = (fn: (c: Case) => Case) => onCommit(c => (c.meta.id === caseId ? fn(c) : c))

  const logic = currentCase.logic ?? emptyLogic()
  const all = useMemo(() => allCaseNodes(currentCase).filter(n => n.label.trim()), [currentCase])
  const formalized = all.filter(n => n.metadata.formula)
  const unformalized = all.filter(n => !n.metadata.formula || n.metadata.formula_source !== n.label)
  const currentKey = useMemo(() => irKey(buildIR(currentCase)), [currentCase])
  const check = logic.check
  const stale = !!check && check.irKey !== currentKey
  const ref = (id: string) => (
    <button type="button" className="rp-ref" onClick={() => onSelect(id)}>{labelOf(currentCase.nodes, currentCase.speeches ?? [], id)}</button>
  )

  async function start(nodes: HierarchicalNode[]) {
    setError(null)
    setReply('')
    setBusy('prompt')
    try {
      setStage({ kind: 'prompt', nodes, prompt: await formalizationPrompt(currentCase, nodes) })
    } catch (e) {
      setError(`Could not load the logic checker: ${e instanceof Error ? e.message : String(e)}`)
    }
    setBusy(null)
  }

  async function read(text: string, nodes: HierarchicalNode[]) {
    setError(null)
    try {
      const parsed = await parseFormalization(currentCase, nodes, text)
      if (!parsed.claims.length) throw new Error('No claims in that reply matched the arguments that were sent.')
      setStage({ kind: 'review', nodes, parsed, accept: new Set(parsed.claims.map(c => c.nodeId)) })
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }

  async function askModel(prompt: string, nodes: HierarchicalNode[]) {
    setBusy('model')
    setError(null)
    try {
      const text = await completeText('You formalize claims for a logic checker. Reply with the JSON object only.', prompt)
      setReply(text)
      await read(text, nodes)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
    setBusy(null)
  }

  function save(parsed: ParsedFormalization, accept: Set<string>) {
    commitHere(c => {
      let next: Case = { ...c, logic: { ...(c.logic ?? emptyLogic()), vocab: parsed.vocab } }
      for (const claim of parsed.claims) {
        if (!accept.has(claim.nodeId)) continue
        next = updateEverywhere(next, claim.nodeId, n => ({
          ...n,
          metadata: {
            ...n.metadata,
            formula: JSON.stringify(claim.formula),
            formula_render: claim.render,
            formula_source: n.label,
            ...(claim.back ? { formula_back: claim.back } : {}),
          },
        }))
      }
      return next
    })
    setStage({ kind: 'idle' })
  }

  async function runCheck() {
    setBusy('check')
    setError(null)
    abort.current = new AbortController()
    try {
      const result = await checkCase(currentCase, abort.current.signal)
      if (!abort.current?.signal.aborted) commitHere(c => ({ ...c, logic: { ...(c.logic ?? emptyLogic()), check: result } }))
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
    abort.current = null
    setBusy(null)
  }

  return (
    <div className="rp-logic">
      <p className="rp-hint">
        Zenith's logic checker (world-model-trajectories, Z3). Formalize arguments, confirm how Z3 reads each one, then check which of them cannot all hold.
        Consistency, not truth.
      </p>

      <div className="rp-counts">
        <span>{formalized.length}/{all.length} formalized</span>
        <span className="rp-dim">{logic.vocab.sorts.length} sorts · {logic.vocab.preds.length} predicates · {logic.vocab.funcs.length} functions</span>
      </div>

      {stage.kind === 'idle' && (
        <div className="rp-row-buttons">
          <button type="button" className="rp-btn" disabled={!selectedNode?.label.trim() || !!busy} onClick={() => selectedNode && void start([selectedNode])}>
            formalize selected
          </button>
          <button type="button" className="rp-btn" disabled={!unformalized.length || !!busy} onClick={() => void start(unformalized.slice(0, 24))}>
            formalize {Math.min(unformalized.length, 24)} remaining
          </button>
        </div>
      )}

      {stage.kind === 'prompt' && (
        <div className="rp-card">
          <div className="rp-section-head"><span>1 · formalize {stage.nodes.length} argument{stage.nodes.length === 1 ? '' : 's'}</span>
            <button type="button" className="rp-btn-inline" onClick={() => setStage({ kind: 'idle' })}>[cancel]</button></div>
          <p className="rp-hint">Send this prompt to a model{hasModelConfig() ? ' (or ask your configured model directly)' : ''}, then paste its JSON reply below.</p>
          <div className="rp-row-buttons">
            <button type="button" className="rp-btn" onClick={() => void navigator.clipboard.writeText(stage.prompt)}>copy prompt</button>
            {hasModelConfig() && (
              <button type="button" className="rp-btn" disabled={!!busy} onClick={() => void askModel(stage.prompt, stage.nodes)}>
                {busy === 'model' ? 'asking the model…' : 'ask the model'}
              </button>
            )}
          </div>
          <details><summary><span>prompt</span><span className="rp-dim">{stage.prompt.length} chars</span></summary><pre className="rp-pre">{stage.prompt}</pre></details>
          <textarea rows={6} value={reply} onChange={e => setReply(e.target.value)} placeholder='{"sorts": [...], "preds": [...], "claims": [...]}' aria-label="Model reply" />
          <button type="button" className="rp-btn" disabled={!reply.trim()} onClick={() => void read(reply, stage.nodes)}>read reply</button>
        </div>
      )}

      {stage.kind === 'review' && (
        <div className="rp-card">
          <div className="rp-section-head"><span>2 · confirm how Z3 reads each one</span>
            <button type="button" className="rp-btn-inline" onClick={() => setStage({ kind: 'idle' })}>[cancel]</button></div>
          <p className="rp-hint">Untick any reading that does not say what the argument says. Only ticked ones are saved.</p>
          <ul className="rp-review">
            {stage.parsed.claims.map(claim => (
              <li key={claim.nodeId}>
                <label>
                  <input type="checkbox" checked={stage.accept.has(claim.nodeId)} onChange={e => {
                    const accept = new Set(stage.accept)
                    if (e.target.checked) accept.add(claim.nodeId)
                    else accept.delete(claim.nodeId)
                    setStage({ ...stage, accept })
                  }} />
                  <span>
                    <span className="rp-dim">“{claim.label}”</span><br />
                    <span className="rp-in">{claim.render || '(no rendering)'}</span>
                    {claim.back && <><br /><span className="rp-dim">model says: {claim.back}</span></>}
                  </span>
                </label>
              </li>
            ))}
          </ul>
          {stage.parsed.unmatched.length > 0 && <p className="rp-warn">Not matched to an argument, so ignored: {stage.parsed.unmatched.join('; ')}</p>}
          <button type="button" className="rp-btn" disabled={!stage.accept.size} onClick={() => save(stage.parsed, stage.accept)}>save {stage.accept.size} formula{stage.accept.size === 1 ? '' : 's'}</button>
        </div>
      )}

      <div className="rp-card">
        <div className="rp-section-head"><span>3 · check</span>
          {busy === 'check' && <button type="button" className="rp-btn-inline" onClick={() => abort.current?.abort()}>[stop]</button>}
        </div>
        {!solverAvailable() ? (
          <>
            <p className="rp-hint">Z3 runs threads in your browser, which needs cross-origin isolation. Turning it on reloads the page once; your case is saved first.</p>
            <button type="button" className="rp-btn" onClick={() => void saveCase(currentCase).then(enableSolver)}>enable the solver</button>
          </>
        ) : (
          <>
            <button type="button" className="rp-btn" disabled={!formalized.length || !!busy} onClick={() => void runCheck()}>
              {busy === 'check' ? 'checking… (first run downloads Z3, 34 MB)' : `check ${formalized.length} formula${formalized.length === 1 ? '' : 's'}`}
            </button>
          </>
        )}

        {check && (
          <div className={stale ? 'is-stale' : ''}>
            {stale && <p className="rp-warn">Formulas changed since this check; its conflicts are not being used. Check again.</p>}
            {check.status === 'consistent' && <p className="rp-in">Consistent: all {formalized.length} formalized arguments can hold together.</p>}
            {check.status === 'unknown' && <p className="rp-warn">No verdict: {check.message}</p>}
            {check.status === 'inconsistent' && (
              <>
                <p className="rp-out">{check.conflicts.length} minimal conflict{check.conflicts.length === 1 ? '' : 's'}: each set cannot all hold, and dropping any one member resolves it.</p>
                <ol className="rp-list">
                  {check.conflicts.map((c, i) => <li key={i}>{c.map((id, j) => <span key={id}>{j > 0 && <span className="rp-dim"> ⟂ </span>}{ref(id)}</span>)}</li>)}
                </ol>
                {check.repair && check.repair.length > 0 && (
                  <p>Cheapest repair: give up {check.repair.map((id, i) => <span key={id}>{i > 0 && ', '}{ref(id)}</span>)} <span className="rp-dim">· weakest links to give up · {check.positions} coherent position{check.positions === 1 ? '' : 's'} in all</span></p>
                )}
                <label className="rp-check">
                  <input type="checkbox" checked={logic.useAsAttacks} onChange={e => onCommit(c => ({ ...c, logic: { ...(c.logic ?? emptyLogic()), useAsAttacks: e.target.checked } }))} />
                  treat conflicts as attacks in the analysis (members attack each other, so they go undecided)
                </label>
              </>
            )}
            <p className="rp-dim">checked {new Date(check.checkedAt).toLocaleString()}</p>
          </div>
        )}
      </div>

      {error && <p className="rp-out">{error}</p>}

      {(logic.vocab.preds.length > 0 || logic.vocab.funcs.length > 0) && (
        <details className="rp-section">
          <summary><span>vocabulary</span><span className="rp-dim">{logic.vocab.preds.length + logic.vocab.funcs.length}</span></summary>
          <ul className="rp-list">
            {logic.vocab.sorts.map(s => <li key={`s-${s}`}><span className="rp-dim">sort</span> {s}</li>)}
            {logic.vocab.preds.map(p => <li key={`p-${p.name}`}>{p.name}({p.args.join(', ')}) <span className="rp-dim">{p.gloss}</span></li>)}
            {logic.vocab.funcs.map(f => <li key={`f-${f.name}`}>{f.name}({f.args.join(', ')}) : {f.ret} <span className="rp-dim">{f.gloss}</span></li>)}
          </ul>
        </details>
      )}

      <details className="rp-section">
        <summary><span>what this does not claim</span><span /></summary>
        <ul className="rp-list rp-dim">
          <li>A conflict means the formulas cannot all be true together. It does not say which argument is wrong.</li>
          <li>Z3 checks the formulas, not whether a formula says what the sentence says. That is what the confirmation step is for.</li>
          <li>“Unknown” is reported as unknown, never as consistent.</li>
          <li>Formalization sends argument text to the model you choose. The check itself runs in this tab.</li>
        </ul>
      </details>
    </div>
  )
}

export default LogicPanel
