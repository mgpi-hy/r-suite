import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { TuiShell, TuiHeader, TuiTabs, type TuiKey } from './components/TuiShell'
import { Outliner } from './components/Outliner'
import { FlowView } from './components/FlowView'
import { DependencyGraph } from './components/DependencyGraph'
import { NodeDetail } from './components/NodeDetail'
import { AnalysisPanel } from './components/AnalysisPanel'
import { Sidebar } from './components/Sidebar'
import { ExportImport } from './components/ExportImport'
import { RoundPanel } from './components/RoundPanel'
import { LogicPanel } from './components/LogicPanel'
import { BlockLibrary } from './components/BlockLibrary'
import { ParadigmEditor } from './components/ParadigmEditor'
import { Settings } from './components/Settings'
import { VerdictBar } from './components/VerdictBar'
import { getAllDomains, getDomain } from './engine/domains'
import { useHistory } from './hooks/useHistory'
import { useAnalysis } from './hooks/useAnalysis'
import {
  initEngine, listCases, loadCase, saveCase, deleteCase as deleteCaseFromDb,
  getParadigmsForDomain, listCustomParadigms, saveCustomParadigm, analyze, applyParadigm,
  findNode, removeNode, flattenTree, createEmptyNode, mapNode, locate, MAX_DEPTH,
} from './engine/store'
import { normalizeNodes, cloneNodes } from './engine/normalize'
import { remapTypeToDomain, withDomainType } from './engine/nodeTypes'
import { summarize, labelOf } from './engine/summary'
import { createTemplateCase } from './engine/templateCase'
import { caseToDocx, caseToJson, caseToMarkdown, download, slug } from './engine/exporters'
import { issueReceipt } from './engine/receipt'
import { activeConflicts } from './logic/wmt'
import type { Case, CaseLogic, CaseMetadata, HierarchicalNode, ParadigmPreset, SpeechEntry } from './engine/types'

/** Names a debater would use, per format where the engine shares an id. */
const PARADIGM_NAMES: Record<string, string> = {
  'ld:ld_policymaker': 'Util (policymaker)', 'ld:ld_stock_issues': 'Traditional (value and criterion)',
  'policy:ld_policymaker': 'Policymaker', 'policy:policy_stock_issues': 'Stock issues',
  pf_lay: 'Lay judge', pf_flow: 'Flow judge', tabula_rasa: 'Tabula rasa',
}
const DEFAULT_PARADIGM: Record<string, string> = { ld: 'ld_stock_issues', policy: 'ld_policymaker', pf: 'pf_flow' }

type ActiveView = 'outline' | 'flow' | 'graph'
type RightPanel = 'detail' | 'analysis' | 'round' | 'logic' | 'blocks'
const VIEWS: ActiveView[] = ['outline', 'flow', 'graph']
const PANELS: RightPanel[] = ['detail', 'analysis', 'round', 'logic', 'blocks']

/** What undo/redo restores: everything the user edits inside a case. */
interface Snapshot { nodes: HierarchicalNode[]; speeches: SpeechEntry[]; logic?: CaseLogic; domain: string; paradigm?: string }

const snapshotOf = (c: Case): Snapshot => ({ nodes: c.nodes, speeches: c.speeches ?? [], logic: c.logic, domain: c.meta.domain, paradigm: c.meta.paradigm })
const applySnapshot = (c: Case, s: Snapshot): Case => ({
  ...c, nodes: s.nodes, speeches: s.speeches, logic: s.logic,
  meta: { ...c.meta, domain: s.domain, paradigm: s.paradigm },
})

function newCase(title: string, side: string, domain: string, imported?: HierarchicalNode[]): Case {
  const def = getDomain(domain)
  const nodes = imported?.length ? imported : def.defaultScaffold?.length ? cloneNodes(def.defaultScaffold) : [createEmptyNode()]
  const now = new Date().toISOString()
  return { meta: { id: crypto.randomUUID(), title, domain, side, createdAt: now, updatedAt: now }, nodes, speeches: [] }
}

function treeHeight(n: HierarchicalNode): number {
  return n.children.length ? 1 + Math.max(...n.children.map(treeHeight)) : 0
}

function readPrefs(): { view?: string; panel?: string } {
  try { return JSON.parse(localStorage.getItem('riposte-ui') ?? '{}') } catch { return {} }
}
function writePrefs(p: { view: string; panel: string }) {
  try { localStorage.setItem('riposte-ui', JSON.stringify(p)) } catch { /* optional */ }
}

function isTypingTarget(t: EventTarget | null) {
  return t instanceof HTMLElement && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName))
}

