import { useState, useEffect, useRef, useCallback } from 'react'
import { TuiShell } from './components/TuiShell'
import {
  initEngine,
  isEngineReady,
  loadTree,
  evaluate,
  listCases,
  loadCase,
  saveCase,
  getParadigmsForDomain,
  setParadigmById,
} from './engine/store'
import type {
  Case,
  CaseMetadata,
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
  const [paradigm, setParadigm] = useState<string | null>(null)
  const [availableParadigms, setAvailableParadigms] = useState<ParadigmPreset[]>([])

  // Refs for TuiShell panes
  const outlineRef = useRef<HTMLDivElement>(null)
  const detailRef = useRef<HTMLDivElement>(null)
  const analysisRef = useRef<HTMLDivElement>(null)

  // Debounce refs
  const syncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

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

  useEffect(() => {
    bootEngine()
  }, [bootEngine])

  // ---- Load case list + default case on engine ready ----
  useEffect(() => {
    if (engineLoading || engineError) return

    async function boot() {
      const cases = await listCases()
      setCaseList(cases)

      if (cases.length > 0) {
        const first = await loadCase(cases[0].id)
        if (first) {
          setCurrentCase(first)
          const paradigms = getParadigmsForDomain(first.meta.domain)
          setAvailableParadigms(paradigms)
          if (paradigms.length > 0) {
            setParadigm(paradigms[0].id)
            setParadigmById(paradigms[0].id)
          }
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
      const paradigms = getParadigmsForDomain('ld')
      setAvailableParadigms(paradigms)
      if (paradigms.length > 0) {
        setParadigm(paradigms[0].id)
        setParadigmById(paradigms[0].id)
      }
    }

    boot()
  }, [engineLoading, engineError])

  // ---- Debounced sync to engine when nodes change ----
  useEffect(() => {
    if (!currentCase || !isEngineReady()) return

    if (syncTimerRef.current) clearTimeout(syncTimerRef.current)
    syncTimerRef.current = setTimeout(() => {
      try {
        loadTree(currentCase.nodes)
        const result = evaluate()
        setEngineResult(result)
      } catch (err) {
        console.error('Engine sync failed:', err)
      }
    }, 300)

    return () => {
      if (syncTimerRef.current) clearTimeout(syncTimerRef.current)
    }
  }, [currentCase?.nodes])

  // ---- Debounced auto-save to IndexedDB ----
  useEffect(() => {
    if (!currentCase) return

    if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
    saveTimerRef.current = setTimeout(() => {
      saveCase(currentCase).catch(err => console.error('Auto-save failed:', err))
    }, 1000)

    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
    }
  }, [currentCase])

  // ---- Keyboard shortcuts ----
  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return

      if (e.ctrlKey && e.key === '1') { e.preventDefault(); setActiveView('outline') }
      if (e.ctrlKey && e.key === '2') { e.preventDefault(); setActiveView('flow') }
      if (e.ctrlKey && e.key === '3') { e.preventDefault(); setActiveView('graph') }
      if (e.ctrlKey && e.key === 's') { e.preventDefault(); if (currentCase) saveCase(currentCase) }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [currentCase])

  // ---- Loading / error states ----
  if (engineLoading) {
    return (
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        height: '100vh', background: 'var(--color-bg)', color: 'var(--color-fg-dim)',
        fontFamily: "'JetBrains Mono', 'IBM Plex Mono', monospace", fontSize: '14px',
      }}>
        Initializing engine...
      </div>
    )
  }

  if (engineError) {
    return (
      <div style={{
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
        height: '100vh', background: 'var(--color-bg)', color: 'var(--color-rust-bright)',
        fontFamily: "'JetBrains Mono', 'IBM Plex Mono', monospace", fontSize: '14px', gap: '16px',
      }}>
        <div>Engine failed: {engineError}</div>
        <button
          onClick={bootEngine}
          style={{
            background: 'var(--color-border)', color: 'var(--color-fg)',
            border: '1px solid var(--color-border)', padding: '6px 16px',
            cursor: 'pointer', fontFamily: 'inherit', fontSize: '12px',
          }}
        >
          Retry
        </button>
      </div>
    )
  }

  const viewTabs: { key: ActiveView; label: string; shortcut: string }[] = [
    { key: 'outline', label: 'Outline', shortcut: 'Ctrl+1' },
    { key: 'flow', label: 'Flow', shortcut: 'Ctrl+2' },
    { key: 'graph', label: 'Graph', shortcut: 'Ctrl+3' },
  ]

  const panelTabs: { key: RightPanel; label: string }[] = [
    { key: 'detail', label: 'Details' },
    { key: 'analysis', label: 'Analysis' },
  ]

  return (
    <div style={{
      display: 'flex', flexDirection: 'column', height: '100vh',
      background: 'var(--color-bg)', color: 'var(--color-fg)',
      fontFamily: "'JetBrains Mono', 'IBM Plex Mono', monospace",
    }}>

      {/* Header: view tabs */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: '0',
        borderBottom: '1px solid var(--color-border)',
        background: 'var(--color-bg)',
        flexShrink: 0,
      }}>
        {viewTabs.map(tab => (
          <button
            key={tab.key}
            onClick={() => setActiveView(tab.key)}
            style={{
              padding: '6px 16px',
              background: activeView === tab.key ? 'var(--color-border)' : 'transparent',
              color: activeView === tab.key ? 'var(--color-cyan)' : 'var(--color-fg-dim)',
              border: 'none',
              borderRight: '1px solid var(--color-border)',
              cursor: 'pointer',
              fontFamily: 'inherit',
              fontSize: '11px',
              textTransform: 'uppercase',
              letterSpacing: '0.08em',
              fontWeight: activeView === tab.key ? 600 : 400,
            }}
          >
            {tab.label}
            <span style={{ fontSize: '9px', marginLeft: '8px', opacity: 0.5 }}>{tab.shortcut}</span>
          </button>
        ))}

        <div style={{ flex: 1 }} />

        <button
          onClick={() => setSidebarCollapsed(c => !c)}
          style={{
            padding: '6px 12px', background: 'transparent', border: 'none',
            color: 'var(--color-fg-dim)', cursor: 'pointer', fontFamily: 'inherit', fontSize: '11px',
          }}
        >
          {sidebarCollapsed ? '>' : '<'} sidebar
        </button>
      </div>

      {/* Main grid: sidebar + content + right panel */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: sidebarCollapsed
          ? '0px 1fr 300px'
          : '220px 1fr 300px',
        flex: 1,
        overflow: 'hidden',
        minHeight: 0,
      }}>

        {/* Sidebar */}
        <div style={{
          borderRight: '1px solid var(--color-border)',
          overflow: sidebarCollapsed ? 'hidden' : 'auto',
          padding: sidebarCollapsed ? '0' : '8px',
          width: sidebarCollapsed ? '0' : '220px',
          transition: 'width 0.15s',
        }}>
          {!sidebarCollapsed && (
            <>
              {/* Paradigm selector */}
              {availableParadigms.length > 0 && (
                <div style={{ marginBottom: '12px' }}>
                  <div style={{
                    fontSize: '10px', textTransform: 'uppercase', letterSpacing: '0.1em',
                    color: 'var(--color-amber)', fontWeight: 600, marginBottom: '4px',
                  }}>
                    Paradigm
                  </div>
                  <select
                    value={paradigm ?? ''}
                    onChange={e => {
                      setParadigm(e.target.value)
                      setParadigmById(e.target.value)
                      // Re-evaluate
                      if (currentCase) {
                        try {
                          loadTree(currentCase.nodes)
                          setEngineResult(evaluate())
                        } catch {}
                      }
                    }}
                    style={{
                      width: '100%', background: 'var(--color-bg-secondary)',
                      color: 'var(--color-fg)', border: '1px solid var(--color-border)',
                      padding: '4px', fontFamily: 'inherit', fontSize: '11px',
                    }}
                  >
                    {availableParadigms.map(p => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                </div>
              )}

              {/* Case list */}
              <div style={{
                fontSize: '10px', textTransform: 'uppercase', letterSpacing: '0.1em',
                color: 'var(--color-amber)', fontWeight: 600, marginBottom: '4px',
              }}>
                Cases
              </div>
              {caseList.map(c => (
                <div
                  key={c.id}
                  onClick={async () => {
                    const loaded = await loadCase(c.id)
                    if (loaded) {
                      setCurrentCase(loaded)
                      setSelectedNodeId(null)
                      const paradigms = getParadigmsForDomain(loaded.meta.domain)
                      setAvailableParadigms(paradigms)
                      if (paradigms.length > 0) {
                        setParadigm(paradigms[0].id)
                        setParadigmById(paradigms[0].id)
                      }
                    }
                  }}
                  style={{
                    padding: '4px 6px',
                    background: currentCase?.meta.id === c.id ? 'var(--color-border)' : 'transparent',
                    color: currentCase?.meta.id === c.id ? 'var(--color-cyan)' : 'var(--color-fg)',
                    cursor: 'pointer', fontSize: '12px', marginBottom: '2px',
                  }}
                >
                  {c.title || 'Untitled'}
                  <div style={{ fontSize: '9px', color: 'var(--color-fg-dim)' }}>
                    {c.side} / {c.domain}
                  </div>
                </div>
              ))}
            </>
          )}
        </div>

        {/* Main view area */}
        <div
          ref={outlineRef}
          tabIndex={-1}
          style={{
            overflow: 'auto',
            padding: '12px',
            borderRight: '1px solid var(--color-border)',
            outline: 'none',
          }}
        >
          {activeView === 'outline' && (
            <div style={{ color: 'var(--color-fg-dim)', fontSize: '12px' }}>
              {/* Outliner component goes here */}
              Outline view: {currentCase?.nodes.length ?? 0} root nodes
            </div>
          )}
          {activeView === 'flow' && (
            <div style={{ color: 'var(--color-fg-dim)', fontSize: '12px' }}>
              {/* Flow component goes here */}
              Flow view
            </div>
          )}
          {activeView === 'graph' && (
            <div style={{ color: 'var(--color-fg-dim)', fontSize: '12px' }}>
              {/* Graph component goes here */}
              Graph view
            </div>
          )}
        </div>

        {/* Right panel */}
        <div style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          {/* Right panel tabs */}
          <div style={{
            display: 'flex', borderBottom: '1px solid var(--color-border)', flexShrink: 0,
          }}>
            {panelTabs.map(tab => (
              <button
                key={tab.key}
                onClick={() => setRightPanel(tab.key)}
                style={{
                  flex: 1, padding: '6px 0',
                  background: rightPanel === tab.key ? 'var(--color-border)' : 'transparent',
                  color: rightPanel === tab.key ? 'var(--color-cyan)' : 'var(--color-fg-dim)',
                  border: 'none', borderRight: '1px solid var(--color-border)',
                  cursor: 'pointer', fontFamily: 'inherit', fontSize: '11px',
                  textTransform: 'uppercase', letterSpacing: '0.08em',
                  fontWeight: rightPanel === tab.key ? 600 : 400,
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {rightPanel === 'detail' && (
            <div
              ref={detailRef}
              tabIndex={-1}
              style={{ overflow: 'auto', padding: '12px', flex: 1, outline: 'none' }}
            >
              {selectedNodeId ? (
                <div style={{ fontSize: '12px', color: 'var(--color-fg)' }}>
                  {/* Detail editor component goes here */}
                  Node: {selectedNodeId}
                </div>
              ) : (
                <div style={{ fontSize: '12px', color: 'var(--color-fg-dim)' }}>
                  Select a node to view details
                </div>
              )}
            </div>
          )}

          {rightPanel === 'analysis' && (
            <div
              ref={analysisRef}
              tabIndex={-1}
              style={{ overflow: 'auto', padding: '12px', flex: 1, outline: 'none' }}
            >
              {engineResult ? (
                <div style={{ fontSize: '11px' }}>
                  <div style={{ color: 'var(--color-amber)', fontWeight: 600, marginBottom: '8px' }}>
                    ENGINE ANALYSIS
                    <span style={{ fontWeight: 400, marginLeft: '8px', color: 'var(--color-fg-dim)' }}>
                      {engineResult.computation_ms.toFixed(1)}ms
                    </span>
                  </div>
                  <div style={{ marginBottom: '6px' }}>
                    Vulnerabilities: {engineResult.vulnerabilities.length}
                  </div>
                  <div style={{ marginBottom: '6px' }}>
                    Weak links: {engineResult.weak_links.length}
                  </div>
                  <div style={{ marginBottom: '6px' }}>
                    Dead nodes: {engineResult.dead_nodes.length}
                  </div>
                  <div style={{ marginBottom: '6px' }}>
                    Chokepoints: {engineResult.chokepoints.length}
                  </div>
                  <div style={{ marginBottom: '6px' }}>
                    Violations: {engineResult.constraint_violations.length}
                  </div>
                  {engineResult.keystone && (
                    <div style={{ marginTop: '8px', color: 'var(--color-rust-bright)' }}>
                      Keystone: {engineResult.keystone.description}
                    </div>
                  )}
                </div>
              ) : (
                <div style={{ fontSize: '12px', color: 'var(--color-fg-dim)' }}>
                  No analysis yet
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* TuiShell status bar */}
      <TuiShell
        appName="riposte"
        panes={[
          { name: 'outline', ref: outlineRef },
          { name: 'detail', ref: detailRef },
          { name: 'analysis', ref: analysisRef },
        ]}
        shortcuts={[
          {
            category: 'Riposte',
            items: [
              { keys: ['n'], description: 'New node' },
              { keys: ['d'], description: 'Delete node' },
              { keys: ['Ctrl+1'], description: 'Outline view' },
              { keys: ['Ctrl+2'], description: 'Flow view' },
              { keys: ['Ctrl+3'], description: 'Graph view' },
              { keys: ['Ctrl+s'], description: 'Save' },
            ],
          },
        ]}
      />
    </div>
  )
}

export default App
