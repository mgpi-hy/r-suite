// Register Engine Taxonomy
// Full skill taxonomy, interaction rules, and content-type constraints

import type { Skill, SkillDomain, SkillInteraction, ContentTypeMismatch, ContentType } from "./types";

// ─── ELA Skills (14) ──────────────────────────────────────────────────────────

export const ELA_SKILLS: Skill[] = [
  {
    id: "decoding",
    label: "Decoding & Phonics",
    domain: "ela",
    description:
      "The ability to translate written symbols into sounds and blend them into recognizable words. Foundational for all reading; without fluent decoding, comprehension cannot begin.",
    strategy:
      "Replace multisyllabic or irregularly spelled words with phonetically regular alternatives at the target grade level. Preserve meaning by choosing high-frequency synonyms. Where a domain-specific term cannot be replaced (e.g., 'photosynthesis'), break it into syllable chunks in parentheses on first use: 'photosynthesis (fo-to-SIN-thuh-sis).' Reduce consonant clusters at early levels (gr→g, str→s). Never simplify the concept, only the phonetic load.",
  },
  {
    id: "fluency",
    label: "Reading Fluency",
    domain: "ela",
    description:
      "The ability to read text accurately, at an appropriate rate, and with proper expression. Fluency bridges decoding and comprehension; dysfluent readers spend cognitive resources on word-level processing rather than meaning.",
    strategy:
      "Shorten sentence length to match target grade norms (K-1: 5-8 words, 2-3: 8-12 words, 4-5: 10-15 words, 6-8: 12-20 words, 9-12: 15-25 words). Use natural phrase boundaries. Break compound sentences into simple ones. Increase white space. Add line breaks at phrase boundaries for early readers. Avoid embedded clauses that force re-reading. Maintain prosodic cues (commas for pauses, periods for full stops, question marks for rising intonation).",
  },
  {
    id: "main_idea",
    label: "Main Idea & Supporting Details",
    domain: "ela",
    description:
      "The ability to identify the central point of a text and distinguish it from supporting evidence, examples, and tangential information.",
    strategy:
      "Make the main idea structurally explicit: place it in the first or second sentence of each paragraph. Use topic sentences that could stand alone as summaries. Organize supporting details in a clear hierarchy (most important first, or chronological). Add transition words that signal relationship to the main idea ('For example,' 'This shows that,' 'One reason is'). At lower grades, reduce the number of supporting details to 2-3 per main idea. At higher grades, maintain detail density but clarify the logical relationship between each detail and the central claim.",
  },
  {
    id: "literal_comprehension",
    label: "Literal Comprehension",
    domain: "ela",
    description:
      "The ability to understand explicitly stated information: who, what, when, where, and how as directly presented in the text.",
    strategy:
      "Ensure all key information is stated explicitly rather than implied. Replace pronouns with their referents when the antecedent is distant or ambiguous. Make temporal and causal sequences explicit with signal words ('first,' 'then,' 'because,' 'as a result'). Reduce the density of factual information per sentence. At lower grades, front-load the most important facts. Avoid garden-path sentences where the reader must revise their initial interpretation.",
  },
  {
    id: "sequencing",
    label: "Sequencing & Text Organization",
    domain: "ela",
    description:
      "The ability to identify and follow the order of events, steps, or ideas in a text, and to understand why that order matters.",
    strategy:
      "Use explicit sequence markers ('First,' 'Next,' 'Then,' 'Finally,' 'Step 1'). Present events in chronological order unless the original deliberately uses flashback or nonlinear structure for a purpose worth preserving. If nonlinear structure is preserved, add temporal anchors ('Earlier that day,' 'Two weeks before'). Number steps in procedural text. At lower grades, limit sequences to 4-6 steps. Use paragraph breaks to separate distinct phases or events.",
  },
  {
    id: "cause_and_effect",
    label: "Cause & Effect",
    domain: "ela",
    description:
      "The ability to identify causal relationships between events, actions, or conditions; understanding why things happen and what results from them.",
    strategy:
      "Make causal relationships explicit using signal words ('because,' 'so,' 'as a result,' 'this caused,' 'the effect was'). At lower grades, present single cause-single effect relationships. At middle grades, introduce multiple causes or multiple effects but label them clearly. At upper grades, preserve causal complexity but ensure the logical chain is traceable. Avoid burying causal relationships in subordinate clauses. Place cause before effect in sentence order when possible.",
  },
  {
    id: "compare_and_contrast",
    label: "Compare & Contrast",
    domain: "ela",
    description:
      "The ability to identify similarities and differences between two or more subjects, and to understand why those similarities and differences matter.",
    strategy:
      "Use explicit comparison language ('both,' 'similarly,' 'like,' 'in the same way' for similarities; 'but,' 'however,' 'unlike,' 'on the other hand,' 'while' for differences). At lower grades, compare only two items on 2-3 dimensions. At middle grades, use parallel structure so comparisons are syntactically aligned. At upper grades, maintain complexity but ensure each comparison point is clearly signaled. Consider adding a summary statement that synthesizes the comparison's significance.",
  },
  {
    id: "inferencing",
    label: "Inferencing",
    domain: "ela",
    description:
      "The ability to draw conclusions not explicitly stated in the text by combining textual evidence with prior knowledge. The bridge between literal comprehension and critical analysis.",
    strategy:
      "This skill creates a deliberate tension: the text must leave enough unstated for inference to occur, but provide enough evidence for the inference to be supportable. At lower grades, reduce the inferential gap: place relevant evidence close together, use suggestive language ('seemed to,' 'might have'), and limit to single-step inferences. At middle grades, maintain 1-2 step inferential chains but ensure all necessary evidence is present in the text. At upper grades, preserve the original inferential complexity. Never make explicit what the reader is meant to infer; instead, ensure the evidence trail is followable.",
  },
  {
    id: "vocabulary_in_context",
    label: "Vocabulary in Context",
    domain: "ela",
    description:
      "The ability to determine the meaning of unknown or ambiguous words using surrounding context clues, morphological analysis, and domain knowledge.",
    strategy:
      "Embed context clues adjacent to challenging vocabulary. Types of context clues to use: definition clues ('Erosion, the wearing away of land by water'), example clues ('citrus fruits such as oranges and lemons'), contrast clues ('unlike the arid desert, the rainforest was lush'), and inference clues (enough surrounding detail to deduce meaning). At lower grades, use definition or example clues. At middle grades, use contrast and inference clues. At upper grades, rely on morphological transparency and sophisticated inference. Preserve the target vocabulary word; adapt the surrounding context to make it decodable.",
  },
  {
    id: "text_structure",
    label: "Text Structure",
    domain: "ela",
    description:
      "The ability to recognize and use organizational patterns (chronological, compare/contrast, cause/effect, problem/solution, description) to aid comprehension.",
    strategy:
      "Make the text's organizational pattern explicit through structural signals. Add headings or subheadings that name the structure ('Causes of the Revolution,' 'Problem,' 'Solution'). Use transition words that match the structure type. At lower grades, use a single, clear structure throughout. At middle grades, name the structure in introductory framing ('This passage describes the problem of pollution and several solutions'). At upper grades, preserve mixed structures but ensure transitions between them are clear. The structure should be identifiable without being artificially rigid.",
  },
  {
    id: "authors_purpose",
    label: "Author's Purpose & Point of View",
    domain: "ela",
    description:
      "The ability to determine why the author wrote the text (to inform, persuade, entertain, explain) and to identify the perspective or stance from which the text is written.",
    strategy:
      "Preserve authorial intent signals: word choice that reveals attitude (loaded language, qualifiers, intensifiers), structural choices that emphasize certain information, and rhetorical moves that signal purpose. At lower grades, make purpose more transparent through clear genre markers and direct statements of intent. At middle grades, preserve purpose signals but ensure they are detectable through guided attention. At upper grades, maintain subtlety but ensure enough textual evidence exists for students to identify purpose and distinguish it from topic. Never neutralize persuasive text into informational text or vice versa.",
  },
  {
    id: "argumentation",
    label: "Argumentation & Evidence Evaluation",
    domain: "ela",
    description:
      "The ability to identify claims, evaluate the quality and relevance of evidence, recognize reasoning patterns, and detect logical fallacies or rhetorical manipulation.",
    strategy:
      "Preserve the argument's logical structure: claim, evidence, reasoning, counterclaim. At lower grades, reduce to a single claim with 2-3 pieces of evidence and make the claim-evidence connection explicit ('This proves that...'). At middle grades, include a counterclaim and make reasoning visible. At upper grades, preserve the full argument structure including implicit assumptions and qualify evidence appropriately. Never weaken the argument by removing evidence or simplify by removing the counterclaim at upper levels. Signal argument moves explicitly ('The author claims,' 'The evidence for this is,' 'Critics argue').",
  },
  {
    id: "synthesis",
    label: "Synthesis Across Texts",
    domain: "ela",
    description:
      "The ability to combine information from multiple sources or sections to form a new understanding that goes beyond what any single source provides.",
    strategy:
      "Structure the text so that synthesis opportunities are built in: present multiple perspectives on the same event, provide complementary data sets, or include sources that partially agree and partially disagree. At lower grades, provide only two sources with clear overlap and clear divergence, and use framing language ('Source 1 says X. Source 2 says Y. Together, they show Z.'). At middle grades, require students to identify the connections independently but limit to 2-3 sources. At upper grades, preserve complexity and let connections emerge naturally. Ensure each source contributes unique information so synthesis is necessary, not redundant.",
  },
  {
    id: "critical_analysis",
    label: "Critical Analysis & Evaluation",
    domain: "ela",
    description:
      "The ability to evaluate a text's effectiveness, reliability, and significance by applying criteria such as logical consistency, evidence quality, authorial credibility, and contextual relevance.",
    strategy:
      "Preserve textual features that invite critical evaluation: authorial choices that could be questioned, evidence that could be challenged, perspectives that could be expanded, and assumptions that could be examined. At lower grades, include one clear evaluative prompt embedded in the text structure (e.g., 'Some people disagree because...'). At middle grades, present texts with identifiable strengths and weaknesses in reasoning or evidence. At upper grades, maintain full complexity and let critical evaluation arise from the text's own tensions. Never sanitize a text's weaknesses or smooth over its contradictions.",
  },
];

