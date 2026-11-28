import { useState, useRef, useCallback, useEffect } from 'react'
import type { HierarchicalNode, NodeStatus, WeakLink } from '../engine/types'
import { getNodeTypeLabel, getNodeTypeColor } from '../engine/types'
import { createEmptyNode } from '../engine/store'
import { getSlashCommands, getDomain } from '../engine/domains'
import type { DomainNodeType } from '../engine/domains'
import { hasModelConfig, extractArguments } from '../engine/llm'

interface OutlinerProps {
  nodes: HierarchicalNode[]
  labeling: Record<string, NodeStatus>
  deadNodes: string[]
  weakLinks: WeakLink[]
  selectedId: string | null
  domain: string
  isWhatIfActive: boolean
  removedNodeIds: Set<string>
  onSelect: (id: string | null) => void
  onUpdateNodes: (nodes: HierarchicalNode[]) => void
  onRemoveNode: (id: string) => void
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

function getDepth(nodes: HierarchicalNode[], targetId: string, d: number = 0): number {
  for (const n of nodes) {
    if (n.id === targetId) return d
    const found = getDepth(n.children, targetId, d + 1)
    if (found >= 0) return found
  }
  return -1
}

// Slash command autocomplete dropdown
function SlashMenu({ commands, filter, selectedIdx, onSelect }: {
  commands: { command: string; nodeTypeId: string; label?: string; description?: string }[]
  filter: string
  selectedIdx: number
  onSelect: (cmd: { command: string; nodeTypeId: string }) => void
}) {
  const filtered = commands.filter(c =>
    c.command.startsWith(filter) || (c.label && c.label.toLowerCase().includes(filter.slice(1)))
  )

  if (filtered.length === 0) return null

  return (
    <div className="absolute left-8 top-full z-50 border border-border bg-bg shadow-lg max-h-48 overflow-y-auto w-64">
      {filtered.map((cmd, i) => (
        <div
          key={cmd.command}
          className={`px-2 py-1 text-xs font-mono cursor-pointer flex items-center gap-2 ${
            i === selectedIdx ? 'bg-bg-secondary text-cyan' : 'text-fg-dim hover:bg-bg-secondary/50'
          }`}
          onMouseDown={(e) => { e.preventDefault(); onSelect(cmd) }}
        >
          <span className="text-cyan">{cmd.command}</span>
          <span className="text-fg">{cmd.label}</span>
        </div>
      ))}
    </div>
  )
}

interface OutlinerRowProps {
  node: HierarchicalNode
  depth: number
  labeling: Record<string, NodeStatus>
  deadNodes: string[]
  weakLinks: WeakLink[]
  selectedId: string | null
  collapsed: Set<string>
  isWhatIfActive: boolean
  removedNodeIds: Set<string>
  slashFilter: string | null
  slashIdx: number
  slashCommands: { command: string; nodeTypeId: string; label?: string }[]
  onSelect: (id: string | null) => void
  onToggleCollapse: (id: string) => void
  onLabelChange: (id: string, label: string) => void
  onKeyDown: (e: React.KeyboardEvent, id: string) => void
  onPaste: (e: React.ClipboardEvent, id: string) => void
  onBlur: (id: string) => void
  onRemoveNode: (id: string) => void
  onSlashSelect: (id: string, cmd: { command: string; nodeTypeId: string }) => void
  inputRefs: React.MutableRefObject<Map<string, HTMLInputElement>>
  activeSlashNodeId: string | null
}

function OutlinerRow({
  node, depth, labeling, deadNodes, weakLinks, selectedId,
  collapsed, isWhatIfActive, removedNodeIds,
  slashFilter, slashIdx, slashCommands,
  onSelect, onToggleCollapse, onLabelChange, onKeyDown, onPaste, onBlur,
  onRemoveNode, onSlashSelect,
  inputRefs, activeSlashNodeId,
}: OutlinerRowProps) {
  const status = labeling[node.id] ?? 'Undecided'
  const isDead = deadNodes.includes(node.id)
  const isSelected = selectedId === node.id
  const isCollapsed = collapsed.has(node.id)
  const hasChildren = node.children.length > 0
  const isWeak = weakLinks.some(w => w.source_id === node.id || w.target_id === node.id)
  const isRemoved = isWhatIfActive && removedNodeIds.has(node.id)

  const hasAttack = !!node.metadata?.attacks
  const statusBorderColor = hasAttack
    ? 'border-l-blood'
    : status === 'In'
      ? 'border-l-cyan'
      : status === 'Out'
        ? 'border-l-blood'
        : 'border-l-fg-dim'

  return (
    <>
      <div
        className={[
          'flex items-center gap-2 py-0.5 border-l-2 cursor-pointer relative group',
          statusBorderColor,
          isDead ? 'opacity-40' : '',
          isRemoved ? 'opacity-30 line-through' : '',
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
          onPaste={(e) => onPaste(e, node.id)}
          onBlur={() => onBlur(node.id)}
          onFocus={() => onSelect(node.id)}
          className="flex-1 bg-transparent text-xs text-fg border-none outline-none font-mono min-w-0"
          placeholder="(untitled)"
          spellCheck={false}
        />

        {hasAttack && !isWhatIfActive && (
          <span className="text-[8px] text-blood/70 uppercase tracking-wider flex-shrink-0">
            {node.metadata?.attack_type ?? 'atk'}
          </span>
        )}

        {isWhatIfActive && !isRemoved && (
          <button
            className="text-[9px] text-fg-dim hover:text-blood flex-shrink-0 opacity-0 group-hover:opacity-100"
            onClick={(e) => { e.stopPropagation(); onRemoveNode(node.id) }}
            title="Remove (What-If)"
            style={{ opacity: isSelected ? 1 : undefined }}
          >
            [x]
          </button>
        )}

        {/* Slash command autocomplete */}
        {activeSlashNodeId === node.id && slashFilter && (
          <SlashMenu
            commands={slashCommands}
            filter={slashFilter}
            selectedIdx={slashIdx}
            onSelect={(cmd) => onSlashSelect(node.id, cmd)}
          />
        )}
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
          isWhatIfActive={isWhatIfActive}
          removedNodeIds={removedNodeIds}
          slashFilter={slashFilter}
          slashIdx={slashIdx}
          slashCommands={slashCommands}
          onSelect={onSelect}
          onToggleCollapse={onToggleCollapse}
          onLabelChange={onLabelChange}
          onKeyDown={onKeyDown}
          onPaste={onPaste}
          onBlur={onBlur}
          onRemoveNode={onRemoveNode}
          onSlashSelect={onSlashSelect}
          inputRefs={inputRefs}
          activeSlashNodeId={activeSlashNodeId}
        />
      ))}
    </>
  )
}

