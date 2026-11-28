// Riposte <-> world-model-trajectories (Zenith's logic checker).
//
// Arguments opt in by carrying a formula (metadata.formula, typed WMT IR).
// The case holds the shared vocabulary. This module builds the IR, asks
// WMT's Rust core for the formalization prompt and the plain-English
// rendering, and runs WMT's MARCO analysis over Z3 in a disposable worker.
// Results come back keyed by Riposte node id.
//
// WMT's contract carries over unchanged: consistency, not truth. A conflict
// says these formalized claims cannot all hold; it says nothing about which
// is right, and nothing about whether a formula captures its sentence. The
// person confirms each rendering before it is saved.

import type { Case, CaseLogic, HierarchicalNode, LogicCheck, LogicVocabulary, LogicSignature } from '../engine/types'
import { flattenTree } from '../engine/tree'
import { canonicalJson } from '../engine/receipt'

const BASE = `${import.meta.env.BASE_URL}wmt/`

export interface WmtClaim {
  id: string
  source: string
  formula: unknown
  weight?: number
  gloss?: string
  back?: string
}

export interface WmtIR {
  sorts: string[]
  preds: LogicSignature[]
  funcs: LogicSignature[]
  claims: WmtClaim[]
}

export const EMPTY_VOCAB: LogicVocabulary = { sorts: [], preds: [], funcs: [] }

export function emptyLogic(): CaseLogic {
  return { vocab: { ...EMPTY_VOCAB }, check: null, useAsAttacks: true }
}

/** WMT claim ids must be identifiers; Riposte ids are UUIDs. */
export const claimIdFor = (nodeId: string) => `c_${nodeId.replace(/-/g, '')}`
export function nodeIdFor(claimId: string): string | null {
  const hex = claimId.replace(/^c_/, '')
  if (!/^[0-9a-f]{32}$/i.test(hex)) return null
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

export function allCaseNodes(c: Case): HierarchicalNode[] {
  return [...flattenTree(c.nodes), ...(c.speeches ?? []).flatMap(s => flattenTree(s.nodes))].map(r => r.node)
}

export function formulaOf(node: HierarchicalNode): unknown | null {
  const raw = node.metadata.formula
  if (!raw) return null
  try { return JSON.parse(raw) } catch { return null }
}

/** Entrenchment: how hard the argument is to give up. Follows the sliders. */
export function weightFor(node: HierarchicalNode): number {
  return Math.max(1, Math.round(10 * node.relation_confidence * node.relation_authority))
}

function cleanSig(s: LogicSignature, kind: 'pred' | 'func'): LogicSignature {
  const out: LogicSignature = { name: s.name, args: [...s.args] }
  if (kind === 'func' && s.ret) out.ret = s.ret
  if (s.gloss) out.gloss = s.gloss
  return out
}

/** Only the vocabulary actually used is sent, so stale symbols don't accumulate in prompts. */
export function buildIR(c: Case): WmtIR {
  const vocab = c.logic?.vocab ?? EMPTY_VOCAB
  const claims: WmtClaim[] = []
  for (const node of allCaseNodes(c)) {
    const formula = formulaOf(node)
    if (!formula) continue
    claims.push({
      id: claimIdFor(node.id),
      source: node.label.trim() || '(untitled)',
      formula,
      weight: weightFor(node),
      ...(node.metadata.formula_back ? { back: node.metadata.formula_back } : {}),
    })
  }
  return {
    sorts: [...vocab.sorts],
    preds: vocab.preds.map(p => cleanSig(p, 'pred')),
    funcs: vocab.funcs.map(f => cleanSig(f, 'func')),
    claims,
  }
}

/** Cheap synchronous fingerprint (FNV-1a) of the formalization, for staleness. */
export function irKey(ir: WmtIR): string {
  const text = canonicalJson(ir)
  let h1 = 0x811c9dc5, h2 = 0x01000193
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i)
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0
    h2 = Math.imul(h2 ^ c, 0x5bd1e995) >>> 0
  }
  return `fnv:${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}:${ir.claims.length}`
}

/** Conflicts worth feeding the argument engine: current, and switched on. */
export function activeConflicts(c: Case): string[][] {
  const logic = c.logic
  if (!logic?.useAsAttacks || !logic.check || logic.check.status !== 'inconsistent') return []
  if (logic.check.irKey !== irKey(buildIR(c))) return []
  return logic.check.conflicts
}

// ------------------------------------------------------------------
// WMT core (main thread: prompt + rendering; no solver needed)
// ------------------------------------------------------------------

