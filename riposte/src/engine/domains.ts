// Domain definition system for Riposte
// Replaces hardcoded node types with configurable domain-specific sets

import type { HierarchicalNode, NodeRole } from './types'

export interface DomainDefinition {
  id: string
  name: string
  description: string
  nodeTypes: DomainNodeType[]
  paradigms: string[]
  defaultScaffold?: HierarchicalNode[]
}

export interface DomainNodeType {
  id: string
  label: string
  role: NodeRole
  color: string
  shortcut?: string
  description?: string
}

// ---------------------------------------------------------------------------
// Role multipliers (from the Rust engine):
//   Ultimate=10x, Standard=5x, Structural=3x, Substantive=1x,
//   Evidentiary=1x, Framing=2x, Procedural=2x
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Built-in domains
// ---------------------------------------------------------------------------

const LD_DEBATE: DomainDefinition = {
  id: 'ld',
  name: 'LD Debate',
  description: 'Lincoln-Douglas value debate. One-on-one format centered on a value/criterion framework.',
  paradigms: ['stock_issues', 'policy', 'kritik', 'tabula_rasa'],
  nodeTypes: [
    { id: 'ld_value',       label: 'Value',       role: 'Ultimate',    color: 'var(--color-amber)',        shortcut: '/value',       description: 'The core value the case upholds (e.g., Justice, Liberty)' },
    { id: 'ld_criterion',   label: 'Criterion',   role: 'Standard',    color: 'var(--color-amber)',        shortcut: '/criterion',   description: 'The standard by which the value is measured' },
    { id: 'ld_definition',  label: 'Definition',  role: 'Framing',     color: 'var(--color-fg-dim)',       shortcut: '/definition',  description: 'Defines key terms in the resolution' },
    { id: 'ld_observation', label: 'Observation',  role: 'Framing',     color: 'var(--color-fg-dim)',       shortcut: '/observation', description: 'Preliminary observation that frames the round' },
    { id: 'ld_contention',  label: 'Contention',  role: 'Structural',  color: 'var(--color-cyan)',         shortcut: '/contention',  description: 'Major structural division of the case' },
    { id: 'ld_claim',       label: 'Claim',       role: 'Substantive', color: 'var(--color-fg-bright)',    shortcut: '/claim',       description: 'An assertion that requires support' },
    { id: 'ld_warrant',     label: 'Warrant',     role: 'Substantive', color: 'var(--color-pine-bright)',  shortcut: '/warrant',     description: 'Reasoning that connects evidence to a claim' },
    { id: 'ld_evidence',    label: 'Evidence',    role: 'Evidentiary', color: 'var(--color-sage)',          shortcut: '/evidence',    description: 'Empirical data, quotation, or cited source' },
    { id: 'ld_impact',      label: 'Impact',      role: 'Ultimate',    color: 'var(--color-rust-bright)',  shortcut: '/impact',      description: 'The real-world consequence or significance' },
    { id: 'ld_framework',   label: 'Framework',   role: 'Standard',    color: 'var(--color-amber)',        shortcut: '/framework',   description: 'Meta-level framing for how the round should be evaluated' },
  ],
  defaultScaffold: [
    {
      id: 'scaffold-value',
      node_type: 'LdValue',
      label: 'Value',
      body: null,
      source: null,
      impact_weights: null,
      metadata: {},
      relation_confidence: 1.0,
      relation_authority: 1.0,
      children: [
        {
          id: 'scaffold-criterion',
          node_type: 'LdCriterion',
          label: 'Criterion',
          body: null,
          source: null,
          impact_weights: null,
          metadata: {},
          relation_confidence: 1.0,
          relation_authority: 1.0,
          children: [
            {
              id: 'scaffold-c1',
              node_type: 'LdContention',
              label: 'Contention 1',
              body: null,
              source: null,
              impact_weights: null,
              metadata: {},
              relation_confidence: 1.0,
              relation_authority: 1.0,
              children: [],
            },
            {
              id: 'scaffold-c2',
              node_type: 'LdContention',
              label: 'Contention 2',
              body: null,
              source: null,
              impact_weights: null,
              metadata: {},
              relation_confidence: 1.0,
              relation_authority: 1.0,
              children: [],
            },
          ],
        },
      ],
    },
  ],
}

