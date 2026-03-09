// Core types for Radish etymology data model

export type LanguageCode = string; // ISO 639: "en", "la", "grc", "gem-pro", etc.

export interface Language {
  code: LanguageCode;
  name: string;
  family: LanguageFamily;
}

// Open string type: any family works, but common ones get curated colors
export type LanguageFamily = string;

export type RelationshipType =
  | "inherited"
  | "borrowed"
  | "derived"
  | "cognate"
  | "doublet"
  | "compound"
  | "affix_sibling";

export interface WordRef {
  id: string;
  lemma: string;
  language: Language;
  relationship: RelationshipType;
  gloss?: string;
}

export interface EtymologyStage {
  form: string;
  language: Language;
  meaning: string;
  period?: string;
  date_range?: [number | null, number | null];
  semantic_shift?: string;
  borrowing_context?: string;
}

export interface EtymologyChain {
  stages: EtymologyStage[];
  confidence: "high" | "medium" | "low";
  notes?: string;
  /** Alternate etymology paths when multiple theories exist */
  alternatePaths?: EtymologyStage[][];
}

export interface Morpheme {
  id: string;
  form: string;
  type: "prefix" | "root" | "suffix" | "infix";
  origin_language: Language;
  meaning: string;
  productivity: number;
  example_words: string[];
}

export type POS = "noun" | "verb" | "adjective" | "adverb" | "preposition"
  | "conjunction" | "interjection" | "determiner" | "other";

export interface Definition {
  pos: POS;
  gloss: string;
  register?: string;
}

export interface Word {
  id: string;
  lemma: string;
  language: Language;
  definitions: Definition[];
  pronunciation?: string;
  morphemes: Morpheme[];
  etymology: EtymologyChain;
  related: {
    cognates: WordRef[];
    doublets: WordRef[];
    descendants: WordRef[];
    affix_siblings: WordRef[];
    compounds: WordRef[];
  };
}

// Graph rendering types
export interface GraphNode {
  id: string;
  lemma: string;
  language: Language;
  gloss?: string;
  relationship?: RelationshipType;
  x?: number;
  y?: number;
  fx?: number | null;
  fy?: number | null;
  pinned?: boolean;
}

export interface GraphEdge {
  source: string;
  target: string;
  relationship: RelationshipType;
}

// Game mode types
export interface MorphemeTile {
  morpheme: Morpheme;
  rarity: "common" | "uncommon" | "rare";
}

export interface PuzzleChallenge {
  type: "decode" | "build";
  morphemes: MorphemeTile[];
  correctOrder: string[];
  assembledWord?: string;
  targetMeaning?: string;
  hint?: string;
}

export interface PuzzleResult {
  correct: boolean;
  score: number;
  /** Points earned for this puzzle (20 per correct morpheme) */
  pointsEarned: number;
  /** Max possible points for this puzzle */
  pointsPossible: number;
  /** Per-morpheme correctness: true if morpheme is in the right position */
  morphemeResults: boolean[];
  feedback: string;
  actualMeaning?: string;
  existingWord?: string;
}

// ---------------------------------------------------------------------------
// Language family colors: 50+ families with perceptually distinct palettes
// Organized by macro-family / geography for intuitive grouping
// ---------------------------------------------------------------------------