interface WmtCoreModule {
  default: () => Promise<unknown>
  WmtEngine: new () => { prompt(nl: string): string; ingest(json: string): string; remove(id: string): string; free(): void }
}
interface WmtAnalysisModule {
  renderIR: (createEngine: () => unknown, ir: WmtIR) => { claims: { id: string; render: string; gloss: string; back: string }[]; vocab: string }
}
interface WmtIrModule {
  validateIR: (ir: WmtIR) => WmtIR
  mergeIR: (a: WmtIR, b: WmtIR) => WmtIR
}

let corePromise: Promise<{ core: WmtCoreModule; analysis: WmtAnalysisModule; ir: WmtIrModule }> | null = null

function loadCore() {
  corePromise ??= (async () => {
    const [core, analysis, ir] = await Promise.all([
      import(/* @vite-ignore */ `${BASE}sdk/runtime/wmt_core.js`) as Promise<WmtCoreModule>,
      import(/* @vite-ignore */ `${BASE}sdk/analysis.mjs`) as Promise<WmtAnalysisModule>,
      import(/* @vite-ignore */ `${BASE}sdk/ir.mjs`) as Promise<WmtIrModule>,
    ])
    await core.default()
    return { core, analysis, ir }
  })()
  corePromise.catch(() => { corePromise = null })
  return corePromise
}

/** WMT's own formalization prompt, carrying the case vocabulary so the model reuses symbols. */
export async function formalizationPrompt(c: Case, nodes: HierarchicalNode[]): Promise<string> {
  const { core } = await loadCore()
  const engine = new core.WmtEngine()
  try {
    const vocab = buildIR(c)
    if (vocab.sorts.length || vocab.preds.length || vocab.funcs.length) {
      // WMT's core rejects declaration-only input: declare with a tautology,
      // then remove it (the same move the SDK makes for empty buckets).
      const init = 'c_riposte_vocab_init'
      const result = JSON.parse(engine.ingest(JSON.stringify({
        sorts: vocab.sorts, preds: vocab.preds, funcs: vocab.funcs,
        claims: [{ id: init, source: 'vocabulary', formula: { op: 'eq', a: { t: 'int', v: 0 }, b: { t: 'int', v: 0 } } }],
      })))
      if (result.ok) engine.remove(init)
    }
    const sentences = nodes.map(n => n.label.trim()).filter(Boolean).map(s => (/[.!?]$/.test(s) ? s : `${s}.`))
    return engine.prompt(sentences.join('\n'))
  } finally {
    engine.free()
  }
}

export interface ProposedClaim {
  nodeId: string
  label: string
  formula: unknown
  render: string
  back: string
}

export interface ParsedFormalization {
  vocab: LogicVocabulary
  claims: ProposedClaim[]
  unmatched: string[]
}

