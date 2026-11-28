import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { HierarchicalNode, SpeechEntry } from '../engine/types'
import type { Summary } from '../engine/summary'
import { typeLabel } from '../engine/nodeTypes'

interface DependencyGraphProps {
  nodes: HierarchicalNode[]
  speeches: SpeechEntry[]
  domain: string
  summary: Summary
  selectedId: string | null
  isWhatIfActive: boolean
  removedNodeIds: Set<string>
  onSelect: (id: string) => void
  onToggleRemove: (id: string) => void
}

const W = 168
const H = 40
const GAP_X = 18
const GAP_Y = 46

interface Placed { node: HierarchicalNode; x: number; y: number }

/**
 * Tidy tree layout: leaves take consecutive columns, parents sit over the
 * middle of their children, so support lines never cross. Speech arguments
 * get their own forest to the right; attack edges cross over to their targets.
 */
function layout(roots: HierarchicalNode[], speeches: SpeechEntry[]) {
  const placed = new Map<string, Placed>()
  const support: [string, string][] = []
  let column = 0
  function place(node: HierarchicalNode, depth: number): number {
    let x: number
    if (!node.children.length) {
      x = column++ * (W + GAP_X)
    } else {
      const xs = node.children.map(c => { support.push([node.id, c.id]); return place(c, depth + 1) })
      x = (xs[0] + xs[xs.length - 1]) / 2
    }
    placed.set(node.id, { node, x, y: depth * (H + GAP_Y) })
    return x
  }
  for (const r of roots) place(r, 0)
  const speechCols: { title: string; x: number }[] = []
  for (const s of speeches) {
    if (!s.nodes.length) continue
    column += 0.5
    speechCols.push({ title: `${s.speech} · ${s.side}`, x: column * (W + GAP_X) })
    for (const r of s.nodes) place(r, 1)
  }
  const attacks: [string, string, string][] = []
  for (const p of placed.values()) {
    const t = p.node.metadata.attacks
    if (t && placed.has(t)) attacks.push([p.node.id, t, p.node.metadata.attack_type ?? 'Rebuttal'])
  }
  const width = Math.max(...[...placed.values()].map(p => p.x + W), W)
  const height = Math.max(...[...placed.values()].map(p => p.y + H), H)
  return { placed, support, attacks, speechCols, width, height }
}