const MAX_DEPTH = 5 // 0-indexed, so 6 levels

export function Outliner({
  nodes, labeling, deadNodes, weakLinks, selectedId, domain,
  isWhatIfActive, removedNodeIds,
  onSelect, onUpdateNodes, onRemoveNode,
}: OutlinerProps) {
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set())
  const inputRefs = useRef<Map<string, HTMLInputElement>>(new Map())
  const [focusTarget, setFocusTarget] = useState<string | null>(null)
  const [slashState, setSlashState] = useState<{ nodeId: string; filter: string } | null>(null)
  const [slashIdx, setSlashIdx] = useState(0)

  const domainDef = getDomain(domain)
  const slashCommands = getSlashCommands(domain).map(sc => {
    const nt = domainDef?.nodeTypes?.find((t: DomainNodeType) => t.id === sc.nodeTypeId)
    return { ...sc, label: nt?.label ?? sc.nodeTypeId }
  })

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
    // Track slash command state
    if (label.startsWith('/') && label.length >= 1) {
      setSlashState({ nodeId: id, filter: label })
      setSlashIdx(0)
    } else {
      setSlashState(null)
    }

    const update = (ns: HierarchicalNode[]): HierarchicalNode[] =>
      ns.map(n => n.id === id
        ? { ...n, label }
        : { ...n, children: update(n.children) }
      )
    onUpdateNodes(update(nodes))
  }, [nodes, onUpdateNodes])

  const handleSlashSelect = useCallback((nodeId: string, cmd: { command: string; nodeTypeId: string }) => {
    setSlashState(null)
    const update = (ns: HierarchicalNode[]): HierarchicalNode[] =>
      ns.map(n => n.id === nodeId
        ? { ...n, label: '', node_type: cmd.nodeTypeId as any }
        : { ...n, children: update(n.children) }
      )
    onUpdateNodes(update(nodes))
    setFocusTarget(nodeId)
  }, [nodes, onUpdateNodes])


  const handlePaste = useCallback((e: React.ClipboardEvent, id: string) => {
    const text = e.clipboardData.getData('text/plain')
    if (!text.includes('\n')) return // single line: let default handle it

    e.preventDefault()
    const lines = text.split('\n').map(l => l.trim()).filter(l => l.length > 0)
    if (lines.length === 0) return

    const info = findParentAndIndex(nodes, id)
    if (!info) return

    // First line goes to current node label
    const firstLine = lines[0]
    const newNodes = lines.slice(1).map(line => {
      const n = createEmptyNode(null)
      return { ...n, label: line }
    })

    const newSiblings = [...info.siblings]
    // Update current node's label
    newSiblings[info.index] = { ...newSiblings[info.index], label: firstLine }
    // Insert new nodes after current
    newSiblings.splice(info.index + 1, 0, ...newNodes)

    const result = replaceSiblings(nodes, id, () => newSiblings)
    if (result) {
      onUpdateNodes(result)
      if (newNodes.length > 0) {
        const lastId = newNodes[newNodes.length - 1].id
        onSelect(lastId)
        setFocusTarget(lastId)
      }
    }
  }, [nodes, onUpdateNodes, onSelect])

  const nodesRef = useRef(nodes)
  nodesRef.current = nodes

  const handleBlur = useCallback((id: string) => {
    // Auto-delete empty nodes on blur (slight delay to avoid race with click)
    setTimeout(() => {
      const current = nodesRef.current
      const info = findParentAndIndex(current, id)
      if (!info) return
      const node = info.siblings[info.index]
      if (node.label === '' && node.children.length === 0 && !node.body && !node.source) {
        const newSiblings = info.siblings.filter((_, i) => i !== info.index)
        const result = replaceSiblings(current, id, () => newSiblings)
        if (result) onUpdateNodes(result)
      }
    }, 150)
  }, [onUpdateNodes])

  const onKeyDown = useCallback((e: React.KeyboardEvent, id: string) => {
    // Handle slash command navigation when menu is open
    if (slashState && slashState.nodeId === id) {
      const filtered = slashCommands.filter(c =>
        c.command.startsWith(slashState.filter) || (c.label && c.label.toLowerCase().includes(slashState.filter.slice(1)))
      )
      if (e.key === 'Escape') {
        e.preventDefault()
        setSlashState(null)
        return
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault()
        setSlashIdx(i => Math.min(i + 1, filtered.length - 1))
        return
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault()
        setSlashIdx(i => Math.max(i - 1, 0))
        return
      }
      if ((e.key === 'Enter' || e.key === 'Tab') && filtered.length > 0) {
        e.preventDefault()
        handleSlashSelect(id, filtered[Math.min(slashIdx, filtered.length - 1)])
        return
      }
    }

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
      // Max nesting enforcement
      const currentDepth = getDepth(nodes, id)
      if (currentDepth >= MAX_DEPTH) return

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

    // Node move: Ctrl+Shift+Up/Down
    if (e.ctrlKey && e.shiftKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      e.preventDefault()
      const dir = e.key === 'ArrowUp' ? -1 : 1
      const targetIdx = info.index + dir
      if (targetIdx >= 0 && targetIdx < info.siblings.length) {
        const newSiblings = [...info.siblings]
        const temp = newSiblings[info.index]
        newSiblings[info.index] = newSiblings[targetIdx]
        newSiblings[targetIdx] = temp
        const result = replaceSiblings(nodes, id, () => newSiblings)
        if (result) {
          onUpdateNodes(result)
          setFocusTarget(id)
        }
      }
      return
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
  }, [nodes, onUpdateNodes, onSelect, slashState, slashCommands, handleSlashSelect])

  const [showExtract, setShowExtract] = useState(false)
  const [extractText, setExtractText] = useState('')
  const [extracting, setExtracting] = useState(false)

  async function handleExtract() {
    if (!extractText.trim()) return
    setExtracting(true)
    try {
      const nodeTypes = domainDef?.nodeTypes?.map((t: DomainNodeType) => t.id) ?? []
      const extracted = await extractArguments(extractText, domain, nodeTypes)
      if (extracted.length > 0) {
        onUpdateNodes([...nodes, ...extracted])
      }
      setExtractText('')
      setShowExtract(false)
    } catch (e: any) {
      alert(e.message)
    }
    setExtracting(false)
  }

  return (
    <div className="flex flex-col h-full">
      <div className="text-[10px] text-amber font-bold uppercase tracking-wider px-2 py-1 border-b border-border flex items-center justify-between">
        <span>Outline</span>
        {hasModelConfig() && (
          <button
            className="text-fg-dim hover:text-cyan font-mono text-[9px] uppercase"
            onClick={() => setShowExtract(!showExtract)}
          >
            {showExtract ? '[cancel]' : '[extract]'}
          </button>
        )}
      </div>
      {showExtract && (
        <div className="p-2 border-b border-border space-y-2">
          <textarea
            value={extractText}
            onChange={(e) => setExtractText(e.target.value)}
            className="w-full text-xs text-fg bg-bg-secondary border border-border px-2 py-1 outline-none focus:border-cyan font-mono resize-y min-h-[80px]"
            rows={4}
            placeholder="Paste argument text to extract structure..."
            autoFocus
          />
          <button
            className="text-[10px] text-cyan hover:text-fg-bright uppercase tracking-wider border border-border px-2 py-0.5"
            onClick={handleExtract}
            disabled={extracting}
          >
            {extracting ? 'extracting...' : 'Extract Arguments'}
          </button>
        </div>
      )}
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
              isWhatIfActive={isWhatIfActive}
              removedNodeIds={removedNodeIds}
              slashFilter={slashState?.filter ?? null}
              slashIdx={slashIdx}
              slashCommands={slashCommands}
              onSelect={onSelect}
              onToggleCollapse={onToggleCollapse}
              onLabelChange={onLabelChange}
              onKeyDown={onKeyDown}
              onPaste={handlePaste}
              onBlur={handleBlur}
              onRemoveNode={onRemoveNode}
              onSlashSelect={handleSlashSelect}
              inputRefs={inputRefs}
              activeSlashNodeId={slashState?.nodeId ?? null}
            />
          ))
        )}
      </div>
    </div>
  )
}

export default Outliner