// ─── Math Skills (6) ──────────────────────────────────────────────────────────

export const MATH_SKILLS: Skill[] = [
  {
    id: "number_sense",
    label: "Number Sense & Place Value",
    domain: "math",
    description:
      "The intuitive understanding of numbers, their magnitudes, relationships, and how they are affected by operations. Includes place value, estimation, and number line reasoning.",
    strategy:
      "Use numbers appropriate to grade-level place value understanding. K-1: single digits and teens. 2-3: two-digit and three-digit numbers. 4-5: large whole numbers, introduce decimals. 6-8: integers, rational numbers, introduce irrational numbers in context. 9-12: real numbers in full range. When the original content uses numbers beyond the target range, scale proportionally (if the original says 'a population of 3.2 million,' a grade 3 adaptation might say 'a population of 320 thousand' or reframe as 'about 3 million'). Preserve the mathematical relationship even when changing the numbers.",
  },
  {
    id: "operations_fluency",
    label: "Operations Fluency",
    domain: "math",
    description:
      "Fluent, accurate, and flexible computation with the four basic operations and their extensions (exponents, roots). Includes understanding operation properties and choosing appropriate operations.",
    strategy:
      "Ensure any embedded calculations match the target grade's operational fluency. K-1: addition and subtraction within 20. 2-3: addition and subtraction within 1000, multiplication and division facts. 4-5: multi-digit multiplication and division, fraction operations. 6-8: integer operations, rational number operations, exponents. 9-12: algebraic operations, function operations. When a word problem requires operations beyond the target level, restructure so the mathematical reasoning is preserved but the arithmetic is accessible. Provide intermediate steps or scaffold multi-step calculations.",
  },
  {
    id: "word_problem_translation",
    label: "Word Problem Translation",
    domain: "math",
    description:
      "The ability to translate between natural language and mathematical representations: identifying relevant quantities, determining appropriate operations, and mapping verbal relationships to mathematical expressions.",
    strategy:
      "At lower grades, use direct-action verbs that map to operations ('gave away' → subtraction, 'shared equally' → division, 'altogether' → addition). Reduce extraneous information. Present quantities in the order they will be used. At middle grades, introduce multi-step problems but signal each step. Include some extraneous information for students to filter. At upper grades, use natural, context-rich language where the mathematical structure must be extracted. Preserve the original problem's mathematical structure even when simplifying the language. Never reduce a multi-step problem to a single step; instead, make the steps more visible.",
  },
  {
    id: "proportional_reasoning",
    label: "Proportional Reasoning",
    domain: "math",
    description:
      "The ability to understand and work with multiplicative relationships: ratios, rates, percentages, scaling, and proportional relationships in various contexts.",
    strategy:
      "At lower grades (3-5), use simple, intuitive ratios (2:1, 3:1) with concrete contexts ('for every 2 red marbles, there are 3 blue marbles'). At middle grades (6-8), use unit rates, percentages, and scaling with explicit labeling of the proportional relationship. At upper grades (9-12), embed proportional reasoning in complex contexts (statistical rates, compound growth, dimensional analysis). Preserve the proportional relationship's structure; adjust the numbers to be grade-appropriate. Use tables, ratio language, or visual cues to make the multiplicative relationship visible.",
  },
  {
    id: "algebraic_thinking",
    label: "Algebraic Thinking",
    domain: "math",
    description:
      "The ability to recognize, describe, and generalize patterns; work with variables and unknowns; understand functional relationships; and use symbolic notation to represent and solve problems.",
    strategy:
      "At lower grades (K-2), use pattern recognition and fill-in-the-blank for unknowns ('3 + ___ = 7'). At grades 3-5, introduce the concept of a variable as a placeholder with concrete referents. At middle grades (6-8), use standard algebraic notation but connect each variable to a real-world quantity. At upper grades (9-12), use full algebraic abstraction. When adapting content with algebraic elements, adjust the abstraction level but preserve the functional relationship. If the original uses y = mx + b, a grade 4 adaptation might use a table showing the same relationship with a 'rule' to find.",
  },
  {
    id: "data_interpretation",
    label: "Data Interpretation & Statistical Reasoning",
    domain: "math",
    description:
      "The ability to read, create, and draw conclusions from data representations (tables, graphs, charts) and to understand basic statistical concepts (mean, median, variability, probability).",
    strategy:
      "At lower grades (K-2), use pictographs and simple bar graphs with whole-number scales. At grades 3-5, use bar graphs, line plots, and simple tables; introduce mean as 'fair share.' At middle grades (6-8), use histograms, scatter plots, and box plots; include mean, median, mode, and range. At upper grades (9-12), use statistical inference, probability distributions, and correlation. When the original content references data, adjust the representation type and statistical concepts to grade level. Preserve the conclusion the data supports even when simplifying the presentation.",
  },
];

