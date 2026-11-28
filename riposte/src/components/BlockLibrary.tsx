import { useEffect, useState } from 'react'
import type { HierarchicalNode, Block } from '../engine/types'
import { listBlocks, saveBlock, deleteBlock, countNodes } from '../engine/store'
import { starterBlocks } from '../engine/starterBlocks'
import { getDomain } from '../engine/domains'

interface BlockLibraryProps {
  domain: string
  selectedNode: HierarchicalNode | null
  onInsertBlock: (nodes: HierarchicalNode[]) => void
}

/**
 * Reusable subtrees: the format's built-in templates, and blocks you save
 * from your own cases (answers you give every round, framework shells).
 * Inserting goes under the selected argument, or at the end of the case.
 */
export function BlockLibrary({ domain, selectedNode, onInsertBlock }: BlockLibraryProps) {
  const [blocks, setBlocks] = useState<Block[]>([])
  const [search, setSearch] = useState('')
  const [saving, setSaving] = useState(false)
  const [name, setName] = useState('')
  const [category, setCategory] = useState('')
  const [tags, setTags] = useState('')
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)

  useEffect(() => {
    let live = true
    void listBlocks().then(all => { if (live) setBlocks(all) })
    return () => { live = false }
  }, [])

  const q = search.trim().toLowerCase()
  const mine = blocks
    .filter(b => b.domain === domain)
    .filter(b => !q || b.name.toLowerCase().includes(q) || b.category.toLowerCase().includes(q) || b.tags.some(t => t.toLowerCase().includes(q)))
  const templates = starterBlocks(domain).filter(t => !q || t.name.toLowerCase().includes(q) || t.note.includes(q))
  const target = selectedNode ? `under "${selectedNode.label || '(untitled)'}"` : 'at the end of the case'

  async function save() {
    if (!selectedNode || !name.trim()) return
    await saveBlock({
      id: crypto.randomUUID(),
      name: name.trim(),
      domain,
      category: category.trim() || 'uncategorized',
      tags: tags.split(',').map(t => t.trim()).filter(Boolean),
      nodes: [structuredClone(selectedNode)],
      createdAt: new Date().toISOString(),
    })
    setName(''); setCategory(''); setTags(''); setSaving(false)
    setBlocks(await listBlocks())
  }

  async function remove(id: string) {
    await deleteBlock(id)
    setConfirmDelete(null)
    setBlocks(await listBlocks())
  }

  return (
    <div className="rp-detail">
      <p className="rp-hint">Insert puts a block {target}.</p>
      <input value={search} onChange={e => setSearch(e.target.value)} placeholder="filter blocks…" aria-label="Filter blocks" />

      <details className="rp-section" open>
        <summary><span>{getDomain(domain).name} templates</span><span className="rp-dim">{templates.length}</span></summary>
        <ul className="rp-list" style={{ listStyle: 'none', paddingLeft: 0 }}>
          {templates.map(t => (
            <li key={t.id}>
              <button type="button" className="rp-btn" onClick={() => onInsertBlock(t.build())}>insert</button> {t.name}
              <span className="rp-dim"> · {t.note}</span>
            </li>
          ))}
        </ul>
      </details>

      <details className="rp-section" open>
        <summary><span>your blocks</span><span className="rp-dim">{mine.length}</span></summary>
        {!saving ? (
          <button type="button" className="rp-btn" disabled={!selectedNode} onClick={() => { setSaving(true); setName(selectedNode?.label ?? '') }}>
            {selectedNode ? 'save the selected argument as a block' : 'select an argument to save it as a block'}
          </button>
        ) : (
          <form className="rp-form" style={{ paddingLeft: 0 }} onSubmit={e => { e.preventDefault(); void save() }}>
            <label className="rp-field"><span>name</span><input value={name} onChange={e => setName(e.target.value)} autoFocus /></label>
            <label className="rp-field"><span>category</span><input value={category} onChange={e => setCategory(e.target.value)} placeholder="framework, DA, T, answers…" /></label>
            <label className="rp-field"><span>tags</span><input value={tags} onChange={e => setTags(e.target.value)} placeholder="comma, separated" /></label>
            <div className="rp-row-buttons">
              <button type="submit" className="rp-btn" disabled={!name.trim()}>save</button>
              <button type="button" className="rp-btn-inline" onClick={() => setSaving(false)}>[cancel]</button>
            </div>
          </form>
        )}
        <ul className="rp-list" style={{ listStyle: 'none', paddingLeft: 0 }}>
          {mine.map(b => (
            <li key={b.id}>
              <button type="button" className="rp-btn" onClick={() => onInsertBlock(b.nodes)}>insert</button> {b.name}
              <span className="rp-dim"> · {b.category} · {countNodes(b.nodes)} args{b.tags.length ? ` · ${b.tags.join(', ')}` : ''}</span>{' '}
              {confirmDelete === b.id ? (
                <>
                  <button type="button" className="rp-out" onClick={() => void remove(b.id)}>[delete]</button>{' '}
                  <button type="button" className="rp-btn-inline" onClick={() => setConfirmDelete(null)}>[keep]</button>
                </>
              ) : (
                <button type="button" className="rp-btn-inline" onClick={() => setConfirmDelete(b.id)}>[del]</button>
              )}
            </li>
          ))}
          {mine.length === 0 && <li className="rp-dim">{blocks.length ? 'none match' : 'none saved yet'}</li>}
        </ul>
      </details>
    </div>
  )
}

export default BlockLibrary
