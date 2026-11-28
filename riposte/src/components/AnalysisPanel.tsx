import { useState, useMemo } from 'react'
import type { HierarchicalNode, EngineResult } from '../engine/types'
import { findNode, flattenTree, updateNodeInTree } from '../engine/store'
import { generateGapAnalysis, type GapAnalysisResult } from '../engine/schemes'
import { hasModelConfig, suggestGaps, inferRelations } from '../engine/llm'

interface AnalysisPanelProps {
  result: EngineResult | null
  nodes: HierarchicalNode[]
  selectedId: string | null
  onSelect: (id: string | null) => void
  onSimulate: (nodeId: string) => void
  onUpdateNodes?: (nodes: HierarchicalNode[]) => void
}

function NodeLabel({ nodes, id, onSelect }: {
  nodes: HierarchicalNode[]
  id: string
  onSelect: (id: string | null) => void
}) {
  const node = findNode(nodes, id)
  return (
    <span
      className="text-fg-dim hover:text-cyan cursor-pointer underline decoration-dotted"
      onClick={() => onSelect(id)}
    >
      {node?.label || id.slice(0, 8)}
    </span>
  )
}

function CollapsibleSection({ title, count, children, defaultOpen }: {
  title: string
  count: number
  children: React.ReactNode
  defaultOpen?: boolean
}) {
  const [open, setOpen] = useState(defaultOpen ?? false)
  return (
    <div className="border border-border">
      <button
        className="w-full text-left px-2 py-1 flex items-center justify-between hover:bg-bg-secondary/50"
        onClick={() => setOpen(!open)}
      >
        <span className="text-[10px] text-amber font-bold uppercase tracking-wider">
          {title}
        </span>
        <span className="text-[10px] text-fg-dim font-mono">
          {count} {open ? '[-]' : '[+]'}
        </span>
      </button>
      {open && (
        <div className="border-t border-border p-2 space-y-2">
          {children}
        </div>
      )}
    </div>
  )
}

