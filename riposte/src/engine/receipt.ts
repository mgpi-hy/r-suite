// Analysis receipts, after Zenith's receipt layer: canonical JSON, SHA-256
// digests, and an explicit list of what the receipt does NOT prove.
//
// A receipt binds three things together: the exact case content, the exact
// engine build, and the analysis that engine produced for that content under
// a named paradigm. Anyone holding the case file can recompute the case
// digest and see whether the case changed after the analysis was run.

import wasmUrl from '../wasm/flowthrough_engine_bg.wasm?url'
import type { Case, EngineResult } from './types'

export const RECEIPT_KIND = 'riposte.analysis-receipt'
export const RECEIPT_VERSION = 1

export const NON_CLAIMS = [
  'This is an integrity digest, not a signature. It does not show who ran the analysis.',
  'It does not show that any argument is true, only how the engine labelled the structure it was given.',
  'Timestamps are the local clock of the machine that issued it.',
] as const

export interface AnalysisReceipt {
  kind: typeof RECEIPT_KIND
  version: typeof RECEIPT_VERSION
  issued_at: string
  case: { id: string; title: string; digest: string; nodes: number; speeches: number }
  engine: { name: 'flowthrough'; wasm_digest: string | null }
  paradigm: string
  result_digest: string
  summary: { keystone: string | null; in: number; out: number; undecided: number; weak_links: number; dead: number }
  non_claims: readonly string[]
}

/** RFC 8785-style canonical JSON: sorted keys, no whitespace, no undefined. */
export function canonicalJson(value: unknown): string {
  if (value === null || typeof value === 'number' || typeof value === 'boolean' || typeof value === 'string') {
    if (typeof value === 'number' && !Number.isFinite(value)) return 'null'
    return JSON.stringify(value)
  }
  if (Array.isArray(value)) return `[${value.map(v => (v === undefined ? 'null' : canonicalJson(v))).join(',')}]`
  if (value instanceof Map) return canonicalJson(Object.fromEntries(value))
  if (typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined && typeof v !== 'function')
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`).join(',')}}`
  }
  return 'null'
}

async function sha256(data: string | ArrayBuffer): Promise<string> {
  const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : new Uint8Array(data)
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return 'sha256:' + Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('')
}

/** What the receipt covers: argument content only, not timestamps or UI state. */
export function caseContent(c: Case) {
  return {
    id: c.meta.id,
    title: c.meta.title,
    domain: c.meta.domain,
    side: c.meta.side,
    nodes: c.nodes,
    speeches: (c.speeches ?? []).map(s => ({ id: s.id, speech: s.speech, side: s.side, nodes: s.nodes })),
    logic_vocab: c.logic?.vocab ?? null,
  }
}

export function caseDigest(c: Case): Promise<string> {
  return sha256(canonicalJson(caseContent(c)))
}

const round = (n: number) => Math.round(n * 1e6) / 1e6

/**
 * Engine output in a stable order. Relation ids are regenerated on every
 * load, so links are keyed by their endpoints instead.
 */
export function stableResult(r: EngineResult) {
  const byId = (a: { node_id: string }, b: { node_id: string }) => (a.node_id < b.node_id ? -1 : 1)
  return {
    labeling: r.labeling,
    keystone: r.keystone?.node_id ?? null,
    vulnerabilities: [...r.vulnerabilities].sort(byId).map(v => [v.node_id, round(v.impact_score), [...v.affected_nodes].sort()]),
    dead_nodes: [...r.dead_nodes].sort(),
    weak_links: r.weak_links.map(w => [w.source_id, w.target_id, round(w.effective_strength)]).sort(),
    linear_chains: r.linear_chains.map(c => c.path.join('>')).sort(),
    chokepoints: [...r.chokepoints].sort(byId).map(c => [c.node_id, c.sole_supporter_id, round(c.criticality)]),
    paradigm_warnings: r.paradigm_warnings.map(w => `${w.warning_type}|${w.description}`).sort(),
    constraint_violations: r.constraint_violations.map(v => `${v.parent_id}|${[...v.failed_children].sort().join(',')}`).sort(),
  }
}

let wasmDigest: Promise<string | null> | null = null
function engineDigest(): Promise<string | null> {
  wasmDigest ??= fetch(wasmUrl)
    .then(r => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
    .then(sha256)
    .catch(() => null)
  return wasmDigest
}

export async function issueReceipt(c: Case, result: EngineResult, paradigm: string, keystoneLabel: string | null): Promise<AnalysisReceipt> {
  const statuses = Object.values(result.labeling)
  return {
    kind: RECEIPT_KIND,
    version: RECEIPT_VERSION,
    issued_at: new Date().toISOString(),
    case: {
      id: c.meta.id,
      title: c.meta.title,
      digest: await caseDigest(c),
      nodes: statuses.length,
      speeches: c.speeches?.length ?? 0,
    },
    engine: { name: 'flowthrough', wasm_digest: await engineDigest() },
    paradigm,
    result_digest: await sha256(canonicalJson(stableResult(result))),
    summary: {
      keystone: keystoneLabel,
      in: statuses.filter(s => s === 'In').length,
      out: statuses.filter(s => s === 'Out').length,
      undecided: statuses.filter(s => s === 'Undecided').length,
      weak_links: result.weak_links.length,
      dead: result.dead_nodes.length,
    },
    non_claims: NON_CLAIMS,
  }
}

export type ReceiptCheck = { status: 'none' } | { status: 'match'; receipt: AnalysisReceipt } | { status: 'changed'; receipt: AnalysisReceipt }

/** Check an imported file's embedded receipt against its case content. */
export async function checkReceipt(c: Case, raw: unknown): Promise<ReceiptCheck> {
  const receipt = (raw as { receipt?: AnalysisReceipt } | null)?.receipt
  if (!receipt || receipt.kind !== RECEIPT_KIND || typeof receipt.case?.digest !== 'string') return { status: 'none' }
  return (await caseDigest(c)) === receipt.case.digest ? { status: 'match', receipt } : { status: 'changed', receipt }
}