const POLICY_DEBATE: DomainDefinition = {
  id: 'policy',
  name: 'Policy Debate',
  description: 'Two-on-two format evaluating a specific policy proposal against the status quo.',
  paradigms: ['stock_issues', 'policy', 'kritik', 'tabula_rasa'],
  nodeTypes: [
    { id: 'cx_plan',          label: 'Plan',          role: 'Structural',  color: 'var(--color-cyan)',         shortcut: '/plan',          description: 'The specific policy action proposed by the affirmative' },
    { id: 'cx_advantage',     label: 'Advantage',     role: 'Structural',  color: 'var(--color-pine-bright)',  shortcut: '/advantage',     description: 'A benefit that flows from adopting the plan' },
    { id: 'cx_disadvantage',  label: 'Disadvantage',  role: 'Structural',  color: 'var(--color-rust-bright)',  shortcut: '/disadvantage',  description: 'A harm that flows from adopting the plan' },
    { id: 'cx_counterplan',   label: 'Counterplan',   role: 'Structural',  color: 'var(--color-cyan)',         shortcut: '/counterplan',   description: 'An alternative policy proposed by the negative' },
    { id: 'cx_inherency',     label: 'Inherency',     role: 'Substantive', color: 'var(--color-fg-bright)',    shortcut: '/inherency',     description: 'Why the status quo cannot solve the problem' },
    { id: 'cx_harms',         label: 'Harms',         role: 'Substantive', color: 'var(--color-rust-bright)',  shortcut: '/harms',         description: 'The problems caused by the status quo' },
    { id: 'cx_solvency',      label: 'Solvency',      role: 'Substantive', color: 'var(--color-pine-bright)',  shortcut: '/solvency',      description: 'Why the plan resolves the identified harms' },
    { id: 'cx_significance',  label: 'Significance',  role: 'Substantive', color: 'var(--color-fg-bright)',    shortcut: '/significance',  description: 'The magnitude and importance of the harms' },
    { id: 'cx_uniqueness',    label: 'Uniqueness',    role: 'Substantive', color: 'var(--color-fg-bright)',    shortcut: '/uniqueness',    description: 'Why the impact only occurs if the plan is adopted' },
    { id: 'cx_link',          label: 'Link',          role: 'Substantive', color: 'var(--color-fg-bright)',    shortcut: '/link',          description: 'The causal connection between the plan and the impact' },
    { id: 'cx_internal_link', label: 'Internal Link', role: 'Substantive', color: 'var(--color-fg-bright)',    shortcut: '/ilink',         description: 'An intermediate causal step in the link chain' },
    { id: 'cx_impact',        label: 'Impact',        role: 'Ultimate',    color: 'var(--color-rust-bright)',  shortcut: '/impact',        description: 'The terminal consequence (war, economy, lives, etc.)' },
    { id: 'cx_topicality',    label: 'Topicality',    role: 'Procedural',  color: 'var(--color-fg-dim)',       shortcut: '/topicality',    description: 'Argument that the affirmative plan is outside the resolution' },
    { id: 'cx_framework',     label: 'Framework',     role: 'Standard',    color: 'var(--color-amber)',        shortcut: '/framework',     description: 'How the round should be evaluated' },
    { id: 'cx_evidence',      label: 'Evidence',      role: 'Evidentiary', color: 'var(--color-sage)',          shortcut: '/evidence',      description: 'Empirical data, quotation, or cited source' },
  ],
  defaultScaffold: [
    {
      id: 'scaffold-plan',
      node_type: 'Claim',
      label: 'Plan',
      body: null,
      source: null,
      impact_weights: null,
      metadata: { domain_type: 'cx_plan' },
      relation_confidence: 1.0,
      relation_authority: 1.0,
      children: [
        {
          id: 'scaffold-adv1',
          node_type: 'Claim',
          label: 'Advantage 1',
          body: null,
          source: null,
          impact_weights: null,
          metadata: { domain_type: 'cx_advantage' },
          relation_confidence: 1.0,
          relation_authority: 1.0,
          children: [],
        },
      ],
    },
  ],
}

