import { LatestRequest } from './engine/latestRequest'
import { useState, useCallback, useMemo, useRef, useEffect } from 'react'
import type { Word, EtymologyStage, GraphNode, GraphEdge } from './engine/types'
import { lookupWord, lookupForeignWord, getRelatedWords } from './engine/wiktionary'
import { SearchBar } from './components/SearchBar'
import { LineageTimeline } from './components/LineageTimeline'
import { DetailCard } from './components/DetailCard'
import { EtymologyGraph } from './components/EtymologyGraph'
import { PuzzleGame } from './components/PuzzleGame'
import { TuiShell, TuiHeader } from './components/TuiShell'

type View = 'explore' | 'play'

function buildGraphData(word: Word): { nodes: GraphNode[]; edges: GraphEdge[]; chainNodeIds: string[] } {
  const centerNode: GraphNode = {
    id: word.id,
    lemma: word.lemma,
    language: word.language,
    gloss: word.definitions[0]?.gloss,
  }

  const relatedNodes = getRelatedWords(word)
  const nodes = [centerNode, ...relatedNodes.filter(n => n.id !== word.id)]

  const edges: GraphEdge[] = []
  const nodeIds = new Set(nodes.map(n => n.id))

  const stages = word.etymology.stages
  for (let i = 0; i < stages.length - 1; i++) {
    const srcId = `${stages[i].language.code}:${stages[i].form}`
    const tgtId = `${stages[i + 1].language.code}:${stages[i + 1].form}`
    if (nodeIds.has(srcId) && nodeIds.has(tgtId)) {
      edges.push({ source: srcId, target: tgtId, relationship: 'inherited' })
    }
  }
  if (stages.length > 0) {
    const lastStageId = `${stages[stages.length - 1].language.code}:${stages[stages.length - 1].form}`
    if (nodeIds.has(lastStageId) && lastStageId !== word.id) {
      edges.push({ source: lastStageId, target: word.id, relationship: 'inherited' })
    }
  }

  for (const ref of [
    ...word.related.cognates,
    ...word.related.doublets,
    ...word.related.descendants,
    ...word.related.affix_siblings,
    ...word.related.compounds,
  ]) {
    if (nodeIds.has(ref.id) && ref.id !== word.id) {
      edges.push({ source: word.id, target: ref.id, relationship: ref.relationship })
    }
  }

  if (word.etymology.alternatePaths) {
    for (const path of word.etymology.alternatePaths) {
      for (let i = 0; i < path.length - 1; i++) {
        const srcId = `${path[i].language.code}:${path[i].form}`
        const tgtId = `${path[i + 1].language.code}:${path[i + 1].form}`
        if (nodeIds.has(srcId) && nodeIds.has(tgtId)) {
          edges.push({ source: srcId, target: tgtId, relationship: 'derived' })
        }
      }
      if (path.length > 0) {
        const lastId = `${path[path.length - 1].language.code}:${path[path.length - 1].form}`
        if (nodeIds.has(lastId) && lastId !== word.id) {
          edges.push({ source: lastId, target: word.id, relationship: 'derived' })
        }
      }
    }
  }

  // Chain = ancestor stages (left of center) + center word + descendant lineage (right of center)
  // Ancestors are the etymology stages
  const ancestorChainIds = stages.map(s => `${s.language.code}:${s.form}`)

  // Build descendant chain: descendants that form a sequential lineage from the center word.
  // The descendants array from handleNodeFocus preserves the original etymology stage order,
  // so we chain them sequentially (center → desc1 → desc2 → ...) and add inter-descendant edges.
  const descendantChainIds: string[] = []
  const descendants = word.related.descendants
  if (descendants.length > 0) {
    // Only 'inherited' descendants go in the chain (direct lineage carryover).
    // 'derived' descendants from Wiktionary go in the Derived/Descendants section below.
    const chainDescendants = descendants.filter(d =>
      d.relationship === 'inherited' && nodeIds.has(d.id) && d.id !== word.id
    )

    // Add sequential edges between descendants so the chain connects properly
    let prev = word.id
    for (const desc of chainDescendants) {
      descendantChainIds.push(desc.id)
      // Add edge from previous node to this one (if not already present)
      const hasEdge = edges.some(e => e.source === prev && e.target === desc.id)
      if (!hasEdge) {
        edges.push({ source: prev, target: desc.id, relationship: 'derived' })
      }
      prev = desc.id
    }
  }

  const chainNodeIds = [...ancestorChainIds, ...descendantChainIds]
  return { nodes, edges, chainNodeIds }
}

