// One place that knows how the outliner's domain node types (ld_value,
// cx_plan, ...) map onto the engine's NodeType variants (LdValue,
// PolicyPlan, ...). The engine rejects anything it does not know, so every
// node passes through here before it reaches the WASM bridge.
//
// Storage convention: `node.node_type` holds the engine variant and
// `node.metadata.domain_type` holds the domain type id it was chosen as.

import type { HierarchicalNode, NodeType } from './types'
import { getDomain, type DomainNodeType } from './domains'

const ENGINE_TYPES: Record<string, string> = {
  // Lincoln-Douglas
  ld_value: 'LdValue', ld_criterion: 'LdCriterion', ld_definition: 'LdDefinition',
  ld_observation: 'LdObservation', ld_contention: 'LdContention', ld_claim: 'LdClaim',
  ld_warrant: 'LdWarrant', ld_evidence: 'LdEvidence', ld_impact: 'LdImpact',
  ld_framework: 'LdFramework',
  // Policy
  cx_plan: 'PolicyPlan', cx_advantage: 'PolicyAdvantage', cx_disadvantage: 'PolicyDisadvantage',
  cx_counterplan: 'PolicyCounterplan', cx_inherency: 'PolicyInherency', cx_harms: 'PolicyHarms',
  cx_solvency: 'PolicySolvency', cx_significance: 'PolicySignificance',
  cx_uniqueness: 'PolicyUniqueness', cx_link: 'PolicyLink', cx_internal_link: 'PolicyInternalLink',
  cx_impact: 'PolicyImpact', cx_topicality: 'PolicyTopicality', cx_framework: 'PolicyFramework',
  cx_evidence: 'PolicyEvidence',
  // Public Forum
  pf_contention: 'PfContention', pf_claim: 'PfClaim', pf_warrant: 'PfWarrant',
  pf_evidence: 'PfEvidence', pf_impact: 'PfImpact', pf_framework: 'PfFramework',
  pf_definition: 'PfDefinition',
  // Moot Court
  mc_issue: 'McIssue', mc_rule: 'McRule', mc_application: 'McApplication',
  mc_conclusion: 'McConclusion', mc_standard_of_review: 'McStandardOfReview',
  mc_precedent: 'McPrecedent', mc_statute: 'McStatute', mc_constitutional: 'McConstitutional',
  mc_policy: 'McPolicyArg', mc_standing: 'McStandingArg', mc_jurisdiction: 'McJurisdiction',
  mc_amicus: 'McAmicus',
  // Mock Trial
  mt_theory: 'MtTheoryOfCase', mt_cause_of_action: 'MtCauseOfAction', mt_element: 'MtElement',
  mt_aff_defense: 'MtAffirmativeDefense', mt_def_element: 'MtDefenseElement',
  mt_testimony: 'MtTestimony', mt_exhibit: 'MtExhibit', mt_stipulation: 'MtStipulation',
  mt_jury_instruction: 'MtJuryInstruction', mt_burden: 'MtBurdenOfProof',
  mt_foundation: 'MtFoundation', mt_objection: 'MtObjectionBasis', mt_verdict: 'MtVerdict',
  // Generic
  gen_claim: 'Claim', gen_warrant: 'Warrant', gen_evidence: 'Evidence', gen_impact: 'Impact',
  gen_framework: 'Framework', gen_definition: 'Definition', gen_observation: 'Observation',
  // Legal brief reuses the appellate (moot court) vocabulary in the engine
  lb_issue: 'McIssue', lb_rule: 'McRule', lb_application: 'McApplication',
  lb_conclusion: 'McConclusion', lb_standard_of_review: 'McStandardOfReview',
  lb_precedent: 'McPrecedent', lb_statute: 'McStatute', lb_constitutional: 'McConstitutional',
  lb_policy: 'McPolicyArg', lb_standing: 'McStandingArg', lb_jurisdiction: 'McJurisdiction',
  lb_amicus: 'McAmicus',
}

/** Every engine variant the WASM build accepts (from flowthrough_engine.d.ts). */
const KNOWN_ENGINE_TYPES = new Set<string>([
  ...Object.values(ENGINE_TYPES),
  'Claim', 'Warrant', 'Evidence', 'Impact', 'Framework', 'Definition', 'Observation',
])

export function engineTypeFor(domainTypeId: string): NodeType {
  const known = ENGINE_TYPES[domainTypeId]
  return (known ?? { Custom: domainTypeId }) as NodeType
}

export function isKnownEngineType(t: unknown): boolean {
  return typeof t === 'string' && KNOWN_ENGINE_TYPES.has(t)
}