export function AnalysisPanel({ result, nodes, selectedId: _selectedId, onSelect, onSimulate, onUpdateNodes }: AnalysisPanelProps) {
  // Gap analysis for all scheme-tagged nodes
  const gapResults = useMemo(() => {
    const allNodes = flattenTree(nodes)
    const results: { node: HierarchicalNode; gaps: GapAnalysisResult[] }[] = []
    for (const { node } of allNodes) {
      if (node.metadata?.scheme) {
        const gaps = generateGapAnalysis(nodes, node.metadata.scheme, node.id)
        if (gaps.length > 0) {
          results.push({ node, gaps })
        }
      }
    }
    return results
  }, [nodes])

  const totalGaps = gapResults.reduce(
    (sum, r) => sum + r.gaps.filter(g => g.status === 'gap').length, 0
  )

  if (!result) {
    return (
      <div className="flex flex-col h-full">
        <div className="text-[10px] text-amber font-bold uppercase tracking-wider px-2 py-1 border-b border-border">
          Analysis
        </div>
        <div className="flex-1 flex items-center justify-center text-xs text-fg-dim">
          Run evaluation to see analysis
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full">
      <div className="text-[10px] text-amber font-bold uppercase tracking-wider px-2 py-1 border-b border-border flex items-center justify-between">
        <span>Analysis</span>
        <span className="text-fg-dim font-mono normal-case">{result.computation_ms}ms</span>
      </div>
      <div className="flex-1 overflow-y-auto p-2 space-y-2 font-mono">

        {/* Keystone */}
        {result.keystone && (
          <div className="border border-border p-2">
            <div className="text-[10px] text-amber font-bold uppercase tracking-wider mb-1">
              Keystone
            </div>
            <div className="text-xs text-fg space-y-1">
              <div>
                <NodeLabel nodes={nodes} id={result.keystone.node_id} onSelect={onSelect} />
              </div>
              <div className="text-fg-dim">
                Impact: {result.keystone.impact_score.toFixed(2)} | Affected: {result.keystone.impact_count}
              </div>
              <div className="text-[10px] text-fg-dim">{result.keystone.description}</div>
              <button
                className="text-[10px] text-cyan hover:text-fg-bright uppercase tracking-wider border border-border px-2 py-0.5 mt-1"
                onClick={() => onSimulate(result.keystone!.node_id)}
              >
                Simulate Removal
              </button>
            </div>
          </div>
        )}

        {/* Vulnerabilities */}
        <CollapsibleSection title="Vulnerabilities" count={result.vulnerabilities.length}>
          {result.vulnerabilities
            .sort((a, b) => b.impact_score - a.impact_score)
            .map((v, i) => (
              <div key={i} className="text-xs text-fg border-b border-border/50 pb-1 last:border-b-0">
                <div>
                  <NodeLabel nodes={nodes} id={v.node_id} onSelect={onSelect} />
                  <span className="text-fg-dim ml-2">
                    score: {v.impact_score.toFixed(2)} ({v.impact_count} affected)
                  </span>
                </div>
                <div className="text-[10px] text-fg-dim">{v.description}</div>
              </div>
            ))}
          {result.vulnerabilities.length === 0 && (
            <div className="text-[10px] text-fg-dim">None detected</div>
          )}
        </CollapsibleSection>

        {/* Weak Links */}
        <CollapsibleSection title="Weak Links" count={result.weak_links.length}>
          {result.weak_links.map((w, i) => (
            <div key={i} className="text-xs text-fg border-b border-border/50 pb-1 last:border-b-0">
              <div>
                <NodeLabel nodes={nodes} id={w.source_id} onSelect={onSelect} />
                <span className="text-fg-dim mx-1">{'->'}</span>
                <NodeLabel nodes={nodes} id={w.target_id} onSelect={onSelect} />
              </div>
              <div className="text-[10px] text-fg-dim">
                strength: {w.effective_strength.toFixed(2)} | weak: {w.weak_dimension}
              </div>
            </div>
          ))}
          {result.weak_links.length === 0 && (
            <div className="text-[10px] text-fg-dim">None detected</div>
          )}
        </CollapsibleSection>

        {/* Linear Chains */}
        <CollapsibleSection title="Linear Chains" count={result.linear_chains.length}>
          {result.linear_chains.map((chain, i) => (
            <div key={i} className="text-xs text-fg border-b border-border/50 pb-1 last:border-b-0">
              <div className="flex flex-wrap gap-1 items-center">
                {chain.path.map((id, j) => (
                  <span key={id}>
                    {j > 0 && <span className="text-fg-dim mx-0.5">{'->'}</span>}
                    <NodeLabel nodes={nodes} id={id} onSelect={onSelect} />
                  </span>
                ))}
              </div>
              <div className="text-[10px] text-fg-dim">{chain.description}</div>
            </div>
          ))}
          {result.linear_chains.length === 0 && (
            <div className="text-[10px] text-fg-dim">None detected</div>
          )}
        </CollapsibleSection>

        {/* Chokepoints */}
        <CollapsibleSection title="Chokepoints" count={result.chokepoints.length}>
          {result.chokepoints.map((cp, i) => (
            <div key={i} className="text-xs text-fg border-b border-border/50 pb-1 last:border-b-0">
              <div>
                <NodeLabel nodes={nodes} id={cp.node_id} onSelect={onSelect} />
                <span className="text-fg-dim ml-1">
                  sole supporter:{' '}
                  <NodeLabel nodes={nodes} id={cp.sole_supporter_id} onSelect={onSelect} />
                </span>
              </div>
              <div className="text-[10px] text-fg-dim">
                criticality: {cp.criticality.toFixed(2)}
              </div>
            </div>
          ))}
          {result.chokepoints.length === 0 && (
            <div className="text-[10px] text-fg-dim">None detected</div>
          )}
        </CollapsibleSection>

        {/* Dead Nodes */}
        <CollapsibleSection title="Dead Nodes" count={result.dead_nodes.length}>
          {result.dead_nodes.map(id => (
            <div key={id} className="text-xs">
              <NodeLabel nodes={nodes} id={id} onSelect={onSelect} />
            </div>
          ))}
          {result.dead_nodes.length === 0 && (
            <div className="text-[10px] text-fg-dim">None detected</div>
          )}
        </CollapsibleSection>

        {/* Paradigm Warnings */}
        <CollapsibleSection title="Paradigm Warnings" count={result.paradigm_warnings.length}>
          {result.paradigm_warnings.map((pw, i) => (
            <div key={i} className="text-xs text-fg border-b border-border/50 pb-1 last:border-b-0">
              <div className="text-rust-bright font-bold text-[10px] uppercase">{pw.warning_type}</div>
              <div className="text-fg-dim">{pw.description}</div>
            </div>
          ))}
          {result.paradigm_warnings.length === 0 && (
            <div className="text-[10px] text-fg-dim">None</div>
          )}
        </CollapsibleSection>

        {/* Constraint Violations */}
        {result.constraint_violations.length > 0 && (
          <CollapsibleSection title="Constraint Violations" count={result.constraint_violations.length}>
            {result.constraint_violations.map((cv, i) => (
              <div key={i} className="text-xs text-fg border-b border-border/50 pb-1 last:border-b-0">
                <div className="text-blood text-[10px]">{cv.description}</div>
              </div>
            ))}
          </CollapsibleSection>
        )}

        {/* Gap Analysis */}
        {gapResults.length > 0 && (
          <CollapsibleSection title="Scheme Gap Analysis" count={totalGaps} defaultOpen={totalGaps > 0}>
            {gapResults.map(({ node, gaps }) => (
              <div key={node.id} className="border-b border-border/50 pb-2 last:border-b-0 space-y-1">
                <div className="text-xs">
                  <NodeLabel nodes={nodes} id={node.id} onSelect={onSelect} />
                  <span className="text-fg-dim ml-1 text-[10px]">({node.metadata?.scheme})</span>
                </div>
                {gaps.map(gap => (
                  <div
                    key={gap.questionId}
                    className={`pl-2 border-l-2 text-[10px] ${
                      gap.status === 'gap'
                        ? 'border-l-rust text-fg'
                        : 'border-l-cyan text-fg-dim'
                    }`}
                  >
                    <div className="flex items-start gap-1">
                      <span className={`font-bold flex-shrink-0 ${
                        gap.status === 'gap' ? 'text-rust-bright' : 'text-cyan'
                      }`}>
                        {gap.status === 'gap' ? 'GAP' : 'OK'}
                      </span>
                      <span>{gap.question}</span>
                    </div>
                    {gap.status === 'addressed' && gap.addressedBy && (
                      <div className="text-fg-dim ml-4">
                        addressed by: <NodeLabel nodes={nodes} id={gap.addressedBy} onSelect={onSelect} />
                      </div>
                    )}
                    <div className="text-fg-dim ml-4">
                      attack type: {gap.attackType}
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </CollapsibleSection>
        )}

        {/* LLM-Powered Analysis */}
        {hasModelConfig() && (
          <LLMSection nodes={nodes} onSelect={onSelect} onUpdateNodes={onUpdateNodes} />
        )}
      </div>
    </div>
  )
}

function LLMSection({ nodes, onSelect, onUpdateNodes }: {
  nodes: HierarchicalNode[]
  onSelect: (id: string | null) => void
  onUpdateNodes?: (nodes: HierarchicalNode[]) => void
}) {
  const [gapResults, setGapResults] = useState<string[]>([])
  const [attackSuggestions, setAttackSuggestions] = useState<{ sourceId: string; targetId: string; attackType: string }[]>([])
  const [loading, setLoading] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function handleSuggestGaps() {
    setLoading('gaps')
    setError(null)
    try {
      const gaps = await suggestGaps(nodes, '')
      setGapResults(gaps)
    } catch (e: any) {
      setError(e.message)
    }
    setLoading(null)
  }

  async function handleSuggestAttacks() {
    setLoading('attacks')
    setError(null)
    try {
      const attacks = await inferRelations(nodes)
      setAttackSuggestions(attacks)
    } catch (e: any) {
      setError(e.message)
    }
    setLoading(null)
  }

  function handleAcceptAttack(suggestion: { sourceId: string; targetId: string; attackType: string }) {
    if (!onUpdateNodes) return
    const updated = updateNodeInTree(nodes, suggestion.sourceId, {
      metadata: {
        ...findNode(nodes, suggestion.sourceId)?.metadata,
        attacks: suggestion.targetId,
        attack_type: suggestion.attackType,
      },
    })
    onUpdateNodes(updated)
    setAttackSuggestions(prev => prev.filter(s => s.sourceId !== suggestion.sourceId || s.targetId !== suggestion.targetId))
  }

  return (
    <div className="border border-border p-2 space-y-2">
      <div className="text-[10px] text-amber font-bold uppercase tracking-wider">
        AI Analysis
      </div>

      {error && (
        <div className="text-[10px] text-blood">{error}</div>
      )}

      <div className="flex gap-2">
        <button
          className="text-[10px] text-cyan hover:text-fg-bright uppercase tracking-wider border border-border px-2 py-0.5"
          onClick={handleSuggestGaps}
          disabled={loading !== null}
        >
          {loading === 'gaps' ? 'analyzing...' : 'AI Gap Analysis'}
        </button>
        <button
          className="text-[10px] text-cyan hover:text-fg-bright uppercase tracking-wider border border-border px-2 py-0.5"
          onClick={handleSuggestAttacks}
          disabled={loading !== null}
        >
          {loading === 'attacks' ? 'analyzing...' : 'Suggest Attacks'}
        </button>
      </div>

      {gapResults.length > 0 && (
        <div className="space-y-1">
          <div className="text-[9px] text-amber uppercase tracking-wider">AI Gaps</div>
          {gapResults.map((gap, i) => (
            <div key={i} className="text-[10px] text-fg pl-2 border-l border-rust">
              {gap}
            </div>
          ))}
        </div>
      )}

      {attackSuggestions.length > 0 && (
        <div className="space-y-1">
          <div className="text-[9px] text-amber uppercase tracking-wider">Suggested Attacks</div>
          {attackSuggestions.map((s, i) => {
            const src = findNode(nodes, s.sourceId)
            const tgt = findNode(nodes, s.targetId)
            return (
              <div key={i} className="text-[10px] text-fg pl-2 border-l border-border flex items-start gap-2">
                <div className="flex-1">
                  <span
                    className="text-fg-dim hover:text-cyan cursor-pointer underline decoration-dotted"
                    onClick={() => onSelect(s.sourceId)}
                  >
                    {src?.label || s.sourceId.slice(0, 8)}
                  </span>
                  <span className="text-blood mx-1">{s.attackType}</span>
                  <span
                    className="text-fg-dim hover:text-cyan cursor-pointer underline decoration-dotted"
                    onClick={() => onSelect(s.targetId)}
                  >
                    {tgt?.label || s.targetId.slice(0, 8)}
                  </span>
                </div>
                <button
                  className="text-[9px] text-cyan hover:text-fg-bright border border-border px-1 flex-shrink-0"
                  onClick={() => handleAcceptAttack(s)}
                >
                  accept
                </button>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default AnalysisPanel