// ─── Combined Skills ──────────────────────────────────────────────────────────

export const ALL_SKILLS: Skill[] = [...ELA_SKILLS, ...MATH_SKILLS];

// ─── Skill Interactions ───────────────────────────────────────────────────────

export const SKILL_INTERACTIONS: SkillInteraction[] = [
  // Compatible pairings (ELA)
  {
    skills: ["decoding", "fluency"],
    type: "compatible",
    resolution:
      "These skills are naturally synergistic. Phonetically simpler words automatically improve fluency. Apply decoding strategies first, then verify sentence length and flow meet fluency targets.",
  },
  {
    skills: ["main_idea", "literal_comprehension"],
    type: "compatible",
    resolution:
      "Making main ideas explicit also improves literal comprehension. Apply main idea strategies first (topic sentences, hierarchy), then verify all literal information is clearly stated.",
  },
  {
    skills: ["sequencing", "cause_and_effect"],
    type: "compatible",
    resolution:
      "Chronological clarity supports causal clarity. Apply sequencing strategies first (temporal markers), then layer causal connectors onto the established sequence.",
  },
  {
    skills: ["literal_comprehension", "vocabulary_in_context"],
    type: "compatible",
    resolution:
      "Context clues for vocabulary serve double duty as explicit information for literal comprehension. Embed definition and example clues that also make facts explicit.",
  },
  {
    skills: ["text_structure", "main_idea"],
    type: "compatible",
    resolution:
      "Clear text structure inherently highlights main ideas. Use structural signals (headings, transitions) that simultaneously reveal the main idea hierarchy.",
  },
  {
    skills: ["argumentation", "authors_purpose"],
    type: "compatible",
    resolution:
      "Argument structure reveals authorial purpose. Making claims and evidence explicit also makes persuasive intent visible. Apply argumentation strategies; purpose signals will follow naturally.",
  },
  {
    skills: ["number_sense", "operations_fluency"],
    type: "compatible",
    resolution:
      "Grade-appropriate numbers ensure grade-appropriate operations. Set number ranges first, then verify operations fall within fluency targets.",
  },
  {
    skills: ["word_problem_translation", "operations_fluency"],
    type: "compatible",
    resolution:
      "Clearer problem language maps to clearer operations. Simplify the linguistic translation first, then verify the resulting operations are grade-appropriate.",
  },

  // Tensioned pairings
  {
    skills: ["decoding", "vocabulary_in_context"],
    type: "tensioned",
    resolution:
      "TENSION: Decoding wants simpler words; vocabulary-in-context wants to preserve challenging words with context clues. RESOLUTION: Keep 3-5 target vocabulary words per passage but ensure they are phonetically scaffolded (syllable breaks, pronunciation guides). Simplify the surrounding text aggressively so cognitive load is spent on the target words, not the context.",
  },
  {
    skills: ["fluency", "text_structure"],
    type: "tensioned",
    resolution:
      "TENSION: Fluency wants shorter sentences; text structure wants explicit transitions and structural markers that add length. RESOLUTION: Use short sentences within sections but allow slightly longer topic sentences that carry structural signals. Use paragraph breaks and headings to compensate for reduced sentence-level structural cues.",
  },
  {
    skills: ["literal_comprehension", "inferencing"],
    type: "tensioned",
    resolution:
      "TENSION: Literal comprehension wants everything stated explicitly; inferencing wants some things left unstated. RESOLUTION: Make foundational facts explicit (who, what, when, where) but leave motivations, consequences, or thematic implications for inference. The student should never have to infer basic facts, but should have opportunities to infer meaning and significance.",
  },
  {
    skills: ["fluency", "inferencing"],
    type: "tensioned",
    resolution:
      "TENSION: Fluency wants shorter, simpler sentences; inferencing needs enough textual richness to support evidence-based conclusions. RESOLUTION: Use short sentences for factual content but allow slightly longer sentences where inferential evidence is embedded. Distribute evidence across multiple short sentences rather than packing it into one complex sentence.",
  },
  {
    skills: ["decoding", "text_structure"],
    type: "tensioned",
    resolution:
      "TENSION: Decoding wants phonetically simple words; structural markers often use multisyllabic transition words ('consequently,' 'furthermore'). RESOLUTION: Use simpler structural markers ('so,' 'also,' 'next,' 'but') and rely more on visual structure (headings, numbered lists, paragraph breaks) than on transitional vocabulary.",
  },
  {
    skills: ["main_idea", "critical_analysis"],
    type: "tensioned",
    resolution:
      "TENSION: Main idea strategies make the central point explicit and clear; critical analysis requires the reader to evaluate the text's effectiveness, which is harder when the text is 'too clean.' RESOLUTION: Make the main idea identifiable but preserve features that invite evaluation: word choice that reveals bias, evidence that could be stronger, or perspectives that are missing. The student should be able to find the main idea and then question it.",
  },
  {
    skills: ["authors_purpose", "literal_comprehension"],
    type: "tensioned",
    resolution:
      "TENSION: Author's purpose often operates through implication and subtlety; literal comprehension wants everything stated directly. RESOLUTION: State informational content explicitly but preserve the author's rhetorical choices (loaded words, selective emphasis, strategic omissions) so purpose can be detected. Add framing that makes purpose-detection possible without making purpose explicit.",
  },
  {
    skills: ["number_sense", "proportional_reasoning"],
    type: "tensioned",
    resolution:
      "TENSION: Number sense at lower grades restricts number ranges; proportional reasoning needs ratios that may require numbers beyond those ranges. RESOLUTION: Use ratios with small, grade-appropriate numbers (2:3 instead of 15:22.5) and concrete contexts. At lower grades, express proportional relationships without ratio notation ('for every 2 dogs, there are 3 cats').",
  },
  {
    skills: ["word_problem_translation", "algebraic_thinking"],
    type: "tensioned",
    resolution:
      "TENSION: Word problem translation at lower grades uses direct-action verbs; algebraic thinking wants students to generalize and abstract. RESOLUTION: At lower grades, present a specific instance with direct language, then prompt for the pattern ('What if there were 5 bags? 10 bags?'). At upper grades, let the word problem remain linguistically natural while ensuring the algebraic structure is extractable.",
  },

  // Cross-domain tensions
  {
    skills: ["fluency", "word_problem_translation"],
    type: "tensioned",
    resolution:
      "TENSION: Fluency wants short, simple sentences; word problems need enough context for mathematical translation. RESOLUTION: Keep the narrative setup short and simple, but allow the mathematical question sentence to be slightly longer if needed for clarity. Use line breaks to separate the story context from the mathematical question.",
  },
  {
    skills: ["vocabulary_in_context", "word_problem_translation"],
    type: "tensioned",
    resolution:
      "TENSION: Vocabulary-in-context wants to preserve challenging words; word problem translation needs clear, unambiguous language for mathematical reasoning. RESOLUTION: Keep mathematical language precise and unambiguous. If challenging vocabulary is used, ensure it is in the narrative context, not in the mathematical question itself. Students should not have to decode vocabulary to access the math.",
  },
];

