import { useEffect, useMemo, useRef, useState } from 'react'
import type { HierarchicalNode, SpeechEntry } from '../engine/types'
import type { Summary } from '../engine/summary'
import { labelOf, STANDING_CLASS, STANDING_GLYPH, STANDING_HELP } from '../engine/summary'
import {
  MAX_DEPTH, createEmptyNode, findNode, indent, pathTo, insertAfter, insertAfterMany, locate, moveAmongSiblings,
  outdent, prependChild, appendChild, removeNode, updateNode, visibleRows, type VisibleRow,
} from '../engine/tree'
import { childTypeFor, getSlashCommands, type SlashCommand } from '../engine/domains'
import { importOutline } from '../engine/importOutline'
import { domainTypeOf, typeColor, typeLabel, withDomainType } from '../engine/nodeTypes'

interface OutlinerProps {
  nodes: HierarchicalNode[]
  speeches: SpeechEntry[]
  domain: string
  summary: Summary
  selectedId: string | null
  isWhatIfActive: boolean
  removedNodeIds: Set<string>
  onSelect: (id: string | null) => void
  onCommit: (nodes: HierarchicalNode[], coalesceKey?: string) => void
  onToggleRemove: (id: string) => void
  /** Find bar (Ctrl+F): open state is owned by the app. */
  findOpen?: boolean
  onCloseFind?: () => void
  /** Phones: show the selected line's details. */
  onShowDetail?: () => void
}

type FocusRequest = { id: string; caret: 'end' | 'start' } | null

function statusOf(row: VisibleRow, summary: Summary) {
  const f = summary.flags.get(row.node.id)
  if (!f?.state) return { glyph: ' ', cls: 'rp-dim', title: 'not analysed yet' }
  if (f.fell) return { glyph: '!', cls: 'rp-out', title: 'fell after the What-If cut' }
  return { glyph: STANDING_GLYPH[f.state], cls: STANDING_CLASS[f.state], title: STANDING_HELP[f.state] }
}

function matchCommands(commands: SlashCommand[], text: string): SlashCommand[] {
  const q = text.slice(1).split(/\s/)[0].toLowerCase()
  return commands.filter(c => c.command.slice(1).startsWith(q) || c.label.toLowerCase().includes(q))
}

