import type { HierarchicalNode, NodeStatus, WeakLink } from '../engine/types'
import { getNodeTypeLabel, getNodeTypeColor } from '../engine/types'
import { flattenTree } from '../engine/store'

interface FlowViewProps {
  nodes: HierarchicalNode[]
  labeling: Record<string, NodeStatus>
  weakLinks: WeakLink[]
  deadNodes: string[]
  selectedId: string | null
  onSelect: (id: string | null) => void
}

function truncate(text: string, max: number): string {
  if (text.length <= max) return text
  return text.slice(0, max) + '...'
}

export function FlowView({
  nodes, labeling, weakLinks, deadNodes, selectedId, onSelect,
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
                  'border border-border border-l-2 p-2 cursor-pointer',
                  statusColor,
                  isDead ? 'opacity-40' : '',
                  isSelected ? 'bg-bg-secondary' : 'hover:bg-bg-secondary/50',
                  isWeak ? 'border-dashed' : '',
                ].filter(Boolean).join(' ')}
                style={{ marginLeft: `${depth * 20}px` }}
                onClick={() => onSelect(node.id)}
              >
                <div className="flex items-center gap-2 mb-1">
                  {/* Type badge */}
                  <span
                    className="text-[9px] font-bold uppercase tracking-wider px-1 border border-border"
                    style={{ color: getNodeTypeColor(node.node_type) }}
                  >
                    {getNodeTypeLabel(node.node_type)}
                  </span>

                  {/* Status dot */}
                  <span className={['text-[9px] uppercase', statusTextColor].join(' ')}>
                    {status}
                  </span>
                </div>

                {/* Label */}
                <div className="text-xs text-fg">
                  {node.label || '(untitled)'}
                </div>

                {/* Body preview */}
                {node.body && (
                  <div className="text-[10px] text-fg-dim mt-1">
                    {truncate(node.body, 120)}
                  </div>
                )}

                {/* Source */}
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