export function DependencyGraph({ nodes, speeches, domain, summary, selectedId, isWhatIfActive, removedNodeIds, onSelect, onToggleRemove }: DependencyGraphProps) {
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState({ x: 24, y: 40 })
  const drag = useRef<{ x: number; y: number } | null>(null)
  const svg = useRef<SVGSVGElement>(null)
  const g = useMemo(() => layout(nodes, speeches), [nodes, speeches])
  const size = `${g.width}x${g.height}`

  /** Scale the whole tree into view (never above 1:1), top-left aligned. */
  const fit = useCallback(() => {
    const el = svg.current
    if (!el) return
    const pad = 24
    const [w, h] = size.split('x').map(Number)
    const z = Math.min(1, (el.clientWidth - pad * 2) / w, (el.clientHeight - pad * 2 - 20) / h)
    const zoomed = Math.max(0.25, z)
    setZoom(zoomed)
    setPan({ x: Math.max(pad, (el.clientWidth - w * zoomed) / 2), y: pad + 20 })
  }, [size])
  // Refit when the tree's shape changes, not on every edit.
  useLayoutEffect(fit, [fit])

  if (!g.placed.size) return <p className="rp-pad rp-dim">Nothing to draw yet.</p>

  const stroke = (id: string) => {
    const f = summary.flags.get(id)
    if (f?.removed) return 'var(--color-fg-dim)'
    if (f?.keystone) return 'var(--color-amber)'
    if (f?.state === 'answered' || f?.state === 'fallen') return 'var(--color-blood)'
    if (f?.state === 'contested') return 'var(--color-amber)'
    if (f?.state === 'standing') return 'var(--color-cyan)'
    return 'var(--color-fg-dim)'
  }

  return (
    <div className="rp-graph">
      <div className="rp-graph-tools">
        <button type="button" onClick={() => setZoom(z => Math.min(z * 1.2, 3))}>[+]</button>
        <button type="button" onClick={() => setZoom(z => Math.max(z / 1.2, 0.25))}>[-]</button>
        <button type="button" onClick={fit}>[fit]</button>
        <button type="button" onClick={() => { setZoom(1); setPan({ x: 24, y: 40 }) }}>[1:1]</button>
        <span className="rp-dim">drag to pan · scroll to zoom · <span className="rp-in">─ support</span> · <span className="rp-out">╌ attack</span></span>
      </div>
      <svg
        ref={svg}
        className="rp-graph-canvas"
        onWheel={e => setZoom(z => Math.min(3, Math.max(0.25, z * (e.deltaY < 0 ? 1.1 : 0.9))))}
        onPointerDown={e => { if (e.target === e.currentTarget) { drag.current = { x: e.clientX - pan.x, y: e.clientY - pan.y }; e.currentTarget.setPointerCapture(e.pointerId) } }}
        onPointerMove={e => { if (drag.current) setPan({ x: e.clientX - drag.current.x, y: e.clientY - drag.current.y }) }}
        onPointerUp={() => { drag.current = null }}
        role="img"
        aria-label="Dependency graph"
      >
        <defs>
          <marker id="rp-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0 0L10 5L0 10z" fill="var(--color-blood)" />
          </marker>
        </defs>
        <g transform={`translate(${pan.x} ${pan.y}) scale(${zoom})`}>
          {g.speechCols.map(c => (
            <text key={c.title} x={c.x} y={-14} className="rp-graph-col">{c.title}</text>
          ))}
          {g.support.map(([a, b]) => {
            const p = g.placed.get(a)!, c = g.placed.get(b)!
            const midY = p.y + H + GAP_Y / 2
            return <path key={`${a}-${b}`} d={`M${p.x + W / 2} ${p.y + H}V${midY}H${c.x + W / 2}V${c.y}`} fill="none" stroke="var(--color-border)" />
          })}
          {g.attacks.map(([a, b, type]) => {
            const s = g.placed.get(a)!, t = g.placed.get(b)!
            const x1 = s.x + W / 2, y1 = s.y, x2 = t.x + W / 2, y2 = t.y + H
            return (
              <g key={`atk-${a}`}>
                <path d={`M${x1} ${y1}C${x1} ${y1 - 40} ${x2} ${y2 + 40} ${x2} ${y2}`} fill="none" stroke="var(--color-blood)" strokeDasharray="5 3" markerEnd="url(#rp-arrow)" />
                <text x={(x1 + x2) / 2} y={(y1 + y2) / 2 - 4} className="rp-graph-edge">{type}</text>
              </g>
            )
          })}
          {[...g.placed.values()].map(({ node, x, y }) => {
            const f = summary.flags.get(node.id)
            const isSel = node.id === selectedId
            const label = node.label || '(untitled)'
            return (
              <g key={node.id} transform={`translate(${x} ${y})`} className="rp-graph-node" opacity={f?.removed ? 0.35 : f?.dead ? 0.55 : 1}
                onClick={() => onSelect(node.id)}
                onDoubleClick={() => isWhatIfActive && onToggleRemove(node.id)}>
                <title>{`${typeLabel(node, domain)}: ${label}${f?.state ? ` (${f.state})` : ''}${isWhatIfActive ? '\nDouble-click to cut/restore' : ''}`}</title>
                <rect width={W} height={H} fill="var(--color-bg)" stroke={isSel ? 'var(--color-fg-bright)' : stroke(node.id)} strokeWidth={isSel ? 2 : 1}
                  strokeDasharray={removedNodeIds.has(node.id) ? '4 3' : undefined} />
                <rect width={4} height={H} fill={stroke(node.id)} />
                <text x={10} y={15} className="rp-graph-type">{typeLabel(node, domain)}{f?.keystone ? ' · keystone' : ''}</text>
                <text x={10} y={31} className="rp-graph-label">{label.length > 24 ? `${label.slice(0, 23)}…` : label}</text>
              </g>
            )
          })}
        </g>
      </svg>
    </div>
  )
}

export default DependencyGraph