export function Outliner({
  nodes, speeches, domain, summary, selectedId, isWhatIfActive, removedNodeIds,
  onSelect, onCommit, onToggleRemove, findOpen = false, onCloseFind, onShowDetail,
}: OutlinerProps) {
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set())
  const [focusReq, setFocusReq] = useState<FocusRequest>(null)
  const [slash, setSlash] = useState<{ id: string; index: number } | null>(null)
  const inputs = useRef(new Map<string, HTMLInputElement>())
  const commands = useMemo(() => getSlashCommands(domain), [domain])
  const rows = useMemo(() => visibleRows(nodes, collapsed), [nodes, collapsed])
  const [query, setQuery] = useState('')
  const q = findOpen ? query.trim().toLowerCase() : ''
  const matches = useMemo(() => {
    if (!q) return [] as string[]
    const hit = (n: HierarchicalNode) => [n.label, n.body ?? '', n.source ?? ''].some(t => t.toLowerCase().includes(q))
    const out: string[] = []
    const walk = (list: HierarchicalNode[]) => { for (const n of list) { if (hit(n)) out.push(n.id); walk(n.children) } }
    walk(nodes)
    return out
  }, [nodes, q])
  const matchSet = useMemo(() => new Set(matches), [matches])

  /** Jump to the next match after the selection, opening folded parents. */
  function jump(dir: 1 | -1) {
    if (!matches.length) return
    const at = selectedId ? matches.indexOf(selectedId) : -1
    const id = matches[(at + dir + matches.length) % matches.length]
    const path = pathTo(nodes, id).slice(0, -1).map(n => n.id)
    setCollapsed(prev => { const next = new Set(prev); for (const p of path) next.delete(p); return next })
    onSelect(id)
    const el = () => inputs.current.get(id)
    requestAnimationFrame(() => el()?.scrollIntoView({ block: 'center' }))
  }

  useEffect(() => {
    if (!focusReq) return
    const el = inputs.current.get(focusReq.id)
    if (!el) return
    el.focus({ preventScroll: false })
    el.scrollIntoView({ block: 'nearest' })
    const pos = focusReq.caret === 'end' ? el.value.length : 0
    el.setSelectionRange(pos, pos)
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-shot focus request
    setFocusReq(null)
  }, [focusReq, rows])

  const focus = (id: string, caret: 'end' | 'start' = 'end') => {
    onSelect(id)
    setFocusReq({ id, caret })
  }

  const toggleCollapse = (id: string, force?: boolean) => setCollapsed(prev => {
    const next = new Set(prev)
    const shouldCollapse = force ?? !next.has(id)
    if (shouldCollapse) next.add(id)
    else next.delete(id)
    return next
  })

  function addFirst() {
    const n = createEmptyNode()
    onCommit([...nodes, n])
    focus(n.id)
  }

  function applySlash(id: string, cmd: SlashCommand) {
    const node = findNode(nodes, id)
    if (!node) return
    const typed = withDomainType({ ...node, label: node.label.replace(/^\/\S*\s?/, '') }, cmd.nodeTypeId)
    onCommit(updateNode(nodes, id, typed))
    setSlash(null)
    focus(id)
  }

  function onLabelChange(id: string, label: string) {
    onCommit(updateNode(nodes, id, { label }), `label:${id}`)
    setSlash(label.startsWith('/') ? { id, index: 0 } : null)
  }

  /**
   * Multi-line paste keeps the pasted outline's shape (nesting, types, card
   * text and cites) and lands after this line, or replaces it if empty.
   */
  function onPaste(e: React.ClipboardEvent<HTMLInputElement>, id: string) {
    const text = e.clipboardData.getData('text/plain')
    if (!text.includes('\n')) return
    e.preventDefault()
    const added = importOutline({ text, html: e.clipboardData.getData('text/html') }, domain)
    if (!added.length) return
    const node = findNode(nodes, id)
    const replace = node && !node.label.trim() && !node.children.length
    let next = insertAfterMany(nodes, id, added)
    if (replace) next = removeNode(next, id)
    onCommit(next)
    // Keep typing after what was pasted.
    focus(lastDescendant(added.at(-1)!).id)
  }

  function onBlur(e: React.FocusEvent<HTMLInputElement>, id: string) {
    if (slash?.id === id) setSlash(null)
    // Tidy up an empty leaf when moving to another row of the outline, but
    // never when focus goes to the detail pane (to set its type, say).
    const toRow = (e.relatedTarget as HTMLElement | null)?.dataset?.outlineRow
    if (!toRow || toRow === id) return
    const node = findNode(nodes, id)
    if (node && !node.label.trim() && !node.children.length && !node.body && !node.source && !node.metadata.attacks) {
      onCommit(removeNode(nodes, id))
    }
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>, row: VisibleRow, rowIndex: number) {
    const id = row.node.id
    const mod = e.metaKey || e.ctrlKey

    if (slash?.id === id) {
      const options = matchCommands(commands, row.node.label)
      if (e.key === 'Escape') { e.preventDefault(); setSlash(null); return }
      if (options.length) {
        if (e.key === 'ArrowDown') { e.preventDefault(); setSlash({ id, index: Math.min(slash.index + 1, options.length - 1) }); return }
        if (e.key === 'ArrowUp') { e.preventDefault(); setSlash({ id, index: Math.max(slash.index - 1, 0) }); return }
        if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); applySlash(id, options[Math.min(slash.index, options.length - 1)]); return }
      }
    }

    if (e.key === 'Escape') { e.preventDefault(); e.currentTarget.blur(); return }

    if (e.altKey && e.code === 'KeyR') { e.preventDefault(); onToggleRemove(id); return }

    if ((e.altKey || (mod && e.shiftKey)) && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      e.preventDefault()
      const moved = moveAmongSiblings(nodes, id, e.key === 'ArrowUp' ? -1 : 1)
      if (moved) { onCommit(moved); focus(id) }
      return
    }

    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      const target = rows[rowIndex + (e.key === 'ArrowUp' ? -1 : 1)]
      if (target) { e.preventDefault(); focus(target.node.id) }
      return
    }

    if (mod && e.key === '.') {
      e.preventDefault()
      if (row.node.children.length) toggleCollapse(id)
      return
    }

    if (e.key === 'Enter') {
      e.preventDefault()
      // An empty line is already the new line; another one would just be
      // tidied away on blur. A half-typed /command with no match stays put.
      if (!row.node.label.trim() && !row.node.children.length) return
      if (row.node.label.startsWith('/') && !row.node.label.includes(' ')) return
      const isOpenParent = row.node.children.length > 0 && !collapsed.has(id)
      const canNest = row.depth < MAX_DEPTH
      if ((e.shiftKey || isOpenParent) && canNest) {
        const child = withDomainType(createEmptyNode(), childTypeFor(domainTypeOf(row.node, domain)?.id))
        onCommit(e.shiftKey ? appendChild(nodes, id, child) : prependChild(nodes, id, child))
        toggleCollapse(id, false)
        focus(child.id)
        return
      }
      // A new sibling inherits the type: warrants tend to come in runs.
      const sib = withDomainType(createEmptyNode(), domainTypeOf(row.node, domain)?.id ?? null)
      onCommit(insertAfter(nodes, id, sib))
      focus(sib.id)
      return
    }

    if (e.key === 'Tab') {
      e.preventDefault()
      const next = e.shiftKey ? outdent(nodes, id) : indent(nodes, id)
      if (next) {
        if (!e.shiftKey) {
          const parent = locate(nodes, id)?.siblings[(locate(nodes, id)?.index ?? 1) - 1]
          if (parent) toggleCollapse(parent.id, false)
        }
        onCommit(next)
      }
      focus(id)
      return
    }

    if (e.key === 'Backspace' && mod && e.shiftKey) {
      e.preventDefault()
      const prev = rows[rowIndex - 1]
      const after = rows.slice(rowIndex + 1).find(r => r.depth <= row.depth)
      onCommit(removeNode(nodes, id))
      if (prev) focus(prev.node.id)
      else if (after) focus(after.node.id)
      return
    }

    if (e.key === 'Backspace' && e.currentTarget.value === '' && !row.node.children.length) {
      e.preventDefault()
      const prev = rows[rowIndex - 1]
      const after = rows[rowIndex + 1]
      onCommit(removeNode(nodes, id))
      if (prev) focus(prev.node.id)
      else if (after) focus(after.node.id, 'start')
      else onSelect(null)
    }
  }

  if (!nodes.length) {
    return (
      <div className="rp-empty">
        <p>An empty case. Each line is an argument; nesting a line under another means it supports it.</p>
        <button type="button" className="rp-btn" onClick={addFirst} autoFocus>add the first argument</button>
        <p className="rp-dim">Then: Enter for a new line, Tab to nest, / to pick a type.</p>
        <label className="rp-field" style={{ width: '100%' }}>
          <span>or paste a case you already have</span>
          <textarea rows={6} placeholder="Paste from Google Docs, Word or a text outline. Headings, bullets, indentation and 1. a. i. numbering become the nesting; cites and card text attach to their tags."
            onPaste={e => {
              e.preventDefault()
              const added = importOutline({ text: e.clipboardData.getData('text/plain'), html: e.clipboardData.getData('text/html') }, domain)
              if (added.length) { onCommit(added); focus(lastDescendant(added.at(-1)!).id) }
            }} />
        </label>
      </div>
    )
  }

  return (
    <>
    {findOpen && (
      <form className="rp-find" role="search" onSubmit={e => { e.preventDefault(); jump(1) }}>
        <label htmlFor="rp-find-input">find</label>
        <input
          id="rp-find-input" value={query} autoFocus placeholder="text, body or source…"
          onChange={e => setQuery(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Escape') { e.preventDefault(); onCloseFind?.() }
            if (e.key === 'Enter' && e.shiftKey) { e.preventDefault(); jump(-1) }
          }}
        />
        <span className="rp-dim">{q ? `${matches.length ? (selectedId && matchSet.has(selectedId) ? matches.indexOf(selectedId) + 1 : 0) : 0}/${matches.length}` : ''}</span>
        <button type="button" className="rp-btn-inline" onClick={() => jump(-1)} disabled={!matches.length}>[prev]</button>
        <button type="submit" className="rp-btn-inline" disabled={!matches.length}>[next]</button>
        <button type="button" className="rp-btn-inline" onClick={onCloseFind}>[esc]</button>
      </form>
    )}
    <div className="rp-outline" role="tree" aria-label="Case outline">
      {rows.map((row, i) => {
        const { node } = row
        const st = statusOf(row, summary)
        const f = summary.flags.get(node.id)
        const isSelected = selectedId === node.id
        const isCollapsed = collapsed.has(node.id)
        const hidden = isCollapsed ? countDescendants(node) : 0
        const guide = row.guides.map(g => (g ? '│ ' : '  ')).join('') + (row.depth > 0 ? (row.isLast ? '└─' : '├─') : '')
        const attackTarget = node.metadata.attacks
        const options = slash?.id === node.id ? matchCommands(commands, node.label) : []
        return (
          <div
            key={node.id}
            role="treeitem"
            aria-selected={isSelected}
            aria-expanded={node.children.length ? !isCollapsed : undefined}
            className={[
              'rp-row',
              isSelected ? 'is-selected' : '',
              f?.removed ? 'is-removed' : '',
              f?.keystone ? 'is-keystone' : '',
              matchSet.has(node.id) ? 'is-match' : '',
            ].filter(Boolean).join(' ')}
            onClick={() => onSelect(node.id)}
          >
            <span className={`rp-glyph ${st.cls}`} title={st.title}>{st.glyph}</span>
            <span className="rp-type" style={{ color: typeColor(node, domain) }} title="Type: start the line with / to change">
              {typeLabel(node, domain)}
            </span>
            <span className="rp-guide" aria-hidden="true">{guide}</span>
            <button
              type="button"
              tabIndex={-1}
              className="rp-fold"
              aria-label={node.children.length ? (isCollapsed ? 'Expand' : 'Collapse') : undefined}
              onClick={e => { e.stopPropagation(); if (node.children.length) toggleCollapse(node.id) }}
            >
              {node.children.length ? (isCollapsed ? '▸' : '▾') : ' '}
            </button>
            <input
              ref={el => { if (el) inputs.current.set(node.id, el); else inputs.current.delete(node.id) }}
              data-outline-row={node.id}
              className="rp-label"
              value={node.label}
              placeholder="(empty: type, or / for a type)"
              spellCheck={false}
              aria-label="Argument"
              onChange={e => onLabelChange(node.id, e.target.value)}
              onKeyDown={e => onKeyDown(e, row, i)}
              onPaste={e => onPaste(e, node.id)}
              onFocus={() => onSelect(node.id)}
              onBlur={e => onBlur(e, node.id)}
            />
            <span className="rp-badges">
              {hidden > 0 && <span className="rp-dim">+{hidden}</span>}
              {f?.keystone && <span className="rp-key">keystone</span>}
              {f?.fell && <span className="rp-out">falls</span>}
              {f?.state === 'fallen' && !f.fell && <span className="rp-out" title="everything under it is answered or gone">fallen</span>}
              {f?.weak && <span className="rp-warn" title="Weak link to its parent: low confidence or authority">weak</span>}
              {attackTarget && (
                <span className="rp-out" title="Attack relation">
                  {node.metadata.attack_type ?? 'Rebuttal'} → {labelOf(nodes, speeches, attackTarget).slice(0, 24)}
                </span>
              )}
              {isWhatIfActive && (
                <button
                  type="button"
                  className="rp-btn-inline"
                  onClick={e => { e.stopPropagation(); onToggleRemove(node.id) }}
                  title="Remove this argument for the What-If (Alt+R)"
                >
                  {removedNodeIds.has(node.id) ? '[restore]' : '[cut]'}
                </button>
              )}
            </span>
            {options.length > 0 && (
              <div className="rp-menu" role="listbox">
                {options.map((cmd, j) => (
                  <div
                    key={cmd.command}
                    role="option"
                    aria-selected={j === slash?.index}
                    className={j === slash?.index ? 'is-active' : ''}
                    onMouseDown={e => { e.preventDefault(); applySlash(node.id, cmd) }}
                  >
                    <span className="rp-in">{cmd.command}</span> <span>{cmd.label}</span>
                    {cmd.description && <small> {cmd.description}</small>}
                  </div>
                ))}
              </div>
            )}
          </div>
        )
      })}
    </div>
    {selectedId && findNode(nodes, selectedId) && (
      <TouchBar
        onLine={() => { const r = rows.find(x => x.node.id === selectedId); if (!r) return; const sib = withDomainType(createEmptyNode(), domainTypeOf(r.node, domain)?.id ?? null); onCommit(insertAfter(nodes, selectedId, sib)); focus(sib.id) }}
        onSupport={() => { const r = rows.find(x => x.node.id === selectedId); if (!r || r.depth >= MAX_DEPTH) return; const child = withDomainType(createEmptyNode(), childTypeFor(domainTypeOf(r.node, domain)?.id)); onCommit(appendChild(nodes, selectedId, child)); toggleCollapse(selectedId, false); focus(child.id) }}
        onNest={() => { const next = indent(nodes, selectedId); if (next) onCommit(next); focus(selectedId) }}
        onUnnest={() => { const next = outdent(nodes, selectedId); if (next) onCommit(next); focus(selectedId) }}
        onType={() => { const n = findNode(nodes, selectedId); if (!n) return; onCommit(updateNode(nodes, selectedId, { label: `/${n.label}` })); setSlash({ id: selectedId, index: 0 }); focus(selectedId, 'start') }}
        onDetail={onShowDetail}
        onDelete={() => { const i = rows.findIndex(x => x.node.id === selectedId); onCommit(removeNode(nodes, selectedId)); const near = rows[i - 1] ?? rows[i + 1]; if (near) focus(near.node.id) }}
      />
    )}
    </>
  )
}

