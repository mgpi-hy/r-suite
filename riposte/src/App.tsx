import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { TuiShell, TuiHeader } from './components/TuiShell'
import { Outliner } from './components/Outliner'
import { FlowView } from './components/FlowView'
import { DependencyGraph } from './components/DependencyGraph'
import { NodeDetail } from './components/NodeDetail'
import { AnalysisPanel } from './components/AnalysisPanel'
import { Sidebar } from './components/Sidebar'
import { useWhatIf, WhatIfToggle } from './components/WhatIfMode'
import { ExportImport } from './components/ExportImport'
import { SpeechPanel } from './components/SpeechPanel'
import { BlockLibrary } from './components/BlockLibrary'
import { ParadigmEditor } from './components/ParadigmEditor'
import { Settings } from './components/Settings'
import { getDomain } from './engine/domains'
import { useHistory } from './hooks/useHistory'
import { saveCustomParadigm, setParadigmCustom } from './engine/store'
import {
  initEngine,
  isEngineReady,
  loadTree,
  evaluate,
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
  SpeechEntry,
} from './engine/types'
import { createTemplateCase } from './engine/templateCase'

function deepCloneWithNewIds(nodes: HierarchicalNode[]): HierarchicalNode[] {
  return nodes.map(n => ({
    ...n,
    id: crypto.randomUUID(),
    children: deepCloneWithNewIds(n.children),
  }))
}