function App() {
  const [activeView, setActiveView] = useState<View>('explore')
  const [currentWord, setCurrentWord] = useState<Word | null>(null)
  const [selectedStage, setSelectedStage] = useState<EtymologyStage | null>(null)
  const [selectedNodeWord, setSelectedNodeWord] = useState<Word | null>(null)
  const [graphData, setGraphData] = useState<{ nodes: GraphNode[]; edges: GraphEdge[]; chainNodeIds: string[] }>({ nodes: [], edges: [], chainNodeIds: [] })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const requests = useRef(new LatestRequest())
  const shellRef = useRef<HTMLDivElement>(null)
  const leftPaneRef = useRef<HTMLElement>(null)
  const centerPaneRef = useRef<HTMLElement>(null)
  const rightPaneRef = useRef<HTMLElement>(null)

  const tuiPanes = useMemo(() => [
    { name: 'timeline', ref: leftPaneRef },
    { name: 'graph', ref: centerPaneRef },
    { name: 'detail', ref: rightPaneRef },
  ], [])

  useEffect(() => {
    const keydown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || (event.target as HTMLElement).closest('input, textarea, select, button, a, [contenteditable="true"], dialog, [role="dialog"]')) return
      if (event.key === '1') setActiveView('explore')
      if (event.key === '2') setActiveView('play')
    }
    window.addEventListener('keydown', keydown)
    return () => window.removeEventListener('keydown', keydown)
  }, [])

  const tuiShortcuts = useMemo(() => [
    {
      category: 'Radish',
      items: [
        { keys: ['1'], description: 'Explore view' },
        { keys: ['2'], description: 'Play view' },
      ],
    },
  ], [])

  // Random example words, picked fresh each mount
  const exampleWords = useMemo(() => {
    const pool = [
      'philosophy', 'democracy', 'transport', 'metamorphosis', 'manuscript',
      'telephone', 'biology', 'catastrophe', 'gymnasium', 'aristocrat',
      'pedagogy', 'synchronize', 'antidote', 'chronicle', 'labyrinth',
      'democracy', 'photograph', 'skeleton', 'pyramid', 'alphabet',
      'paradise', 'elephant', 'chocolate', 'volcano', 'guitar',
      'algebra', 'alchemy', 'algorithm', 'admiral', 'magazine',
      'tsunami', 'karate', 'typhoon', 'bazaar', 'caravan',
      'assassin', 'zenith', 'cipher', 'monsoon', 'shampoo',
      'jungle', 'avatar', 'nirvana', 'karma', 'yoga',
      'banana', 'safari', 'zombie', 'voodoo', 'boomerang',
      'kangaroo', 'taboo', 'tattoo', 'ketchup', 'mosquito',
      'tornado', 'hammock', 'barbecue', 'canoe', 'hurricane',
      'astronomy', 'geography', 'harmony', 'tragedy', 'comedy',
      'theater', 'museum', 'architect', 'politics', 'economy',
    ]
    const shuffled = [...pool].sort(() => Math.random() - 0.5)
    return shuffled.slice(0, 5)
  }, [])

  const doLookup = useCallback(async (word: string) => {
    const isCurrent = requests.current.begin()
    setLoading(true)
    setError(null)
    setSelectedStage(null)
    setSelectedNodeWord(null)

    try {
      const result = await lookupWord(word)
      if (!isCurrent()) return
      if (!result) {
        setError(`"${word}" not found on Wiktionary. Try a different spelling.`)
        setCurrentWord(null)
        setGraphData({ nodes: [], edges: [], chainNodeIds: [] })
        return
      }
      setCurrentWord(result)
      setGraphData(buildGraphData(result))
    } catch (e) {
      if (!isCurrent()) return
      setError(e instanceof Error ? e.message : 'Something went wrong.')
      setCurrentWord(null)
      setGraphData({ nodes: [], edges: [], chainNodeIds: [] })
    } finally {
      if (isCurrent()) setLoading(false)
    }
  }, [])

  // Click on any node: make it the new focus word
  // For any language, try to look up its full etymology and re-center the graph
  const handleNodeFocus = useCallback(async (lemma: string, langCode: string) => {
    const isCurrent = requests.current.begin()
    setLoading(true)
    setError(null)
    setSelectedNodeWord(null)

    // Remember the previous word so we can add it as a descendant
    // when navigating to an ancestor
    const prevWord = currentWord
    const clickedId = `${langCode}:${lemma}`

    try {
      let result: Word | null = null

      if (langCode === 'en') {
        result = await lookupWord(lemma)
        if (!isCurrent()) return
      } else {
        result = await lookupForeignWord(lemma, langCode)
        if (!isCurrent()) return
      }

      // If foreign lookup failed, try building from graph node data first
      // (preserves correct language) before falling back to generic lookupWord
      if (!result) {
        const node = graphData.nodes.find(n => n.id === clickedId)
        if (node) {
          const stage = prevWord?.etymology.stages.find(
            s => `${s.language.code}:${s.form}` === node.id
          )
          const gloss = stage?.meaning || node.gloss || ''
          const defs = gloss ? [{ pos: 'other' as const, gloss }] : []

          // Carry over ancestor stages: everything BEFORE this node in the previous chain
          let carriedStages: EtymologyStage[] = []
          if (prevWord) {
            const prevStages = prevWord.etymology.stages
            const clickedStageIdx = prevStages.findIndex(
              s => `${s.language.code}:${s.form}` === clickedId
            )
            if (clickedStageIdx > 0) {
              carriedStages = prevStages.slice(0, clickedStageIdx)
            }
          }

          result = {
            id: node.id,
            lemma: node.lemma,
            language: node.language,
            definitions: defs,
            morphemes: [],
            etymology: { stages: carriedStages, confidence: 'low' },
            related: { cognates: [], doublets: [], descendants: [], affix_siblings: [], compounds: [] },
          }
        }
      }

      // Last resort: try generic lookup (any language)
      if (!result && langCode !== 'en') {
        result = await lookupWord(lemma)
        if (!isCurrent()) return
      }

      if (!result) {
        setError(`"${lemma}" not found.`)
        return
      }

      // Supplement ancestor stages: if the previous word had a richer chain
      // and the clicked word was in that chain, carry over earlier ancestors
      if (prevWord && prevWord.id !== clickedId) {
        const prevStages = prevWord.etymology.stages
        const clickedStageIdx = prevStages.findIndex(
          s => `${s.language.code}:${s.form}` === clickedId
        )
        if (clickedStageIdx > 0 && result.etymology.stages.length < clickedStageIdx) {
          // The previous chain had more ancestors than the lookup found.
          // Prepend the missing ancestors.
          const existingIds = new Set(result.etymology.stages.map(
            s => `${s.language.code}:${s.form}`
          ))
          const missing = prevStages.slice(0, clickedStageIdx).filter(
            s => !existingIds.has(`${s.language.code}:${s.form}`)
          )
          result.etymology.stages = [...missing, ...result.etymology.stages]
        }
      }

      // If the clicked word was an ancestor in the previous chain,
      // add the previous word (and intermediate stages) as descendants
      if (prevWord && prevWord.id !== clickedId) {
        const prevChainIds = prevWord.etymology.stages.map(
          s => `${s.language.code}:${s.form}`
        )
        const clickedIndex = prevChainIds.indexOf(clickedId)

        if (clickedIndex !== -1) {
          // Everything after the clicked word in the old chain is a direct lineage descendant.
          // Use 'inherited' relationship to mark these as chain-worthy (direct lineage)
          // vs 'derived' which are Wiktionary-fetched siblings that go below.
          const descendantStages = prevWord.etymology.stages.slice(clickedIndex + 1)
          for (const stage of descendantStages) {
            const descId = `${stage.language.code}:${stage.form}`
            const existing = result.related.descendants.find(d => d.id === descId)
            if (existing) {
              // Upgrade to 'inherited' so it appears in the chain
              existing.relationship = 'inherited'
            } else {
              result.related.descendants.push({
                id: descId,
                lemma: stage.form,
                language: stage.language,
                relationship: 'inherited',
                gloss: stage.meaning || undefined,
              })
            }
          }
          // Also add the previous center word itself as a direct lineage descendant
          const existingPrev = result.related.descendants.find(d => d.id === prevWord.id)
          if (existingPrev) {
            existingPrev.relationship = 'inherited'
          } else {
            result.related.descendants.push({
              id: prevWord.id,
              lemma: prevWord.lemma,
              language: prevWord.language,
              relationship: 'inherited',
              gloss: prevWord.definitions[0]?.gloss,
            })
          }

          // Carry over prevWord's own inherited descendants (accumulated from
          // previous navigations). This ensures multi-hop ancestor navigation
          // preserves the full chain (e.g., democracy → democratie → dēmocratia
          // still shows democracy at the end of the chain).
          for (const desc of prevWord.related.descendants) {
            if (desc.relationship !== 'inherited') continue
            if (desc.id === clickedId) continue
            const existingDesc = result.related.descendants.find(d => d.id === desc.id)
            if (existingDesc) {
              existingDesc.relationship = 'inherited'
            } else {
              result.related.descendants.push({ ...desc })
            }
          }

          // Reorder descendants so 'inherited' ones are in chronological order
          // (matching the stage order from the previous chain + prevWord + prevWord's descendants)
          const chainOrder = [
            ...descendantStages.map(s => `${s.language.code}:${s.form}`),
            prevWord.id,
            ...prevWord.related.descendants.filter(d => d.relationship === 'inherited').map(d => d.id),
          ]
          const orderMap = new Map(chainOrder.map((id, i) => [id, i]))
          result.related.descendants.sort((a, b) => {
            const aIdx = orderMap.get(a.id) ?? 999
            const bIdx = orderMap.get(b.id) ?? 999
            // inherited (chain) items first, then derived
            if (a.relationship === 'inherited' && b.relationship !== 'inherited') return -1
            if (a.relationship !== 'inherited' && b.relationship === 'inherited') return 1
            return aIdx - bIdx
          })
        }
      }

      setCurrentWord(result)
      setGraphData(buildGraphData(result))
    } catch (e) {
      if (!isCurrent()) return
      setError(e instanceof Error ? e.message : 'Something went wrong.')
    } finally {
      if (isCurrent()) setLoading(false)
    }
  }, [graphData.nodes, currentWord])

  const handleNodeClick = useCallback((_id: string) => {}, [])
  const handleNodeDoubleClick = useCallback((_id: string) => {}, [])

  // Clicking a stage in the left timeline also triggers focus
  const handleStageClick = (stage: EtymologyStage) => {
    setSelectedStage(stage)
    handleNodeFocus(stage.form, stage.language.code)
  }

  const detailWord = selectedNodeWord ?? currentWord

  return (
    <div ref={shellRef} className="project-app flex flex-col" style={{ width: '100%', height: '100vh', overflow: 'hidden' }}>
      {/* Header */}
      <TuiHeader appName="radish">
        <nav className="flex gap-1">
          <button
            onClick={() => setActiveView('explore')}
            className={`px-3 py-1 text-xs uppercase tracking-widest transition-colors cursor-pointer ${
              activeView === 'explore'
                ? 'text-[var(--color-cyan)] border-b border-[var(--color-rust)]'
                : 'text-[var(--color-fg-dim)] hover:text-[var(--color-cyan)]'
            }`}
          >
            Explore
          </button>
          <button
            onClick={() => setActiveView('play')}
            className={`px-3 py-1 text-xs uppercase tracking-widest transition-colors cursor-pointer ${
              activeView === 'play'
                ? 'text-[var(--color-cyan)] border-b border-[var(--color-rust)]'
                : 'text-[var(--color-fg-dim)] hover:text-[var(--color-cyan)]'
            }`}
          >
            Play
          </button>
        </nav>
      </TuiHeader>

      {/* Main */}
      <main className="flex-1 flex flex-col min-h-0 min-w-0 overflow-hidden">
        {activeView === 'explore' ? (
          currentWord ? (
            <>
              <div className="px-4 py-2 shrink-0">
                <SearchBar onSearch={doLookup} loading={loading} />
              </div>

              {error && (
                <div className="mx-6 mb-2 px-4 py-3 bg-[var(--color-bg-secondary)] border-l-2 border-[var(--color-rust)] text-[var(--color-fg)] text-sm font-mono shrink-0">
                  {error}
                </div>
              )}

              {/* Three-panel CSS Grid */}
              <div
                className="radish-workspace flex-1 min-h-0 overflow-hidden"
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'min(160px, 12vw) minmax(0, 1fr) min(260px, 18vw)',
                  gap: '12px',
                }}
              >
                {/* Left: Lineage Timeline */}
                <aside ref={leftPaneRef} tabIndex={-1} className="overflow-y-auto overflow-x-hidden min-w-0 outline-none focus:ring-1 focus:ring-[var(--color-border)]">
                  <LineageTimeline
                    stages={currentWord.etymology.stages}
                    onStageClick={handleStageClick}
                    selectedStage={selectedStage}
                  />
                </aside>

                {/* Center: Etymology tree */}
                <section ref={centerPaneRef} tabIndex={-1} className="min-w-0 min-h-0 border border-[var(--color-border)] overflow-hidden outline-none focus:ring-1 focus:ring-[var(--color-pine)]">
                  {loading ? (
                    <div className="w-full h-full flex items-center justify-center bg-[var(--color-bg-secondary)]">
                      <div className="text-[var(--color-fg-dim)] text-sm animate-pulse">
                        Fetching etymology...
                      </div>
                    </div>
                  ) : (
                    <EtymologyGraph
                      nodes={graphData.nodes}
                      edges={graphData.edges}
                      centerWord={currentWord.lemma}
                      chainNodeIds={graphData.chainNodeIds}
                      onNodeClick={handleNodeClick}
                      onNodeDoubleClick={handleNodeDoubleClick}
                      onNodeFocus={handleNodeFocus}
                    />
                  )}
                </section>

                {/* Right: Detail card */}
                <aside ref={rightPaneRef} tabIndex={-1} className="overflow-y-auto overflow-x-hidden min-w-0 pr-1 outline-none focus:ring-1 focus:ring-[var(--color-border)]">
                  <DetailCard word={detailWord} />
                </aside>
              </div>
            </>
          ) : (
            /* Empty state */
            <div className="project-empty flex-1 flex flex-col">
              <div className="w-full max-w-xl -mt-20">
                <h2 className="font-mono text-sm font-bold tracking-[0.3em] text-center mb-1 text-[var(--color-amber)] uppercase">
                  Explore word origins
                </h2>
                <p className="text-center text-[var(--color-fg-dim)] font-mono text-xs tracking-wider mb-8">
                  Search any word to see its ancestry, cognates, and morphology.
                </p>
                <SearchBar onSearch={doLookup} loading={loading} />
                {error && (
                  <div className="mt-4 px-4 py-3 bg-[var(--color-bg-secondary)] border-l-2 border-[var(--color-rust)] text-[var(--color-fg)] text-sm font-mono">
                    {error}
                  </div>
                )}
                <div className="mt-10 flex flex-wrap justify-center gap-2">
                  {exampleWords.map(w => (
                    <button
                      key={w}
                      onClick={() => doLookup(w)}
                      className="px-3 py-1.5 text-xs font-mono border border-[var(--color-border)]
                        text-[var(--color-fg-dim)] hover:text-[var(--color-cyan)] hover:border-[var(--color-cyan)]
                        transition-colors cursor-pointer"
                    >
                      {w}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )
        ) : (
          <div className="flex-1 px-6 py-4 overflow-y-auto">
            <PuzzleGame />
          </div>
        )}
      </main>
      <TuiShell appName="radish" panes={tuiPanes} shortcuts={tuiShortcuts} />
    </div>
  )
}

export default App
