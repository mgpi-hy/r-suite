import { useState, useRef, useCallback, useEffect } from 'react'
import type { HierarchicalNode, NodeStatus, WeakLink } from '../engine/types'
import { getNodeTypeLabel, getNodeTypeColor } from '../engine/types'
import { createEmptyNode } from '../engine/store'

interface OutlinerProps {
  nodes: HierarchicalNode[]
  labeling: Record<string, NodeStatus>
  deadNodes: string[]
  weakLinks: WeakLink[]
  selectedId: string | null
  onSelect: (id: string | null) => void
  onUpdateNodes: (nodes: HierarchicalNode[]) => void
}

function findParentAndIndex(
  nodes: HierarchicalNode[],
  targetId: string,
  parent: HierarchicalNode | null = null,
): { parent: HierarchicalNode | null; index: number; siblings: HierarchicalNode[] } | null {
  for (let i = 0; i < nodes.length; i++) {
    if (nodes[i].id === targetId) {
      return { parent, index: i, siblings: nodes }
    }
    const found = findParentAndIndex(nodes[i].children, targetId, nodes[i])
    if (found) return found
  }
  return null
}

function replaceSiblings(
  nodes: HierarchicalNode[],
  targetId: string,
  updater: (siblings: HierarchicalNode[], index: number) => HierarchicalNode[],
): HierarchicalNode[] | null {
  for (let i = 0; i < nodes.length; i++) {
    if (nodes[i].id === targetId) {
      return updater(nodes, i)
    }
    const result = replaceSiblings(nodes[i].children, targetId, updater)
    if (result !== null) {
      return nodes.map((n, idx) =>
        idx === i ? { ...n, children: result } : n
      )
    }
  }
  return null
}

interface OutlinerRowProps {
  node: HierarchicalNode
  depth: number
  labeling: Record<string, NodeStatus>
  deadNodes: string[]
  weakLinks: WeakLink[]
  selectedId: string | null
  collapsed: Set<string>
  onSelect: (id: string | null) => void
  onToggleCollapse: (id: string) => void
  onLabelChange: (id: string, label: string) => void
  onKeyDown: (e: React.KeyboardEvent, id: string) => void
  inputRefs: React.MutableRefObject<Map<string, HTMLInputElement>>
}

function OutlinerRow({
  node, depth, labeling, deadNodes, weakLinks, selectedId,
  collapsed, onSelect, onToggleCollapse, onLabelChange, onKeyDown, inputRefs,
}: OutlinerRowProps) {
  const status = labeling[node.id] ?? 'Undecided'
  const isDead = deadNodes.includes(node.id)
  const isSelected = selectedId === node.id
  const isCollapsed = collapsed.has(node.id)
  const hasChildren = node.children.length > 0
  const isWeak = weakLinks.some(w => w.source_id === node.id || w.target_id === node.id)

  const statusBorderColor = status === 'In'
    ? 'border-l-cyan'
    : status === 'Out'
      ? 'border-l-blood'
      : 'border-l-fg-dim'

  return (
    <>
      <div
        className={[
          'flex items-center gap-2 py-0.5 border-l-2 cursor-pointer',
          statusBorderColor,
          isDead ? 'opacity-40' : '',
          isSelected ? 'bg-bg-secondary' : 'hover:bg-bg-secondary/50',
          isWeak ? 'border-b border-b-rust/30 border-dashed' : '',
        ].filter(Boolean).join(' ')}
        style={{ paddingLeft: `${depth * 16 + 8}px` }}
        onClick={() => onSelect(node.id)}
      >
        <button
          className="w-4 h-4 flex items-center justify-center text-fg-dim hover:text-cyan text-xs flex-shrink-0"
          onClick={(e) => {
            e.stopPropagation()
            if (hasChildren) onToggleCollapse(node.id)
          }}
        >
          {hasChildren ? (isCollapsed ? '+' : '-') : '\u00b7'}
        </button>

        <span
          className="text-[9px] font-bold uppercase tracking-wider px-1 border border-border flex-shrink-0"
          style={{ color: getNodeTypeColor(node.node_type) }}
        >
          {getNodeTypeLabel(node.node_type)}
        </span>

        <input
          ref={(el) => {
            if (el) inputRefs.current.set(node.id, el)
          }}
          type="text"
          value={node.label}
          onChange={(e) => onLabelChange(node.id, e.target.value)}
          onKeyDown={(e) => onKeyDown(e, node.id)}
          onFocus={() => onSelect(node.id)}
          className="flex-1 bg-transparent text-xs text-fg border-none outline-none font-mono min-w-0"
          placeholder="(untitled)"
          spellCheck={false}
        />
      </div>

      {!isCollapsed && node.children.map(child => (
        <OutlinerRow
          key={child.id}
          node={child}
          depth={depth + 1}
          labeling={labeling}
          deadNodes={deadNodes}
          weakLinks={weakLinks}
          selectedId={selectedId}
          collapsed={collapsed}
          onSelect={onSelect}
          onToggleCollapse={onToggleCollapse}
          onLabelChange={onLabelChange}
          onKeyDown={onKeyDown}
          inputRefs={inputRefs}
        />
      ))}
    </>
  )
}

