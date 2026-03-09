// Phoneme handling: ARPAbet parsing, stress extraction, IPA conversion, fallback pronunciation
import type { Phoneme } from './types';

// ============================================================================
// Constants
// ============================================================================

export const ARPABET_VOWELS = new Set([
  'AA', 'AE', 'AH', 'AO', 'AW', 'AY', 'EH', 'ER', 'EY',
  'IH', 'IY', 'OW', 'OY', 'UH', 'UW',
]);

export const ARPABET_TO_IPA: Record<string, string> = {
  // Vowels
  AA: '\u0251', AE: '\u00e6', AH: '\u028c', AO: '\u0254', AW: 'a\u028a', AY: 'a\u026a',
  EH: '\u025b', ER: '\u025d', EY: 'e\u026a', IH: '\u026a', IY: 'i', OW: 'o\u028a',
  OY: '\u0254\u026a', UH: '\u028a', UW: 'u',
  // Consonants
  B: 'b', CH: 't\u0283', D: 'd', DH: '\u00f0', F: 'f', G: 'g',
  HH: 'h', JH: 'd\u0292', K: 'k', L: 'l', M: 'm', N: 'n',
  NG: '\u014b', P: 'p', R: '\u0279', S: 's', SH: '\u0283', T: 't',
  TH: '\u03b8', V: 'v', W: 'w', Y: 'j', Z: 'z', ZH: '\u0292',
};

const IPA_PRIMARY_STRESS = '\u02c8';
const IPA_SECONDARY_STRESS = '\u02cc';

// Function words that are almost always unstressed in verse
export const UNSTRESSED_FUNCTION_WORDS = new Set([
  'a', 'an', 'the',
  'at', 'by', 'for', 'from', 'in', 'of', 'on', 'with',
  'and', 'or', 'nor', 'as', 'than',
  'it', 'its',
]);

// Punctuation indicating caesura
export const CAESURA_PUNCT = new Set([',', ';', ':', '\u2014', '\u2013', '-', '...', '!', '?']);

// Punctuation indicating line-end (for enjambment)
export const END_PUNCT = new Set(['.', '!', '?', ';', ':']);

// Archaic/poetic contractions and their expansions
export const POETIC_CONTRACTIONS: Record<string, string> = {
  "'tis": "it is",
  "'twas": "it was",
  "'twere": "it were",
  "'twill": "it will",
  "'twould": "it would",
  "e'er": "ever",
  "ne'er": "never",
  "o'er": "over",
  "e'en": "even",
  "oft'": "often",
  "th'": "the",
  "i'": "in",
  "wi'": "with",
  "ha'": "have",
  "gi'": "give",
  "ta'en": "taken",
  "whate'er": "whatever",
  "whoe'er": "whoever",
  "where'er": "wherever",
  "howe'er": "however",
  "'gainst": "against",
  "'tween": "between",
  "'twix": "betwixt",
  "'mongst": "amongst",
  "'neath": "beneath",
  "'bove": "above",
  "'fore": "before",
  "'pon": "upon",
  "heav'n": "heaven",
  "ev'n": "even",
  "giv'n": "given",
  "driv'n": "driven",
  "ris'n": "risen",
  "fall'n": "fallen",
  "stol'n": "stolen",
  "swoll'n": "swollen",
  "flow'r": "flower",
  "pow'r": "power",
  "tow'r": "tower",
  "show'r": "shower",
};

// ============================================================================
// Phoneme parsing
// ============================================================================

/**
 * Parse an array of ARPAbet symbols (from CMU dict) into Phoneme objects.
 * Vowel symbols end with a digit (0, 1, 2) indicating stress.
 */
export function parsePhonemes(arpabet: string[]): Phoneme[] {
  return arpabet.map(sym => {
    const lastChar = sym[sym.length - 1];
    if (lastChar >= '0' && lastChar <= '2') {
      const symbol = sym.slice(0, -1);
      const stress = parseInt(lastChar, 10) as 0 | 1 | 2;
      return { symbol, stress, isVowel: true };
    }
    return { symbol: sym, isVowel: ARPABET_VOWELS.has(sym) };
  });
}

/**
 * Extract the stress pattern (from vowels only) as an array of numbers.
 */
export function getStressPattern(phonemes: Phoneme[]): number[] {
  return phonemes
    .filter(p => p.isVowel && p.stress !== undefined)
    .map(p => p.stress as number);
}

/**
 * Count syllables (number of vowel phonemes).
 */
export function countSyllables(phonemes: Phoneme[]): number {
  return phonemes.filter(p => p.isVowel).length;
}

/**
 * Get the rhyme portion: from the last vowel to end of the phoneme array.
 * Returns the phoneme symbols as strings (with stress digits appended to vowels).
 */