const PUBLIC_FORUM: DomainDefinition = {
  id: 'pf',
  name: 'Public Forum',
  description: 'Accessible two-on-two format emphasizing persuasion and real-world evidence.',
  paradigms: ['stock_issues', 'tabula_rasa'],
  nodeTypes: [
    { id: 'pf_contention',  label: 'Contention',  role: 'Structural',  color: 'var(--color-cyan)',         shortcut: '/contention',  description: 'Major argument in the case' },
    { id: 'pf_claim',       label: 'Claim',       role: 'Substantive', color: 'var(--color-fg-bright)',    shortcut: '/claim',       description: 'An assertion that requires support' },
    { id: 'pf_warrant',     label: 'Warrant',     role: 'Substantive', color: 'var(--color-pine-bright)',  shortcut: '/warrant',     description: 'Reasoning that connects evidence to a claim' },
    { id: 'pf_evidence',    label: 'Evidence',    role: 'Evidentiary', color: 'var(--color-sage)',          shortcut: '/evidence',    description: 'Empirical data, quotation, or cited source' },
    { id: 'pf_impact',      label: 'Impact',      role: 'Ultimate',    color: 'var(--color-rust-bright)',  shortcut: '/impact',      description: 'The real-world consequence or significance' },
    { id: 'pf_framework',   label: 'Framework',   role: 'Standard',    color: 'var(--color-amber)',        shortcut: '/framework',   description: 'Lens through which the round should be evaluated' },
    { id: 'pf_definition',  label: 'Definition',  role: 'Framing',     color: 'var(--color-fg-dim)',       shortcut: '/definition',  description: 'Defines key terms in the resolution' },
  ],
  defaultScaffold: [
    {
      id: 'scaffold-c1',
      node_type: 'Claim',
      label: 'Contention 1',
      body: null,
      source: null,
      impact_weights: null,
      metadata: { domain_type: 'pf_contention' },
      relation_confidence: 1.0,
      relation_authority: 1.0,
      children: [],
    },
    {
      id: 'scaffold-c2',
      node_type: 'Claim',
      label: 'Contention 2',
      body: null,
      source: null,
      impact_weights: null,
      metadata: { domain_type: 'pf_contention' },
      relation_confidence: 1.0,
      relation_authority: 1.0,
      children: [],
    },
  ],
}

