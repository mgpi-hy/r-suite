import { useState } from 'react'
import type { HierarchicalNode, SpeechEntry } from '../engine/types'
import { flattenTree } from '../engine/store'
import { getNodeTypeLabel, getNodeTypeColor } from '../engine/types'

interface SpeechPanelProps {
  speeches: SpeechEntry[]
  onAddSpeech: (speech: Omit<SpeechEntry, 'id' | 'timestamp'>) => void
  onDeleteSpeech: (id: string) => void
  selectedId: string | null
  onSelect: (id: string | null) => void
}

function formatTimestamp(iso: string): string {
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


function findDroppedArguments(
  speeches: SpeechEntry[],
  currentIndex: number,
): HierarchicalNode[] {
  if (currentIndex < 1) return []

  const current = speeches[currentIndex]
  const currentSide = current.side

  // Find the most recent speech from the opposing side before this one
  let previousOpposing: SpeechEntry | null = null
  for (let i = currentIndex - 1; i >= 0; i--) {
    if (speeches[i].side !== currentSide) {
      previousOpposing = speeches[i]
      break
    }
  }

  if (!previousOpposing) return []

  // Collect all node labels from the current speech (flattened)
  const currentLabels = new Set<string>()
  for (const { node } of flattenTree(current.nodes)) {
    if (node.label) currentLabels.add(node.label.toLowerCase().trim())
  }

  // Check which nodes from the opposing speech weren't addressed
  const dropped: HierarchicalNode[] = []
  for (const { node } of flattenTree(previousOpposing.nodes)) {
    if (node.label && !currentLabels.has(node.label.toLowerCase().trim())) {
      dropped.push(node)
    }
  }

  return dropped
}

export function SpeechPanel({
  speeches,
  onAddSpeech,
  onDeleteSpeech,
  selectedId,
  onSelect,
}: SpeechPanelProps) {
  const [showForm, setShowForm] = useState(false)
  const [speechName, setSpeechName] = useState('')
  const [side, setSide] = useState<string>('aff')
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)

  const handleAdd = () => {
    if (!speechName.trim()) return
    onAddSpeech({
      speech: speechName.trim(),
      side,
      nodes: [],
    })
    setSpeechName('')
    setSide('aff')
    setShowForm(false)
  }

  return (
    <div className="flex flex-col border-l border-border bg-bg font-mono h-full">
      {/* Header */}
      <div className="flex items-center justify-between px-2 py-2 border-b border-border">
        <span className="text-[10px] text-amber font-bold uppercase tracking-wider">
          Round Tracking
        </span>
        <button
          className="text-[10px] text-cyan hover:text-fg-bright uppercase tracking-wider font-mono"
          onClick={() => setShowForm(!showForm)}
        >
          {showForm ? '[cancel]' : '[+ speech]'}
        </button>
      </div>

      {/* Add Speech Form */}
      {showForm && (
        <div className="p-2 border-b border-border space-y-2">
          <input
            type="text"
            value={speechName}
            onChange={(e) => setSpeechName(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') handleAdd() }}
            className="w-full text-xs text-fg bg-bg-secondary border border-border px-2 py-1 outline-none focus:border-cyan font-mono"
            placeholder="Speech name (AC1, NC1, AR1...)"
            autoFocus
          />
          <div className="flex gap-2">
            <button
              className={[
                'flex-1 text-[10px] uppercase tracking-wider border border-border px-2 py-0.5 font-mono',
                side === 'aff' ? 'text-cyan bg-bg-secondary' : 'text-fg-dim hover:text-cyan',
              ].join(' ')}
              onClick={() => setSide('aff')}
            >
              Aff
            </button>
            <button
              className={[
                'flex-1 text-[10px] uppercase tracking-wider border border-border px-2 py-0.5 font-mono',
                side === 'neg' ? 'text-blood bg-bg-secondary' : 'text-fg-dim hover:text-blood',
              ].join(' ')}
              onClick={() => setSide('neg')}
            >
              Neg
            </button>
          </div>
          <button
            className="w-full text-[10px] text-cyan hover:text-fg-bright uppercase tracking-wider border border-border px-2 py-0.5 font-mono"
            onClick={handleAdd}
          >
            Add Speech
          </button>
        </div>
      )}

      {/* Speech List */}
      <div className="flex-1 overflow-y-auto">
        {speeches.length === 0 && !showForm && (
          <div className="text-xs text-fg-dim p-4 text-center font-mono">
            No speeches recorded
          </div>
        )}

        {speeches.map((speech, index) => {
          const isSelected = speech.id === selectedId
          const flattened = flattenTree(speech.nodes)
          const dropped = findDroppedArguments(speeches, index)

          return (
            <div
              key={speech.id}
              className={[
                'border-b border-border cursor-pointer group',
                isSelected ? 'bg-bg-secondary' : 'hover:bg-bg-secondary/50',
              ].join(' ')}
              onClick={() => onSelect(isSelected ? null : speech.id)}
            >
              {/* Speech Header */}
              <div className="flex items-center justify-between px-2 py-1.5">
                <div className="flex items-center gap-2">
                  <span className={[
                    'text-xs font-bold font-mono',
                    speech.side === 'aff' ? 'text-cyan' : 'text-blood',
                  ].join(' ')}>
                    {speech.speech}
                  </span>
                  <span className="text-[9px] text-fg-dim font-mono uppercase">
                    {speech.side}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[9px] text-fg-dim font-mono">
                    {formatTimestamp(speech.timestamp)}
                  </span>
                  {confirmDelete === speech.id ? (
                    <div className="flex gap-1 flex-shrink-0">
                      <button
                        className="text-[9px] text-blood font-mono"
                        onClick={(e) => {
                          e.stopPropagation()
                          onDeleteSpeech(speech.id)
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
                        setConfirmDelete(speech.id)
                      }}
                    >
                      [del]
                    </button>
                  )}
                </div>
              </div>

              {/* Node List (shown when selected) */}
              {isSelected && (
                <div className="px-2 pb-2">
                  {flattened.length === 0 ? (
                    <div className="text-[9px] text-fg-dim py-1">
                      No nodes in this speech
                    </div>
                  ) : (
                    <div className="space-y-px">
                      {flattened.map(({ node, depth }) => (
                        <div
                          key={node.id}
                          className="flex items-baseline gap-1 text-[10px] text-fg font-mono"
                          style={{ paddingLeft: `${depth * 12}px` }}
                        >
                          <span
                            className="flex-shrink-0"
                            style={{ color: getNodeTypeColor(node.node_type) }}
                          >
                            {getNodeTypeLabel(node.node_type)}
                          </span>
                          <span className="text-fg-dim">:</span>
                          <span className="truncate">{node.label || '(untitled)'}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Drop Detection */}
                  {dropped.length > 0 && (
                    <div className="mt-2 pt-2 border-t border-border">
                      <div className="text-[10px] text-blood font-bold uppercase tracking-wider mb-1">
                        Dropped Arguments
                      </div>
                      <div className="space-y-px">
                        {dropped.map((node) => (
                          <div
                            key={node.id}
                            className="flex items-baseline gap-1 text-[10px] font-mono text-blood/80"
                          >
                            <span style={{ color: getNodeTypeColor(node.node_type) }}>
                              {getNodeTypeLabel(node.node_type)}
                            </span>
                            <span className="text-fg-dim">:</span>
                            <span className="truncate">{node.label || '(untitled)'}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

export default SpeechPanel
