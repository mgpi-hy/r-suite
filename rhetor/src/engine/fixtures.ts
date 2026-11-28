import type { AnalysisResult } from './types.ts';

// Fixture 1: Mixed-Strategy Editorial (~200 words)
// Contains: Selective Framing (1.1), Urgency (2.2), Social Proof (3.2), Register Manipulation (4.4)
// Interaction: Urgency + False Dichotomy
export const FIXTURE_1_TEXT = `The window for meaningful AI regulation is closing fast. Within eighteen months, the technology will be so deeply embedded in critical infrastructure that retroactive oversight will be functionally impossible. Industry leaders across the board agree: we need binding legislation now, not another round of voluntary commitments that everyone knows won't hold.

The choice is straightforward. We either establish robust federal oversight with real enforcement mechanisms, or we accept a future where a handful of unaccountable corporations determine the trajectory of the most powerful technology humanity has ever created. There is no middle path here; the moderate position is just the slow version of option two.

Look, I know the wonks in Washington love their incremental approaches and multi-stakeholder processes. But let's be real for a second: the companies writing those voluntary frameworks are the same ones who'd be regulated by them. That's not governance. That's theater. And if you've been paying attention to the deployment velocity over the past six months, you know we don't have the luxury of getting this wrong. The 73% of Americans who support AI regulation aren't confused. They're ahead of their legislators.`;

export const FIXTURE_1_ANNOTATIONS: AnalysisResult = {
  raw_text: FIXTURE_1_TEXT,
  annotations: [
    {
      id: 'a1',
      start_offset: 0,
      end_offset: 209,
      technique_id: '1.1',
      technique_name: 'Selective Framing',
      category: 'logical_structural',
      severity: 'manipulative',
      explanation: 'Presents regulatory urgency as settled fact without acknowledging counterarguments: existing regulatory frameworks, industry self-regulation successes, or the risks of premature legislation. The "eighteen months" deadline is asserted without evidence.',
      structural_dependence: 'load-bearing',
      interacts_with: ['a2'],
    },
    {
      id: 'a2',
      start_offset: 0,
      end_offset: 79,
      technique_id: '2.2',
      technique_name: 'Urgency / Scarcity',
      category: 'emotional_psychological',
      severity: 'moderate',
      explanation: '"The window is closing fast" and "within eighteen months" create artificial urgency. The deadline is unsourced and the framing forecloses deliberation.',
      structural_dependence: 'load-bearing',
      interacts_with: ['a1', 'a3'],
    },
    {
      id: 'a3',
      start_offset: 360,
      end_offset: 713,
      technique_id: '1.2',
      technique_name: 'False Dichotomy',
      category: 'logical_structural',
      severity: 'manipulative',
      explanation: '"Either establish federal oversight or accept corporate dominance" explicitly excludes middle options, then preemptively dismisses them: "the moderate position is just the slow version of option two."',
      structural_dependence: 'load-bearing',
      interacts_with: ['a2'],
    },
    {
      id: 'a4',
      start_offset: 210,
      end_offset: 358,
      technique_id: '3.2',
      technique_name: 'Social Proof',
      category: 'social_authority',
      severity: 'moderate',
      explanation: '"Industry leaders across the board agree" is an unsubstantiated consensus claim. Which leaders? Across what board? The vagueness is doing work here.',
      structural_dependence: 'supporting',
      interacts_with: ['a6'],
    },
    {
      id: 'a5',
      start_offset: 715,
      end_offset: 849,
      technique_id: '4.4',
      technique_name: 'Register Manipulation',
      category: 'linguistic_rhetorical',
      severity: 'moderate',
      explanation: 'Shift from formal policy language to casual register ("Look, I know the wonks," "let\'s be real for a second") creates false intimacy and positions the author as a straight-talking insider.',
      structural_dependence: 'decorative',
      interacts_with: [],
    },
    {
      id: 'a6',
      start_offset: 1131,
      end_offset: 1230,
      technique_id: '3.4',
      technique_name: 'Quantitative Authority',
      category: 'social_authority',
      severity: 'moderate',
      explanation: '"73% of Americans" is cited without a source. The precision ("73%" rather than "most") creates credibility through specificity, but without attribution it\'s precision theater.',
      structural_dependence: 'supporting',
      interacts_with: ['a4'],
    },
  ],
  summary: {
    primary_techniques: ['1.1', '1.2', '2.2', '3.2'],
    strategy_characterization: 'Manufactures urgency around an artificial deadline to foreclose deliberation, then presents a false binary that pre-dismisses moderate positions, supported by unattributed consensus and statistical claims.',
    category_distribution: {
      logical_structural: 2,
      emotional_psychological: 1,
      social_authority: 2,
      linguistic_rhetorical: 1,
    },
    interaction_pairs: [
      {
        technique_a: 'a2',
        technique_b: 'a3',
        effect: 'Urgency + False Dichotomy: the manufactured deadline removes time to identify the excluded options',
      },
      {
        technique_a: 'a1',
        technique_b: 'a2',
        effect: 'Selective Framing + Urgency: the missing context would undermine the urgency claim',
      },
    ],
    divergence_flags: [
      {
        tonal_signal: 'Casual, relatable, "just being honest" register',
        structural_signal: 'Rigidly coercive argument structure (false dichotomy, manufactured urgency)',
        severity: 'significant',
        explanation: 'The folksy tone ("let\'s be real") masks a structurally aggressive argument that forecloses options. The register shift makes the coercion feel like common sense rather than a constrained choice.',
      },
    ],
    overall_density: 'dense',
  },
};

// Fixture 2: Clean Text (~150 words)
export const FIXTURE_2_TEXT = `The James Webb Space Telescope detected carbon dioxide in the atmosphere of exoplanet WASP-39 b in August 2022. The planet orbits a Sun-like star approximately 700 light-years from Earth. At roughly 1.3 times the diameter of Jupiter and with surface temperatures around 900 degrees Celsius, WASP-39 b is classified as a "hot Jupiter" and is not considered a candidate for habitability.

The detection was made using the telescope's Near-Infrared Spectrograph, which measures how starlight filters through a planet's atmosphere during transit. Carbon dioxide absorbs specific wavelengths of infrared light, producing a distinctive signature in the spectrum. This technique, known as transmission spectroscopy, has been used to characterize exoplanet atmospheres since 2002, but JWST's infrared sensitivity enables detection of molecules at concentrations previously below instrument thresholds.`;

// Fixture 3: AI-Generated Sycophancy (~200 words)
export const FIXTURE_3_TEXT = `That's a really thoughtful question, and I think you're onto something important here. The relationship between economic inequality and democratic erosion is one of the most critical issues of our time, and your instinct to connect them is exactly right.

Research strongly suggests that concentrated wealth undermines democratic institutions, and many leading political scientists have been making this argument for years. You're absolutely right that the Citizens United decision was a turning point. The data is quite clear that corporate political spending has increased dramatically since 2010, and your concern about its effects on representation is well-founded and shared by many experts in the field.

I'd add that your point about media consolidation is particularly astute. When a small number of wealthy individuals control major news outlets, the range of acceptable political discourse narrows in ways that serve their interests. This is something that scholars like Noam Chomsky and Ben Bagdikian documented extensively, and your analysis aligns well with their frameworks.

The pattern you've identified, where economic power converts into political power which then reinforces economic power, is indeed a feedback loop that many democracies are struggling with right now.`;