type ActiveView = 'outline' | 'flow' | 'graph'
type RightPanel = 'detail' | 'analysis' | 'speech' | 'blocks'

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
  const [showSettings, setShowSettings] = useState(false)
  const [showParadigmEditor, setShowParadigmEditor] = useState(false)

  // What-If mode
  const whatIf = useWhatIf(
    currentCase?.nodes ?? [],
    (filteredNodes) => {
      if (!isEngineReady()) return null
      try {
        loadTree(filteredNodes, currentCase?.meta.id, currentCase?.meta.domain)
        const result = evaluate()
        setEngineResult(result)
        return result
      } catch {
        return null
      }
    }
  )

  // Undo/redo history
  const history = useHistory(currentCase?.meta.id)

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
          initParadigms(first.meta.domain, first.meta.paradigm)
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

  function initParadigms(domain: string, savedParadigm?: string) {
    const paradigms = getParadigmsForDomain(domain)
    setAvailableParadigms(paradigms)
    const target = savedParadigm && paradigms.some(p => p.id === savedParadigm)
      ? savedParadigm
      : paradigms[0]?.id ?? 'tabula_rasa'
    setParadigm(target)
    setParadigmById(target)
  }

  // ---- Sync engine on node changes ----
  useEffect(() => {
    if (!currentCase || !isEngineReady()) return
    if (syncTimerRef.current) clearTimeout(syncTimerRef.current)
    syncTimerRef.current = setTimeout(() => {
      try {
        loadTree(currentCase.nodes, currentCase.meta.id, currentCase.meta.domain)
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
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault()
        if (currentCase) saveCase(currentCase).catch(error => console.error('Save failed:', error))
        return
      }
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) return
      if (e.ctrlKey && e.key === '1') { e.preventDefault(); setActiveView('outline') }
      if (e.ctrlKey && e.key === '2') { e.preventDefault(); setActiveView('flow') }
      if (e.ctrlKey && e.key === '3') { e.preventDefault(); setActiveView('graph') }
      if (e.ctrlKey && e.key === 's') { e.preventDefault(); if (currentCase) saveCase(currentCase) }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault()
        const prev = history.undo(currentCase?.nodes ?? [])
        if (prev) setCurrentCase(c => c ? { ...c, nodes: prev } : c)
      }
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        const next = history.redo(currentCase?.nodes ?? [])
        if (next) setCurrentCase(c => c ? { ...c, nodes: next } : c)
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [currentCase])

  // ---- Handlers ----
  const handleUpdateNodes = useCallback((nodes: HierarchicalNode[]) => {
    if (!currentCase) return
    history.pushState(currentCase.nodes)
    setCurrentCase({ ...currentCase, nodes })
  }, [history, currentCase])

  const handleNodeDetailUpdate = useCallback((update: Partial<HierarchicalNode>) => {
    if (!selectedNodeId || !currentCase) return
    handleUpdateNodes(updateNodeInTree(currentCase.nodes, selectedNodeId, update))
  }, [selectedNodeId, currentCase, handleUpdateNodes])

  const handleSimulate = useCallback((nodeId: string) => {
    // Activate What-If mode and remove the node
    if (!whatIf.isWhatIfActive) whatIf.toggleWhatIf()
    whatIf.removeNode(nodeId)
  }, [whatIf])

  const handleSelectCase = useCallback(async (id: string) => {
    const loaded = await loadCase(id)
    if (loaded) {
      setCurrentCase(loaded)
      setSelectedNodeId(null)
      initParadigms(loaded.meta.domain, loaded.meta.paradigm)
    }
  }, [])

  const handleNewCase = useCallback(async (title: string, side: string, domain: string = 'ld') => {
    const domainDef = getDomain(domain)
    const scaffold = domainDef?.defaultScaffold
    const nodes = scaffold && scaffold.length > 0
      ? scaffold.map(n => ({ ...n, id: crypto.randomUUID(), children: deepCloneWithNewIds(n.children) }))
      : [createEmptyNode(domainDef?.nodeTypes[0]?.id ?? null)]

    const newCase: Case = {
      meta: {
        id: crypto.randomUUID(),
        title,
        domain,
        side,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      nodes,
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
    // Persist paradigm to case metadata
    setCurrentCase(prev => {
      if (!prev) return prev
      return { ...prev, meta: { ...prev.meta, paradigm: id } }
    })
    if (currentCase) {
      try {
        loadTree(currentCase.nodes, currentCase.meta.id, currentCase.meta.domain)
        setEngineResult(evaluate())
      } catch {}
    }
  }, [currentCase])

  // ---- Speech handlers ----
  const handleAddSpeech = useCallback((speech: Omit<SpeechEntry, 'id' | 'timestamp'>) => {
    setCurrentCase(prev => {
      if (!prev) return prev
      const entry: SpeechEntry = {
        ...speech,
        id: crypto.randomUUID(),
        timestamp: new Date().toISOString(),
      }
      return { ...prev, speeches: [...(prev.speeches ?? []), entry] }
    })
  }, [])

  const handleDeleteSpeech = useCallback((id: string) => {
    setCurrentCase(prev => {
      if (!prev) return prev
      return { ...prev, speeches: (prev.speeches ?? []).filter(s => s.id !== id) }
    })
  }, [])

  // ---- Domain switch ----
  const handleChangeDomain = useCallback((domain: string) => {
    setCurrentCase(prev => {
      if (!prev) return prev
      return { ...prev, meta: { ...prev.meta, domain } }
    })
    initParadigms(domain)
  }, [])

  // ---- Block insert ----
  const handleInsertBlock = useCallback((blockNodes: HierarchicalNode[]) => {
    if (currentCase) history.pushState(currentCase.nodes)
    setCurrentCase(prev => {
      if (!prev) return prev
      if (selectedNodeId) {
        // Insert as children of selected node
        return {
          ...prev,
          nodes: updateNodeInTree(prev.nodes, selectedNodeId, {
            children: [
              ...(findNode(prev.nodes, selectedNodeId)?.children ?? []),
              ...blockNodes,
            ],
          } as any),
        }
      }
      // Insert as root siblings
      return { ...prev, nodes: [...prev.nodes, ...blockNodes] }
    })
  }, [selectedNodeId, currentCase, history])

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
    <div className="project-app bg-bg text-fg">
      {/* Header: view tabs */}
      <TuiHeader appName="riposte">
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
        <button disabled={!history.canUndo} className="px-2 text-xs disabled:opacity-40"
          onClick={() => { const nodes = history.undo(currentCase?.nodes ?? []); if (nodes) setCurrentCase(c => c ? { ...c, nodes } : c) }}>Undo</button>
        <button disabled={!history.canRedo} className="px-2 text-xs disabled:opacity-40"
          onClick={() => { const nodes = history.redo(currentCase?.nodes ?? []); if (nodes) setCurrentCase(c => c ? { ...c, nodes } : c) }}>Redo</button>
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
          onClick={() => setShowSettings(true)}
          className="px-3 py-2 text-[11px] text-fg-dim hover:text-cyan cursor-pointer uppercase tracking-wider"
        >
          settings
        </button>
        <button
          onClick={() => setSidebarCollapsed(c => !c)}
          className="px-3 py-2 text-[11px] text-fg-dim hover:text-cyan cursor-pointer"
        >
          {sidebarCollapsed ? '>' : '<'} cases
        </button>
      </TuiHeader>

      {/* Main: sidebar + content + right panel */}
      <main
        className="riposte-workspace flex-1 min-h-0 overflow-hidden"
        style={{
          display: 'grid',
          gridTemplateColumns: sidebarCollapsed ? '0px 1fr 300px' : '220px 1fr 300px',
        }}
      >
        {/* Sidebar */}
        <div className={`riposte-sidebar border-r border-border overflow-hidden ${sidebarCollapsed ? 'w-0' : 'w-[220px]'}`}
          style={{ transition: 'width 0.15s' }}
        >
          {!sidebarCollapsed && (
            <Sidebar
              cases={caseList}
              currentCaseId={currentCase?.meta.id ?? null}
              currentDomain={currentCase?.meta.domain ?? 'ld'}
              paradigm={paradigm}
              paradigms={availableParadigms}
              onSelectCase={handleSelectCase}
              onNewCase={handleNewCase}
              onDeleteCase={handleDeleteCase}
              onSetParadigm={handleSetParadigm}
              onChangeDomain={handleChangeDomain}
              onOpenParadigmEditor={() => setShowParadigmEditor(true)}
              collapsed={sidebarCollapsed}
              onToggleCollapse={() => setSidebarCollapsed(c => !c)}
            />
          )}
        </div>

        {/* Main view */}
        <div
          ref={outlineRef}
          tabIndex={-1}
          className="riposte-editor overflow-auto border-r border-border outline-none"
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
                  domain={currentCase.meta.domain}
                  isWhatIfActive={whatIf.isWhatIfActive}
                  removedNodeIds={whatIf.removedNodeIds}
                  onSelect={setSelectedNodeId}
                  onUpdateNodes={handleUpdateNodes}
                  onRemoveNode={whatIf.removeNode}
                />
              )}
              {activeView === 'flow' && (
                <FlowView
                  nodes={currentCase.nodes}
                  labeling={labeling}
                  weakLinks={weakLinks}
                  deadNodes={deadNodes}
                  selectedId={selectedNodeId}
                  isWhatIfActive={whatIf.isWhatIfActive}
                  removedNodeIds={whatIf.removedNodeIds}
                  onSelect={setSelectedNodeId}
                  onRemoveNode={whatIf.removeNode}
                />
              )}
              {activeView === 'graph' && (
                <DependencyGraph
                  nodes={currentCase.nodes}
                  labeling={labeling}
                  weakLinks={weakLinks}
                  deadNodes={deadNodes}
                  selectedId={selectedNodeId}
                  isWhatIfActive={whatIf.isWhatIfActive}
                  removedNodeIds={whatIf.removedNodeIds}
                  onSelect={setSelectedNodeId}
                  onRemoveNode={whatIf.removeNode}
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
            {(['detail', 'analysis', 'speech', 'blocks'] as const).map(tab => (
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
                allNodes={currentCase?.nodes ?? []}
                domain={currentCase?.meta.domain}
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
                onUpdateNodes={handleUpdateNodes}
              />
            </div>
          )}

          {rightPanel === 'speech' && (
            <div className="flex-1 overflow-auto outline-none">
              <SpeechPanel
                speeches={currentCase?.speeches ?? []}
                onAddSpeech={handleAddSpeech}
                onDeleteSpeech={handleDeleteSpeech}
                selectedId={selectedNodeId}
                onSelect={setSelectedNodeId}
              />
            </div>
          )}

          {rightPanel === 'blocks' && (
            <div className="flex-1 overflow-auto outline-none">
              <BlockLibrary
                domain={currentCase?.meta.domain ?? 'ld'}
                selectedNode={selectedNode}
                allNodes={currentCase?.nodes ?? []}
                onInsertBlock={handleInsertBlock}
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
            { keys: ['Ctrl+z'], description: 'Undo' },
            { keys: ['Ctrl+Shift+z'], description: 'Redo' },
            { keys: ['Ctrl+Shift+Up/Down'], description: 'Move node' },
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

      <Settings
        isOpen={showSettings}
        onClose={() => setShowSettings(false)}
      />

      <ParadigmEditor
        isOpen={showParadigmEditor}
        onClose={() => setShowParadigmEditor(false)}
        onSave={async (custom) => {
          await saveCustomParadigm({ ...custom, custom: true })
          // Set via raw JSON so engine knows the full paradigm definition
          try { setParadigmCustom(JSON.stringify(custom)) } catch {}
          setAvailableParadigms(prev => [...prev, custom])
          setParadigm(custom.id)
          setCurrentCase(prev => prev ? { ...prev, meta: { ...prev.meta, paradigm: custom.id } } : prev)
          setShowParadigmEditor(false)
        }}
      />
    </div>
  )
}

export default App
