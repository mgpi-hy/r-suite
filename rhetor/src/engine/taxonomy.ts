import type { TechniqueCategory, Category, Technique } from './types.ts';

export const CATEGORIES: TechniqueCategory[] = [
  {
    id: 'logical_structural',
    label: 'Logical / Structural',
    color: 'var(--color-cat-logical)',
    techniques: [
      {
        id: '1.1', name: 'Selective Framing', category: 'logical_structural',
        detection_signature: 'Significant counterpoints absent; context missing that would change interpretation',
        benign_end: 'Editorial focus, necessary brevity',
        manipulative_end: 'Systematic omission of disconfirming evidence',
      },
      {
        id: '1.2', name: 'False Dichotomy', category: 'logical_structural',
        detection_signature: '"Either X or Y" structures; ask: what\'s option C?',
        benign_end: 'Legitimate simplification',
        manipulative_end: 'Excluding the option the author doesn\'t want',
      },
      {
        id: '1.3', name: 'Causal Overclaiming', category: 'logical_structural',
        detection_signature: 'Asserted causation without demonstrated mechanism; confounders unaddressed',
        benign_end: 'Reasonable inference from strong evidence',
        manipulative_end: 'Post hoc reasoning, hiding mediating variables',
      },
      {
        id: '1.4', name: 'Motte-and-Bailey', category: 'logical_structural',
        detection_signature: 'Claim shifts between strong and weak versions across the text',
        benign_end: 'Rare — structure is inherently evasive',
        manipulative_end: 'Almost always manipulative when deliberate',
      },
    ],
  },
  {
    id: 'emotional_psychological',
    label: 'Emotional / Psychological',
    color: 'var(--color-cat-emotional)',
    techniques: [
      {
        id: '2.1', name: 'Affective Loading', category: 'emotional_psychological',
        detection_signature: 'Argument weakens significantly when emotional language stripped',
        benign_end: 'Appropriate emotional resonance',
        manipulative_end: 'Fear-mongering, sentimentality as argument-substitute',
      },
      {
        id: '2.2', name: 'Urgency / Scarcity', category: 'emotional_psychological',
        detection_signature: '"Act now," "limited time," manufactured deadlines',
        benign_end: 'Genuine deadlines',
        manipulative_end: 'Artificial FOMO, crisis framing for non-crises',
      },
      {
        id: '2.3', name: 'Identity Recruitment', category: 'emotional_psychological',
        detection_signature: 'Acceptance of argument tied to reader\'s self-concept',
        benign_end: 'Community building',
        manipulative_end: '"Only idiots disagree," ingroup/outgroup pressure',
      },
      {
        id: '2.4', name: 'Anchoring', category: 'emotional_psychological',
        detection_signature: 'Reference point established that biases subsequent judgment',
        benign_end: 'Genuine context (base rates)',
        manipulative_end: 'Inflated starting points, irrelevant anchors',
      },
    ],
  },
  {
    id: 'social_authority',
    label: 'Social / Authority',
    color: 'var(--color-cat-social)',
    techniques: [
      {
        id: '3.1', name: 'Consistency Exploitation', category: 'social_authority',
        detection_signature: 'References audience\'s previous statements/commitments; asks: is the new claim actually entailed?',
        benign_end: 'Holding people to genuine commitments',
        manipulative_end: 'Foot-in-the-door, forced compliance chains',
      },
      {
        id: '3.2', name: 'Social Proof', category: 'social_authority',
        detection_signature: '"Everyone knows," "most experts agree," "trending"; asks: is popularity relevant to truth?',
        benign_end: 'Genuine expert consensus',
        manipulative_end: 'Manufactured consensus, astroturfing',
      },
      {
        id: '3.3', name: 'Authority Leveraging', category: 'social_authority',
        detection_signature: 'Authority cited outside their domain; claim wouldn\'t hold without the credential',
        benign_end: 'Domain-relevant expert citation',
        manipulative_end: 'Celebrity endorsements, irrelevant credentials',
      },
      {
        id: '3.4', name: 'Quantitative Authority', category: 'social_authority',
        detection_signature: 'Numbers without source or context; precision theater',
        benign_end: 'Genuine data with appropriate context',
        manipulative_end: 'Cherry-picked statistics, misleading scales',
      },
    ],
  },
  {
    id: 'linguistic_rhetorical',
    label: 'Linguistic / Rhetorical',
    color: 'var(--color-cat-linguistic)',
    techniques: [
      {
        id: '4.1', name: 'Presupposition Loading', category: 'linguistic_rhetorical',
        detection_signature: 'Contested claims embedded as grammatical presuppositions',
        benign_end: 'Efficient communication on shared ground',
        manipulative_end: 'Smuggling contested claims as background assumptions',
      },
      {
        id: '4.2', name: 'Strategic Vagueness', category: 'linguistic_rhetorical',
        detection_signature: 'Can\'t pin down exactly what\'s being claimed; deniability preserved',
        benign_end: 'Aspirational language, privacy',
        manipulative_end: 'Campaign promises, plausible deniability',
      },
      {
        id: '4.3', name: 'Rhythmic / Phonetic Persuasion', category: 'linguistic_rhetorical',
        detection_signature: 'Phrasing more compelling than content warrants; strip rhetoric, check if bare claim holds',
        benign_end: 'Memorable teaching, effective communication',
        manipulative_end: 'Substituting sound for substance, sloganeering',
      },
      {
        id: '4.4', name: 'Register Manipulation', category: 'linguistic_rhetorical',
        detection_signature: 'Register shift doing argumentative work (formal to authoritative, casual to trustworthy)',
        benign_end: 'Code-switching for audience',
        manipulative_end: 'Fake folksiness, jargon gatekeeping',
      },
    ],
  },
];

export function getTechnique(id: string): Technique | undefined {
  for (const cat of CATEGORIES) {
    const t = cat.techniques.find(t => t.id === id);
    if (t) return t;
  }
  return undefined;
}

export function getCategoryForTechnique(id: string): Category | undefined {
  return getTechnique(id)?.category;
}

export function getCategoryLabel(cat: Category): string {
  return CATEGORIES.find(c => c.id === cat)?.label ?? cat;
}

export function getCategoryColor(cat: Category): string {
  return CATEGORIES.find(c => c.id === cat)?.color ?? 'var(--color-text-secondary)';
}
