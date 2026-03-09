import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { TuiShell } from './components/TuiShell'
import { Outliner } from './components/Outliner'
import { FlowView } from './components/FlowView'
import { DependencyGraph } from './components/DependencyGraph'
import { NodeDetail } from './components/NodeDetail'
import { AnalysisPanel } from './components/AnalysisPanel'
import { Sidebar } from './components/Sidebar'
import { useWhatIf, WhatIfToggle } from './components/WhatIfMode'
import { ExportImport } from './components/ExportImport'
import {
  initEngine,
  isEngineReady,
  loadTree,
  evaluate,
  simulateRemoval,
  listCases,
  loadCase,
  saveCase,
  deleteCase as deleteCaseFromDb,
  getParadigmsForDomain,
  setParadigmById,
  findNode,
  updateNodeInTree,
  createEmptyNode,
} from './engine/store'
import type {
  Case,
  CaseMetadata,
  HierarchicalNode,
  EngineResult,
  ParadigmPreset,
} from './engine/types'
import { createTemplateCase } from './engine/templateCase'

type ActiveView = 'outline' | 'flow' | 'graph'
type RightPanel = 'detail' | 'analysis'

function App() {
  // Engine state
  const [engineLoading, setEngineLoading] = useState(true)
  const [engineError, setEngineError] = useState<string | null>(null)

  // Case state
  const [currentCase, setCurrentCase] = useState<Case | null>(null)
  const [caseList, setCaseList] = useState<CaseMetadata[]>([])
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null)

  // View state
  const [activeView, setActiveView] = useState<ActiveView>('outline')
  const [rightPanel, setRightPanel] = useState<RightPanel>('detail')
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)

  // Engine output
  const [engineResult, setEngineResult] = useState<EngineResult | null>(null)
  const [paradigm, setParadigm] = useState<string>('tabula_rasa')
  const [availableParadigms, setAvailableParadigms] = useState<ParadigmPreset[]>([])
  const [showExport, setShowExport] = useState(false)

  // What-If mode
  const whatIf = useWhatIf(
    currentCase?.nodes ?? [],
    (filteredNodes) => {
      if (!isEngineReady()) return null
      try {
        loadTree(filteredNodes)
        const result = evaluate()
        setEngineResult(result)
        return result
      } catch {
        return null
      }
    }
  )

  // Refs
  const outlineRef = useRef<HTMLDivElement>(null)
  const detailRef = useRef<HTMLDivElement>(null)
  const analysisRef = useRef<HTMLDivElement>(null)
  const syncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // ---- Derived: selected node ----
  const selectedNode = useMemo(() => {
    if (!currentCase || !selectedNodeId) return null
    return findNode(currentCase.nodes, selectedNodeId)
  }, [currentCase, selectedNodeId])

  // ---- Init engine ----
  const bootEngine = useCallback(async () => {
    setEngineLoading(true)
    setEngineError(null)
    try {
      await initEngine()
      setEngineLoading(false)
    } catch (err: any) {
      setEngineError(err?.message ?? 'Failed to initialize WASM engine')
      setEngineLoading(false)
    }
  }, [])

  useEffect(() => { bootEngine() }, [bootEngine])

  // ---- Load cases on engine ready ----
  useEffect(() => {
    if (engineLoading || engineError) return
    async function boot() {
      const cases = await listCases()
      setCaseList(cases)
      if (cases.length > 0) {
        const first = await loadCase(cases[0].id)
        if (first) {
          setCurrentCase(first)
          initParadigms(first.meta.domain)
          return
        }
      }
      // No cases: create template
      const template = createTemplateCase()
      const newCase: Case = {
        meta: {
          id: crypto.randomUUID(),
          title: template.title,
          domain: 'ld',
          side: 'aff',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        nodes: template.nodes,
      }
      await saveCase(newCase)
      setCurrentCase(newCase)
      setCaseList([newCase.meta])
      initParadigms('ld')
    }
    boot()
  }, [engineLoading, engineError])

  function initParadigms(domain: string) {
    const paradigms = getParadigmsForDomain(domain)
    setAvailableParadigms(paradigms)
    if (paradigms.length > 0) {
      setParadigm(paradigms[0].id)
      setParadigmById(paradigms[0].id)
    }
  }

  // ---- Sync engine on node changes ----
  useEffect(() => {
    if (!currentCase || !isEngineReady()) return
    if (syncTimerRef.current) clearTimeout(syncTimerRef.current)
    syncTimerRef.current = setTimeout(() => {
      try {
        loadTree(currentCase.nodes)
        setEngineResult(evaluate())
      } catch (err) {
        console.error('Engine sync failed:', err)
      }
    }, 300)
    return () => { if (syncTimerRef.current) clearTimeout(syncTimerRef.current) }
  }, [currentCase?.nodes])

  // ---- Auto-save ----
  useEffect(() => {
    if (!currentCase) return
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
    saveTimerRef.current = setTimeout(() => {
      saveCase(currentCase).catch(err => console.error('Auto-save failed:', err))
    }, 1000)
    return () => { if (saveTimerRef.current) clearTimeout(saveTimerRef.current) }
  }, [currentCase])

  // ---- Keyboard shortcuts ----
  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) return
      if (e.ctrlKey && e.key === '1') { e.preventDefault(); setActiveView('outline') }
      if (e.ctrlKey && e.key === '2') { e.preventDefault(); setActiveView('flow') }
      if (e.ctrlKey && e.key === '3') { e.preventDefault(); setActiveView('graph') }
      if (e.ctrlKey && e.key === 's') { e.preventDefault(); if (currentCase) saveCase(currentCase) }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [currentCase])

  // ---- Handlers ----
  const handleUpdateNodes = useCallback((nodes: HierarchicalNode[]) => {
    setCurrentCase(prev => prev ? { ...prev, nodes } : prev)
  }, [])

  const handleNodeDetailUpdate = useCallback((update: Partial<HierarchicalNode>) => {
    if (!selectedNodeId) return
    setCurrentCase(prev => {
      if (!prev) return prev
      return { ...prev, nodes: updateNodeInTree(prev.nodes, selectedNodeId, update) }
    })
  }, [selectedNodeId])

  const handleSimulate = useCallback((nodeId: string) => {
    if (!isEngineReady() || !currentCase) return
    try {
      loadTree(currentCase.nodes)
      const simResult = simulateRemoval(nodeId)
      setEngineResult(simResult)
    } catch (err) {
      console.error('Simulation failed:', err)
    }
  }, [currentCase])

  const handleSelectCase = useCallback(async (id: string) => {
    const loaded = await loadCase(id)
    if (loaded) {
      setCurrentCase(loaded)
      setSelectedNodeId(null)
      initParadigms(loaded.meta.domain)
    }
  }, [])

  const handleNewCase = useCallback(async (title: string, side: string) => {
    const newCase: Case = {
      meta: {
        id: crypto.randomUUID(),
        title,
        domain: 'ld',
        side,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      nodes: [{
        id: crypto.randomUUID(),
        node_type: 'LdValue',
        label: 'Value',
        body: null,
        source: null,
        impact_weights: null,
        metadata: {},
        relation_confidence: 1.0,
        relation_authority: 1.0,
        children: [{
          id: crypto.randomUUID(),
          node_type: 'LdCriterion',
          label: 'Criterion',
          body: null,
          source: null,
          impact_weights: null,
          metadata: {},
          relation_confidence: 1.0,
          relation_authority: 1.0,
          children: [{
            ...createEmptyNode('LdContention'),
            label: 'Contention 1',
            children: [{
              ...createEmptyNode('LdClaim'),
              label: 'Claim',
              children: [
                { ...createEmptyNode('LdWarrant'), label: 'Warrant' },
                { ...createEmptyNode('LdImpact'), label: 'Impact' },
              ],
            }],
          }],
        }],
      }],
    }
    await saveCase(newCase)
    setCurrentCase(newCase)
    setSelectedNodeId(null)
    setCaseList(await listCases())
  }, [])

  const handleDeleteCase = useCallback(async (id: string) => {
    await deleteCaseFromDb(id)
    const cases = await listCases()
    setCaseList(cases)
    if (currentCase?.meta.id === id) {
      if (cases.length > 0) {
        const first = await loadCase(cases[0].id)
        if (first) { setCurrentCase(first); setSelectedNodeId(null); return }
      }
      setCurrentCase(null)
      setSelectedNodeId(null)
      setEngineResult(null)
    }
  }, [currentCase])

  const handleSetParadigm = useCallback((id: string) => {
    setParadigm(id)
    setParadigmById(id)
    if (currentCase) {
      try {
        loadTree(currentCase.nodes)
        setEngineResult(evaluate())
      } catch {}
    }
  }, [currentCase])

  // ---- Loading / Error ----
  if (engineLoading) {
    return (
      <div className="flex items-center justify-center h-screen bg-bg text-fg-dim text-sm">
        Initializing engine...
      </div>
    )
  }

  if (engineError) {
    return (
      <div className="flex flex-col items-center justify-center h-screen bg-bg text-blood text-sm gap-4">
        <div>Engine failed: {engineError}</div>
        <button
          onClick={bootEngine}
          className="px-4 py-1.5 border border-border text-fg text-xs uppercase tracking-wider hover:border-cyan hover:text-cyan cursor-pointer"
        >
          Retry
        </button>
      </div>
    )
  }

  const labeling = engineResult?.labeling ?? {}
  const deadNodes = engineResult?.dead_nodes ?? []
  const weakLinks = engineResult?.weak_links ?? []

  return (
    <div className="flex flex-col h-screen bg-bg text-fg overflow-hidden pb-7">
      {/* Header: view tabs */}
      <header className="flex items-center border-b border-border shrink-0">
        <h1 className="text-amber text-sm font-bold tracking-[0.3em] uppercase px-4 py-2 shrink-0">
          RIPOSTE
        </h1>
        <nav className="flex">
          {(['outline', 'flow', 'graph'] as const).map((v, i) => (
            <button
              key={v}
              onClick={() => setActiveView(v)}
              className={`px-3 py-2 text-[11px] uppercase tracking-widest border-r border-border cursor-pointer transition-colors ${
                activeView === v
                  ? 'bg-border text-cyan font-semibold'
                  : 'text-fg-dim hover:text-cyan'
              }`}
            >
              {v}
              <span className="text-[9px] ml-2 opacity-50">^{i + 1}</span>
            </button>
          ))}
        </nav>
        <div className="flex-1" />
        <WhatIfToggle
          isActive={whatIf.isWhatIfActive}
          removedCount={whatIf.removedNodeIds.size}
          onToggle={whatIf.toggleWhatIf}
          onRestoreAll={whatIf.restoreAll}
        />
        <button
          onClick={() => setShowExport(true)}
          className="px-3 py-2 text-[11px] text-fg-dim hover:text-cyan cursor-pointer uppercase tracking-wider"
        >
          export
        </button>
        <button
          onClick={() => setSidebarCollapsed(c => !c)}
          className="px-3 py-2 text-[11px] text-fg-dim hover:text-cyan cursor-pointer"
        >
          {sidebarCollapsed ? '>' : '<'} cases
        </button>
      </header>

      {/* Main: sidebar + content + right panel */}
      <main
        className="flex-1 min-h-0 overflow-hidden"
        style={{
          display: 'grid',
          gridTemplateColumns: sidebarCollapsed ? '0px 1fr 300px' : '220px 1fr 300px',
        }}
      >
        {/* Sidebar */}
        <div className={`border-r border-border overflow-hidden ${sidebarCollapsed ? 'w-0' : 'w-[220px]'}`}
          style={{ transition: 'width 0.15s' }}
        >
          {!sidebarCollapsed && (
            <Sidebar
              cases={caseList}
              currentCaseId={currentCase?.meta.id ?? null}
              paradigm={paradigm}
              paradigms={availableParadigms}
              onSelectCase={handleSelectCase}
              onNewCase={handleNewCase}
              onDeleteCase={handleDeleteCase}
              onSetParadigm={handleSetParadigm}
              collapsed={sidebarCollapsed}
              onToggleCollapse={() => setSidebarCollapsed(c => !c)}
            />
          )}
        </div>

        {/* Main view */}
        <div
          ref={outlineRef}
          tabIndex={-1}
          className="overflow-auto border-r border-border outline-none"
        >
          {currentCase ? (
            <>
              {activeView === 'outline' && (
                <Outliner
                  nodes={currentCase.nodes}
                  labeling={labeling}
                  deadNodes={deadNodes}
                  weakLinks={weakLinks}
                  selectedId={selectedNodeId}
                  onSelect={setSelectedNodeId}
                  onUpdateNodes={handleUpdateNodes}
                />
              )}
              {activeView === 'flow' && (
                <FlowView
                  nodes={currentCase.nodes}
                  labeling={labeling}
                  weakLinks={weakLinks}
                  deadNodes={deadNodes}
                  selectedId={selectedNodeId}
                  onSelect={setSelectedNodeId}
                />
              )}
              {activeView === 'graph' && (
                <DependencyGraph
                  nodes={currentCase.nodes}
                  labeling={labeling}
                  weakLinks={weakLinks}
                  deadNodes={deadNodes}
                  selectedId={selectedNodeId}
                  onSelect={setSelectedNodeId}
                />
              )}
            </>
          ) : (
            <div className="flex items-center justify-center h-full text-fg-dim text-xs">
              No case loaded. Create one from the sidebar.
            </div>
          )}
        </div>

        {/* Right panel */}
        <div className="flex flex-col overflow-hidden">
          <div className="flex border-b border-border shrink-0">
            {(['detail', 'analysis'] as const).map(tab => (
              <button
                key={tab}
                onClick={() => setRightPanel(tab)}
                className={`flex-1 py-1.5 text-[11px] uppercase tracking-widest border-r border-border cursor-pointer transition-colors ${
                  rightPanel === tab
                    ? 'bg-border text-cyan font-semibold'
                    : 'text-fg-dim hover:text-cyan'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          {rightPanel === 'detail' && (
            <div ref={detailRef} tabIndex={-1} className="flex-1 overflow-auto outline-none">
              <NodeDetail
                node={selectedNode}
                onUpdate={handleNodeDetailUpdate}
              />
            </div>
          )}

          {rightPanel === 'analysis' && (
            <div ref={analysisRef} tabIndex={-1} className="flex-1 overflow-auto outline-none">
              <AnalysisPanel
                result={engineResult}
                nodes={currentCase?.nodes ?? []}
                selectedId={selectedNodeId}
                onSelect={setSelectedNodeId}
                onSimulate={handleSimulate}
              />
            </div>
          )}
        </div>
      </main>

      <TuiShell
        appName="riposte"
        panes={[
          { name: 'outline', ref: outlineRef as any },
          { name: 'detail', ref: detailRef as any },
          { name: 'analysis', ref: analysisRef as any },
        ]}
        shortcuts={[{
          category: 'Riposte',
          items: [
            { keys: ['Enter'], description: 'New sibling node' },
            { keys: ['Tab'], description: 'Indent node' },
            { keys: ['Shift+Tab'], description: 'Outdent node' },
            { keys: ['Ctrl+1'], description: 'Outline view' },
            { keys: ['Ctrl+2'], description: 'Flow view' },
            { keys: ['Ctrl+3'], description: 'Graph view' },
            { keys: ['Ctrl+s'], description: 'Save case' },
          ],
        }]}
      />

      <ExportImport
        case={currentCase}
        onImport={async (imported) => {
          await saveCase(imported)
          setCurrentCase(imported)
          setCaseList(await listCases())
          setSelectedNodeId(null)
          initParadigms(imported.meta.domain)
        }}
        isOpen={showExport}
        onClose={() => setShowExport(false)}
      />
    </div>
  )
}

export default App