export function getRhymePhonemes(phonemes: Phoneme[]): string[] {
  let lastVowelIdx = -1;
  for (let i = phonemes.length - 1; i >= 0; i--) {
    if (phonemes[i].isVowel) {
      lastVowelIdx = i;
      break;
    }
  }
  if (lastVowelIdx === -1) return [];
  return phonemes.slice(lastVowelIdx).map(phonemeToString);
}

/**
 * Get the "rich" rhyme portion: from the last stressed vowel to end.
 * Used for perfect/rich rhyme detection.
 */
export function getRichRhymePhonemes(phonemes: Phoneme[]): string[] {
  let lastStressIdx = -1;
  for (let i = 0; i < phonemes.length; i++) {
    if (phonemes[i].isVowel && (phonemes[i].stress === 1 || phonemes[i].stress === 2)) {
      lastStressIdx = i;
    }
  }
  // Fallback: use last vowel if no stressed vowel found
  if (lastStressIdx === -1) {
    for (let i = phonemes.length - 1; i >= 0; i--) {
      if (phonemes[i].isVowel) {
        lastStressIdx = i;
        break;
      }
    }
  }
  if (lastStressIdx === -1) return [];
  return phonemes.slice(lastStressIdx).map(phonemeToString);
}

/**
 * Get consonants after the last vowel (for slant rhyme detection).
 */
export function getEndingConsonants(phonemes: Phoneme[]): string[] {
  const result: string[] = [];
  for (let i = phonemes.length - 1; i >= 0; i--) {
    if (phonemes[i].isVowel) break;
    result.unshift(phonemes[i].symbol);
  }
  return result;
}

/**
 * Get the last vowel symbol (without stress marker).
 */
export function getLastVowel(phonemes: Phoneme[]): string | null {
  for (let i = phonemes.length - 1; i >= 0; i--) {
    if (phonemes[i].isVowel) return phonemes[i].symbol;
  }
  return null;
}

/**
 * Get initial consonant sounds (for alliteration detection).
 */
export function getInitialSound(phonemes: Phoneme[]): string | null {
  const initials: string[] = [];
  for (const p of phonemes) {
    if (p.isVowel) break;
    initials.push(p.symbol);
  }
  return initials.length > 0 ? initials.join(' ') : null;
}

/**
 * Get spelling-based ending for eye rhyme detection.
 */
