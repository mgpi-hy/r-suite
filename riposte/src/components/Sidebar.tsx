import { useState } from 'react'
import type { CaseMetadata, ParadigmPreset } from '../engine/types'
import { getAllDomains } from '../engine/domains'

interface SidebarProps {
  cases: CaseMetadata[]
  currentCaseId: string | null
  currentDomain: string
  paradigm: string
  paradigms: ParadigmPreset[]
  onSelectCase: (id: string) => void
  onNewCase: (title: string, side: string, domain?: string) => void
  onDeleteCase: (id: string) => void
  onSetParadigm: (id: string) => void
  onChangeDomain: (domain: string) => void
  onOpenParadigmEditor: () => void
  collapsed: boolean
  onToggleCollapse: () => void
}

function formatTime(iso: string): string {
  try {
    const d = new Date(iso)
    const now = new Date()
    const diff = now.getTime() - d.getTime()
    if (diff < 60000) return 'just now'
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`
    return d.toLocaleDateString()
  } catch {
    return iso
  }
}

export function Sidebar({
  cases, currentCaseId, currentDomain, paradigm, paradigms,
  onSelectCase, onNewCase, onDeleteCase, onSetParadigm,
  onChangeDomain, onOpenParadigmEditor,
  collapsed, onToggleCollapse,
}: SidebarProps) {
  const [showNewForm, setShowNewForm] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [newSide, setNewSide] = useState('aff')
  const [newDomain, setNewDomain] = useState('ld')
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)

  const domains = getAllDomains()

  const handleCreate = () => {
    if (newTitle.trim()) {
      onNewCase(newTitle.trim(), newSide, newDomain)
      setNewTitle('')
      setNewSide('aff')
      setNewDomain('ld')
      setShowNewForm(false)
    }
  }

  if (collapsed) {
    return (
      <div className="w-8 flex flex-col items-center border-r border-border bg-bg py-2">
        <button
          className="text-amber font-bold text-xs hover:text-cyan"
          onClick={onToggleCollapse}
          title="Expand sidebar"
        >
          R
        </button>
      </div>
    )
  }

  return (
    <div className="w-56 flex flex-col border-r border-border bg-bg flex-shrink-0">
      {/* Header */}
      <div className="flex items-center justify-between px-2 py-2 border-b border-border">
        <span className="text-sm text-amber font-bold uppercase tracking-wider font-mono">
          Riposte
        </span>
        <button
          className="text-fg-dim hover:text-cyan text-xs font-mono"
          onClick={onToggleCollapse}
          title="Collapse sidebar"
        >
          [x]
        </button>
      </div>

      {/* Domain */}
      <div className="px-2 py-2 border-b border-border">
        <label className="text-[10px] text-amber font-bold uppercase tracking-wider block mb-1">
          Domain
        </label>
        <select
          value={currentDomain}
          onChange={(e) => onChangeDomain(e.target.value)}
          className="w-full text-xs text-fg bg-bg-secondary border border-border px-1 py-0.5 outline-none focus:border-cyan font-mono cursor-pointer"
        >
          {domains.map(d => (
            <option key={d.id} value={d.id}>{d.name}</option>
          ))}
        </select>
      </div>

      {/* Paradigm */}
      <div className="px-2 py-2 border-b border-border">
        <label className="text-[10px] text-amber font-bold uppercase tracking-wider block mb-1">
          Paradigm
        </label>
        <select
          value={paradigm}
          onChange={(e) => onSetParadigm(e.target.value)}
          className="w-full text-xs text-fg bg-bg-secondary border border-border px-1 py-0.5 outline-none focus:border-cyan font-mono cursor-pointer"
        >
          {paradigms.map(p => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>
        <button
          className="w-full mt-1 text-[9px] text-fg-dim hover:text-cyan uppercase tracking-wider font-mono text-left"
          onClick={onOpenParadigmEditor}
        >
          [+ custom paradigm]
        </button>
      </div>

      {/* Case List */}
      <div className="flex-1 overflow-y-auto">
        <div className="px-2 py-1 border-b border-border flex items-center justify-between">
          <span className="text-[10px] text-amber font-bold uppercase tracking-wider">
            Cases
          </span>
          <button
            className="text-[10px] text-cyan hover:text-fg-bright uppercase tracking-wider font-mono"
            onClick={() => setShowNewForm(!showNewForm)}
          >
            {showNewForm ? '[cancel]' : '[+ new]'}
          </button>
        </div>

        {/* New Case Form */}
        {showNewForm && (
          <div className="p-2 border-b border-border space-y-2">
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') handleCreate() }}
              className="w-full text-xs text-fg bg-bg-secondary border border-border px-2 py-1 outline-none focus:border-cyan font-mono"
              placeholder="Case title"
              autoFocus
            />
            <select
              value={newDomain}
              onChange={(e) => setNewDomain(e.target.value)}
              className="w-full text-xs text-fg bg-bg-secondary border border-border px-1 py-0.5 outline-none focus:border-cyan font-mono cursor-pointer"
            >
              {domains.map(d => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </select>
            <div className="flex gap-2">
              <button
                className={[
                  'flex-1 text-[10px] uppercase tracking-wider border border-border px-2 py-0.5 font-mono',
                  newSide === 'aff' ? 'text-cyan bg-bg-secondary' : 'text-fg-dim hover:text-cyan',
                ].join(' ')}
                onClick={() => setNewSide('aff')}
              >
                Aff
              </button>
              <button
                className={[
                  'flex-1 text-[10px] uppercase tracking-wider border border-border px-2 py-0.5 font-mono',
                  newSide === 'neg' ? 'text-blood bg-bg-secondary' : 'text-fg-dim hover:text-blood',
                ].join(' ')}
                onClick={() => setNewSide('neg')}
              >
                Neg
              </button>
            </div>
            <button
              className="w-full text-[10px] text-cyan hover:text-fg-bright uppercase tracking-wider border border-border px-2 py-0.5 font-mono"
              onClick={handleCreate}
            >
              Create
            </button>
          </div>
        )}

        {/* Case Items */}
        {cases.map(c => (
          <div
            key={c.id}
            className={[
              'px-2 py-1.5 border-b border-border cursor-pointer group',
              c.id === currentCaseId ? 'bg-bg-secondary' : 'hover:bg-bg-secondary/50',
            ].join(' ')}
            onClick={() => onSelectCase(c.id)}
          >
            <div className="flex items-center justify-between">
              <span className={[
                'text-xs font-mono truncate',
                c.id === currentCaseId ? 'text-cyan' : 'text-fg',
              ].join(' ')}>
                {c.title}
              </span>
              {confirmDelete === c.id ? (
                <div className="flex gap-1 flex-shrink-0">
                  <button
                    className="text-[9px] text-blood font-mono"
                    onClick={(e) => {
                      e.stopPropagation()
                      onDeleteCase(c.id)
                      setConfirmDelete(null)
                    }}
                  >
                    [yes]
                  </button>
                  <button
                    className="text-[9px] text-fg-dim font-mono"
                    onClick={(e) => {
                      e.stopPropagation()
                      setConfirmDelete(null)
                    }}
                  >
                    [no]
                  </button>
                </div>
              ) : (
                <button
                  className="text-[9px] text-fg-dim hover:text-blood font-mono opacity-0 group-hover:opacity-100"
                  onClick={(e) => {
                    e.stopPropagation()
                    setConfirmDelete(c.id)
                  }}
                >
                  [del]
                </button>
              )}
            </div>
            <div className="text-[9px] text-fg-dim font-mono">
              {c.side} | {formatTime(c.updatedAt)}
            </div>
          </div>
        ))}

        {cases.length === 0 && !showNewForm && (
          <div className="text-xs text-fg-dim p-4 text-center font-mono">
            No cases yet
          </div>
        )}
      </div>
    </div>
  )
}

export default Sidebar
