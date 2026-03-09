import type { HierarchicalNode, NodeStatus, WeakLink } from '../engine/types'
import { getNodeTypeLabel, getNodeTypeColor } from '../engine/types'
import { flattenTree } from '../engine/store'

interface FlowViewProps {
  nodes: HierarchicalNode[]
  labeling: Record<string, NodeStatus>
  weakLinks: WeakLink[]
  deadNodes: string[]
  selectedId: string | null
  isWhatIfActive: boolean
  removedNodeIds: Set<string>
  onSelect: (id: string | null) => void
  onRemoveNode: (id: string) => void
}

function truncate(text: string, max: number): string {
  if (text.length <= max) return text
  return text.slice(0, max) + '...'
}

export function FlowView({
  nodes, labeling, weakLinks, deadNodes, selectedId,
  isWhatIfActive, removedNodeIds,
  onSelect, onRemoveNode,
}: FlowViewProps) {
  const flat = flattenTree(nodes)

  return (
    <div className="flex flex-col h-full">
      <div className="text-[10px] text-amber font-bold uppercase tracking-wider px-2 py-1 border-b border-border">
        Flow View
      </div>
      <div className="flex-1 overflow-y-auto p-2 space-y-1 font-mono">
        {flat.length === 0 ? (
          <div className="text-xs text-fg-dim text-center py-4">
            No nodes to display
          </div>
        ) : (
          flat.map(({ node, depth }) => {
            const status = labeling[node.id] ?? 'Undecided'
            const isDead = deadNodes.includes(node.id)
            const isSelected = selectedId === node.id
            const isWeak = weakLinks.some(
              w => w.source_id === node.id || w.target_id === node.id
            )
            const isRemoved = isWhatIfActive && removedNodeIds.has(node.id)

            const statusColor = status === 'In'
              ? 'border-l-cyan'
              : status === 'Out'
                ? 'border-l-blood'
                : 'border-l-fg-dim'

            const statusTextColor = status === 'In'
              ? 'text-cyan'
              : status === 'Out'
                ? 'text-blood'
                : 'text-fg-dim'

            return (
              <div
                key={node.id}
                className={[
                  'border border-border border-l-2 p-2 cursor-pointer group',
                  statusColor,
                  isDead ? 'opacity-40' : '',
                  isRemoved ? 'opacity-30 line-through' : '',
                  isSelected ? 'bg-bg-secondary' : 'hover:bg-bg-secondary/50',
                  isWeak ? 'border-dashed' : '',
                ].filter(Boolean).join(' ')}
                style={{ marginLeft: `${depth * 20}px` }}
                onClick={() => onSelect(node.id)}
              >
                <div className="flex items-center gap-2 mb-1">
                  <span
                    className="text-[9px] font-bold uppercase tracking-wider px-1 border border-border"
                    style={{ color: getNodeTypeColor(node.node_type) }}
                  >
                    {getNodeTypeLabel(node.node_type)}
                  </span>

                  <span className={['text-[9px] uppercase', statusTextColor].join(' ')}>
                    {status}
                  </span>

                  <div className="flex-1" />

                  {isWhatIfActive && !isRemoved && (
                    <button
                      className="text-[9px] text-fg-dim hover:text-blood opacity-0 group-hover:opacity-100"
                      onClick={(e) => { e.stopPropagation(); onRemoveNode(node.id) }}
                    >
                      [x]
                    </button>
                  )}
                </div>

                <div className="text-xs text-fg">
                  {node.label || '(untitled)'}
                </div>

                {node.body && (
                  <div className="text-[10px] text-fg-dim mt-1">
                    {truncate(node.body, 120)}
                  </div>
                )}

                {node.source && (
                  <div className="text-[9px] text-fg-dim mt-1 italic">
                    src: {node.source}
                  </div>
                )}
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}

export default FlowView