export function getSpellingEnding(word: string): string {
  const clean = word.replace(/[.,!?;:'"()\-]+$/, '');
  if (!clean) return '';

  const vowels = 'aeiouy';
  let lastVowelStart = -1;

  // Work backwards to find last vowel group
  let i = clean.length - 1;
  while (i >= 0) {
    if (vowels.includes(clean[i])) {
      lastVowelStart = i;
      while (lastVowelStart > 0 && vowels.includes(clean[lastVowelStart - 1])) {
        lastVowelStart--;
      }
      break;
    }
    i--;
  }

  if (lastVowelStart >= 0) return clean.slice(lastVowelStart);
  return clean.length >= 3 ? clean.slice(-3) : clean;
}

/**
 * Convert a Phoneme to its string representation (symbol + stress digit for vowels).
 */
function phonemeToString(p: Phoneme): string {
  if (p.stress !== undefined) return `${p.symbol}${p.stress}`;
  return p.symbol;
}

/**
 * Convert phonemes to IPA notation.
 */
export function phonemesToIPA(phonemes: Phoneme[]): string {
  const result: string[] = [];
  for (const p of phonemes) {
    let ipa = ARPABET_TO_IPA[p.symbol] ?? p.symbol.toLowerCase();
    if (p.isVowel && p.stress !== undefined) {
      if (p.stress === 1) ipa = IPA_PRIMARY_STRESS + ipa;
      else if (p.stress === 2) ipa = IPA_SECONDARY_STRESS + ipa;
    }
    result.push(ipa);
  }
  return result.join('');
}

// ============================================================================
// Fallback pronunciation (for words not in CMU dict)
// ============================================================================

const VOWEL_PATTERN = /[aeiouy]+/gi;

const STRESS_FINAL = new Set(['ee', 'eer', 'ese', 'esque', 'ette', 'ique', 'oon']);
const STRESS_PENULT = new Set(['ic', 'ics', 'tion', 'sion', 'cian', 'ian', 'ial', 'ious', 'eous', 'uous']);
const STRESS_ANTEPENULT = new Set(['ity', 'ety', 'ify', 'ogy', 'phy', 'ary', 'ory', 'ery']);

const SPELLING_TO_VOWEL: Record<string, string> = {
  a: 'AE', e: 'EH', i: 'IH', o: 'AA', u: 'AH', y: 'IY',
  ai: 'EY', ay: 'EY', ea: 'IY', ee: 'IY', ei: 'EY',
  ie: 'IY', oa: 'OW', oo: 'UW', ou: 'AW', ow: 'OW',
  oy: 'OY', oi: 'OY', au: 'AO', aw: 'AO',
};

const SPELLING_TO_CONS: Record<string, string> = {
  b: 'B', c: 'K', ck: 'K', d: 'D', f: 'F', g: 'G',
  gh: 'F', k: 'K', l: 'L', ll: 'L', m: 'M', n: 'N',
  ng: 'NG', p: 'P', r: 'R', s: 'S', ss: 'S', sh: 'SH',
  t: 'T', th: 'TH', v: 'V', w: 'W', x: 'K', z: 'Z',
};

const FALLBACK_VOWELS = new Set('aeiouy');

/**
 * Count syllables from spelling heuristics.
 */
function fallbackCountSyllables(word: string): number {
  const vowelGroups = word.match(VOWEL_PATTERN) || [];
  let count = vowelGroups.length;

  // Silent-e at the end
  if (word.endsWith('e') && word.length > 2 && !FALLBACK_VOWELS.has(word[word.length - 2])) {
    count--;
  }
  // -le ending creates a syllable
  if (word.endsWith('le') && word.length > 2 && !FALLBACK_VOWELS.has(word[word.length - 3])) {
    count++;
  }
  // -ed ending usually doesn't add a syllable unless preceded by t or d
  if (word.endsWith('ed') && word.length > 2 && !('td'.includes(word[word.length - 3]))) {
    count--;
  }

  return Math.max(1, count);
}

/**
 * Guess stress pattern based on suffix rules and syllable count.
 */
function guessStress(word: string, syllables: number): number[] {
  if (syllables === 1) return [1];

  for (const suffix of STRESS_FINAL) {
    if (word.endsWith(suffix)) {
      const pattern = new Array(syllables).fill(0);
      pattern[syllables - 1] = 1;
      return pattern;
    }
  }

  for (const suffix of STRESS_PENULT) {
    if (word.endsWith(suffix)) {
      const pattern = new Array(syllables).fill(0);
      if (syllables >= 2) pattern[syllables - 2] = 1;
      return pattern;
    }
  }

  for (const suffix of STRESS_ANTEPENULT) {
    if (word.endsWith(suffix)) {
      const pattern = new Array(syllables).fill(0);
      if (syllables >= 3) pattern[syllables - 3] = 1;
      else pattern[0] = 1;
      return pattern;
    }
  }

  // Default: stress first syllable
  const pattern = new Array(syllables).fill(0);
  pattern[0] = 1;
  if (syllables > 3) pattern[syllables - 2] = 2;
  return pattern;
}

/**
 * Generate an approximate pronunciation for a word not found in CMU dict.
 * Returns an array of ARPAbet symbols (with stress digits on vowels).
 */
export function fallbackPronounce(word: string): string[] {
  const clean = word.toLowerCase().replace(/^[.,!?;:'"()\-]+/, '').replace(/[.,!?;:'"()\-]+$/, '');

  const syllables = fallbackCountSyllables(clean);
  const stresses = guessStress(clean, syllables);

  // Reset regex lastIndex since we use the global flag
  VOWEL_PATTERN.lastIndex = 0;
  const vowelGroups: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = VOWEL_PATTERN.exec(clean)) !== null) {
    vowelGroups.push(match[0]);
  }

  const phonemes: string[] = [];

  for (let i = 0; i < stresses.length; i++) {
    const stress = stresses[i];
    let vowel: string;
    if (i < vowelGroups.length) {
      const vg = vowelGroups[i];
      vowel = SPELLING_TO_VOWEL[vg] ?? SPELLING_TO_VOWEL[vg[0]] ?? 'AH';
    } else {
      vowel = 'AH';
    }
    phonemes.push(`${vowel}${stress}`);
  }

  // Add trailing consonants for rhyme differentiation
  if (vowelGroups.length > 0) {
    const lastVG = vowelGroups[vowelGroups.length - 1];
    const lastVowelPos = clean.lastIndexOf(lastVG);
    if (lastVowelPos >= 0) {
      const trailing = clean.slice(lastVowelPos + lastVG.length);
      let j = 0;
      while (j < trailing.length) {
        // Try digraphs first
        if (j + 1 < trailing.length && SPELLING_TO_CONS[trailing.slice(j, j + 2)]) {
          phonemes.push(SPELLING_TO_CONS[trailing.slice(j, j + 2)]);
          j += 2;
        } else if (SPELLING_TO_CONS[trailing[j]]) {
          phonemes.push(SPELLING_TO_CONS[trailing[j]]);
          j++;
        } else {
          j++;
        }
      }
    }
  }

  return phonemes;
}