function App() {
  const [engineState, setEngineState] = useState<'loading' | 'ready' | string>('loading')
  const [currentCase, setCurrentCase] = useState<Case | null>(null)
  const caseRef = useRef<Case | null>(null)
  const [caseList, setCaseList] = useState<CaseMetadata[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [activeView, setActiveView] = useState<ActiveView>(() => {
    const v = readPrefs().view as ActiveView
    return VIEWS.includes(v) ? v : 'outline'
  })
  const [rightPanel, setRightPanel] = useState<RightPanel>(() => {
    const p = readPrefs().panel as RightPanel
    return PANELS.includes(p) ? p : 'detail'
  })
  const [findOpen, setFindOpen] = useState(false)
  useEffect(() => { writePrefs({ view: activeView, panel: rightPanel }) }, [activeView, rightPanel])
  const [sidebarOpen, setSidebarOpen] = useState(() => {
    try {
      const saved = localStorage.getItem('riposte-sidebar')
      // On a phone the case list starts folded; the outline needs the room.
      return saved ? saved !== 'closed' : window.innerWidth >= 900
    } catch { return true }
  })
  const [customParadigms, setCustomParadigms] = useState<ParadigmPreset[]>([])
  const [whatIf, setWhatIf] = useState(false)
  const [removed, setRemoved] = useState<Set<string>>(() => new Set())
  const [throughSpeechId, setThroughSpeechId] = useState<string | null>(null)
  const [dialog, setDialog] = useState<'export' | 'settings' | 'paradigm' | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  // Destructured: the callbacks are stable, the hook's object is not.
  const { record, undo: historyUndo, redo: historyRedo, reset: resetHistory } = useHistory<Snapshot>()

  const outlineRef = useRef<HTMLDivElement>(null)
  const sideRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const panes = useMemo(() => [
    { name: 'cases', ref: sideRef },
    { name: 'editor', ref: outlineRef },
    { name: 'panel', ref: panelRef },
  ], [])

  const domain = currentCase?.meta.domain ?? 'ld'
  const paradigms = useMemo(
    () => (engineState === 'ready'
      ? [...getParadigmsForDomain(domain).map(p => ({ ...p, name: PARADIGM_NAMES[`${domain}:${p.id}`] ?? PARADIGM_NAMES[p.id] ?? p.name })), ...customParadigms]
      : []),
    [engineState, domain, customParadigms],
  )
  const paradigm = currentCase?.meta.paradigm && paradigms.some(p => p.id === currentCase.meta.paradigm)
    ? currentCase.meta.paradigm
    : paradigms.find(p => p.id === DEFAULT_PARADIGM[domain])?.id ?? paradigms[0]?.id ?? 'tabula_rasa'
  const activeRemoved = whatIf ? removed : EMPTY_SET
  const speeches = useMemo(() => currentCase?.speeches ?? [], [currentCase?.speeches])
  // Stored by id so deleting or undoing a speech can't shift it; a missing id means "all".
  const throughIndex = throughSpeechId ? speeches.findIndex(s => s.id === throughSpeechId) : -1
  const throughSpeech = throughIndex >= 0 ? throughIndex : null
  const analysis = useAnalysis(engineState === 'ready' ? currentCase : null, paradigm, customParadigms, activeRemoved, throughSpeech)
  const visibleSpeeches = useMemo(() => speeches.slice(0, throughSpeech === null ? undefined : throughSpeech + 1), [speeches, throughSpeech])
  const summary = useMemo(
    () => summarize(analysis.result, analysis.baseline, currentCase?.nodes ?? [], visibleSpeeches, activeRemoved),
    [analysis.result, analysis.baseline, currentCase?.nodes, visibleSpeeches, activeRemoved],
  )
  const selectedNode = useMemo(() => {
    if (!currentCase || !selectedId) return null
    return findNode(currentCase.nodes, selectedId) ?? speeches.map(s => findNode(s.nodes, selectedId)).find(Boolean) ?? null
  }, [currentCase, selectedId, speeches])

  const flash = useCallback((text: string) => {
    setNotice(text)
    window.setTimeout(() => setNotice(n => (n === text ? null : n)), 3500)
  }, [])

  // ---- Boot ----
  const startEngine = useCallback(() => initEngine().then(
    () => setEngineState('ready'),
    err => setEngineState(err instanceof Error ? err.message : 'Failed to initialize the WASM engine'),
  ), [])
  useEffect(() => { void startEngine() }, [startEngine])
  // Ask the browser not to evict cases under storage pressure. Best effort.
  useEffect(() => { void navigator.storage?.persist?.().catch(() => false) }, [])
  const bootEngine = () => { setEngineState('loading'); void startEngine() }

  const openCase = useCallback((c: Case | null) => {
    caseRef.current = c
    setCurrentCase(c)
    setSelectedId(null)
    setWhatIf(false)
    setRemoved(new Set())
    setThroughSpeechId(null)
    resetHistory()
  }, [resetHistory])

  useEffect(() => {
    if (engineState !== 'ready') return
    let cancelled = false
    void (async () => {
      const [cases, customs] = await Promise.all([listCases(), listCustomParadigms()])
      if (cancelled) return
      setCustomParadigms(customs)
      setCaseList(cases)
      const first = cases.length ? await loadCase(cases[0].id) : null
      if (cancelled) return
      if (first) { openCase(first); return }
      const template = createTemplateCase()
      const c: Case = { ...newCase(template.title, 'aff', 'ld'), nodes: template.nodes }
      await saveCase(c)
      setCaseList([c.meta])
      openCase(c)
    })()
    return () => { cancelled = true }
  }, [engineState, openCase])

  // ---- The one way to change a case ----
  const commit = useCallback((fn: (c: Case) => Case, coalesceKey?: string) => {
    const prev = caseRef.current
    if (!prev) return
    const next = fn(prev)
    if (next === prev) return
    if (next.nodes !== prev.nodes || next.speeches !== prev.speeches || next.logic !== prev.logic || next.meta.domain !== prev.meta.domain) {
      record(snapshotOf(prev), coalesceKey)
    }
    caseRef.current = next
    setCurrentCase(next)
  }, [record])

  const commitNodes = useCallback((nodes: HierarchicalNode[], key?: string) => commit(c => ({ ...c, nodes }), key), [commit])
  const commitMeta = useCallback((meta: Partial<CaseMetadata>) => commit(c => ({ ...c, meta: { ...c.meta, ...meta } })), [commit])

  /** Update a node wherever it lives: the case outline or a speech. */
  const updateAnyNode = useCallback((id: string, fn: (n: HierarchicalNode) => HierarchicalNode, key?: string) => {
    commit(c => {
      if (findNode(c.nodes, id)) return { ...c, nodes: mapNode(c.nodes, id, fn) }
      if (!(c.speeches ?? []).some(s => findNode(s.nodes, id))) return c
      return { ...c, speeches: (c.speeches ?? []).map(s => (findNode(s.nodes, id) ? { ...s, nodes: mapNode(s.nodes, id, fn) } : s)) }
    }, key)
  }, [commit])

  const removeAnyNode = useCallback((id: string) => {
    commit(c => {
      const nodes = removeNode(c.nodes, id)
      const speeches = (c.speeches ?? []).map(s => { const n = removeNode(s.nodes, id); return n === s.nodes ? s : { ...s, nodes: n } })
      return nodes === c.nodes && speeches.every((s, i) => s === c.speeches?.[i]) ? c : { ...c, nodes, speeches }
    })
    setSelectedId(null)
  }, [commit])

  const undo = useCallback(() => {
    const c = caseRef.current
    if (!c) return false
    const prev = historyUndo(snapshotOf(c))
    if (!prev) return false
    const next = applySnapshot(c, prev)
    caseRef.current = next
    setCurrentCase(next)
    return true
  }, [historyUndo])

  const redo = useCallback(() => {
    const c = caseRef.current
    if (!c) return false
    const nextSnap = historyRedo(snapshotOf(c))
    if (!nextSnap) return false
    const next = applySnapshot(c, nextSnap)
    caseRef.current = next
    setCurrentCase(next)
    return true
  }, [historyRedo])

  // ---- Autosave (and keep the case list's title/side/time current) ----
  useEffect(() => {
    if (!currentCase) return
    const timer = setTimeout(() => {
      saveCase(currentCase)
        .then(meta => setCaseList(list => [meta, ...list.filter(m => m.id !== meta.id)]))
        .catch(err => flash(`Save failed: ${err instanceof Error ? err.message : String(err)}`))
    }, 600)
    return () => clearTimeout(timer)
  }, [currentCase, flash])

  // ---- Cases ----
  const handleSelectCase = useCallback(async (id: string) => {
    if (id === caseRef.current?.meta.id) return
    if (caseRef.current) await saveCase(caseRef.current)
    const loaded = await loadCase(id)
    if (loaded) openCase(loaded)
  }, [openCase])

  const handleNewCase = useCallback(async (title: string, side: string, dom: string, imported?: HierarchicalNode[]) => {
    if (caseRef.current) await saveCase(caseRef.current)
    const c = newCase(title, side, dom, imported)
    const meta = await saveCase(c)
    setCaseList(list => [meta, ...list])
    openCase(c)
    setActiveView('outline')
    // Straight into the first line, ready to type.
    setTimeout(() => document.querySelector<HTMLInputElement>('.rp-outline .rp-label')?.focus(), 80)
  }, [openCase])

  const handleDeleteCase = useCallback(async (id: string) => {
    const wasOpen = caseRef.current?.meta.id === id
    // Close it first: unmounting the case cancels its pending autosave, which
    // could otherwise write the deleted case back.
    if (wasOpen) openCase(null)
    await deleteCaseFromDb(id)
    const cases = await listCases()
    setCaseList(cases)
    if (wasOpen && cases.length) openCase(await loadCase(cases[0].id))
  }, [openCase])

  const handleImport = useCallback(async (imported: Case) => {
    const clash = caseList.some(m => m.id === imported.meta.id)
    const c = clash ? { ...imported, meta: { ...imported.meta, id: crypto.randomUUID(), title: `${imported.meta.title} (imported)` } } : imported
    const meta = await saveCase(c)
    setCaseList(list => [meta, ...list.filter(m => m.id !== meta.id)])
    openCase(c)
    flash(clash ? 'Imported as a copy; the original case was left alone.' : `Imported "${c.meta.title}".`)
  }, [caseList, openCase, flash])

  /** Copy a case (fresh ids throughout); `flip` makes it the other side's. */
  const handleDuplicateCase = useCallback(async (id: string, flip = false) => {
    if (caseRef.current) await saveCase(caseRef.current)
    const src = id === caseRef.current?.meta.id ? caseRef.current : await loadCase(id)
    if (!src) return
    const now = new Date().toISOString()
    const side = flip ? (src.meta.side === 'aff' ? 'neg' : 'aff') : src.meta.side
    const copy: Case = {
      meta: { ...src.meta, id: crypto.randomUUID(), side, title: `${src.meta.title} (${flip ? side : 'copy'})`, createdAt: now, updatedAt: now },
      nodes: cloneNodes(src.nodes),
      speeches: [],
      logic: src.logic ? { ...src.logic, check: null } : undefined,
    }
    const meta = await saveCase(copy)
    setCaseList(list => [meta, ...list])
    openCase(copy)
    flash(flip ? `Copied as ${side}. The round is not copied.` : 'Copied. The round is not copied.')
  }, [openCase, flash])

  /** Every case in one file, for moving browsers or keeping a backup. */
  const exportAll = useCallback(async () => {
    if (caseRef.current) await saveCase(caseRef.current)
    const cases = (await Promise.all(caseList.map(m => loadCase(m.id)))).filter((c): c is Case => !!c)
    const d = new Date()
    const stamp = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    download(JSON.stringify({ kind: 'riposte.backup', version: 1, exported_at: new Date().toISOString(), cases }, null, 2), `riposte-backup-${stamp}.json`, 'application/json')
    return `Saved ${cases.length} case${cases.length === 1 ? '' : 's'} to riposte-backup-${stamp}.json`
  }, [caseList])

  const handleImportMany = useCallback(async (incoming: Case[]) => {
    const existing = new Set(caseList.map(m => m.id))
    const metas: CaseMetadata[] = []
    for (const c of incoming) {
      const fresh = existing.has(c.meta.id) ? { ...c, meta: { ...c.meta, id: crypto.randomUUID(), title: `${c.meta.title} (restored)` } } : c
      metas.push(await saveCase(fresh))
    }
    setCaseList(await listCases())
    flash(`Restored ${metas.length} case${metas.length === 1 ? '' : 's'}; nothing was overwritten.`)
  }, [caseList, flash])

  const handleChangeDomain = useCallback((next: string) => {
    commit(c => {
      if (c.meta.domain === next) return c
      const remap = (nodes: HierarchicalNode[]): HierarchicalNode[] =>
        nodes.map(n => ({ ...remapTypeToDomain(n, c.meta.domain, next), children: remap(n.children) }))
      return {
        ...c,
        meta: { ...c.meta, domain: next, paradigm: undefined },
        nodes: remap(c.nodes),
        speeches: (c.speeches ?? []).map(s => ({ ...s, nodes: remap(s.nodes) })),
      }
    })
  }, [commit])

  // ---- What-If ----
  const toggleWhatIf = useCallback((on?: boolean) => {
    setWhatIf(w => {
      const next = on ?? !w
      if (!next) setRemoved(new Set())
      return next
    })
  }, [])
  const toggleRemove = useCallback((id: string) => {
    setWhatIf(true)
    setRemoved(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }, [])

  // ---- Exports ----
  /**
   * A receipt must describe exactly the content it digests, so it gets its
   * own analysis: the whole case, every speech, the current formulas, under
   * the paradigm the engine actually accepted.
   */
  const makeReceipt = useCallback(async () => {
    const c = caseRef.current
    if (!c) return null
    const applied = applyParadigm(paradigm, customParadigms) ? paradigm : (applyParadigm('tabula_rasa'), 'tabula_rasa')
    const all = c.speeches ?? []
    const result = analyze({ caseId: c.meta.id, domain: c.meta.domain, nodes: c.nodes, speeches: all, conflicts: activeConflicts(c) })
    const s = summarize(result, result, c.nodes, all, EMPTY_SET)
    return issueReceipt(c, result, applied, s.keystone ? labelOf(c.nodes, all, s.keystone.node_id) : null)
  }, [paradigm, customParadigms])

  const exportAs = useCallback(async (format: 'md' | 'json' | 'docx' | 'receipt') => {
    const c = caseRef.current
    if (!c) return 'No case open.'
    const name = slug(c.meta.title)
    if (format === 'docx') { download(await caseToDocx(c), `${name}.docx`); return `Saved ${name}.docx` }
    const receipt = await makeReceipt()
    if (format === 'receipt') {
      if (!receipt) return 'No analysis yet.'
      download(JSON.stringify(receipt, null, 2), `${name}.receipt.json`, 'application/json')
      return `Receipt ${receipt.case.digest.slice(0, 19)}…`
    }
    if (format === 'md') {
      const state = new Map([...summary.flags].map(([id, f]) => [id, f.state]))
      download(caseToMarkdown(c, state), `${name}.md`, 'text/markdown')
      return `Saved ${name}.md`
    }
    download(caseToJson(c, receipt), `${name}.json`, 'application/json')
    return `Saved ${name}.json (with receipt)`
  }, [makeReceipt, summary.flags])

  // ---- Keyboard ----
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const mod = e.metaKey || e.ctrlKey
      const target = e.target as HTMLElement | null
      const inDialog = !!target?.closest('dialog, [role="dialog"]')
      const inCommand = target?.id === 'project-command'
      if (mod && e.key.toLowerCase() === 's') {
        e.preventDefault()
        if (caseRef.current) void saveCase(caseRef.current).then(() => flash('Saved.'))
        return
      }
      const isUndo = mod && e.key.toLowerCase() === 'z' && !e.shiftKey
      const isRedo = (mod && e.key.toLowerCase() === 'z' && e.shiftKey) || (e.ctrlKey && e.key.toLowerCase() === 'y')
      if ((isUndo || isRedo) && !inDialog && !inCommand && target?.tagName !== 'TEXTAREA') {
        e.preventDefault()
        if (isUndo && whatIf && removed.size) {
          setRemoved(prev => new Set([...prev].slice(0, -1)))
          return
        }
        if (!(isUndo ? undo() : redo())) flash(isUndo ? 'Nothing to undo.' : 'Nothing to redo.')
        return
      }
      if (mod && e.key.toLowerCase() === 'f' && !inDialog && !inCommand) {
        e.preventDefault()
        setActiveView('outline')
        setFindOpen(true)
        requestAnimationFrame(() => document.getElementById('rp-find-input')?.focus())
        return
      }
      if (e.ctrlKey && !e.altKey && ['1', '2', '3'].includes(e.key)) {
        e.preventDefault()
        setActiveView(VIEWS[Number(e.key) - 1])
        return
      }
      if (e.altKey && /^Digit[1-5]$/.test(e.code)) {
        e.preventDefault()
        setRightPanel(PANELS[Number(e.code.slice(5)) - 1])
        return
      }
      if (e.key === 'Escape' && whatIf && !isTypingTarget(target) && !inDialog) {
        toggleWhatIf(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [undo, redo, whatIf, removed, toggleWhatIf, flash])

  // ---- Command line ----
  const onCommand = useCallback((raw: string): string | null | undefined => {
    const [verb, ...rest] = raw.trim().split(/\s+/)
    const arg = rest.join(' ')
    const c = caseRef.current
    switch (verb.toLowerCase()) {
      case 'cases':
        return caseList.map((m, i) => `${String(i + 1).padStart(2)}  ${m.id === c?.meta.id ? '>' : ' '} ${m.title}  (${m.side})`).join('\n') || 'No cases.'
      case 'open': {
        const n = Number(arg)
        const hit = Number.isInteger(n) && n >= 1 ? caseList[n - 1] : caseList.find(m => m.title.toLowerCase().includes(arg.toLowerCase()))
        if (!hit) return `No case matches "${arg}". Type cases.`
        void handleSelectCase(hit.id)
        return `Opened ${hit.title}`
      }
      case 'new':
        if (!arg) return 'Usage: new <title>'
        void handleNewCase(arg, c?.meta.side ?? 'aff', c?.meta.domain ?? 'ld')
        return `Created ${arg}`
      case 'rename':
        if (!arg || !c) return 'Usage: rename <title>'
        commitMeta({ title: arg })
        return `Renamed to ${arg}`
      case 'side':
        if (!['aff', 'neg'].includes(arg)) return 'Usage: side aff|neg'
        commitMeta({ side: arg })
        return `Side: ${arg}`
      case 'domain': {
        const d = getAllDomains().find(x => x.id === arg || x.name.toLowerCase().startsWith(arg.toLowerCase()))
        if (!arg || !d) return `Domains: ${getAllDomains().map(x => x.id).join(', ')}`
        handleChangeDomain(d.id)
        return `Domain: ${d.name}`
      }
      case 'paradigm': {
        const p = paradigms.find(x => x.id === arg || x.name.toLowerCase().startsWith(arg.toLowerCase()))
        if (!arg || !p) return `Paradigms: ${paradigms.map(x => x.id).join(', ')}`
        commitMeta({ paradigm: p.id })
        return `Paradigm: ${p.name}`
      }
      case 'view':
        if (!VIEWS.includes(arg as ActiveView)) return 'Usage: view outline|flow|graph'
        setActiveView(arg as ActiveView)
        return null
      case 'panel':
        if (!PANELS.includes(arg as RightPanel)) return `Usage: panel ${PANELS.join('|')}`
        setRightPanel(arg as RightPanel)
        return null
      case 'whatif':
        toggleWhatIf()
        return whatIf ? 'What-If off.' : 'What-If on: cut arguments with Alt+R or [cut].'
      case 'keystone': {
        if (!c || !summary.keystone) return 'No keystone yet.'
        setSelectedId(summary.keystone.node_id)
        return `${labelOf(c.nodes, speeches, summary.keystone.node_id)}: if it falls, so does ${summary.keystone.falls.map(id => labelOf(c.nodes, speeches, id)).join(' > ')}`
      }
      case 'status': {
        const k = summary.counts
        return `${k.total} arguments · ${k.standing} standing · ${k.answered} answered · ${k.contested} contested · ${k.fallen} fallen · ${k.weak} weak links`
      }
      case 'find': {
        if (!arg) { setActiveView('outline'); setFindOpen(true); return null }
        if (!c) return 'No case open.'
        const hit = flattenTree(c.nodes).find(r => r.node.label.toLowerCase().includes(arg.toLowerCase()))
        if (!hit) return `Nothing matches "${arg}".`
        setSelectedId(hit.node.id)
        setActiveView('outline')
        return hit.node.label
      }
      case 'undo': return undo() ? null : 'Nothing to undo.'
      case 'redo': return redo() ? null : 'Nothing to redo.'
      case 'duplicate':
      case 'copy':
        if (!c) return 'No case open.'
        void handleDuplicateCase(c.meta.id)
        return null
      case 'flip':
        if (!c) return 'No case open.'
        void handleDuplicateCase(c.meta.id, true)
        return null
      case 'backup':
        void exportAll().then(flash)
        return 'Saving a backup of every case…'
      case 'export': {
        if (arg === 'all') { void exportAll().then(flash); return null }
        const f = (arg || 'json') as 'md' | 'json' | 'docx' | 'receipt'
        if (!['md', 'json', 'docx', 'receipt'].includes(f)) return 'Usage: export md|json|docx|receipt|all'
        void exportAs(f).then(flash)
        return null
      }
      case 'import':
        setDialog('export')
        return null
      default:
        return undefined
    }
  }, [caseList, commitMeta, exportAs, exportAll, flash, handleChangeDomain, handleDuplicateCase, handleNewCase, handleSelectCase, paradigms, redo, speeches, summary, toggleWhatIf, undo, whatIf])

  // ---- Function-key row (the shell fires F-keys from anywhere) ----
  const fkeys = useMemo<TuiKey[]>(() => [
    { key: 'F2', label: 'rename', run: () => { const t = document.querySelector<HTMLInputElement>('.rp-title'); t?.focus(); t?.select() } },
    { key: 'F3', label: 'find', run: () => { setActiveView('outline'); setFindOpen(true); requestAnimationFrame(() => document.getElementById('rp-find-input')?.focus()) } },
    { key: 'F4', label: 'what-if', run: () => toggleWhatIf() },
    { key: 'F7', label: 'round', run: () => setRightPanel('round') },
    { key: 'F8', label: 'logic', run: () => setRightPanel('logic') },
    { key: 'F9', label: 'export', run: () => setDialog('export') },
    { key: '/', label: 'type' },
    { key: 'Tab', label: 'nest' },
  ], [toggleWhatIf])

  // ---- Render ----
  if (engineState === 'loading') {
    return <div className="rp-boot">riposte: starting the flowthrough engine…</div>
  }
  if (engineState !== 'ready') {
    return (
      <div className="rp-boot rp-out">
        <p>The argument engine failed to start: {engineState}</p>
        <button type="button" className="rp-btn" onClick={bootEngine}>[retry]</button>
      </div>
    )
  }

  const flowProps = currentCase && {
    nodes: currentCase.nodes,
    speeches: visibleSpeeches,
    domain,
    summary,
    selectedId,
    isWhatIfActive: whatIf,
    removedNodeIds: removed,
    onSelect: setSelectedId,
    onToggleRemove: toggleRemove,
  }

  return (
    <div className="project-app rp-app">
      <TuiHeader appName="riposte">
        <TuiTabs label="View" active={activeView} onSelect={setActiveView}
          tabs={VIEWS.map((v, i) => ({ id: v, label: v, hint: `Ctrl+${i + 1}` }))} />
        <div className="rp-header-actions">
          <button type="button" aria-pressed={whatIf} className={whatIf ? 'rp-warn' : ''} onClick={() => toggleWhatIf()} title="Cut arguments and watch what falls">
            what-if{whatIf && removed.size > 0 ? ` (${removed.size})` : ''}
          </button>
          <button type="button" onClick={() => setDialog('export')}>export</button>
          <button type="button" onClick={() => setDialog('settings')}>settings</button>
          <button type="button" aria-pressed={sidebarOpen} onClick={() => setSidebarOpen(o => {
            try { localStorage.setItem('riposte-sidebar', o ? 'closed' : 'open') } catch { /* optional */ }
            return !o
          })}>cases</button>
        </div>
      </TuiHeader>

      <main className={`rp-workspace ${sidebarOpen ? '' : 'no-sidebar'}`}>
        {sidebarOpen && (
          <aside className="rp-sidebar" ref={sideRef} tabIndex={-1} aria-label="Cases">
            <Sidebar
              cases={caseList}
              currentCaseId={currentCase?.meta.id ?? null}
              defaultDomain={domain}
              onSelectCase={id => void handleSelectCase(id)}
              onNewCase={(t, s, d, n) => void handleNewCase(t, s, d, n)}
              onDeleteCase={id => void handleDeleteCase(id)}
              onDuplicateCase={(id, flip) => void handleDuplicateCase(id, flip)}
            />
          </aside>
        )}

        <section className="rp-editor" ref={outlineRef} tabIndex={-1} aria-label="Editor">
          {currentCase ? (
            <>
              <div className="rp-casebar">
                <input
                  className="rp-title"
                  value={currentCase.meta.title}
                  aria-label="Case title"
                  onChange={e => commitMeta({ title: e.target.value })}
                  onBlur={e => { if (!e.target.value.trim()) commitMeta({ title: 'Untitled case' }) }}
                />
                <div className="rp-casebar-controls">
                  <button type="button" className={currentCase.meta.side === 'aff' ? 'rp-in' : 'rp-out'}
                    onClick={() => commitMeta({ side: currentCase.meta.side === 'aff' ? 'neg' : 'aff' })}
                    title="Switch side">
                    [{currentCase.meta.side}]
                  </button>
                  <select aria-label="Format" value={domain} onChange={e => handleChangeDomain(e.target.value)}>
                    {getAllDomains().map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                  <select aria-label="Paradigm" value={paradigm} onChange={e => {
                    if (e.target.value === '__new') setDialog('paradigm')
                    else commitMeta({ paradigm: e.target.value })
                  }}>
                    {paradigms.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                    <option value="__new">+ custom paradigm…</option>
                  </select>
                </div>
              </div>

              <VerdictBar
                nodes={currentCase.nodes}
                speeches={visibleSpeeches}
                summary={summary}
                whatIf={whatIf}
                error={analysis.error}
                paradigmRejected={analysis.paradigmRejected}
                computationMs={analysis.result?.computation_ms ?? null}
                throughLabel={throughSpeech === null ? null : speeches[throughSpeech]?.speech ?? null}
                onSelect={id => { setSelectedId(id); setActiveView('outline') }}
                onCutKeystone={id => toggleRemove(id)}
                onExitWhatIf={() => toggleWhatIf(false)}
                onRestoreAll={() => setRemoved(new Set())}
              />

              <div className="rp-view">
                {activeView === 'outline' && flowProps && (
                  <Outliner {...flowProps} onCommit={commitNodes} findOpen={findOpen} onCloseFind={() => setFindOpen(false)}
                    onShowDetail={() => { setRightPanel('detail'); requestAnimationFrame(() => panelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })) }} />
                )}
                {activeView === 'flow' && flowProps && currentCase && (
                  <FlowView {...flowProps} caseSide={currentCase.meta.side} onCommit={commitNodes}
                    onUpdateSpeeches={(fn, key) => commit(c => ({ ...c, speeches: fn(c.speeches ?? []) }), key)} />
                )}
                {activeView === 'graph' && flowProps && <DependencyGraph {...flowProps} />}
              </div>
            </>
          ) : (
            <div className="rp-empty">
              <p>No case open.</p>
              <button type="button" className="rp-btn" onClick={() => void handleNewCase('Untitled case', 'aff', 'ld')}>[+] new case</button>
            </div>
          )}
        </section>

        <aside className="rp-panel" ref={panelRef} tabIndex={-1} aria-label="Panel">
          <div className="rp-panel-tabs">
            <TuiTabs label="Panel" active={rightPanel} onSelect={setRightPanel}
              tabs={PANELS.map((p, i) => ({ id: p, label: p, hint: `Alt+${i + 1}` }))} />
          </div>
          <div className="rp-panel-body">
            {rightPanel === 'detail' && (
              <NodeDetail
                node={selectedNode}
                caseNodes={currentCase?.nodes ?? []}
                speeches={speeches}
                domain={domain}
                flags={selectedNode ? summary.flags.get(selectedNode.id) ?? null : null}
                onUpdate={(update, key) => selectedNode && updateAnyNode(selectedNode.id, n => ({ ...n, ...update }), key)}
                onSetType={typeId => selectedNode && (selectedNode.metadata.domain_type ?? null) !== typeId && updateAnyNode(selectedNode.id, n => withDomainType(n, typeId))}
                onDelete={() => selectedNode && removeAnyNode(selectedNode.id)}
                onSelect={setSelectedId}
              />
            )}
            {rightPanel === 'analysis' && (
              <AnalysisPanel
                key={currentCase?.meta.id}
                result={analysis.result}
                summary={summary}
                nodes={currentCase?.nodes ?? []}
                speeches={visibleSpeeches}
                onSelect={setSelectedId}
                onCut={toggleRemove}
                onAcceptAttack={(source, target, type) => updateAnyNode(source, n => ({
                  ...n, metadata: { ...n.metadata, attacks: target, attack_type: type, attack_origin: 'ai-suggested, accepted' },
                }))}
              />
            )}
            {rightPanel === 'round' && currentCase && (
              <RoundPanel
                key={currentCase.meta.id}
                speeches={speeches}
                caseNodes={currentCase.nodes}
                caseSide={currentCase.meta.side}
                domain={domain}
                summary={summary}
                selectedId={selectedId}
                through={throughSpeech}
                onSetThrough={i => setThroughSpeechId(i === null ? null : speeches[i]?.id ?? null)}
                onSelect={setSelectedId}
                onCommit={(next, key) => commit(c => ({ ...c, speeches: next }), key)}
              />
            )}
            {rightPanel === 'logic' && currentCase && (
              <LogicPanel
                key={currentCase.meta.id}
                currentCase={currentCase}
                selectedNode={selectedNode}
                onSelect={setSelectedId}
                onCommit={commit}
              />
            )}
            {rightPanel === 'blocks' && (
              <BlockLibrary
                domain={domain}
                selectedNode={selectedNode}
                onInsertBlock={block => {
                  const copy = cloneNodes(normalizeNodes(block))
                  const c0 = caseRef.current
                  const at = selectedId && c0 ? locate(c0.nodes, selectedId) : null
                  // Nest under the selection only if the result stays within six levels.
                  const fits = !!at && at.depth + 1 + Math.max(...copy.map(treeHeight)) <= MAX_DEPTH
                  commit(c => (fits && selectedId
                    ? { ...c, nodes: mapNode(c.nodes, selectedId, n => ({ ...n, children: [...n.children, ...copy] })) }
                    : { ...c, nodes: [...c.nodes, ...copy] }))
                  flash(at && !fits ? 'Too deep to nest there (six levels); added at the end of the case.' : `Inserted ${copy[0]?.label || 'block'}.`)
                }}
              />
            )}
          </div>
        </aside>
      </main>

      {notice && <div className="rp-notice" role="status">{notice}</div>}

      <TuiShell
        appName="riposte"
        panes={panes}
        onCommand={onCommand}
        keys={fkeys}
        commandHelp="cases · open <n|title> · new <title> · copy · flip · rename <title> · side aff|neg · domain <id> · paradigm <id> · view outline|flow|graph · panel <name> · find <text> · keystone · status · whatif · undo · redo · export md|json|docx|receipt|all · backup · import"
        shortcuts={[
          {
            category: 'Outline',
            items: [
              { keys: ['Up', 'Down'], description: 'Previous / next argument' },
              { keys: ['Enter'], description: 'New argument below (same type)' },
              { keys: ['Shift+Enter'], description: 'New supporting argument (child)' },
              { keys: ['Tab', 'Shift+Tab'], description: 'Nest under the one above / un-nest' },
              { keys: ['/'], description: 'At the start of a line: pick a type' },
              { keys: ['Alt+Up/Down'], description: 'Move among siblings' },
              { keys: ['Ctrl+.'], description: 'Fold / unfold' },
              { keys: ['Backspace'], description: 'On an empty line: delete it' },
              { keys: ['Ctrl+Shift+⌫'], description: 'Delete with everything under it' },
              { keys: ['Esc'], description: 'Leave the line (single-key shortcuts work again)' },
            ],
          },
          {
            category: 'Riposte',
            items: [
              { keys: ['Ctrl+1/2/3'], description: 'Outline / flow / graph' },
              { keys: ['Alt+1…5'], description: 'Detail / analysis / round / logic / blocks' },
              { keys: ['Ctrl+Z', 'Ctrl+Shift+Z'], description: 'Undo / redo (per case)' },
              { keys: ['Alt+R'], description: 'What-If: cut or restore the current argument (turns What-If on)' },
              { keys: ['Esc'], description: 'Leave What-If' },
              { keys: ['Ctrl+F'], description: 'Find in the outline (Enter next, Shift+Enter previous)' },
              { keys: ['Ctrl+S'], description: 'Save now (it also saves as you type)' },
            ],
          },
        ]}
      />

      <ExportImport
        currentCase={currentCase}
        isOpen={dialog === 'export'}
        onClose={() => setDialog(null)}
        onExport={f => exportAs(f).then(flash)}
        onImport={c => void handleImport(c)}
        onImportMany={cs => void handleImportMany(cs)}
        onExportAll={() => exportAll().then(flash)}
        caseCount={caseList.length}
      />
      <Settings isOpen={dialog === 'settings'} onClose={() => setDialog(null)} />
      <ParadigmEditor
        isOpen={dialog === 'paradigm'}
        onClose={() => setDialog(null)}
        onSave={async custom => {
          await saveCustomParadigm(custom)
          setCustomParadigms(prev => [...prev.filter(p => p.id !== custom.id), custom])
          commitMeta({ paradigm: custom.id })
          setDialog(null)
        }}
      />
    </div>
  )
}

const EMPTY_SET: Set<string> = new Set()

export default App