const MOOT_COURT: DomainDefinition = {
  id: 'moot',
  name: 'Moot Court',
  description: 'Appellate advocacy simulation. Arguments structured around legal issues, rules, and application.',
  paradigms: ['stock_issues', 'tabula_rasa'],
  nodeTypes: [
    { id: 'mc_issue',              label: 'Issue',              role: 'Structural',  color: 'var(--color-cyan)',         shortcut: '/issue',       description: 'The legal question presented for review' },
    { id: 'mc_rule',               label: 'Rule',               role: 'Substantive', color: 'var(--color-fg-bright)',    shortcut: '/rule',        description: 'The legal rule or doctrine that governs' },
    { id: 'mc_application',        label: 'Application',        role: 'Substantive', color: 'var(--color-pine-bright)',  shortcut: '/application', description: 'Application of the rule to the facts at hand' },
    { id: 'mc_conclusion',         label: 'Conclusion',         role: 'Ultimate',    color: 'var(--color-rust-bright)',  shortcut: '/conclusion',  description: 'The result that follows from rule application' },
    { id: 'mc_standard_of_review', label: 'Standard of Review', role: 'Standard',    color: 'var(--color-amber)',        shortcut: '/standard',    description: 'De novo, abuse of discretion, clearly erroneous, etc.' },
    { id: 'mc_precedent',          label: 'Precedent',          role: 'Evidentiary', color: 'var(--color-sage)',          shortcut: '/precedent',   description: 'Prior case law supporting the argument' },
    { id: 'mc_statute',            label: 'Statute',            role: 'Evidentiary', color: 'var(--color-sage)',          shortcut: '/statute',     description: 'Statutory text cited as authority' },
    { id: 'mc_constitutional',     label: 'Constitutional',     role: 'Evidentiary', color: 'var(--color-sage)',          shortcut: '/const',       description: 'Constitutional provision invoked' },
    { id: 'mc_policy',             label: 'Policy Argument',    role: 'Substantive', color: 'var(--color-pine-bright)',  shortcut: '/policy',      description: 'Policy rationale underlying the legal rule' },
    { id: 'mc_standing',           label: 'Standing',           role: 'Procedural',  color: 'var(--color-fg-dim)',       shortcut: '/standing',    description: 'Whether the party has standing to bring the claim' },
    { id: 'mc_jurisdiction',       label: 'Jurisdiction',       role: 'Procedural',  color: 'var(--color-fg-dim)',       shortcut: '/jurisdiction', description: 'Whether the court has authority to hear the case' },
    { id: 'mc_amicus',             label: 'Amicus',             role: 'Framing',     color: 'var(--color-fg-dim)',       shortcut: '/amicus',      description: 'Friend-of-the-court perspective or interest' },
  ],
  defaultScaffold: [
    {
      id: 'scaffold-issue1',
      node_type: 'Claim',
      label: 'Issue I',
      body: null,
      source: null,
      impact_weights: null,
      metadata: { domain_type: 'mc_issue' },
      relation_confidence: 1.0,
      relation_authority: 1.0,
      children: [
        {
          id: 'scaffold-rule1',
          node_type: 'Claim',
          label: 'Rule',
          body: null,
          source: null,
          impact_weights: null,
          metadata: { domain_type: 'mc_rule' },
          relation_confidence: 1.0,
          relation_authority: 1.0,
          children: [],
        },
        {
          id: 'scaffold-app1',
          node_type: 'Claim',
          label: 'Application',
          body: null,
          source: null,
          impact_weights: null,
          metadata: { domain_type: 'mc_application' },
          relation_confidence: 1.0,
          relation_authority: 1.0,
          children: [],
        },
        {
          id: 'scaffold-conc1',
          node_type: 'Claim',
          label: 'Conclusion',
          body: null,
          source: null,
          impact_weights: null,
          metadata: { domain_type: 'mc_conclusion' },
          relation_confidence: 1.0,
          relation_authority: 1.0,
          children: [],
        },
      ],
    },
  ],
}