// ─── Content Type Mismatches ──────────────────────────────────────────────────

export const CONTENT_TYPE_MISMATCHES: ContentTypeMismatch[] = [
  // Math skills disabled for reading passages
  {
    contentType: "reading_passage",
    skillId: "number_sense",
    warning:
      "Number Sense is designed for math content. It will have limited effect on a reading passage unless the passage contains significant numerical data.",
  },
  {
    contentType: "reading_passage",
    skillId: "operations_fluency",
    warning:
      "Operations Fluency is designed for math content. Reading passages rarely contain embedded calculations.",
  },
  {
    contentType: "reading_passage",
    skillId: "word_problem_translation",
    warning:
      "Word Problem Translation is specific to math word problems. It cannot meaningfully adapt a reading passage.",
  },
  {
    contentType: "reading_passage",
    skillId: "proportional_reasoning",
    warning:
      "Proportional Reasoning is designed for math content. It will have limited effect unless the passage discusses ratios, rates, or scaling.",
  },
  {
    contentType: "reading_passage",
    skillId: "algebraic_thinking",
    warning:
      "Algebraic Thinking is designed for math content. It cannot meaningfully adapt a reading passage.",
  },
  {
    contentType: "reading_passage",
    skillId: "data_interpretation",
    warning:
      "Data Interpretation is designed for math content. It will have limited effect unless the passage includes data tables or statistical claims.",
  },

  // ELA skills with limited applicability to word problems
  {
    contentType: "word_problem",
    skillId: "main_idea",
    warning:
      "Main Idea is designed for extended text. Word problems rarely have a 'main idea' to identify; consider using Word Problem Translation instead.",
  },
  {
    contentType: "word_problem",
    skillId: "text_structure",
    warning:
      "Text Structure is designed for extended text. Word problems have a fixed structure (setup, question, constraints) that should not be altered.",
  },
  {
    contentType: "word_problem",
    skillId: "authors_purpose",
    warning:
      "Author's Purpose is designed for authored text. Word problems have a functional purpose (to pose a mathematical question) that is not subject to analysis.",
  },
  {
    contentType: "word_problem",
    skillId: "argumentation",
    warning:
      "Argumentation is designed for persuasive or analytical text. Word problems do not contain arguments.",
  },
  {
    contentType: "word_problem",
    skillId: "synthesis",
    warning:
      "Synthesis requires multiple texts or sources. Individual word problems do not support synthesis unless presented as a set.",
  },
  {
    contentType: "word_problem",
    skillId: "critical_analysis",
    warning:
      "Critical Analysis is designed for evaluating authored text. Word problems are not typically subject to critical evaluation of the author's choices.",
  },
  {
    contentType: "word_problem",
    skillId: "compare_and_contrast",
    warning:
      "Compare & Contrast is designed for extended text. Word problems rarely contain comparison structures unless they are explicitly comparative.",
  },
];

// ─── Helper Functions ─────────────────────────────────────────────────────────

export function getSkillById(id: string): Skill | undefined {
  return ALL_SKILLS.find((s) => s.id === id);
}

export function getSkillsByDomain(domain: SkillDomain): Skill[] {
  return ALL_SKILLS.filter((s) => s.domain === domain);
}

export function getInteraction(skillA: string, skillB: string): SkillInteraction | undefined {
  return SKILL_INTERACTIONS.find(
    (i) =>
      (i.skills[0] === skillA && i.skills[1] === skillB) ||
      (i.skills[0] === skillB && i.skills[1] === skillA)
  );
}

export function getMismatches(contentType: ContentType, skillIds: string[]): ContentTypeMismatch[] {
  return CONTENT_TYPE_MISMATCHES.filter(
    (m) => m.contentType === contentType && skillIds.includes(m.skillId)
  );
}
