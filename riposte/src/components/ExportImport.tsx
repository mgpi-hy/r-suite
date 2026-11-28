import { useRef, useState } from 'react'
import type { Case } from '../engine/types'
import { normalizeCase } from '../engine/normalize'
import { checkReceipt, NON_CLAIMS, type ReceiptCheck } from '../engine/receipt'
import { countNodes } from '../engine/tree'
import { getDomain } from '../engine/domains'
import { Modal } from './Modal'

type Format = 'md' | 'json' | 'docx' | 'receipt'

interface ExportImportProps {
  currentCase: Case | null
  isOpen: boolean
  onClose: () => void
  onExport: (format: Format) => Promise<unknown>
  onImport: (c: Case) => void
}

const FORMATS: { id: Format; label: string; note: string }[] = [
  { id: 'json', label: 'case .json', note: 'Everything, re-importable, with an analysis receipt embedded.' },
  { id: 'md', label: 'outline .md', note: 'The outline and the round as Markdown, with in/out marks.' },
  { id: 'docx', label: 'word .docx', note: 'Headings and indentation, for printing or sharing.' },
  { id: 'receipt', label: 'receipt .json', note: 'Just the receipt: case digest, engine digest, result digest.' },
]

export function ExportImport({ currentCase, isOpen, onClose, onExport, onImport }: ExportImportProps) {
  const [pending, setPending] = useState<{ c: Case; check: ReceiptCheck } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<Format | null>(null)
  const file = useRef<HTMLInputElement>(null)

  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    setError(null)
    setPending(null)
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    try {
      const raw = JSON.parse(await f.text())
      const c = normalizeCase(raw)
      if (!c) throw new Error('This file is not a Riposte case (it needs "meta" and "nodes").')
      setPending({ c, check: await checkReceipt(c, raw) })
    } catch (err) {
      setError(err instanceof SyntaxError ? 'That file is not valid JSON.' : err instanceof Error ? err.message : String(err))
    }
  }

  return (
    <Modal title="export / import" isOpen={isOpen} onClose={onClose}>
      <section className="rp-form">
        <h3>export {currentCase ? <span className="rp-dim">“{currentCase.meta.title}”</span> : null}</h3>
        {FORMATS.map(f => (
          <div key={f.id} className="rp-export-row">
            <button type="button" className="rp-btn" disabled={!currentCase || !!busy} onClick={async () => {
              setBusy(f.id)
              try { await onExport(f.id) } finally { setBusy(null) }
            }}>{busy === f.id ? 'working…' : f.label}</button>
            <span className="rp-hint">{f.note}</span>
          </div>
        ))}
        <details className="rp-section">
          <summary><span>about receipts</span><span /></summary>
          <p className="rp-hint">
            A receipt (after Zenith's receipt layer) binds SHA-256 digests of the case content, the exact engine binary and the engine's result.
            Re-import the file and Riposte tells you whether the case changed since the analysis.
          </p>
          <ul className="rp-list rp-dim">{NON_CLAIMS.map(n => <li key={n}>{n}</li>)}</ul>
        </details>
      </section>

      <section className="rp-form">
        <h3>import</h3>
        <input ref={file} type="file" accept=".json,application/json" onChange={e => void pick(e)} hidden />
        <button type="button" className="rp-btn" onClick={() => file.current?.click()}>choose a .json case…</button>
        {error && <p className="rp-out">{error}</p>}
        {pending && (
          <div className="rp-card">
            <p>“{pending.c.meta.title}” · {getDomain(pending.c.meta.domain).name} · {pending.c.meta.side} · {countNodes(pending.c.nodes)} arguments · {pending.c.speeches?.length ?? 0} speeches</p>
            {pending.check.status === 'match' && <p className="rp-in">Receipt matches: the case is unchanged since its analysis ({pending.check.receipt.issued_at}).</p>}
            {pending.check.status === 'changed' && <p className="rp-warn">Receipt does not match: the case was edited after the analysis it carries.</p>}
            {pending.check.status === 'none' && <p className="rp-dim">No receipt in this file.</p>}
            <div className="rp-row-buttons">
              <button type="button" className="rp-btn" onClick={() => { onImport(pending.c); setPending(null); onClose() }}>import</button>
              <button type="button" className="rp-btn" onClick={() => setPending(null)}>cancel</button>
            </div>
          </div>
        )}
      </section>
    </Modal>
  )
}

export default ExportImport