export function Outliner({
  nodes, labeling, deadNodes, weakLinks, selectedId, onSelect, onUpdateNodes,
}: OutlinerProps) {
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set())
  const inputRefs = useRef<Map<string, HTMLInputElement>>(new Map())
  const [focusTarget, setFocusTarget] = useState<string | null>(null)

  useEffect(() => {
    if (focusTarget) {
      const el = inputRefs.current.get(focusTarget)
      if (el) {
        el.focus()
        setFocusTarget(null)
      }
    }
  }, [focusTarget, nodes])

  const onToggleCollapse = useCallback((id: string) => {
    setCollapsed(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }, [])

  const onLabelChange = useCallback((id: string, label: string) => {
    const update = (ns: HierarchicalNode[]): HierarchicalNode[] =>
      ns.map(n => n.id === id
        ? { ...n, label }
        : { ...n, children: update(n.children) }
      )
    onUpdateNodes(update(nodes))
  }, [nodes, onUpdateNodes])

  const onKeyDown = useCallback((e: React.KeyboardEvent, id: string) => {
    const info = findParentAndIndex(nodes, id)
    if (!info) return

    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      const newNode = createEmptyNode(null)
      const newSiblings = [...info.siblings]
      newSiblings.splice(info.index + 1, 0, newNode)
      const result = replaceSiblings(nodes, id, () => newSiblings)
      if (result) {
        onUpdateNodes(result)
        onSelect(newNode.id)
        setFocusTarget(newNode.id)
      }
    }

    if (e.key === 'Tab' && !e.shiftKey) {
      e.preventDefault()
      if (info.index > 0) {
        const prevSibling = info.siblings[info.index - 1]
        const currentNode = info.siblings[info.index]
        const newSiblings = info.siblings.filter((_, i) => i !== info.index)
        const newPrevSibling = {
          ...prevSibling,
          children: [...prevSibling.children, currentNode],
        }
        const updatedSiblings = newSiblings.map(n =>
          n.id === prevSibling.id ? newPrevSibling : n
        )
        const result = replaceSiblings(nodes, prevSibling.id, () => updatedSiblings)
        if (result) {
          onUpdateNodes(result)
          setCollapsed(prev => {
            const next = new Set(prev)
            next.delete(prevSibling.id)
            return next
          })
        }
      }
    }

    if (e.key === 'Tab' && e.shiftKey) {
      e.preventDefault()
      if (info.parent) {
        const parentInfo = findParentAndIndex(nodes, info.parent.id)
        if (parentInfo) {
          const currentNode = info.siblings[info.index]
          const newParent = {
            ...info.parent,
            children: info.parent.children.filter(c => c.id !== id),
          }
          const newGrandSiblings = [...parentInfo.siblings]
          const parentIdx = newGrandSiblings.findIndex(n => n.id === info.parent!.id)
          newGrandSiblings[parentIdx] = newParent
          newGrandSiblings.splice(parentIdx + 1, 0, currentNode)
          const result = replaceSiblings(nodes, info.parent.id, () => newGrandSiblings)
          if (result) onUpdateNodes(result)
        }
      }
    }

    if (e.key === 'Backspace') {
      const input = e.target as HTMLInputElement
      if (input.value === '') {
        e.preventDefault()
        const currentNode = info.siblings[info.index]
        if (currentNode.children.length === 0) {
          const newSiblings = info.siblings.filter((_, i) => i !== info.index)
          const result = replaceSiblings(nodes, id, () => newSiblings)
          if (result) {
            onUpdateNodes(result)
            if (info.index > 0) {
              const prevId = info.siblings[info.index - 1].id
              onSelect(prevId)
              setFocusTarget(prevId)
            } else if (info.parent) {
              onSelect(info.parent.id)
              setFocusTarget(info.parent.id)
            }
          }
        }
      }
    }
  }, [nodes, onUpdateNodes, onSelect])

  return (
    <div className="flex flex-col h-full">
      <div className="text-[10px] text-amber font-bold uppercase tracking-wider px-2 py-1 border-b border-border">
        Outline
      </div>
      <div className="flex-1 overflow-y-auto font-mono">
        {nodes.length === 0 ? (
          <div className="text-xs text-fg-dim p-4 text-center">
            No nodes. Press Enter to add one.
          </div>
        ) : (
          nodes.map(node => (
            <OutlinerRow
              key={node.id}
              node={node}
              depth={0}
              labeling={labeling}
              deadNodes={deadNodes}
              weakLinks={weakLinks}
              selectedId={selectedId}
              collapsed={collapsed}
              onSelect={onSelect}
              onToggleCollapse={onToggleCollapse}
              onLabelChange={onLabelChange}
              onKeyDown={onKeyDown}
              inputRefs={inputRefs}
            />
          ))
        )}
      </div>
    </div>
  )
}

export default Outliner
