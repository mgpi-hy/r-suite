import type { HierarchicalNode, NodeType } from '../engine/types'
import { ATTACK_TYPES } from '../engine/types'
import { getDomain, type DomainNodeType } from '../engine/domains'
import { getAllSchemes } from '../engine/schemes'
import { flattenTree } from '../engine/store'

interface NodeDetailProps {
  node: HierarchicalNode | null
  allNodes: HierarchicalNode[]
  domain?: string
  onUpdate: (update: Partial<HierarchicalNode>) => void
}

export function NodeDetail({ node, allNodes, domain = 'ld', onUpdate }: NodeDetailProps) {
  const domainDef = getDomain(domain)
  const nodeTypes: DomainNodeType[] = domainDef?.nodeTypes ?? []
  const schemes = getAllSchemes()
  if (!node) {
    return (
      <div className="flex flex-col h-full">
        <div className="text-[10px] text-amber font-bold uppercase tracking-wider px-2 py-1 border-b border-border">
          Node Detail
        </div>
        <div className="flex-1 flex items-center justify-center text-xs text-fg-dim">
          Select a node to view details
        </div>
      </div>
    )
  }

  const confidence = node.relation_confidence
  const authority = node.relation_authority
  const effectiveStrength = Math.min(confidence, authority)

  const currentTypeStr = node.node_type
    ? (typeof node.node_type === 'string' ? node.node_type : node.node_type.Custom)
    : ''

  return (
    <div className="flex flex-col h-full">
      <div className="text-[10px] text-amber font-bold uppercase tracking-wider px-2 py-1 border-b border-border">
        Node Detail
      </div>
      <div className="flex-1 overflow-y-auto p-3 space-y-3 font-mono">
        {/* Label */}
        <div>
          <label className="text-[10px] text-amber font-bold uppercase tracking-wider block mb-1">
            Label
          </label>
          <input
            type="text"
            value={node.label}
            onChange={(e) => onUpdate({ label: e.target.value })}
            className="w-full text-xs text-fg bg-bg-secondary border border-border px-2 py-1 outline-none focus:border-cyan font-mono"
            placeholder="Node label"
          />
        </div>

        {/* Type */}
        <div>
          <label className="text-[10px] text-amber font-bold uppercase tracking-wider block mb-1">
            Type
          </label>
          <select
            value={currentTypeStr}
            onChange={(e) => {
              const val = e.target.value
              const nt: NodeType | null = val === '' ? null : (val as NodeType)
              onUpdate({ node_type: nt })
            }}
            className="w-full text-xs text-fg bg-bg-secondary border border-border px-2 py-1 outline-none focus:border-cyan font-mono cursor-pointer"
          >
            <option value="">-- untyped --</option>
            {nodeTypes.map(t => (
              <option key={t.id} value={t.id}>
                {t.label} ({t.role})
              </option>
            ))}
          </select>
        </div>

        {/* Body */}
        <div>
          <label className="text-[10px] text-amber font-bold uppercase tracking-wider block mb-1">
            Body
          </label>
          <textarea
            value={node.body ?? ''}
            onChange={(e) => onUpdate({ body: e.target.value || null })}
            className="w-full text-xs text-fg bg-bg-secondary border border-border px-2 py-1 outline-none focus:border-cyan font-mono resize-y min-h-[60px]"
            rows={4}
            placeholder="Argument body text..."
          />
        </div>

        {/* Source */}
        <div>
          <label className="text-[10px] text-amber font-bold uppercase tracking-wider block mb-1">
            Source
          </label>
          <input
            type="text"
            value={node.source ?? ''}
            onChange={(e) => onUpdate({ source: e.target.value || null })}
            className="w-full text-xs text-fg bg-bg-secondary border border-border px-2 py-1 outline-none focus:border-cyan font-mono"
            placeholder="Citation or source"
          />
        </div>

        {/* Scheme */}
        <div>
          <label className="text-[10px] text-amber font-bold uppercase tracking-wider block mb-1">
            Argument Scheme
          </label>
          <select
            value={node.metadata?.scheme ?? ''}
            onChange={(e) => {
              const val = e.target.value
              onUpdate({
                metadata: { ...node.metadata, scheme: val || undefined } as any,
              })
            }}
            className="w-full text-xs text-fg bg-bg-secondary border border-border px-2 py-1 outline-none focus:border-cyan font-mono cursor-pointer"
          >
            <option value="">-- none --</option>
            {schemes.map(s => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
          {node.metadata?.scheme && (() => {
            const scheme = schemes.find(s => s.id === node.metadata.scheme)
            if (!scheme) return null
            return (
              <div className="mt-1 text-[10px] text-fg-dim">
                <div className="mb-1">{scheme.description}</div>
                <div className="text-[9px] text-amber uppercase tracking-wider mb-0.5">Critical Questions:</div>
                {scheme.criticalQuestions.map(cq => (
                  <div key={cq.id} className="pl-2 border-l border-border mb-0.5">
                    <span className="text-fg">{cq.question}</span>
                    <span className="text-fg-dim ml-1">({cq.attackType})</span>
                  </div>
                ))}
              </div>
            )
          })()}
        </div>

        {/* Confidence */}
        <div>
          <label className="text-[10px] text-amber font-bold uppercase tracking-wider block mb-1">
            Confidence: {confidence.toFixed(1)}
          </label>
          <input
            type="range"
            min={0}
            max={1}
            step={0.1}
            value={confidence}
            onChange={(e) => onUpdate({ relation_confidence: parseFloat(e.target.value) })}
            className="w-full accent-cyan"
          />
        </div>

        {/* Authority */}
        <div>
          <label className="text-[10px] text-amber font-bold uppercase tracking-wider block mb-1">
            Authority: {authority.toFixed(1)}
          </label>
          <input
            type="range"
            min={0}
            max={1}
            step={0.1}
            value={authority}
            onChange={(e) => onUpdate({ relation_authority: parseFloat(e.target.value) })}
            className="w-full accent-cyan"
          />
        </div>

        {/* Impact Weights - only for Ultimate-role nodes */}
        {(() => {
          const domainNodeType = nodeTypes.find(t => t.id === currentTypeStr)
          return domainNodeType?.role === 'Ultimate'
        })() && (<div>
          <label className="text-[10px] text-amber font-bold uppercase tracking-wider block mb-1">
            Impact Weights
          </label>
          <div className="space-y-2">
            {(['magnitude', 'probability', 'timeframe', 'reversibility'] as const).map(dim => {
              const val = node.impact_weights?.[dim] ?? null
              return (
                <div key={dim}>
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="text-fg-dim uppercase tracking-wider">{dim}</span>
                    <span className="text-fg font-mono">{val !== null ? val : '--'}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <input
                      type="range"
                      min={1}
                      max={5}
                      step={1}
                      value={val ?? 3}
                      onChange={(e) => {
                        const v = parseInt(e.target.value)
                        onUpdate({
                          impact_weights: {
                            magnitude: node.impact_weights?.magnitude ?? null,
                            probability: node.impact_weights?.probability ?? null,
                            timeframe: node.impact_weights?.timeframe ?? null,
                            reversibility: node.impact_weights?.reversibility ?? null,
                            [dim]: v,
                          },
                        })
                      }}
                      className="flex-1 accent-cyan"
                    />
                    <button
                      className="text-[9px] text-fg-dim hover:text-blood px-1"
                      onClick={() => {
                        onUpdate({
                          impact_weights: {
                            magnitude: node.impact_weights?.magnitude ?? null,
                            probability: node.impact_weights?.probability ?? null,
                            timeframe: node.impact_weights?.timeframe ?? null,
                            reversibility: node.impact_weights?.reversibility ?? null,
                            [dim]: null,
                          },
                        })
                      }}
                      title="Clear"
                    >
                      x
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </div>)}

        {/* Attack Relation */}
        <div>
          <label className="text-[10px] text-amber font-bold uppercase tracking-wider block mb-1">
            Attacks
          </label>
          <select
            value={node.metadata?.attacks ?? ''}
            onChange={(e) => {
              const target = e.target.value
              if (target) {
                onUpdate({
                  metadata: {
                    ...node.metadata,
                    attacks: target,
                    attack_type: node.metadata?.attack_type ?? 'Rebuttal',
                  },
                })
              } else {
                const { attacks: _a, attack_type: _b, ...rest } = node.metadata ?? {}
                onUpdate({ metadata: rest })
              }
            }}
            className="w-full text-xs text-fg bg-bg-secondary border border-border px-2 py-1 outline-none focus:border-cyan font-mono cursor-pointer"
          >
            <option value="">-- none --</option>
            {flattenTree(allNodes).filter(({ node: n }) => n.id !== node.id).map(({ node: n, depth }) => (
              <option key={n.id} value={n.id}>
                {'  '.repeat(depth)}{n.label || '(untitled)'}
              </option>
            ))}
          </select>
          {node.metadata?.attacks && (
            <div className="mt-1 space-y-1">
              <select
                value={node.metadata.attack_type ?? 'Rebuttal'}
                onChange={(e) => {
                  onUpdate({
                    metadata: { ...node.metadata, attack_type: e.target.value },
                  })
                }}
                className="w-full text-xs text-fg bg-bg-secondary border border-border px-2 py-1 outline-none focus:border-cyan font-mono cursor-pointer"
              >
                {ATTACK_TYPES.map(at => (
                  <option key={at.id} value={at.id}>{at.label}</option>
                ))}
              </select>
              <div className="text-[10px] text-fg-dim">
                {ATTACK_TYPES.find(at => at.id === (node.metadata?.attack_type ?? 'Rebuttal'))?.description}
              </div>
              <button
                className="text-[9px] text-blood hover:text-fg border border-border px-2 py-0.5"
                onClick={() => {
                  const { attacks: _a, attack_type: _b, ...rest } = node.metadata ?? {}
                  onUpdate({ metadata: rest })
                }}
              >
                Clear Attack
              </button>
            </div>
          )}
        </div>

        {/* Effective Strength */}
        <div className="border border-border p-2">
          <span className="text-[10px] text-amber font-bold uppercase tracking-wider">
            Effective Strength
          </span>
          <div className="text-sm text-fg-bright font-mono mt-1">
            {effectiveStrength.toFixed(1)}
          </div>
          <div className="w-full bg-bg-secondary h-1 mt-1">
            <div
              className="h-1 transition-all"
              style={{
                width: `${effectiveStrength * 100}%`,
                backgroundColor: effectiveStrength >= 0.7
                  ? 'var(--color-cyan)'
                  : effectiveStrength >= 0.4
                    ? 'var(--color-amber)'
                    : 'var(--color-blood)',
              }}
            />
          </div>
        </div>
      </div>
    </div>
  )
}

export default NodeDetail
