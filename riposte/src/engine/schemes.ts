// Argumentation scheme tagging and critical question generation
// Based on Walton's argumentation schemes (top 10)

import type { HierarchicalNode } from './types'

export interface ArgumentScheme {
  id: string
  name: string
  description: string
  criticalQuestions: CriticalQuestion[]
}

export interface CriticalQuestion {
  id: string
  question: string
  description: string
  attackType: 'undermining' | 'rebutting' | 'undercutting'
}

export interface GapAnalysisResult {
  schemeId: string
  nodeId: string
  questionId: string
  question: string
  attackType: 'undermining' | 'rebutting' | 'undercutting'
  status: 'addressed' | 'gap'
  addressedBy?: string  // node ID that addresses this question, if any
}

// ---------------------------------------------------------------------------
// Walton's top 10 argumentation schemes
// ---------------------------------------------------------------------------

const EXPERT_OPINION: ArgumentScheme = {
  id: 'expert_opinion',
  name: 'Expert Opinion',
  description: 'Source S is an expert in domain D. S asserts that P is true. Therefore, P is true.',
  criticalQuestions: [
    {
      id: 'eo_expertise',
      question: 'Is the source actually an expert in the relevant field?',
      description: 'The claimed expertise may be in an unrelated domain, or the source may lack genuine credentials.',
      attackType: 'undermining',
    },
    {
      id: 'eo_field',
      question: 'Is the assertion within the scope of the expert\'s domain?',
      description: 'Even a genuine expert can overreach into areas outside their competence.',
      attackType: 'undermining',
    },
    {
      id: 'eo_consensus',
      question: 'Do other experts in the field agree?',
      description: 'A minority or outlier position among experts weakens the inference.',
      attackType: 'undercutting',
    },
    {
      id: 'eo_bias',
      question: 'Is the expert biased or personally interested?',
      description: 'Financial, ideological, or personal interests may compromise the opinion.',
      attackType: 'undermining',
    },
    {
      id: 'eo_evidence',
      question: 'Is the expert\'s opinion supported by evidence?',
      description: 'An expert assertion without underlying data is weaker than one backed by research.',
      attackType: 'undercutting',
    },
  ],
}

const ANALOGY: ArgumentScheme = {
  id: 'analogy',
  name: 'Analogy',
  description: 'Case C1 and case C2 are similar. P is true in C1. Therefore, P is true in C2.',
  criticalQuestions: [
    {
      id: 'an_similarity',
      question: 'Are the two cases genuinely similar in the relevant respects?',
      description: 'Surface similarity may mask deep structural differences.',
      attackType: 'undermining',
    },
    {
      id: 'an_differences',
      question: 'Are there relevant differences between the cases?',
      description: 'A difference in a load-bearing feature breaks the analogy.',
      attackType: 'rebutting',
    },
    {
      id: 'an_premise',
      question: 'Is the claim about the source case actually true?',
      description: 'If the premise about the analogous case is wrong, the analogy fails at the root.',
      attackType: 'undermining',
    },
    {
      id: 'an_counteranalogy',
      question: 'Is there a stronger counter-analogy that leads to the opposite conclusion?',
      description: 'A better-fitting analogy pointing the other way defeats this one.',
      attackType: 'rebutting',
    },
  ],
}

const PRECEDENT: ArgumentScheme = {
  id: 'precedent',
  name: 'Precedent',
  description: 'In prior case C, decision D was made. The current case is relevantly similar to C. Therefore, D should apply here.',
  criticalQuestions: [
    {
      id: 'pr_similarity',
      question: 'Is the current case relevantly similar to the precedent?',
      description: 'Material differences in facts, law, or context may distinguish the cases.',
      attackType: 'undermining',
    },
    {
      id: 'pr_holding',
      question: 'Was the cited proposition actually the holding (not dicta)?',
      description: 'Obiter dicta, concurrences, and dissents carry less weight than holdings.',
      attackType: 'undermining',
    },
    {
      id: 'pr_overruled',
      question: 'Has the precedent been overruled, limited, or eroded?',
      description: 'Subsequent decisions or legislation may have undercut the precedent.',
      attackType: 'rebutting',
    },
    {
      id: 'pr_policy',
      question: 'Do the policy reasons behind the precedent still apply?',
      description: 'Changed circumstances may mean the original rationale no longer holds.',
      attackType: 'undercutting',
    },
  ],
}