const MOCK_TRIAL: DomainDefinition = {
  id: 'mock_trial',
  name: 'Mock Trial',
  description: 'Trial-level advocacy simulation. Arguments structured around theories of the case, elements, and evidence.',
  paradigms: ['stock_issues', 'tabula_rasa'],
  nodeTypes: [
    { id: 'mt_theory',             label: 'Theory of Case',     role: 'Ultimate',    color: 'var(--color-rust-bright)',  shortcut: '/theory',       description: 'The overarching narrative that ties together all evidence and law' },
    { id: 'mt_cause_of_action',    label: 'Cause of Action',    role: 'Structural',  color: 'var(--color-cyan)',         shortcut: '/coa',          description: 'The legal basis for the suit (tort, breach, crime, etc.)' },
    { id: 'mt_element',            label: 'Element',            role: 'Structural',  color: 'var(--color-cyan)',         shortcut: '/element',      description: 'A required element the plaintiff/prosecution must prove' },
    { id: 'mt_aff_defense',        label: 'Affirmative Defense', role: 'Structural', color: 'var(--color-cyan)',         shortcut: '/affdef',       description: 'A defense that, if proven, defeats the claim regardless of elements' },
    { id: 'mt_def_element',        label: 'Defense Element',    role: 'Structural',  color: 'var(--color-cyan)',         shortcut: '/defelement',   description: 'A required element the defense must prove for its affirmative defense' },
    { id: 'mt_testimony',          label: 'Testimony',          role: 'Evidentiary', color: 'var(--color-sage)',          shortcut: '/testimony',    description: 'Witness testimony supporting a factual claim' },
    { id: 'mt_exhibit',            label: 'Exhibit',            role: 'Evidentiary', color: 'var(--color-sage)',          shortcut: '/exhibit',      description: 'Physical or documentary evidence' },
    { id: 'mt_stipulation',        label: 'Stipulation',        role: 'Framing',     color: 'var(--color-fg-dim)',       shortcut: '/stipulation',  description: 'A fact agreed upon by both sides' },
    { id: 'mt_jury_instruction',   label: 'Jury Instruction',   role: 'Standard',    color: 'var(--color-amber)',        shortcut: '/instruction',  description: 'The legal standard the jury must apply' },
    { id: 'mt_burden',             label: 'Burden of Proof',    role: 'Standard',    color: 'var(--color-amber)',        shortcut: '/burden',       description: 'The evidentiary standard (preponderance, beyond reasonable doubt)' },
    { id: 'mt_foundation',         label: 'Foundation',         role: 'Substantive', color: 'var(--color-pine-bright)',  shortcut: '/foundation',   description: 'The predicate needed to admit evidence' },
    { id: 'mt_objection',          label: 'Objection Basis',    role: 'Procedural',  color: 'var(--color-fg-dim)',       shortcut: '/objection',    description: 'The legal basis for an evidentiary objection (hearsay, relevance, etc.)' },
    { id: 'mt_verdict',            label: 'Verdict',            role: 'Ultimate',    color: 'var(--color-rust-bright)',  shortcut: '/verdict',      description: 'The desired outcome of the trial' },
  ],
  defaultScaffold: [
    {
      id: 'scaffold-theory',
      node_type: 'Claim',
      label: 'Theory of the Case',
      body: null,
      source: null,
      impact_weights: null,
      metadata: { domain_type: 'mt_theory' },
      relation_confidence: 1.0,
      relation_authority: 1.0,
      children: [
        {
          id: 'scaffold-coa',
          node_type: 'Claim',
          label: 'Cause of Action',
          body: null,
          source: null,
          impact_weights: null,
          metadata: { domain_type: 'mt_cause_of_action' },
          relation_confidence: 1.0,
          relation_authority: 1.0,
          children: [
            {
              id: 'scaffold-elem1',
              node_type: 'Claim',
              label: 'Element 1',
              body: null,
              source: null,
              impact_weights: null,
              metadata: { domain_type: 'mt_element' },
              relation_confidence: 1.0,
              relation_authority: 1.0,
              children: [],
            },
            {
              id: 'scaffold-elem2',
              node_type: 'Claim',
              label: 'Element 2',
              body: null,
              source: null,
              impact_weights: null,
              metadata: { domain_type: 'mt_element' },
              relation_confidence: 1.0,
              relation_authority: 1.0,
              children: [],
            },
          ],
        },
      ],
    },
  ],
}

const GENERIC: DomainDefinition = {
  id: 'generic',
  name: 'Generic',
  description: 'Minimal universal argument structure. Works for any informal reasoning.',
  paradigms: ['stock_issues', 'tabula_rasa'],
  nodeTypes: [
    { id: 'gen_claim',       label: 'Claim',       role: 'Substantive', color: 'var(--color-fg-bright)',    shortcut: '/claim',       description: 'An assertion that requires support' },
    { id: 'gen_warrant',     label: 'Warrant',     role: 'Substantive', color: 'var(--color-pine-bright)',  shortcut: '/warrant',     description: 'Reasoning that connects evidence to a claim' },
    { id: 'gen_evidence',    label: 'Evidence',    role: 'Evidentiary', color: 'var(--color-sage)',          shortcut: '/evidence',    description: 'Empirical data, quotation, or cited source' },
    { id: 'gen_impact',      label: 'Impact',      role: 'Ultimate',    color: 'var(--color-rust-bright)',  shortcut: '/impact',      description: 'The real-world consequence or significance' },
    { id: 'gen_framework',   label: 'Framework',   role: 'Standard',    color: 'var(--color-amber)',        shortcut: '/framework',   description: 'Lens through which the argument should be evaluated' },
    { id: 'gen_definition',  label: 'Definition',  role: 'Framing',     color: 'var(--color-fg-dim)',       shortcut: '/definition',  description: 'Defines key terms' },
    { id: 'gen_observation', label: 'Observation',  role: 'Framing',     color: 'var(--color-fg-dim)',       shortcut: '/observation', description: 'Preliminary observation that frames the argument' },
  ],
}