/** The domain node type a node was typed as, if any. */
export function domainTypeOf(node: Pick<HierarchicalNode, 'node_type' | 'metadata'>, domain: string): DomainNodeType | null {
  const types = getDomain(domain).nodeTypes
  const tagged = node.metadata?.domain_type
  if (tagged) {
    const hit = types.find(t => t.id === tagged)
    if (hit) return hit
  }
  const t = node.node_type
  if (!t) return null
  const engine = typeof t === 'string' ? t : null
  if (engine) {
    const hit = types.find(dt => ENGINE_TYPES[dt.id] === engine)
    if (hit) return hit
  }
  return null
}

/** Short display label for a node's type in the given domain. */
export function typeLabel(node: Pick<HierarchicalNode, 'node_type' | 'metadata'>, domain: string): string {
  const dt = domainTypeOf(node, domain)
  if (dt) return dt.label
  const t = node.node_type
  if (!t) return '·'
  if (typeof t !== 'string') return t.Custom
  // LdWarrant -> Warrant, PolicyInternalLink -> Internal Link
  return t.replace(/^(Ld|Policy|Pf|Mc|Mt)(?=[A-Z])/, '').replace(/([a-z])([A-Z])/g, '$1 $2')
}

export function typeColor(node: Pick<HierarchicalNode, 'node_type' | 'metadata'>, domain: string): string {
  return domainTypeOf(node, domain)?.color ?? 'var(--color-fg-dim)'
}

/** Assign a domain type to a node (both the engine variant and the tag). */
export function withDomainType(node: HierarchicalNode, domainTypeId: string | null): HierarchicalNode {
  const metadata = { ...node.metadata }
  if (!domainTypeId) {
    delete metadata.domain_type
    return { ...node, node_type: null, metadata }
  }
  metadata.domain_type = domainTypeId
  return { ...node, node_type: engineTypeFor(domainTypeId), metadata }
}

/**
 * Remap a node's type into another domain: same label first (Claim -> Claim),
 * then same role, otherwise untyped.
 */
export function remapTypeToDomain(node: HierarchicalNode, fromDomain: string, toDomain: string): HierarchicalNode {
  const current = domainTypeOf(node, fromDomain)
  if (!current) return withDomainType(node, null)
  const targets = getDomain(toDomain).nodeTypes
  const match = targets.find(t => t.label === current.label) ?? targets.find(t => t.role === current.role)
  return withDomainType(node, match?.id ?? null)
}

/**
 * Bring a stored node type into the engine's vocabulary. Handles the
 * historical shapes: domain ids stored directly in node_type ('ld_value'),
 * and scaffolds that stored a generic 'Claim' plus a domain_type tag.
 */
export function canonicalNodeType(node: HierarchicalNode): { node_type: NodeType | null; domain_type?: string } {
  const tagged = node.metadata?.domain_type
  const t = node.node_type as unknown
  if (typeof t === 'string' && ENGINE_TYPES[t]) {
    return { node_type: engineTypeFor(t), domain_type: t }
  }
  if (tagged && ENGINE_TYPES[tagged]) {
    return { node_type: engineTypeFor(tagged), domain_type: tagged }
  }
  if (t === null || t === undefined || t === '') return { node_type: null }
  if (typeof t === 'string') {
    return { node_type: (KNOWN_ENGINE_TYPES.has(t) ? t : { Custom: t }) as NodeType }
  }
  if (typeof t === 'object' && t && typeof (t as { Custom?: unknown }).Custom === 'string') {
    return { node_type: t as NodeType }
  }
  return { node_type: null }
}

const ABBR: Record<string, string> = {
  value: 'VAL', criterion: 'CRIT', contention: 'C', claim: 'CLM', warrant: 'WAR', evidence: 'CARD', impact: 'IMP',
  framework: 'FW', definition: 'DEF', observation: 'OBS', plan: 'PLAN', advantage: 'ADV', disadvantage: 'DA',
  counterplan: 'CP', inherency: 'INH', harms: 'HARM', solvency: 'SOLV', significance: 'SIG', uniqueness: 'UQ',
  link: 'LINK', 'internal link': 'IL', topicality: 'T', issue: 'ISSUE', rule: 'RULE', application: 'APP',
  conclusion: 'CONC', precedent: 'CASE', statute: 'STAT', 'standard of review': 'SOR', element: 'ELEM',
  testimony: 'TEST', exhibit: 'EXH', 'theory of case': 'THEORY', 'cause of action': 'COA', verdict: 'VERD',
}

/** Flow shorthand for a node's type: CLM, WAR, CARD, DA, UQ… */
export function typeAbbr(node: Pick<HierarchicalNode, 'node_type' | 'metadata'>, domain: string): string {
  if (!node.node_type) return ''
  const label = typeLabel(node, domain).toLowerCase()
  return ABBR[label] ?? label.slice(0, 4).toUpperCase()
}
