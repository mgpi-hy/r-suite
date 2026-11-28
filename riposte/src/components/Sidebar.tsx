import { useState } from 'react'
import type { CaseMetadata } from '../engine/types'
import { getAllDomains, getDomain } from '../engine/domains'
import { importOutline } from '../engine/importOutline'
import type { HierarchicalNode } from '../engine/types'

interface SidebarProps {
  cases: CaseMetadata[]
  currentCaseId: string | null
  defaultDomain: string
  onSelectCase: (id: string) => void
  onNewCase: (title: string, side: string, domain: string, nodes?: HierarchicalNode[]) => void
  onDeleteCase: (id: string) => void
  onDuplicateCase: (id: string, flip: boolean) => void
}

function ago(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime()
  if (!Number.isFinite(diff)) return ''
  if (diff < 60_000) return 'just now'
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h ago`
  return new Date(iso).toLocaleDateString()
}

export function Sidebar({ cases, currentCaseId, defaultDomain, onSelectCase, onNewCase, onDeleteCase, onDuplicateCase }: SidebarProps) {
  const [creating, setCreating] = useState(false)
  const [title, setTitle] = useState('')
  const [side, setSide] = useState('aff')
  const [domain, setDomain] = useState(defaultDomain)
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)
  const [pasted, setPasted] = useState<{ text: string; html: string }>({ text: '', html: '' })

  const create = () => {
    if (!title.trim()) return
    const nodes = pasted.text.trim() ? importOutline(pasted, domain) : undefined
    onNewCase(title.trim(), side, domain, nodes?.length ? nodes : undefined)
    setTitle('')
    setPasted({ text: '', html: '' })
    setCreating(false)
  }

  return (
    <div className="rp-sidebar-inner">
      <div className="rp-section-head">
        <span>cases</span>
        <button type="button" className="rp-btn-inline" onClick={() => { setCreating(c => !c); setDomain(defaultDomain) }}>
          {creating ? '[cancel]' : '[+ new]'}
        </button>
      </div>

      {creating && (
        <form className="rp-form" onSubmit={e => { e.preventDefault(); create() }}>
          <input value={title} onChange={e => setTitle(e.target.value)} placeholder="Case title" aria-label="Case title" autoFocus />
          <select value={domain} onChange={e => setDomain(e.target.value)} aria-label="Format">
            {getAllDomains().map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
          <div className="rp-seg">
            {(['aff', 'neg'] as const).map(s => (
              <button key={s} type="button" aria-pressed={side === s} onClick={() => setSide(s)}>{s}</button>
            ))}
          </div>
          <textarea rows={3} aria-label="Paste an existing case (optional)" placeholder="optional: paste the case from a doc"
            value={pasted.text}
            onChange={e => setPasted({ text: e.target.value, html: '' })}
            onPaste={e => {
              e.preventDefault()
              const html = e.clipboardData.getData('text/html')
              const text = e.clipboardData.getData('text/plain') || new DOMParser().parseFromString(html, 'text/html').body.innerText || ''
              setPasted({ text, html })
            }} />
          <button type="submit" className="rp-btn" disabled={!title.trim()}>create</button>
        </form>
      )}

      <ul className="rp-case-list">
        {cases.map((c, i) => (
          <li key={c.id} className={c.id === currentCaseId ? 'is-current' : ''}>
            <button type="button" className="rp-case" onClick={() => onSelectCase(c.id)} aria-current={c.id === currentCaseId}>
              <span className="rp-case-title"><span className="rp-dim">{String(i + 1).padStart(2)} </span>{c.title}</span>
              <span className="rp-dim">{getDomain(c.domain).name} · {c.side} · {ago(c.updatedAt)}</span>
            </button>
            {confirmDelete === c.id ? (
              <span className="rp-confirm">
                delete?{' '}
                <button type="button" className="rp-out" onClick={() => { onDeleteCase(c.id); setConfirmDelete(null) }}>[yes]</button>
                <button type="button" onClick={() => setConfirmDelete(null)}>[no]</button>
              </span>
            ) : (
              <span className="rp-del">
                <button type="button" title="Copy this case" aria-label={`Copy ${c.title}`} onClick={() => onDuplicateCase(c.id, false)}>[cp]</button>
                <button type="button" title={`Copy as ${c.side === 'aff' ? 'neg' : 'aff'}`} aria-label={`Copy ${c.title} as the other side`} onClick={() => onDuplicateCase(c.id, true)}>[flip]</button>
                <button type="button" aria-label={`Delete ${c.title}`} onClick={() => setConfirmDelete(c.id)}>[del]</button>
              </span>
            )}
          </li>
        ))}
      </ul>
      {cases.length === 0 && !creating && <p className="rp-dim rp-pad">No cases yet.</p>}
    </div>
  )
}

export default Sidebar