export const FAMILY_COLORS: Record<string, string> = {
  // Indo-European branches
  Germanic:       "#5a7d9a",  // slate blue
  Romance:        "#c2704e",  // terracotta
  Hellenic:       "#b8963e",  // antique gold
  Slavic:         "#5a9a8a",  // muted teal
  "Indo-Iranian": "#c49a3c",  // warm amber
  Celtic:         "#7a8a5a",  // moss green
  Baltic:         "#6a9a6a",  // forest green
  Albanian:       "#8a6a9a",  // muted purple
  Armenian:       "#9a5a7a",  // dusty rose
  Tocharian:      "#7a7a5a",  // olive
  Anatolian:      "#a08050",  // bronze
  Italic:         "#b87050",  // burnt sienna (pre-Romance Italic)
  "Indo-European": "#8a8070", // warm gray (proto-IE itself)

  // Afro-Asiatic
  Semitic:        "#9a6b5a",  // dusty brown
  Berber:         "#c4a060",  // sand gold
  Egyptian:       "#b08a40",  // papyrus gold
  Cushitic:       "#a07a50",  // horn of africa tan
  Chadic:         "#8a7040",  // sahel brown
  Omotic:         "#907848",  // omo brown

  // Uralic
  Uralic:         "#4a8aaa",  // nordic blue
  Finnic:         "#4a8aaa",  // (alias)
  Ugric:          "#5a7aaa",  // steel blue
  Samoyedic:      "#3a7a9a",  // arctic blue

  // Turkic
  Turkic:         "#aa6a4a",  // copper
  "Oghuz":        "#aa6a4a",
  "Kipchak":      "#9a5a3a",

  // Mongolic
  Mongolic:       "#8a5a3a",  // steppe brown

  // Tungusic
  Tungusic:       "#7a4a3a",  // dark earth

  // Japonic
  Japonic:        "#c45a5a",  // vermillion
  Japanese:       "#c45a5a",

  // Koreanic
  Koreanic:       "#5a6a9a",  // celadon blue

  // Sino-Tibetan
  Sinitic:        "#c4504a",  // chinese red
  Tibetic:        "#8a5a4a",  // monastery brown
  Burmese:        "#9a6a3a",  // teak
  "Sino-Tibetan": "#b05040",

  // Austronesian
  Austronesian:   "#3a8a7a",  // ocean teal
  Malayo_Polynesian: "#3a8a7a",
  Polynesian:     "#2a7a8a",  // pacific blue
  Philippine:     "#4a9a7a",  // island green

  // Austroasiatic
  Austroasiatic:  "#5a7a4a",  // mekong green
  "Mon-Khmer":    "#5a7a4a",
  Munda:          "#4a6a3a",  // jungle green

  // Tai-Kadai (Kra-Dai)
  "Tai-Kadai":    "#9a8a3a",  // thai gold
  "Kra-Dai":      "#9a8a3a",
  Tai:            "#9a8a3a",

  // Hmong-Mien
  "Hmong-Mien":   "#6a8a5a",  // highland green

  // Dravidian
  Dravidian:      "#7a3a7a",  // deep purple

  // Kartvelian (South Caucasian)
  Kartvelian:     "#6a5a8a",  // georgian purple

  // Northeast Caucasian (Nakh-Dagestanian)
  "NE Caucasian": "#5a4a6a",  // dark violet

  // Northwest Caucasian
  "NW Caucasian": "#4a5a7a",  // dark slate

  // Niger-Congo
  "Niger-Congo":  "#3a7a3a",  // west african green
  Bantu:          "#4a8a4a",  // east african green
  Atlantic:       "#3a6a5a",  // senegal teal
  Mande:          "#5a6a3a",  // sahel green

  // Nilo-Saharan
  "Nilo-Saharan": "#7a6a3a",  // nile brown

  // Khoisan
  Khoisan:        "#aa8a5a",  // kalahari tan

  // Eskimo-Aleut
  "Eskimo-Aleut": "#3a6a8a",  // arctic slate

  // Na-Dene
  "Na-Dene":      "#5a8a6a",  // boreal green
  Athabaskan:     "#5a8a6a",

  // Algonquian
  Algonquian:     "#6a4a3a",  // birchbark brown

  // Iroquoian
  Iroquoian:      "#4a6a5a",  // longhouse green

  // Uto-Aztecan
  "Uto-Aztecan":  "#aa5a3a",  // desert copper

  // Mayan
  Mayan:          "#5a8a3a",  // jade green

  // Quechuan
  Quechuan:       "#8a5a5a",  // andean terracotta

  // Aymaran
  Aymaran:        "#7a4a5a",  // altiplano mauve

  // Tupian
  Tupian:         "#3a7a5a",  // amazon green

  // Pama-Nyungan (Australian)
  "Pama-Nyungan": "#aa7a3a",  // ochre

  // Papuan
  Papuan:         "#6a7a4a",  // highland olive

  // Creole / Pidgin
  Creole:         "#7a8a9a",  // mixed slate

  // Sign languages
  Sign:           "#6a6aaa",  // gesture blue

  // Constructed / Artificial
  Constructed:    "#8a8a9a",  // silver

  // Catchall
  Other:          "#8a8a8a",  // neutral gray
};

export const FAMILY_COLORS_LIGHT: Record<string, string> = {};

// Auto-generate light variants: shift toward dark bg (#0f1212)
for (const [family, hex] of Object.entries(FAMILY_COLORS)) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  // Blend 80% toward dark bg (#0f1212 = 15, 18, 18)
  const lr = Math.round(r + (15 - r) * 0.80);
  const lg = Math.round(g + (18 - g) * 0.80);
  const lb = Math.round(b + (18 - b) * 0.80);
  FAMILY_COLORS_LIGHT[family] = `#${lr.toString(16).padStart(2, "0")}${lg.toString(16).padStart(2, "0")}${lb.toString(16).padStart(2, "0")}`;
}

/** Get color for a family, falling back to "Other" */
export function getFamilyColor(family: string): string {
  return FAMILY_COLORS[family] ?? FAMILY_COLORS.Other;
}

export function getFamilyColorLight(family: string): string {
  return FAMILY_COLORS_LIGHT[family] ?? FAMILY_COLORS_LIGHT.Other;
}