function stripFences(text: string): string {
  const t = text.trim()
  const m = t.match(/```(?:json)?\s*([\s\S]*?)```/)
  if (m) return m[1].trim()
  const start = t.indexOf('{')
  const end = t.lastIndexOf('}')
  return start >= 0 && end > start ? t.slice(start, end + 1) : t
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

/**
 * Read a model's IR reply: merge its vocabulary with the case's (WMT rejects
 * conflicting redefinitions), match each claim back to the argument it came
 * from, and render every formula in plain English for review.
 */
export async function parseFormalization(c: Case, nodes: HierarchicalNode[], reply: string): Promise<ParsedFormalization> {
  const { core, analysis, ir: irMod } = await loadCore()
  let proposed: WmtIR
  try {
    proposed = JSON.parse(stripFences(reply))
  } catch {
    throw new Error('That is not JSON. Paste the model\'s reply exactly as it came back.')
  }
  const reply_ = {
    sorts: Array.isArray(proposed.sorts) ? proposed.sorts : [],
    preds: Array.isArray(proposed.preds) ? proposed.preds.map(p => cleanSig(p, 'pred')) : [],
    funcs: Array.isArray(proposed.funcs) ? proposed.funcs.map(f => cleanSig(f, 'func')) : [],
    claims: Array.isArray(proposed.claims) ? proposed.claims : [],
  }
  // Match claims to the arguments that were sent: verbatim source first, then order.
  const byText = new Map(nodes.map(n => [norm(n.label), n]))
  const used = new Set<string>()
  const unmatched: string[] = []
  const matched: { node: HierarchicalNode; claim: WmtClaim }[] = []
  reply_.claims.forEach((claim, i) => {
    let node = byText.get(norm(String(claim.source ?? '')))
    // Models sometimes tidy the sentence; with a one-to-one reply, order is safe.
    if ((!node || used.has(node.id)) && reply_.claims.length === nodes.length) node = nodes[i]
    if (!node || used.has(node.id)) { unmatched.push(String(claim.source ?? claim.id)); return }
    used.add(node.id)
    matched.push({ node, claim })
  })
  const caseIR = buildIR(c)
  const others = caseIR.claims.filter(cl => !matched.some(m => claimIdFor(m.node.id) === cl.id))
  const incoming: WmtIR = {
    ...reply_,
    claims: matched.map(({ node, claim }) => ({
      id: claimIdFor(node.id),
      source: node.label.trim() || '(untitled)',
      formula: claim.formula,
      weight: weightFor(node),
      ...(typeof claim.back === 'string' && claim.back ? { back: claim.back } : {}),
    })),
  }
  let merged: WmtIR
  try {
    merged = irMod.mergeIR({ ...caseIR, claims: others }, incoming)
  } catch (err) {
    throw new Error(`The formalization does not fit this case's vocabulary: ${err instanceof Error ? err.message : String(err)}`)
  }
  const rendered = analysis.renderIR(() => new core.WmtEngine(), merged)
  const renders = new Map(rendered.claims.map(r => [r.id, r]))
  return {
    vocab: { sorts: merged.sorts, preds: merged.preds, funcs: merged.funcs },
    claims: matched.map(({ node, claim }) => ({
      nodeId: node.id,
      label: node.label,
      formula: claim.formula,
      render: renders.get(claimIdFor(node.id))?.render ?? '',
      back: typeof claim.back === 'string' ? claim.back : '',
    })),
    unmatched,
  }
}

// ------------------------------------------------------------------
// Solver (worker; needs cross-origin isolation for Z3's threads)
// ------------------------------------------------------------------

export function solverAvailable(): boolean {
  return typeof window !== 'undefined' && window.crossOriginIsolated === true
}

const SOLVER_FLAG = 'riposte-solver'

function loadIsolationShim() {
  const s = document.createElement('script')
  s.src = `${import.meta.env.BASE_URL}coi-serviceworker.min.js`
  document.head.appendChild(s)
}

/**
 * Turn on cross-origin isolation with WMT's coi-serviceworker shim. The shim
 * reloads as soon as its worker starts installing, so it has to run again on
 * the next load to finish the job: the choice is remembered and
 * resumeSolverIsolation() runs it at startup until the page is isolated.
 */
export function enableSolver(): void {
  try { localStorage.setItem(SOLVER_FLAG, '1') } catch { /* the shim still works this session */ }
  loadIsolationShim()
}

/** Call once at startup. */
export function resumeSolverIsolation(): void {
  if (typeof window === 'undefined' || window.crossOriginIsolated || !('serviceWorker' in navigator)) return
  let wanted = false
  try { wanted = localStorage.getItem(SOLVER_FLAG) === '1' } catch { /* no storage, no memory of the choice */ }
  if (wanted) loadIsolationShim()
}

interface AnalysisReply {
  status: 'consistent' | 'inconsistent' | 'unknown'
  complete: boolean
  stopReason?: string
  message?: string
  conflicts: string[][]
  positions: { keep: string[]; drop: string[] }[]
  repair: { drop: string[]; weight: number } | null
}

export async function checkCase(c: Case, signal?: AbortSignal): Promise<LogicCheck> {
  const ir = buildIR(c)
  const key = irKey(ir)
  const at = new Date().toISOString()
  if (!ir.claims.length) {
    return { irKey: key, status: 'unknown', conflicts: [], repair: null, positions: 0, message: 'No formalized arguments yet.', checkedAt: at }
  }
  const { createWorkerClient } = await import(/* @vite-ignore */ `${BASE}sdk/client.mjs`) as {
    createWorkerClient: (spawn: () => Worker) => { analyze: (ir: WmtIR, o: { signal?: AbortSignal; limits?: Record<string, number> }) => Promise<AnalysisReply> }
  }
  const client = createWorkerClient(() => new Worker(`${BASE}worker.js`, { name: 'riposte-logic' }))
  const reply = await client.analyze(ir, { signal, limits: { wallTimeMs: 60000, solverTimeoutMs: 3000 } })
  const toNodes = (ids: string[]) => ids.map(nodeIdFor).filter((x): x is string => !!x)
  if (reply.status === 'unknown' || !reply.complete) {
    return { irKey: key, status: 'unknown', conflicts: [], repair: null, positions: 0, message: reply.message ?? reply.stopReason ?? 'The solver did not finish.', checkedAt: at }
  }
  return {
    irKey: key,
    status: reply.status,
    conflicts: (reply.conflicts ?? []).map(toNodes).filter(c => c.length > 0),
    repair: reply.repair ? toNodes(reply.repair.drop) : null,
    positions: reply.positions?.length ?? 0,
    message: null,
    checkedAt: at,
  }
}