const CONSEQUENCES: ArgumentScheme = {
  id: 'consequences',
  name: 'Consequences',
  description: 'If action A is taken, consequence C will follow. C is good/bad. Therefore, A should/should not be done.',
  criticalQuestions: [
    {
      id: 'co_likelihood',
      question: 'How likely is the consequence to actually occur?',
      description: 'The causal chain may be speculative, attenuated, or improbable.',
      attackType: 'undermining',
    },
    {
      id: 'co_valuation',
      question: 'Is the consequence actually good/bad as claimed?',
      description: 'The evaluation of the consequence may be contested or context-dependent.',
      attackType: 'rebutting',
    },
    {
      id: 'co_alternatives',
      question: 'Are there alternative actions with better consequences?',
      description: 'Even if the consequence is real, a different action may produce it without the costs.',
      attackType: 'rebutting',
    },
    {
      id: 'co_tradeoffs',
      question: 'Are there countervailing consequences that outweigh?',
      description: 'The action may produce both good and bad consequences; the net effect matters.',
      attackType: 'undercutting',
    },
    {
      id: 'co_causation',
      question: 'Is the causal link between the action and the consequence established?',
      description: 'Correlation, post hoc reasoning, or missing links may undermine the causal claim.',
      attackType: 'undermining',
    },
  ],
}

const PRACTICAL_REASONING: ArgumentScheme = {
  id: 'practical_reasoning',
  name: 'Practical Reasoning',
  description: 'Agent A has goal G. Action X is a means to G. Therefore, A should do X.',
  criticalQuestions: [
    {
      id: 'pra_alternatives',
      question: 'Are there alternative means to achieve the goal?',
      description: 'A better, cheaper, or less risky alternative may exist.',
      attackType: 'rebutting',
    },
    {
      id: 'pra_feasibility',
      question: 'Is the action actually feasible?',
      description: 'Practical, legal, or resource constraints may prevent the action.',
      attackType: 'undermining',
    },
    {
      id: 'pra_side_effects',
      question: 'Does the action have unacceptable side effects?',
      description: 'The means may achieve the goal but create worse problems.',
      attackType: 'undercutting',
    },
    {
      id: 'pra_goal',
      question: 'Is the goal itself justified?',
      description: 'The desirability of the goal may be contested.',
      attackType: 'undermining',
    },
  ],
}

const SIGN: ArgumentScheme = {
  id: 'sign',
  name: 'Sign',
  description: 'Event E is a sign (indicator) of condition C. E has occurred. Therefore, C is present.',
  criticalQuestions: [
    {
      id: 'si_reliability',
      question: 'How reliable is the sign as an indicator?',
      description: 'The correlation between sign and condition may be weak or inconsistent.',
      attackType: 'undermining',
    },
    {
      id: 'si_alternative',
      question: 'Could the sign be caused by something other than the claimed condition?',
      description: 'Multiple conditions can produce the same observable sign.',
      attackType: 'rebutting',
    },
    {
      id: 'si_contradictory',
      question: 'Are there contradictory signs present?',
      description: 'Other observable indicators may point away from the claimed condition.',
      attackType: 'undercutting',
    },
  ],
}

const CAUSE_TO_EFFECT: ArgumentScheme = {
  id: 'cause_to_effect',
  name: 'Cause to Effect',
  description: 'Cause C generally produces effect E. C is present. Therefore, E will occur.',
  criticalQuestions: [
    {
      id: 'ce_strength',
      question: 'How strong is the causal generalization?',
      description: 'The causal link may be based on limited data, correlation, or contested science.',
      attackType: 'undermining',
    },
    {
      id: 'ce_present',
      question: 'Is the cause actually present in this case?',
      description: 'The premise that the cause obtains may itself be disputed.',
      attackType: 'undermining',
    },
    {
      id: 'ce_interference',
      question: 'Could intervening factors prevent the effect?',
      description: 'Other forces may block, redirect, or dilute the causal mechanism.',
      attackType: 'undercutting',
    },
    {
      id: 'ce_exceptions',
      question: 'Is this case an exception to the general rule?',
      description: 'Special circumstances may make the causal generalization inapplicable here.',
      attackType: 'rebutting',
    },
  ],
}