/** Phones and tablets have no Tab or Shift+Enter: the same moves as buttons. */
function TouchBar(p: { onLine: () => void; onSupport: () => void; onNest: () => void; onUnnest: () => void; onType: () => void; onDetail?: () => void; onDelete: () => void }) {
  // Buttons keep focus where it was (the line being edited).
  const keep = (e: React.MouseEvent) => e.preventDefault()
  return (
    <div className="rp-touchbar" role="toolbar" aria-label="Line actions">
      <button type="button" onMouseDown={keep} onClick={p.onLine}>+ line</button>
      <button type="button" onMouseDown={keep} onClick={p.onSupport}>+ support</button>
      <button type="button" onMouseDown={keep} onClick={p.onNest}>nest →</button>
      <button type="button" onMouseDown={keep} onClick={p.onUnnest}>← out</button>
      <button type="button" onMouseDown={keep} onClick={p.onType}>/ type</button>
      {p.onDetail && <button type="button" onMouseDown={keep} onClick={p.onDetail}>details</button>}
      <button type="button" onMouseDown={keep} onClick={p.onDelete} className="rp-out">del</button>
    </div>
  )
}

function lastDescendant(n: HierarchicalNode): HierarchicalNode {
  return n.children.length ? lastDescendant(n.children[n.children.length - 1]) : n
}

function countDescendants(node: HierarchicalNode): number {
  return node.children.reduce((n, c) => n + 1 + countDescendants(c), 0)
}

export default Outliner
