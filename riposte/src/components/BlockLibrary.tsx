import { useState, useEffect } from 'react'
import type { HierarchicalNode, Block } from '../engine/types'
import { listBlocks, saveBlock, deleteBlock } from '../engine/store'

interface BlockLibraryProps {
  domain: string
  selectedNode: HierarchicalNode | null
  allNodes: HierarchicalNode[]
  onInsertBlock: (nodes: HierarchicalNode[]) => void
}

function cloneWithNewIds(nodes: HierarchicalNode[]): HierarchicalNode[] {
  return nodes.map(n => ({
    ...n,
    id: crypto.randomUUID(),
    children: cloneWithNewIds(n.children),
  }))
}

function countNodes(nodes: HierarchicalNode[]): number {
  let count = 0
  for (const n of nodes) {
    count += 1 + countNodes(n.children)
  }
  return count
}

export function BlockLibrary({
  domain,
  selectedNode,
  allNodes: _allNodes,
  onInsertBlock,
}: BlockLibraryProps) {
  const [blocks, setBlocks] = useState<Block[]>([])
  const [search, setSearch] = useState('')
  const [showSaveForm, setShowSaveForm] = useState(false)
  const [saveName, setSaveName] = useState('')
  const [saveCategory, setSaveCategory] = useState('')
  const [saveTags, setSaveTags] = useState('')
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)

  useEffect(() => {
    loadBlocks()
  }, [])

  async function loadBlocks() {
    const all = await listBlocks()
    setBlocks(all)
  }

  const filtered = blocks
    .filter(b => b.domain === domain)
    .filter(b => {
      if (!search.trim()) return true
      const q = search.toLowerCase()
      return (
        b.name.toLowerCase().includes(q) ||
        b.category.toLowerCase().includes(q) ||
        b.tags.some(t => t.toLowerCase().includes(q))
      )
    })

  function handleInsert(block: Block) {
    const cloned = cloneWithNewIds(block.nodes)
    onInsertBlock(cloned)
  }

  async function handleSave() {
    if (!selectedNode || !saveName.trim()) return

    // Deep clone the selected node and its full subtree
    function deepClone(node: HierarchicalNode): HierarchicalNode {
      return {
        ...node,
        children: node.children.map(c => deepClone(c)),
      }
    }

    const block: Block = {
      id: crypto.randomUUID(),
      name: saveName.trim(),
      domain,
      category: saveCategory.trim() || 'uncategorized',
      tags: saveTags
        .split(',')
        .map(t => t.trim())
        .filter(Boolean),
      nodes: [deepClone(selectedNode)],
      createdAt: new Date().toISOString(),
    }

    await saveBlock(block)
    setSaveName('')
    setSaveCategory('')
    setSaveTags('')
    setShowSaveForm(false)
    await loadBlocks()
  }

  async function handleDelete(blockId: string) {
    await deleteBlock(blockId)
    setConfirmDelete(null)
    await loadBlocks()
  }

  return (
    <div className="flex flex-col border-l border-border bg-bg h-full">
      {/* Header */}
      <div className="px-2 py-2 border-b border-border">
        <span className="text-[10px] text-amber font-bold uppercase tracking-wider">
          Block Library
        </span>
      </div>

      {/* Search */}
      <div className="px-2 py-1 border-b border-border">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full text-xs text-fg bg-bg-secondary border border-border px-2 py-1 outline-none focus:border-cyan font-mono"
          placeholder="Filter by name, category, tag..."
        />
      </div>

      {/* Save as Block */}
      <div className="px-2 py-1 border-b border-border">
        {!showSaveForm ? (
          <button
            className="text-[10px] text-cyan hover:text-fg-bright uppercase tracking-wider border border-border px-2 py-0.5 font-mono w-full"
            onClick={() => setShowSaveForm(true)}
            disabled={!selectedNode}
            title={selectedNode ? `Save "${selectedNode.label}" as block` : 'Select a node first'}
          >
            {selectedNode ? '[+ save as block]' : '[select node first]'}
          </button>
        ) : (
          <div className="space-y-1.5 py-1">
            <input
              type="text"
              value={saveName}
              onChange={(e) => setSaveName(e.target.value)}
              className="w-full text-xs text-fg bg-bg-secondary border border-border px-2 py-1 outline-none focus:border-cyan font-mono"
              placeholder="Block name"
              autoFocus
            />
            <input
              type="text"
              value={saveCategory}
              onChange={(e) => setSaveCategory(e.target.value)}
              className="w-full text-xs text-fg bg-bg-secondary border border-border px-2 py-1 outline-none focus:border-cyan font-mono"
              placeholder="Category"
            />
            <input
              type="text"
              value={saveTags}
              onChange={(e) => setSaveTags(e.target.value)}
              className="w-full text-xs text-fg bg-bg-secondary border border-border px-2 py-1 outline-none focus:border-cyan font-mono"
              placeholder="Tags (comma-separated)"
            />
            <div className="flex gap-1">
              <button
                className="flex-1 text-[10px] text-cyan hover:text-fg-bright uppercase tracking-wider border border-border px-2 py-0.5 font-mono"
                onClick={handleSave}
              >
                Save
              </button>
              <button
                className="flex-1 text-[10px] text-fg-dim hover:text-fg uppercase tracking-wider border border-border px-2 py-0.5 font-mono"
                onClick={() => {
                  setShowSaveForm(false)
                  setSaveName('')
                  setSaveCategory('')
                  setSaveTags('')
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Block List */}
      <div className="flex-1 overflow-y-auto">
        {filtered.map(block => (
          <div
            key={block.id}
            className="px-2 py-1.5 border-b border-border group"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs text-fg font-mono truncate">
                {block.name}
              </span>
              <span className="text-[9px] text-fg-dim font-mono flex-shrink-0 ml-1">
                {countNodes(block.nodes)}n
              </span>
            </div>

            {block.category && (
              <div className="text-[9px] text-fg-dim font-mono">
                {block.category}
              </div>
            )}

            {block.tags.length > 0 && (
              <div className="flex flex-wrap gap-1 mt-0.5">
                {block.tags.map((tag, i) => (
                  <span
                    key={i}
                    className="text-[9px] text-cyan font-mono border border-border px-1"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            )}

            <div className="flex gap-1 mt-1">
              <button
                className="text-[10px] text-cyan hover:text-fg-bright uppercase tracking-wider border border-border px-2 py-0.5 font-mono"
                onClick={() => handleInsert(block)}
              >
                Insert
              </button>
              {confirmDelete === block.id ? (
                <>
                  <button
                    className="text-[10px] text-blood font-mono"
                    onClick={() => handleDelete(block.id)}
                  >
                    [yes]
                  </button>
                  <button
                    className="text-[10px] text-fg-dim font-mono"
                    onClick={() => setConfirmDelete(null)}
                  >
                    [no]
                  </button>
                </>
              ) : (
                <button
                  className="text-[10px] text-fg-dim hover:text-blood uppercase tracking-wider font-mono opacity-0 group-hover:opacity-100"
                  onClick={() => setConfirmDelete(block.id)}
                >
                  [del]
                </button>
              )}
            </div>
          </div>
        ))}

        {filtered.length === 0 && (
          <div className="text-xs text-fg-dim p-4 text-center font-mono">
            {blocks.length === 0 ? 'No blocks saved' : 'No blocks match filter'}
          </div>
        )}
      </div>
    </div>
  )
}

export default BlockLibrary