const ESTABLISHED_RULE: ArgumentScheme = {
  id: 'established_rule',
  name: 'Established Rule',
  description: 'Rule R applies to situation S. This is situation S. Therefore, the outcome specified by R follows.',
  criticalQuestions: [
    {
      id: 'er_validity',
      question: 'Is the rule valid and currently in force?',
      description: 'The rule may be outdated, repealed, unconstitutional, or inapplicable.',
      attackType: 'undermining',
    },
    {
      id: 'er_applicability',
      question: 'Does the situation actually fall under this rule?',
      description: 'The facts may not satisfy the rule\'s conditions or triggering criteria.',
      attackType: 'undermining',
    },
    {
      id: 'er_exceptions',
      question: 'Does an exception to the rule apply?',
      description: 'Rules have exceptions, carve-outs, and safe harbors that may apply here.',
      attackType: 'rebutting',
    },
    {
      id: 'er_conflict',
      question: 'Does a higher-priority rule conflict with this one?',
      description: 'Statutory hierarchy, constitutional supremacy, or lex specialis may override.',
      attackType: 'rebutting',
    },
  ],
}

const EVIDENCE_TO_HYPOTHESIS: ArgumentScheme = {
  id: 'evidence_to_hypothesis',
  name: 'Evidence to Hypothesis',
  description: 'Evidence E is observed. Hypothesis H best explains E. Therefore, H is (probably) true.',
  criticalQuestions: [
    {
      id: 'eh_explanation',
      question: 'Does the hypothesis actually explain the evidence well?',
      description: 'The fit between hypothesis and evidence may be loose or ad hoc.',
      attackType: 'undermining',
    },
    {
      id: 'eh_alternatives',
      question: 'Is there a competing hypothesis that explains the evidence equally well or better?',
      description: 'Inference to the best explanation fails if a rival explanation is superior.',
      attackType: 'rebutting',
    },
    {
      id: 'eh_evidence_quality',
      question: 'Is the evidence itself reliable?',
      description: 'The observations may be inaccurate, incomplete, or contaminated.',
      attackType: 'undermining',
    },
    {
      id: 'eh_completeness',
      question: 'Has all relevant evidence been considered?',
      description: 'Cherry-picked or incomplete evidence can make a weak hypothesis look strong.',
      attackType: 'undercutting',
    },
  ],
}

const COMMITMENT: ArgumentScheme = {
  id: 'commitment',
  name: 'Commitment',
  description: 'Person P has committed to proposition Q (by assertion, action, or role). P now argues not-Q or acts inconsistently. Therefore, P\'s position is weakened.',
  criticalQuestions: [
    {
      id: 'cm_actual',
      question: 'Did the person actually commit to the cited proposition?',
      description: 'The attributed commitment may be a misquotation, out of context, or mischaracterized.',
      attackType: 'undermining',
    },
    {
      id: 'cm_retracted',
      question: 'Has the commitment been legitimately retracted or revised?',
      description: 'People can change positions for good reasons; consistency is not an absolute virtue.',
      attackType: 'rebutting',
    },
    {
      id: 'cm_inconsistency',
      question: 'Is the apparent inconsistency real or only superficial?',
      description: 'Context, scope, or nuance may reconcile what looks like a contradiction.',
      attackType: 'undercutting',
    },
    {
      id: 'cm_relevance',
      question: 'Does the inconsistency actually bear on the truth of the current claim?',
      description: 'Even a hypocrite can be right. The ad hominem may not affect the argument\'s validity.',
      attackType: 'undercutting',
    },
  ],
}

// ---------------------------------------------------------------------------
// Scheme registry
// ---------------------------------------------------------------------------

const SCHEMES: Map<string, ArgumentScheme> = new Map([
  [EXPERT_OPINION.id, EXPERT_OPINION],
  [ANALOGY.id, ANALOGY],
  [PRECEDENT.id, PRECEDENT],
  [CONSEQUENCES.id, CONSEQUENCES],
  [PRACTICAL_REASONING.id, PRACTICAL_REASONING],
  [SIGN.id, SIGN],
  [CAUSE_TO_EFFECT.id, CAUSE_TO_EFFECT],
  [ESTABLISHED_RULE.id, ESTABLISHED_RULE],
  [EVIDENCE_TO_HYPOTHESIS.id, EVIDENCE_TO_HYPOTHESIS],
  [COMMITMENT.id, COMMITMENT],
])

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export function getScheme(id: string): ArgumentScheme {
  const scheme = SCHEMES.get(id)
  if (!scheme) {
    throw new Error(`Unknown scheme: "${id}". Available: ${Array.from(SCHEMES.keys()).join(', ')}`)
  }
  return scheme
}

export function getAllSchemes(): ArgumentScheme[] {
  return Array.from(SCHEMES.values())
}

/**
 * Checks whether critical questions for a tagged argumentation scheme
 * have corresponding attack/counter nodes in the argument tree.
 *
 * Heuristic: a critical question is "addressed" if the target node has
 * a child whose label or body contains keywords from the question, or
 * whose metadata explicitly tags the question ID via `answers_cq`.
 *
 * Returns one result per critical question: either 'addressed' (with the
 * node ID that addresses it) or 'gap' (unanswered).
 */