const LEGAL_BRIEF: DomainDefinition = {
  id: 'legal_brief',
  name: 'Legal Brief',
  description: 'Written legal advocacy. IRAC-structured with emphasis on authority and procedural posture.',
  paradigms: ['stock_issues', 'tabula_rasa'],
  nodeTypes: [
    { id: 'lb_issue',              label: 'Question Presented',  role: 'Structural',  color: 'var(--color-cyan)',         shortcut: '/issue',       description: 'The legal question the brief addresses' },
    { id: 'lb_rule',               label: 'Rule Statement',      role: 'Substantive', color: 'var(--color-fg-bright)',    shortcut: '/rule',        description: 'The synthesized legal rule from governing authority' },
    { id: 'lb_application',        label: 'Argument',            role: 'Substantive', color: 'var(--color-pine-bright)',  shortcut: '/argument',    description: 'Application of law to the facts of this case' },
    { id: 'lb_conclusion',         label: 'Relief Requested',    role: 'Ultimate',    color: 'var(--color-rust-bright)',  shortcut: '/relief',      description: 'The specific relief or outcome sought' },
    { id: 'lb_standard_of_review', label: 'Standard of Review',  role: 'Standard',    color: 'var(--color-amber)',        shortcut: '/standard',    description: 'The applicable standard of appellate review' },
    { id: 'lb_precedent',          label: 'Case Authority',      role: 'Evidentiary', color: 'var(--color-sage)',          shortcut: '/case',        description: 'Binding or persuasive case law' },
    { id: 'lb_statute',            label: 'Statutory Authority', role: 'Evidentiary', color: 'var(--color-sage)',          shortcut: '/statute',     description: 'Applicable statutory text' },
    { id: 'lb_constitutional',     label: 'Constitutional Text', role: 'Evidentiary', color: 'var(--color-sage)',          shortcut: '/const',       description: 'Applicable constitutional provision' },
    { id: 'lb_policy',             label: 'Policy Rationale',    role: 'Substantive', color: 'var(--color-pine-bright)',  shortcut: '/policy',      description: 'The policy reasoning behind the rule' },
    { id: 'lb_standing',           label: 'Standing',            role: 'Procedural',  color: 'var(--color-fg-dim)',       shortcut: '/standing',    description: 'Justiciability and standing analysis' },
    { id: 'lb_jurisdiction',       label: 'Jurisdiction',        role: 'Procedural',  color: 'var(--color-fg-dim)',       shortcut: '/jurisdiction', description: 'Subject-matter and personal jurisdiction' },
    { id: 'lb_amicus',             label: 'Amicus Interest',     role: 'Framing',     color: 'var(--color-fg-dim)',       shortcut: '/amicus',      description: 'Perspective or interest of non-party stakeholders' },
  ],
  defaultScaffold: [
    {
      id: 'scaffold-standard',
      node_type: 'Claim',
      label: 'Standard of Review',
      body: null,
      source: null,
      impact_weights: null,
      metadata: { domain_type: 'lb_standard_of_review' },
      relation_confidence: 1.0,
      relation_authority: 1.0,
      children: [],
    },
    {
      id: 'scaffold-issue1',
      node_type: 'Claim',
      label: 'I. Question Presented',
      body: null,
      source: null,
      impact_weights: null,
      metadata: { domain_type: 'lb_issue' },
      relation_confidence: 1.0,
      relation_authority: 1.0,
      children: [
        {
          id: 'scaffold-rule1',
          node_type: 'Claim',
          label: 'A. Rule Statement',
          body: null,
          source: null,
          impact_weights: null,
          metadata: { domain_type: 'lb_rule' },
          relation_confidence: 1.0,
          relation_authority: 1.0,
          children: [],
        },
        {
          id: 'scaffold-arg1',
          node_type: 'Claim',
          label: 'B. Argument',
          body: null,
          source: null,
          impact_weights: null,
          metadata: { domain_type: 'lb_application' },
          relation_confidence: 1.0,
          relation_authority: 1.0,
          children: [],
        },
      ],
    },
    {
      id: 'scaffold-relief',
      node_type: 'Claim',
      label: 'Relief Requested',
      body: null,
      source: null,
      impact_weights: null,
      metadata: { domain_type: 'lb_conclusion' },
      relation_confidence: 1.0,
      relation_authority: 1.0,
      children: [],
    },
  ],
}

