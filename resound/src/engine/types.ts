// Core types for Resound prosody analysis engine
// Ported from prosody.py dataclasses

export interface Phoneme {
  symbol: string;       // ARPAbet symbol (e.g. "AH", "T", "S")
  stress?: 0 | 1 | 2;  // 0=unstressed, 1=primary, 2=secondary (vowels only)
  isVowel: boolean;
}

export interface Pronunciation {
  phonemes: Phoneme[];
  stressPattern: number[];  // e.g. [0, 1, 0] for "banana"
}

export interface WordAnalysis {
  text: string;
  pronunciations: Pronunciation[];
  syllableCount: number;
  stressPattern: number[];
  // Rhyme properties (from last stressed vowel onward)
  rhymePhonemes: string[];
  lastStressedVowelIndex: number;
}

export type MeterType =
  | "iambic"       // u /
  | "trochaic"     // / u
  | "anapestic"    // u u /
  | "dactylic"     // / u u
  | "amphibrach"   // u / u
  | "spondaic"     // / /
  | "pyrrhic"      // u u
  | "unknown";

export type FootLength =
  | "monometer"    // 1
  | "dimeter"      // 2
  | "trimeter"     // 3
  | "tetrameter"   // 4
  | "pentameter"   // 5
  | "hexameter"    // 6
  | "heptameter"   // 7
  | "octameter";   // 8

export interface Foot {
  stresses: number[];
  meterType: MeterType;
}

export type RhymeType = "perfect" | "slant" | "eye" | "identical" | "none";

export type LineEnding = "masculine" | "feminine" | "triple";

export interface LineAnalysis {
  lineNumber: number;
  text: string;
  words: WordAnalysis[];
  syllableCount: number;
  stressPattern: number[];   // full stress pattern for the line
  feet: Foot[];
  meterType: MeterType;
  rhymeLabel: string;        // "a", "b", "x" etc.
  rhymeType?: RhymeType;
  lineEnding: LineEnding;
  hasCaesura: boolean;
  isEnjambed: boolean;
  scansion: string;          // formatted scansion string (/ and u marks)
}

export interface StanzaAnalysis {
  lines: LineAnalysis[];
  rhymeScheme: string;       // e.g. "abab"
}

export interface SoundDevice {
  type: "alliteration" | "assonance" | "consonance";
  lineNumbers: number[];
  sounds: string[];
  description: string;
}

export interface FormMatch {
  name: string;
  confidence: number;        // 0-1
  description: string;
}

export interface PoemAnalysis {
  title?: string;
  lines: LineAnalysis[];
  stanzas: StanzaAnalysis[];
  // Overall metrics
  dominantMeter: MeterType;
  footLength: FootLength;
  meterLabel: string;        // e.g. "iambic pentameter"
  meterConsistency: number;  // 0-100%
  rhymeScheme: string;       // full scheme e.g. "abab cdcd efef gg"
  form: FormMatch;
  lineCount: number;
  syllableCount: number;
  wordCount: number;
  stanzaCount: number;
  soundDevices: SoundDevice[];
}

// Display options
export interface AnalysisOptions {
  showIPA: boolean;
  useUnicode: boolean;       // use ˘ and ˊ instead of u and /
}