export function generateGapAnalysis(
  nodes: HierarchicalNode[],
  schemeId: string,
  nodeId: string,
): GapAnalysisResult[] {
  const scheme = getScheme(schemeId)
  const targetNode = findNode(nodes, nodeId)

  if (!targetNode) {
    // Node not found; every question is a gap by default
    return scheme.criticalQuestions.map((cq) => ({
      schemeId,
      nodeId,
      questionId: cq.id,
      question: cq.question,
      attackType: cq.attackType,
      status: 'gap' as const,
    }))
  }

  // Collect all descendants (children, grandchildren, etc.) that could
  // answer a critical question. Also check sibling attack nodes by
  // searching the full tree for nodes whose metadata references this node.
  const candidates = [
    ...flattenChildren(targetNode),
    ...findAttackNodes(nodes, nodeId),
  ]

  return scheme.criticalQuestions.map((cq) => {
    // Check for explicit metadata tag first
    const explicitMatch = candidates.find(
      (n) => n.metadata?.answers_cq === cq.id
    )
    if (explicitMatch) {
      return {
        schemeId,
        nodeId,
        questionId: cq.id,
        question: cq.question,
        attackType: cq.attackType,
        status: 'addressed' as const,
        addressedBy: explicitMatch.id,
      }
    }

    // Heuristic keyword match: extract significant words from the question
    // and check if any candidate node's label or body contains them
    const keywords = extractKeywords(cq.question)
    const heuristicMatch = candidates.find((n) => {
      const text = `${n.label} ${n.body ?? ''}`.toLowerCase()
      // Require at least 2 keyword hits (or 1 if the question has few keywords)
      const threshold = Math.min(2, keywords.length)
      const hits = keywords.filter((kw) => text.includes(kw)).length
      return hits >= threshold
    })

    if (heuristicMatch) {
      return {
        schemeId,
        nodeId,
        questionId: cq.id,
        question: cq.question,
        attackType: cq.attackType,
        status: 'addressed' as const,
        addressedBy: heuristicMatch.id,
      }
    }

    return {
      schemeId,
      nodeId,
      questionId: cq.id,
      question: cq.question,
      attackType: cq.attackType,
      status: 'gap' as const,
    }
  })
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

/** Recursively find a node by ID in the tree */
function findNode(nodes: HierarchicalNode[], id: string): HierarchicalNode | null {
  for (const node of nodes) {
    if (node.id === id) return node
    const found = findNode(node.children, id)
    if (found) return found
  }
  return null
}

/** Flatten all descendants of a node into a list */
function flattenChildren(node: HierarchicalNode): HierarchicalNode[] {
  const result: HierarchicalNode[] = []
  for (const child of node.children) {
    result.push(child)
    result.push(...flattenChildren(child))
  }
  return result
}

/**
 * Find nodes anywhere in the tree whose metadata indicates they attack
 * the target node (via `attacks` or `targets` metadata key).
 */
function findAttackNodes(nodes: HierarchicalNode[], targetId: string): HierarchicalNode[] {
  const result: HierarchicalNode[] = []
  function walk(ns: HierarchicalNode[]) {
    for (const n of ns) {
      if (
        n.metadata?.attacks === targetId ||
        n.metadata?.targets === targetId
      ) {
        result.push(n)
      }
      walk(n.children)
    }
  }
  walk(nodes)
  return result
}

/** Extract lowercase keywords from a question, dropping stop words */
const STOP_WORDS = new Set([
  'a', 'an', 'the', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'could',
  'should', 'may', 'might', 'shall', 'can', 'to', 'of', 'in', 'for',
  'on', 'with', 'at', 'by', 'from', 'as', 'into', 'about', 'between',
  'through', 'during', 'before', 'after', 'above', 'below', 'and', 'but',
  'or', 'nor', 'not', 'so', 'yet', 'both', 'either', 'neither', 'each',
  'every', 'all', 'any', 'few', 'more', 'most', 'other', 'some', 'such',
  'no', 'only', 'own', 'same', 'than', 'too', 'very', 'just', 'how',
  'what', 'which', 'who', 'whom', 'this', 'that', 'these', 'those',
  'it', 'its', 'there', 'their', 'they', 'he', 'she', 'we', 'you',
  'if', 'then', 'because', 'since', 'while', 'although', 'whether',
  'actually', 'really',
])

function extractKeywords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z\s]/g, '')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP_WORDS.has(w))
}