// ---------------------------------------------------------------------------
// Domain registry
// ---------------------------------------------------------------------------

const DOMAINS: Map<string, DomainDefinition> = new Map([
  [LD_DEBATE.id, LD_DEBATE],
  [POLICY_DEBATE.id, POLICY_DEBATE],
  [PUBLIC_FORUM.id, PUBLIC_FORUM],
  [MOOT_COURT.id, MOOT_COURT],
  [MOCK_TRIAL.id, MOCK_TRIAL],
  [GENERIC.id, GENERIC],
  [LEGAL_BRIEF.id, LEGAL_BRIEF],
])

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export function getDomain(id: string): DomainDefinition {
  // Unknown ids (old imports, hand-edited files) fall back to Generic rather
  // than crashing the whole view.
  return DOMAINS.get(id) ?? GENERIC
}

export function getAllDomains(): DomainDefinition[] {
  return Array.from(DOMAINS.values())
}

export function getNodeTypesForDomain(domainId: string): DomainNodeType[] {
  return getDomain(domainId).nodeTypes
}

export function hasDomain(id: string): boolean {
  return DOMAINS.has(id)
}

export interface SlashCommand { command: string; nodeTypeId: string; label: string; description?: string }

export function getSlashCommands(domainId: string): SlashCommand[] {
  const types = getDomain(domainId).nodeTypes
  const out = types
    .filter((nt) => nt.shortcut != null)
    .map((nt) => ({ command: nt.shortcut!, nodeTypeId: nt.id, label: nt.label, description: nt.description }))
  // Debaters say "card": an alias for the format's evidence type.
  const ev = types.find(t => t.label === 'Evidence') ?? types.find(t => t.role === 'Evidentiary')
  if (ev && !out.some(c => c.command === '/card')) out.push({ command: '/card', nodeTypeId: ev.id, label: 'Card', description: 'A cut card: tag, cite, card text' })
  return out
}

/** The usual type of a supporting line under a line of this type (Shift+Enter). */
const CHILD_TYPE: Record<string, string> = {
  ld_value: 'ld_criterion', ld_criterion: 'ld_contention', ld_contention: 'ld_claim', ld_claim: 'ld_warrant',
  ld_warrant: 'ld_evidence', ld_impact: 'ld_evidence', ld_framework: 'ld_warrant', ld_observation: 'ld_warrant', ld_definition: 'ld_evidence',
  cx_plan: 'cx_advantage', cx_disadvantage: 'cx_uniqueness', cx_uniqueness: 'cx_evidence', cx_link: 'cx_evidence', cx_internal_link: 'cx_evidence',
  cx_impact: 'cx_evidence', cx_harms: 'cx_evidence', cx_solvency: 'cx_evidence', cx_inherency: 'cx_evidence', cx_significance: 'cx_evidence',
  pf_contention: 'pf_claim', pf_claim: 'pf_warrant', pf_warrant: 'pf_evidence', pf_impact: 'pf_evidence', pf_framework: 'pf_warrant',
  mc_issue: 'mc_rule', mc_rule: 'mc_precedent', mc_application: 'mc_precedent', lb_issue: 'lb_rule', lb_rule: 'lb_precedent', lb_application: 'lb_precedent',
  mt_cause_of_action: 'mt_element', mt_element: 'mt_testimony', mt_aff_defense: 'mt_def_element', mt_def_element: 'mt_testimony',
  gen_claim: 'gen_warrant', gen_warrant: 'gen_evidence', gen_impact: 'gen_evidence',
}
export function childTypeFor(domainTypeId: string | null | undefined): string | null {
  return (domainTypeId && CHILD_TYPE[domainTypeId]) || null
}

/**
 * Lines worth flagging as dropped or unanswered: claims, warrants, impacts
 * and untyped speech arguments, not framework, structure or cards.
 */
export function isArgumentLine(domainId: string, domainTypeId: string | null | undefined, hasChildren: boolean): boolean {
  if (!domainTypeId) return true
  const t = getDomain(domainId).nodeTypes.find(x => x.id === domainTypeId)
  if (!t) return true
  return t.role === 'Substantive' || (t.role === 'Ultimate' && !hasChildren)
}
