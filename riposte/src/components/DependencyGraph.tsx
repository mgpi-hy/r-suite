import { useState, useMemo, useCallback } from 'react'
import type { HierarchicalNode, NodeStatus, WeakLink } from '../engine/types'

interface DependencyGraphProps {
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

interface LayoutNode {
  id: string
  label: string
  x: number
  y: number
  status: NodeStatus
  isDead: boolean
  isRemoved: boolean
}

interface LayoutEdge {
  fromId: string
  toId: string
  x1: number
  y1: number
  x2: number
  y2: number
  isWeak: boolean
  isAttack: boolean
  attackType?: string
}

const NODE_W = 140
const NODE_H = 32
const H_GAP = 24
const V_GAP = 48

function truncateLabel(text: string, max: number): string {
  if (text.length <= max) return text
  return text.slice(0, max) + '...'
}

function computeLayout(
  roots: HierarchicalNode[],
  labeling: Record<string, NodeStatus>,
  deadNodes: string[],
  weakLinks: WeakLink[],
  removedNodeIds: Set<string>,
  isWhatIfActive: boolean,
): { layoutNodes: LayoutNode[]; layoutEdges: LayoutEdge[] } {
  const layoutNodes: LayoutNode[] = []
  const layoutEdges: LayoutEdge[] = []
  const positions = new Map<string, { x: number; y: number }>()
  const depthCounts = new Map<number, number>()

  function traverse(node: HierarchicalNode, depth: number, parentId: string | null) {
    const count = depthCounts.get(depth) ?? 0
    depthCounts.set(depth, count + 1)

    const x = count * (NODE_W + H_GAP) + NODE_W / 2
    const y = depth * (NODE_H + V_GAP) + NODE_H / 2 + 20

    positions.set(node.id, { x, y })
    layoutNodes.push({
      id: node.id,
      label: node.label || '(untitled)',
      x,
      y,
      status: labeling[node.id] ?? 'Undecided',
      isDead: deadNodes.includes(node.id),
      isRemoved: isWhatIfActive && removedNodeIds.has(node.id),
    })

    if (parentId) {
      const parentPos = positions.get(parentId)!
      layoutEdges.push({
        fromId: parentId,
        toId: node.id,
        x1: parentPos.x,
        y1: parentPos.y + NODE_H / 2,
        x2: x,
        y2: y - NODE_H / 2,
        isWeak: false,
        isAttack: false,
      })
    }

    for (const child of node.children) {
      traverse(child, depth + 1, node.id)
    }
  }

  for (const root of roots) {
    traverse(root, 0, null)
  }

  for (const wl of weakLinks) {
    const srcPos = positions.get(wl.source_id)
    const tgtPos = positions.get(wl.target_id)
    if (srcPos && tgtPos) {
      layoutEdges.push({
        fromId: wl.source_id,
        toId: wl.target_id,
        x1: srcPos.x,
        y1: srcPos.y,
        x2: tgtPos.x,
        y2: tgtPos.y,
        isWeak: true,
        isAttack: false,
      })
    }
  }

  // Extract attack edges from node metadata
  function scanAttacks(node: HierarchicalNode) {
    if (node.metadata?.attacks) {
      const srcPos = positions.get(node.id)
      const tgtPos = positions.get(node.metadata.attacks)
      if (srcPos && tgtPos) {
        layoutEdges.push({
          fromId: node.id,
          toId: node.metadata.attacks,
          x1: srcPos.x,
          y1: srcPos.y,
          x2: tgtPos.x,
          y2: tgtPos.y,
          isWeak: false,
          isAttack: true,
          attackType: node.metadata.attack_type ?? 'Rebuttal',
        })
      }
    }
    for (const child of node.children) scanAttacks(child)
  }
  for (const root of roots) scanAttacks(root)

  return { layoutNodes, layoutEdges }
}

export function DependencyGraph({
  nodes, labeling, weakLinks, deadNodes, selectedId,
  isWhatIfActive, removedNodeIds,
  onSelect, onRemoveNode,
}: DependencyGraphProps) {
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [dragging, setDragging] = useState(false)
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 })

  const { layoutNodes, layoutEdges } = useMemo(
    () => computeLayout(nodes, labeling, deadNodes, weakLinks, removedNodeIds, isWhatIfActive),
    [nodes, labeling, deadNodes, weakLinks, removedNodeIds, isWhatIfActive],
  )

  const maxX = layoutNodes.reduce((m, n) => Math.max(m, n.x + NODE_W / 2), 200)
  const maxY = layoutNodes.reduce((m, n) => Math.max(m, n.y + NODE_H / 2), 200)
  const svgWidth = maxX + 40
  const svgHeight = maxY + 40

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if (e.button === 0) {
      setDragging(true)
      setDragStart({ x: e.clientX - pan.x, y: e.clientY - pan.y })
    }
  }, [pan])

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (dragging) {
      setPan({ x: e.clientX - dragStart.x, y: e.clientY - dragStart.y })
    }
  }, [dragging, dragStart])

  const handleMouseUp = useCallback(() => {
    setDragging(false)
  }, [])

  const statusFill = (status: NodeStatus) => {
    switch (status) {
      case 'In': return 'var(--color-cyan)'
      case 'Out': return 'var(--color-blood)'
      default: return 'var(--color-fg-dim)'
    }
  }

  return (
    <div className="flex flex-col h-full">
      <div className="text-[10px] text-amber font-bold uppercase tracking-wider px-2 py-1 border-b border-border flex items-center justify-between">
        <span>Dependency Graph</span>
        <div className="flex gap-1">
          <button
            className="text-fg-dim hover:text-cyan border border-border px-1 font-mono text-[10px]"
            onClick={() => setZoom(z => Math.min(z + 0.2, 3))}
          >
            [+]
          </button>
          <button
            className="text-fg-dim hover:text-cyan border border-border px-1 font-mono text-[10px]"
            onClick={() => setZoom(z => Math.max(z - 0.2, 0.2))}
          >
            [-]
          </button>
          <button
            className="text-fg-dim hover:text-cyan border border-border px-1 font-mono text-[10px]"
            onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }) }}
          >
            [1:1]
          </button>
        </div>
      </div>
      <div
        className="flex-1 overflow-hidden bg-bg cursor-grab"
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
      >
        {layoutNodes.length === 0 ? (
          <div className="flex items-center justify-center h-full text-xs text-fg-dim font-mono">
            No nodes to visualize
          </div>
        ) : (
          <svg
            width="100%"
            height="100%"
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            style={{
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              transformOrigin: '0 0',
            }}
          >
            <defs>
              <marker id="attack-arrow" viewBox="0 0 10 10" refX="10" refY="5"
                markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 0 L 10 5 L 0 10 z" fill="var(--color-blood)" />
              </marker>
            </defs>
            {layoutEdges.map((edge, i) => (
              <g key={`edge-${i}`}>
                <line
                  x1={edge.x1}
                  y1={edge.y1}
                  x2={edge.x2}
                  y2={edge.y2}
                  stroke={
                    edge.isAttack ? 'var(--color-blood)'
                    : edge.isWeak ? 'var(--color-rust)'
                    : 'var(--color-border)'
                  }
                  strokeWidth={edge.isAttack ? 1.5 : 1}
                  strokeDasharray={edge.isAttack ? '6 3' : edge.isWeak ? '4 2' : 'none'}
                  markerEnd={edge.isAttack ? 'url(#attack-arrow)' : undefined}
                />
                {edge.isAttack && edge.attackType && (
                  <text
                    x={(edge.x1 + edge.x2) / 2}
                    y={(edge.y1 + edge.y2) / 2 - 4}
                    textAnchor="middle"
                    fill="var(--color-blood)"
                    fontSize={8}
                    fontFamily="'JetBrains Mono', monospace"
                  >
                    {edge.attackType}
                  </text>
                )}
              </g>
            ))}

            {layoutNodes.map(ln => {
              const isSelected = selectedId === ln.id
              return (
                <g
                  key={ln.id}
                  opacity={ln.isDead ? 0.4 : ln.isRemoved ? 0.3 : 1}
                  cursor="pointer"
                  onClick={(e) => {
                    e.stopPropagation()
                    onSelect(ln.id)
                  }}
                >
                  <rect
                    x={ln.x - NODE_W / 2}
                    y={ln.y - NODE_H / 2}
                    width={NODE_W}
                    height={NODE_H}
                    fill="var(--color-bg)"
                    stroke={isSelected ? 'var(--color-cyan)' : ln.isRemoved ? 'var(--color-rust)' : 'var(--color-border)'}
                    strokeWidth={isSelected ? 2 : 1}
                    strokeDasharray={ln.isRemoved ? '4 2' : 'none'}
                  />
                  <rect
                    x={ln.x - NODE_W / 2}
                    y={ln.y - NODE_H / 2}
                    width={3}
                    height={NODE_H}
                    fill={statusFill(ln.status)}
                  />
                  <text
                    x={ln.x}
                    y={ln.y + 1}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fill="var(--color-fg)"
                    fontSize={10}
                    fontFamily="'JetBrains Mono', monospace"
                    textDecoration={ln.isRemoved ? 'line-through' : 'none'}
                  >
                    {truncateLabel(ln.label, 20)}
                  </text>

                  {/* What-If remove button */}
                  {isWhatIfActive && !ln.isRemoved && isSelected && (
                    <g
                      onClick={(e) => {
                        e.stopPropagation()
                        onRemoveNode(ln.id)
                      }}
                      cursor="pointer"
                    >
                      <rect
                        x={ln.x + NODE_W / 2 - 14}
                        y={ln.y - NODE_H / 2 - 2}
                        width={16}
                        height={14}
                        fill="var(--color-bg)"
                        stroke="var(--color-blood)"
                        strokeWidth={1}
                      />
                      <text
                        x={ln.x + NODE_W / 2 - 6}
                        y={ln.y - NODE_H / 2 + 7}
                        textAnchor="middle"
                        dominantBaseline="middle"
                        fill="var(--color-blood)"
                        fontSize={8}
                        fontFamily="'JetBrains Mono', monospace"
                      >
                        x
                      </text>
                    </g>
                  )}
                </g>
              )
            })}
          </svg>
        )}
      </div>
    </div>
  )
}

export default DependencyGraph
