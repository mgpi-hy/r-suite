// Built-in structural templates for the block library: the standard shape
// of each format's arguments, with typed, empty-ish lines to fill in. They
// carry no argument content of their own.

import type { HierarchicalNode } from './types'
import { createEmptyNode } from './tree'
import { withDomainType } from './nodeTypes'

export interface StarterBlock {
  id: string
  name: string
  note: string
  build: () => HierarchicalNode[]
}

type Shape = [type: string, label: string, children?: Shape[]]

function grow([type, label, children = []]: Shape): HierarchicalNode {
  return withDomainType(createEmptyNode({ label, children: children.map(grow) }), type)
}

const block = (id: string, name: string, note: string, shape: Shape): StarterBlock => ({ id, name, note, build: () => [grow(shape)] })

const STARTERS: Record<string, StarterBlock[]> = {
  ld: [
    block('ld-framework', 'Framework', 'value, criterion, why the criterion measures the value', ['ld_value', 'Value:', [
      ['ld_criterion', 'Criterion:', [['ld_warrant', 'Why the criterion measures the value']]],
    ]]),
    block('ld-contention', 'Contention', 'claim, warrant, card, impact back to the criterion', ['ld_contention', 'Contention:', [
      ['ld_claim', 'Claim', [['ld_warrant', 'Warrant'], ['ld_evidence', 'Card'], ['ld_impact', 'Impact under the criterion']]],
    ]]),
    block('ld-observation', 'Observation', 'a framing observation with its reason', ['ld_observation', 'Observation:', [['ld_warrant', 'Because']]]),
  ],
  policy: [
    block('cx-advantage', 'Advantage', 'inherency, harms, solvency, impact', ['cx_advantage', 'Advantage:', [
      ['cx_inherency', 'Inherency'], ['cx_harms', 'Harms'], ['cx_solvency', 'Solvency'], ['cx_impact', 'Impact'],
    ]]),
    block('cx-da', 'Disadvantage', 'uniqueness, link, internal link, impact', ['cx_disadvantage', 'Disadvantage:', [
      ['cx_uniqueness', 'Uniqueness'], ['cx_link', 'Link'], ['cx_internal_link', 'Internal link'], ['cx_impact', 'Impact'],
    ]]),
    block('cx-cp', 'Counterplan', 'text, competition, solvency, net benefit', ['cx_counterplan', 'Counterplan text:', [
      ['cx_link', 'Competition'], ['cx_solvency', 'Solvency'], ['cx_impact', 'Net benefit'],
    ]]),
    block('cx-t', 'Topicality', 'interpretation, violation, standards, voters', ['cx_topicality', 'Topicality:', [
      ['cx_framework', 'Interpretation'], ['cx_link', 'Violation'], ['cx_framework', 'Standards'], ['cx_impact', 'Voters'],
    ]]),
    block('cx-k', 'Kritik', 'link, impact, alternative, framework', ['cx_framework', 'Kritik:', [
      ['cx_link', 'Link'], ['cx_impact', 'Impact'], ['cx_solvency', 'Alternative'], ['cx_framework', 'Role of the ballot'],
    ]]),
  ],
  pf: [
    block('pf-contention', 'Contention', 'claim, warrant, card, impact', ['pf_contention', 'Contention:', [
      ['pf_claim', 'Claim', [['pf_warrant', 'Warrant'], ['pf_evidence', 'Card'], ['pf_impact', 'Impact']]],
    ]]),
    block('pf-framework', 'Framework', 'weighing mechanism and why', ['pf_framework', 'Framework:', [['pf_warrant', 'Why this is how the round is weighed']]]),
  ],
  moot: [
    block('mc-irac', 'Issue (IRAC)', 'rule, application, conclusion', ['mc_issue', 'Issue:', [
      ['mc_rule', 'Rule', [['mc_precedent', 'Authority']]], ['mc_application', 'Application'], ['mc_conclusion', 'Conclusion'],
    ]]),
    block('mc-scrutiny', 'Level of scrutiny', 'standard of review with its authority', ['mc_standard_of_review', 'Standard of review:', [['mc_precedent', 'Authority']]]),
  ],
  legal_brief: [
    block('lb-irac', 'Argument section', 'question, rule, argument, relief', ['lb_issue', 'Question presented:', [
      ['lb_rule', 'Rule', [['lb_precedent', 'Case authority']]], ['lb_application', 'Argument'], ['lb_conclusion', 'Relief requested'],
    ]]),
  ],
  mock_trial: [
    block('mt-cause', 'Cause of action', 'each element with its proof', ['mt_cause_of_action', 'Cause of action:', [
      ['mt_element', 'Element 1', [['mt_testimony', 'Witness']]],
      ['mt_element', 'Element 2', [['mt_exhibit', 'Exhibit']]],
      ['mt_element', 'Element 3', [['mt_testimony', 'Witness']]],
    ]]),
    block('mt-defense', 'Affirmative defense', 'its elements and proof', ['mt_aff_defense', 'Affirmative defense:', [
      ['mt_def_element', 'Element 1', [['mt_testimony', 'Witness']]], ['mt_def_element', 'Element 2', [['mt_exhibit', 'Exhibit']]],
    ]]),
  ],
  generic: [
    block('gen-claim', 'Claim', 'warrant, evidence, impact', ['gen_claim', 'Claim:', [
      ['gen_warrant', 'Warrant'], ['gen_evidence', 'Evidence'], ['gen_impact', 'Impact'],
    ]]),
  ],
}

export function starterBlocks(domain: string): StarterBlock[] {
  return STARTERS[domain] ?? STARTERS.generic
}
