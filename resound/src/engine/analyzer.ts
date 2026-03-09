// Main prosody analysis engine
// Faithful port of prosody.py's ProsodyAnalyzer

import type {
  Phoneme,
  WordAnalysis,
  MeterType,
  FootLength,
  Foot,
  RhymeType,
  LineEnding,
  LineAnalysis,
  StanzaAnalysis,
  SoundDevice,
  FormMatch,
  PoemAnalysis,
} from './types';

import {
  parsePhonemes,
  getStressPattern,
  countSyllables,
  getRhymePhonemes,
  getEndingConsonants,
  getInitialSound,
  getSpellingEnding,
  fallbackPronounce,
  UNSTRESSED_FUNCTION_WORDS,
  POETIC_CONTRACTIONS,
  CAESURA_PUNCT,
  END_PUNCT,
} from './phonemes';

import { lookupWord } from './cmudict';

// ============================================================================
// Word-level analysis
// ============================================================================

interface InternalWord {
  text: string;
  clean: string;
  pronunciations: Phoneme[][];  // array of pronunciation variants, each is Phoneme[]
  selectedPronunciation: number;
}

function getWordPron(w: InternalWord): Phoneme[] | null {
  return w.pronunciations.length > 0 ? w.pronunciations[w.selectedPronunciation] : null;
}

function getWordStress(w: InternalWord): number[] {
  const pron = getWordPron(w);
  return pron ? getStressPattern(pron) : [];
}

function getWordSyllables(w: InternalWord): number {
  const pron = getWordPron(w);
  return pron ? countSyllables(pron) : 1;
}

function analyzeWord(text: string, dict: Map<string, string[][]>): InternalWord {
  const clean = text.toLowerCase()
    .replace(/^[.,!?;:'"()\-\[\]{}\u201c\u201d\u2018\u2019]+/, '')
    .replace(/[.,!?;:'"()\-\[\]{}\u201c\u201d\u2018\u2019]+$/, '');

  // Look up in CMU dict
  const rawProns = lookupWord(dict, clean, POETIC_CONTRACTIONS);

  let pronunciations: Phoneme[][];
  if (rawProns.length > 0) {
    pronunciations = rawProns.map(pron => parsePhonemes(pron));
  } else {
    // Fallback heuristic
    const fallback = fallbackPronounce(clean);
    pronunciations = [parsePhonemes(fallback)];
  }

  return {
    text,
    clean,
    pronunciations,
    selectedPronunciation: 0,
  };
}

// ============================================================================
// Syllable optimization (choose pronunciation variants to hit target count)
// ============================================================================

function optimizeSyllables(words: InternalWord[], target: number): InternalWord[] {
  if (!words.length) return words;

  // Find words with multiple pronunciations, EXCLUDE the last word (affects rhyme)
  const flexIndices: number[] = [];
  for (let i = 0; i < words.length - 1; i++) {
    if (words[i].pronunciations.length > 1) flexIndices.push(i);
  }
  if (!flexIndices.length) return words;

  let current = words.reduce((sum, w) => sum + getWordSyllables(w), 0);
  if (current === target) return words;

  for (const idx of flexIndices) {
    const word = words[idx];
    const currentSyl = getWordSyllables(word);
    let bestChoice = word.selectedPronunciation;
    let bestDiff = Math.abs(target - current);

    for (let i = 0; i < word.pronunciations.length; i++) {
      const newSyl = countSyllables(word.pronunciations[i]);
      const newTotal = current - currentSyl + newSyl;
      const newDiff = Math.abs(target - newTotal);
      if (newDiff < bestDiff) {
        bestDiff = newDiff;
        bestChoice = i;
      }
    }

    if (bestChoice !== word.selectedPronunciation) {
      words[idx] = { ...word, selectedPronunciation: bestChoice };
      current = words.reduce((sum, w) => sum + getWordSyllables(w), 0);
    }
    if (current === target) break;
  }

  return words;
}

// ============================================================================
// Meter analysis
// ============================================================================

function scoreMeterPattern(pattern: string, footPattern: string): number {
  const footLen = footPattern.length;
  if (pattern.length < footLen) return 0;

  let matches = 0;
  let substitutions = 0;
  const totalFeet = Math.floor(pattern.length / footLen);

  for (let i = 0; i <= pattern.length - footLen; i += footLen) {
    const chunk = pattern.slice(i, i + footLen);
    if (chunk === footPattern) {
      matches++;
    } else if (isValidSubstitution(chunk, footPattern)) {
      substitutions++;
    }
  }

  if (totalFeet === 0) return 0;

  let score = (matches + substitutions * 0.5) / totalFeet;

  // Bonus for pentameter (very common)
  if (footLen === 2 && pattern.length === 10) {
    score *= 1.1;
  }

  return score;
}

function isValidSubstitution(chunk: string, expected: string): boolean {
  if (chunk.length !== expected.length) return false;

  if (chunk.length === 2) {
    // Spondee or pyrrhic
    return chunk === '11' || chunk === '00';
  }

  if (chunk.length === 3) {
    const validSubs: Record<string, Set<string>> = {
      '100': new Set(['110', '101', '000']),
      '001': new Set(['011', '101', '000']),
      '010': new Set(['110', '011', '000']),
    };
    return validSubs[expected]?.has(chunk) ?? false;
  }

  return false;
}

function classifyFoot(chunk: string, footPattern: string, defaultMeter: MeterType): Foot {
  const stresses = chunk.split('').map(Number);
  let meterType: MeterType;
  if (chunk === '11') meterType = 'spondaic';
  else if (chunk === '00') meterType = 'pyrrhic';
  else if (chunk === footPattern) meterType = defaultMeter;
  else meterType = defaultMeter;  // substitution

  return { stresses, meterType };
}

function buildFeet(pattern: string, footPattern: string, meter: MeterType): Foot[] {
  const feet: Foot[] = [];
  const footLen = footPattern.length;
  let i = 0;

  while (i <= pattern.length - footLen) {
    const chunk = pattern.slice(i, i + footLen);
    feet.push(classifyFoot(chunk, footPattern, meter));
    i += footLen;
  }

  // Handle remainder (catalexis)
  if (i < pattern.length) {
    const remainder = pattern.slice(i);
    feet.push({
      stresses: remainder.split('').map(Number),
      meterType: 'unknown',
    });
  }

  return feet;
}

function analyzeMeter(stresses: number[]): { feet: Foot[]; meter: MeterType } {
  if (stresses.length < 2) {
    return { feet: [], meter: 'unknown' };
  }

  // Normalize: treat secondary stress (2) as stressed (1)
  const normalized = stresses.map(s => (s >= 1 ? 1 : 0));
  const pattern = normalized.join('');

  // Score each meter type
  const iambicScore = scoreMeterPattern(pattern, '01');
  const trochaicScore = scoreMeterPattern(pattern, '10');
  const anapesticScore = scoreMeterPattern(pattern, '001');
  const dactylicScore = scoreMeterPattern(pattern, '100');
  const amphibrachScore = scoreMeterPattern(pattern, '010');

  const scores: [number, MeterType, string][] = [
    [iambicScore, 'iambic', '01'],
    [trochaicScore, 'trochaic', '10'],
    [anapesticScore, 'anapestic', '001'],
    [dactylicScore, 'dactylic', '100'],
    [amphibrachScore, 'amphibrach', '010'],
  ];

  let best = scores[0];
  for (const s of scores) {
    if (s[0] > best[0]) best = s;
  }

  const [bestScore, bestMeter, bestPattern] = best;
  const feet = buildFeet(pattern, bestPattern, bestMeter);

  if (bestScore >= 0.3) {
    return { feet, meter: bestMeter };
  }
  return { feet, meter: 'unknown' };
}

// ============================================================================
// Caesura, ending type, enjambment
// ============================================================================

function detectCaesura(text: string): boolean {
  for (let i = 0; i < text.length; i++) {
    if (CAESURA_PUNCT.has(text[i])) {
      if (i > 3 && i < text.length - 3) return true;
    }
    // Check for '...' as a 3-char sequence
    if (text.slice(i, i + 3) === '...' && i > 3 && i + 3 < text.length - 3) return true;
  }
  return false;
}

function detectEndingType(stresses: number[]): LineEnding {
  if (!stresses.length) return 'masculine';
  const normalized = stresses.map(s => (s >= 1 ? 1 : 0));
  if (normalized[normalized.length - 1] === 1) return 'masculine';
  if (normalized.length >= 2 && normalized[normalized.length - 2] === 1) return 'feminine';
  if (normalized.length >= 3 && normalized[normalized.length - 3] === 1) return 'triple';
  return 'feminine';
}

function detectEnjambment(lines: InternalLineData[]): void {
  for (let i = 0; i < lines.length - 1; i++) {
    const text = lines[i].text.trimEnd();
    if (text && !END_PUNCT.has(text[text.length - 1])) {
      lines[i].isEnjambed = true;
    }
  }
}

// ============================================================================
// Sound devices
// ============================================================================

function detectAlliteration(words: InternalWord[]): Array<[number, number]> {
  const pairs: Array<[number, number]> = [];
  for (let i = 0; i < words.length; i++) {
    for (let j = i + 1; j < Math.min(i + 4, words.length); j++) {
      const pI = getWordPron(words[i]);
      const pJ = getWordPron(words[j]);
      if (pI && pJ) {
        const sI = getInitialSound(pI);
        const sJ = getInitialSound(pJ);
        if (sI && sJ && sI === sJ) {
          pairs.push([i, j]);
        }
      }
    }
  }
  return pairs;
}

function detectAssonance(words: InternalWord[]): Array<[number, number]> {
  const pairs: Array<[number, number]> = [];
  for (let i = 0; i < words.length; i++) {
    for (let j = i + 1; j < Math.min(i + 5, words.length); j++) {
      const pI = getWordPron(words[i]);
      const pJ = getWordPron(words[j]);
      if (pI && pJ) {
        const vowelsI = new Set(pI.filter(p => p.isVowel).map(p => p.symbol));
        const vowelsJ = new Set(pJ.filter(p => p.isVowel).map(p => p.symbol));
        // Check intersection
        for (const v of vowelsI) {
          if (vowelsJ.has(v)) {
            pairs.push([i, j]);
            break;
          }
        }
      }
    }
  }
  return pairs;
}

function detectConsonance(words: InternalWord[]): Array<[number, number]> {
  const pairs: Array<[number, number]> = [];
  for (let i = 0; i < words.length; i++) {
    for (let j = i + 1; j < Math.min(i + 5, words.length); j++) {
      const pI = getWordPron(words[i]);
      const pJ = getWordPron(words[j]);
      if (pI && pJ) {
        const cI = getEndingConsonants(pI);
        const cJ = getEndingConsonants(pJ);
        if (cI.length > 0 && cJ.length > 0 && cI.join(' ') === cJ.join(' ')) {
          pairs.push([i, j]);
        }
      }
    }
  }
  return pairs;
}

// ============================================================================
// Rhyme analysis
// ============================================================================

function normalizeRhymeSound(s: string): string {
  return s.replace(/[012]/g, '');
}

function vowelsSimilarCheck(v1: string, v2: string): boolean {
  if (v1 === v2) return true;
  const similarPairs = [
    ['AH', 'AE'], ['AH', 'AA'], ['AH', 'EY'], ['IH', 'IY'], ['UH', 'UW'],
  ];
  for (const [a, b] of similarPairs) {
    if ((v1 === a && v2 === b) || (v1 === b && v2 === a)) return true;
  }
  return false;
}

function consonantsSimilarCheck(cons1: string[], cons2: string[]): boolean {
  if (cons1.join(' ') === cons2.join(' ')) return true;
  if (cons1.length !== cons2.length) return false;

  const similarPairs = [
    ['T', 'D'], ['P', 'B'], ['K', 'G'], ['S', 'Z'], ['F', 'V'],
    ['TH', 'DH'], ['SH', 'ZH'], ['CH', 'JH'], ['M', 'N'], ['M', 'NG'], ['N', 'NG'],
  ];

  for (let i = 0; i < cons1.length; i++) {
    if (cons1[i] === cons2[i]) continue;
    let found = false;
    for (const [a, b] of similarPairs) {
      if ((cons1[i] === a && cons2[i] === b) || (cons1[i] === b && cons2[i] === a)) {
        found = true;
        break;
      }
    }
    if (!found) return false;
  }
  return true;
}

function checkRhyme(sound1: string, sound2: string): RhymeType {
  if (!sound1 || !sound2) return 'none';
  if (sound1 === sound2) return 'perfect';

  const norm1 = normalizeRhymeSound(sound1);
  const norm2 = normalizeRhymeSound(sound2);
  if (norm1 === norm2) return 'perfect';

  const parts1 = norm1.split(/\s+/);
  const parts2 = norm2.split(/\s+/);

  if (parts1.length >= 1 && parts2.length >= 1) {
    const vowel1 = parts1[0];
    const vowel2 = parts2[0];
    const sameVowel = vowel1 === vowel2;
    const consonants1 = parts1.slice(1);
    const consonants2 = parts2.slice(1);
    const sameFinalCons = consonants1.join(' ') === consonants2.join(' ');

    if (sameVowel && sameFinalCons) return 'perfect';
    if (sameVowel && consonants1.length === 0 && consonants2.length === 0) return 'perfect';

    // Handle reduced vowels with matching consonants
    if (sameFinalCons && consonants1.length > 0) {
      if (vowelsSimilarCheck(vowel1, vowel2)) return 'perfect';
    }

    if (sameVowel && !sameFinalCons) return 'slant';
    if (!sameVowel && sameFinalCons && consonants1.length > 0) return 'slant';
    if (vowelsSimilarCheck(vowel1, vowel2) && consonantsSimilarCheck(consonants1, consonants2)) return 'slant';
  }

  return 'none';
}

interface RhymeEntry {
  sound: string;
  spelling: string;
  letter: string;
}

function analyzeRhymes(lines: InternalLineData[]): { scheme: string; rhymeTypes: Map<string, RhymeType> } {
  if (!lines.length) return { scheme: '', rhymeTypes: new Map() };

  const scheme: string[] = [];
  const rhymeEntries: RhymeEntry[] = [];
  const rhymeTypes = new Map<string, RhymeType>();
  let currentLetter = 'a';

  for (const line of lines) {
    const rhymeSound = line.rhymeSound;
    const spellingEnding = line.spellingEnding;

    if (!rhymeSound && !spellingEnding) {
      scheme.push('x');
      continue;
    }

    let bestMatchLetter: string | null = null;
    let bestMatchType: RhymeType = 'none';

    for (const entry of rhymeEntries) {
      let rtype = checkRhyme(rhymeSound, entry.sound);

      // Check eye rhyme
      if (rtype === 'none' && spellingEnding && entry.spelling) {
        const minLen = Math.min(spellingEnding.length, entry.spelling.length);
        if (minLen >= 2) {
          if (spellingEnding === entry.spelling && spellingEnding.length >= 2) {
            rtype = 'eye';
          } else if (
            spellingEnding.length >= 3 && entry.spelling.length >= 3 &&
            spellingEnding.slice(-3) === entry.spelling.slice(-3)
          ) {
            rtype = 'eye';
          } else if (
            spellingEnding.length >= 2 && entry.spelling.length >= 2 &&
            spellingEnding.slice(-2) === entry.spelling.slice(-2) &&
            !['ed', 'es', 'er', 'ly', 'ng'].includes(spellingEnding.slice(-2))
          ) {
            rtype = 'eye';
          }
        }
      }

      if (rtype !== 'none') {
        // Rank: perfect < slant < eye < identical < none (lower = better)
        const rank: Record<RhymeType, number> = { perfect: 1, slant: 2, eye: 3, identical: 4, none: 5 };
        if (bestMatchLetter === null || rank[rtype] < rank[bestMatchType]) {
          bestMatchLetter = entry.letter;
          bestMatchType = rtype;
        }
      }
    }

    // Use perfect and slant rhymes for scheme detection
    if (bestMatchLetter !== null && (bestMatchType === 'perfect' || bestMatchType === 'slant')) {
      scheme.push(bestMatchLetter);
      const existing = rhymeTypes.get(bestMatchLetter);
      const rank: Record<RhymeType, number> = { perfect: 1, slant: 2, eye: 3, identical: 4, none: 5 };
      if (!existing || rank[bestMatchType] < rank[existing]) {
        rhymeTypes.set(bestMatchLetter, bestMatchType);
      }
    } else {
      rhymeEntries.push({ sound: rhymeSound, spelling: spellingEnding, letter: currentLetter });
      scheme.push(currentLetter);
      currentLetter = String.fromCharCode(currentLetter.charCodeAt(0) + 1);
      if (currentLetter > 'z') currentLetter = 'A';
    }
  }

  return { scheme: scheme.join(''), rhymeTypes };
}

// ============================================================================
// Form identification
// ============================================================================

function identifyForm(
  lines: InternalLineData[],
  rhymeScheme: string
): FormMatch {
  const n = lines.length;
  if (n === 0) return { name: 'Unknown', confidence: 0, description: '' };

  const syllables = lines.map(l => l.syllableCount);
  const meters = lines.map(l => l.meterType);
  const endWords = lines.map(l => l.endWord);
  const texts = lines.map(l => l.text.trim());

  // Helper
  function similarLines(lst: string[]): boolean {
    if (lst.length < 2) return false;
    const base = lst[0].toLowerCase().replace(/[.,!?;:]+$/, '');
    return lst.slice(1).every(l => l.toLowerCase().replace(/[.,!?;:]+$/, '') === base);
  }

  // ---- VILLANELLE (19 lines) ----
  if (n === 19) {
    const a1Lines = [0, 5, 11, 17];
    const a2Lines = [2, 8, 14, 18];
    const a1Texts = a1Lines.filter(i => i < texts.length).map(i => texts[i]);
    const a2Texts = a2Lines.filter(i => i < texts.length).map(i => texts[i]);
    if (similarLines(a1Texts) && similarLines(a2Texts)) {
      return { name: 'Villanelle', confidence: 0.95, description: '19 lines, 5 tercets + quatrain with refrains' };
    }
    return { name: 'Villanelle (19 lines, check refrains)', confidence: 0.7, description: '' };
  }

  // ---- SESTINA (39 lines) ----
  if (n === 39) {
    if (new Set(endWords.slice(0, 6)).size === 6) {
      const firstSix = endWords.slice(0, 6);
      const expectedRotations = [
        [5, 0, 4, 1, 3, 2],
        [2, 5, 3, 0, 1, 4],
        [4, 2, 1, 5, 0, 3],
        [3, 4, 0, 2, 5, 1],
        [1, 3, 5, 4, 2, 0],
      ];
      let matchesPattern = true;
      for (let sIdx = 0; sIdx < expectedRotations.length; sIdx++) {
        const stanzaStart = (sIdx + 1) * 6;
        if (stanzaStart + 6 > n) break;
        const expected = expectedRotations[sIdx].map(i => firstSix[i]);
        const actual = endWords.slice(stanzaStart, stanzaStart + 6);
        if (expected.join(' ') !== actual.join(' ')) {
          matchesPattern = false;
          break;
        }
      }
      if (matchesPattern) {
        return { name: 'Sestina', confidence: 0.95, description: '39 lines, 6 stanzas with rotating end-words + envoi' };
      }
    }
    return { name: 'Sestina (39 lines)', confidence: 0.6, description: '' };
  }

  // ---- PANTOUM ----
  if (n >= 8 && n % 4 === 0) {
    let isPantoum = true;
    for (let i = 0; i < n - 4; i += 4) {
      if (i + 4 < n && texts[i + 1].trim() !== texts[i + 4].trim()) {
        isPantoum = false;
        break;
      }
      if (i + 6 < n && texts[i + 3].trim() !== texts[i + 6].trim()) {
        isPantoum = false;
        break;
      }
    }
    if (isPantoum && n >= 8) {
      if (texts[n - 3].trim() === texts[2].trim() && texts[n - 1].trim() === texts[0].trim()) {
        return { name: 'Pantoum', confidence: 0.95, description: 'Repeating lines in interlocking quatrains' };
      }
      return { name: 'Pantoum (incomplete circle)', confidence: 0.75, description: '' };
    }
  }

  // ---- GHAZAL ----
  if (n >= 10 && n % 2 === 0) {
    if (endWords[0] === endWords[1]) {
      const refrain = endWords[0];
      const isGhazal = endWords.filter((_, i) => i % 2 === 1).every(w => w === refrain);
      if (isGhazal) {
        return { name: 'Ghazal', confidence: 0.90, description: 'Couplets with repeating refrain word' };
      }
    }
  }

  // ---- RONDEAU / RONDEL ----
  if (n === 13) return { name: 'Rondeau (13 lines)', confidence: 0.7, description: '' };
  if (n === 15) return { name: 'Rondel (15 lines)', confidence: 0.7, description: '' };

  // ---- TRIOLET (8 lines) ----
  if (n === 8) {
    if (texts[0] === texts[3] && texts[3] === texts[6] && texts[1] === texts[7]) {
      return { name: 'Triolet', confidence: 0.95, description: '8 lines with repeating lines 1, 4, 7 and 2, 8' };
    }
    if (rhymeScheme === 'abaaabab') {
      return { name: 'Triolet (variant)', confidence: 0.8, description: '' };
    }
  }

  // ---- SONNETS (14 lines) ----
  if (n === 14) {
    if (rhymeScheme === 'ababcdcdefefgg') {
      return { name: 'Shakespearean sonnet', confidence: 0.95, description: '14 lines, 3 quatrains + couplet (abab cdcd efef gg)' };
    }
    if (rhymeScheme === 'ababbcbccdcdee') {
      return { name: 'Spenserian sonnet', confidence: 0.95, description: '14 lines with interlocking rhyme' };
    }
    if (rhymeScheme.startsWith('abbaabba')) {
      const sestet = rhymeScheme.slice(8);
      if (['cdecde', 'cdcdcd', 'cddcdc', 'cddece'].includes(sestet)) {
        return { name: 'Petrarchan sonnet', confidence: 0.95, description: '14 lines, octave (abbaabba) + sestet' };
      }
      return { name: 'Petrarchan sonnet (variant)', confidence: 0.85, description: '' };
    }

    const pentameterCount = lines.filter(l =>
      l.meterType === 'iambic' && l.footCount >= 4 && l.footCount <= 6
    ).length;
    if (pentameterCount >= 10) {
      return { name: 'Sonnet (14 lines, iambic pentameter)', confidence: 0.7, description: '' };
    }
    return { name: 'Sonnet (14 lines)', confidence: 0.6, description: '' };
  }

  // ---- HAIKU (3 lines) ----
  if (n === 3) {
    if (syllables[0] === 5 && syllables[1] === 7 && syllables[2] === 5) {
      return { name: 'Haiku', confidence: 0.95, description: '3 lines, 5-7-5 syllable pattern' };
    }
    if (
      Math.abs(syllables[0] - 5) <= 1 &&
      Math.abs(syllables[1] - 7) <= 1 &&
      Math.abs(syllables[2] - 5) <= 1
    ) {
      return { name: 'Haiku (approximate)', confidence: 0.8, description: '' };
    }
    if (['aaa', 'aba', 'aab'].includes(rhymeScheme)) {
      return { name: 'Tercet', confidence: 0.7, description: '' };
    }
  }

  // ---- LIMERICK (5 lines) ----
  if (n === 5) {
    if (rhymeScheme === 'aabba') {
      return { name: 'Limerick', confidence: 0.9, description: '5 lines, aabba rhyme scheme' };
    }
    if (rhymeScheme === 'ababb') {
      return { name: 'Cinquain', confidence: 0.7, description: '' };
    }
  }

  // ---- TANKA ----
  if (n === 5 && syllables.join(',') === '5,7,5,7,7') {
    return { name: 'Tanka', confidence: 0.95, description: '5 lines, 5-7-5-7-7 syllable pattern' };
  }

  // ---- SPENSERIAN STANZA (9 lines) ----
  if (n === 9 && rhymeScheme === 'ababbcbcc') {
    return { name: 'Spenserian stanza', confidence: 0.95, description: '9 lines, interlocking rhyme' };
  }

  // ---- OTTAVA RIMA (8 lines) ----
  if (n === 8 && rhymeScheme === 'abababcc') {
    return { name: 'Ottava rima', confidence: 0.95, description: '8 lines, abababcc rhyme scheme' };
  }

  // ---- RHYME ROYAL (7 lines) ----
  if (n === 7 && rhymeScheme === 'ababbcc') {
    return { name: 'Rhyme royal', confidence: 0.95, description: '7 lines, ababbcc rhyme scheme' };
  }

  // ---- QUATRAINS (4 lines) ----
  if (n === 4) {
    if (rhymeScheme === 'abab') return { name: 'Quatrain (alternate rhyme)', confidence: 0.85, description: '' };
    if (rhymeScheme === 'abba') return { name: 'Quatrain (enclosed rhyme)', confidence: 0.85, description: '' };
    if (rhymeScheme === 'aabb') return { name: 'Quatrain (couplet rhyme)', confidence: 0.85, description: '' };
    if (rhymeScheme === 'abcb') return { name: 'Quatrain (simple)', confidence: 0.8, description: '' };

    // Ballad stanza variants
    if (meters.filter(m => m === 'iambic').length >= 3) {
      const feetCounts = lines.map(l => l.footCount);
      if (feetCounts.join(',') === '4,3,4,3') return { name: 'Ballad stanza', confidence: 0.9, description: '' };
      if (feetCounts.join(',') === '4,4,4,4') return { name: 'Long meter', confidence: 0.85, description: '' };
      if (feetCounts.join(',') === '3,3,4,3') return { name: 'Short meter', confidence: 0.85, description: '' };
      if (feetCounts.join(',') === '3,3,3,3') return { name: 'Common meter', confidence: 0.85, description: '' };
    }
  }

  // ---- TERZA RIMA ----
  if (n >= 6 && n % 3 === 0) {
    let isTerza = true;
    for (let i = 0; i < n - 3; i += 3) {
      if (i + 4 < rhymeScheme.length) {
        if (rhymeScheme[i + 1] !== rhymeScheme[i + 3]) {
          isTerza = false;
          break;
        }
      }
    }
    if (isTerza && new Set(rhymeScheme).size > 2) {
      return { name: 'Terza rima', confidence: 0.85, description: 'Interlocking tercets (aba bcb cdc...)' };
    }
  }

  // ---- COUPLETS ----
  if (n >= 2 && n % 2 === 0) {
    let isCouplets = true;
    for (let i = 0; i < n - 1; i += 2) {
      if (i + 1 < rhymeScheme.length && rhymeScheme[i] !== rhymeScheme[i + 1]) {
        isCouplets = false;
        break;
      }
    }
    if (isCouplets) {
      if (meters.every(m => m === 'iambic')) {
        return { name: 'Heroic couplets', confidence: 0.85, description: 'Rhyming couplets in iambic meter' };
      }
      return { name: 'Couplets', confidence: 0.8, description: 'Rhyming couplets' };
    }
  }

  // ---- BLANK VERSE ----
  if (new Set(rhymeScheme).size === rhymeScheme.length) {
    if (meters.every(m => m === 'iambic')) {
      const avgFeet = lines.reduce((s, l) => s + l.footCount, 0) / n;
      if (avgFeet >= 4.5 && avgFeet <= 5.5) {
        return { name: 'Blank verse (unrhymed iambic pentameter)', confidence: 0.85, description: '' };
      }
    }
  }

  // ---- FREE VERSE ----
  const uniqueRhymes = new Set(rhymeScheme.replace(/x/g, '')).size;
  if (uniqueRhymes > n * 0.7) {
    return { name: 'Free verse', confidence: 0.5, description: 'No regular meter or rhyme scheme' };
  }

  return { name: 'Unknown', confidence: 0, description: '' };
}

// ============================================================================
// Foot length naming
// ============================================================================

function getFootLengthName(n: number): FootLength {
  const names: Record<number, FootLength> = {
    1: 'monometer', 2: 'dimeter', 3: 'trimeter', 4: 'tetrameter',
    5: 'pentameter', 6: 'hexameter', 7: 'heptameter', 8: 'octameter',
  };
  return names[n] ?? 'tetrameter';
}

// ============================================================================
// Internal line data structure (pre-conversion to LineAnalysis)
// ============================================================================

interface InternalLineData {
  lineNumber: number;
  text: string;
  words: InternalWord[];
  syllableCount: number;
  stressPattern: number[];
  feet: Foot[];
  meterType: MeterType;
  footCount: number;
  rhymeSound: string;
  spellingEnding: string;
  endWord: string;
  hasCaesura: boolean;
  isEnjambed: boolean;
  lineEnding: LineEnding;
  alliterations: Array<[number, number]>;
  assonances: Array<[number, number]>;
  consonances: Array<[number, number]>;
}

function analyzeLineInternal(
  text: string,
  lineNumber: number,
  dict: Map<string, string[][]>,
  targetSyllables: number
): InternalLineData {
  // Tokenize
  const wordTexts = text.match(/[\w']+/g) || [];
  let words = wordTexts.map(w => analyzeWord(w, dict));

  // Optimize pronunciation choices if we have a target
  if (targetSyllables > 0) {
    words = optimizeSyllables(words, targetSyllables);
  }

  // Build stress pattern with contextual adjustments
  const stressPattern: number[] = [];
  for (const word of words) {
    let stress = getWordStress(word);
    if (UNSTRESSED_FUNCTION_WORDS.has(word.clean) && stress.length === 1) {
      stress = [0];
    }
    stressPattern.push(...stress);
  }

  // Detect meter
  const { feet, meter: meterType } = analyzeMeter(stressPattern);

  // Caesura
  const hasCaesura = detectCaesura(text);

  // Line ending type
  const lineEnding = detectEndingType(stressPattern);

  // Rhyme sound
  let rhymeSound = '';
  let spellingEnding = '';
  let endWord = '';
  if (words.length > 0) {
    const lastWord = words[words.length - 1];
    const pron = getWordPron(lastWord);
    if (pron) {
      rhymeSound = getRhymePhonemes(pron).join(' ');
    }
    spellingEnding = getSpellingEnding(lastWord.clean);
    endWord = lastWord.clean;
  }

  // Sound devices
  const alliterations = detectAlliteration(words);
  const assonances = detectAssonance(words);
  const consonances = detectConsonance(words);

  return {
    lineNumber,
    text,
    words,
    syllableCount: words.reduce((s, w) => s + getWordSyllables(w), 0),
    stressPattern,
    feet,
    meterType,
    footCount: feet.length,
    rhymeSound,
    spellingEnding,
    endWord,
    hasCaesura,
    isEnjambed: false,
    lineEnding,
    alliterations,
    assonances,
    consonances,
  };
}

// ============================================================================
// Convert internal structures to output types
// ============================================================================

function internalWordToWordAnalysis(w: InternalWord): WordAnalysis {
  const pron = getWordPron(w);
  const phonemes = pron || [];
  const stressPattern = getStressPattern(phonemes);
  const rhymePhonemes = pron ? getRhymePhonemes(pron).map(s => s.replace(/[012]$/, '')) : [];

  // Find last stressed vowel index
  let lastStressedVowelIndex = -1;
  for (let i = phonemes.length - 1; i >= 0; i--) {
    if (phonemes[i].isVowel && (phonemes[i].stress === 1 || phonemes[i].stress === 2)) {
      lastStressedVowelIndex = i;
      break;
    }
  }

  return {
    text: w.text,
    pronunciations: w.pronunciations.map(pPhonemes => ({
      phonemes: pPhonemes,
      stressPattern: getStressPattern(pPhonemes),
    })),
    syllableCount: getWordSyllables(w),
    stressPattern,
    rhymePhonemes,
    lastStressedVowelIndex,
  };
}

function internalLineToLineAnalysis(
  line: InternalLineData,
  rhymeLabel: string,
  rhymeType: RhymeType | undefined,
): LineAnalysis {
  // Build scansion string
  const scansion = line.stressPattern.map(s => (s >= 1 ? '/' : 'u')).join('');

  return {
    lineNumber: line.lineNumber,
    text: line.text,
    words: line.words.map(internalWordToWordAnalysis),
    syllableCount: line.syllableCount,
    stressPattern: line.stressPattern,
    feet: line.feet,
    meterType: line.meterType,
    rhymeLabel,
    rhymeType,
    lineEnding: line.lineEnding,
    hasCaesura: line.hasCaesura,
    isEnjambed: line.isEnjambed,
    scansion,
  };
}

// ============================================================================
// Stanza splitting
// ============================================================================

function splitIntoStanzas(text: string): string[][] {
  const stanzas: string[][] = [];
  let current: string[] = [];

  for (const line of text.split('\n')) {
    const stripped = line.trimEnd();
    if (!stripped) {
      if (current.length > 0) {
        stanzas.push(current);
        current = [];
      }
    } else {
      current.push(stripped);
    }
  }
  if (current.length > 0) {
    stanzas.push(current);
  }
  return stanzas;
}

// ============================================================================
// Main analysis entry point
// ============================================================================

/**
 * Analyze a poem's prosody. Async to avoid blocking the UI thread.
 */
export async function analyzePoemAsync(
  text: string,
  dict: Map<string, string[][]>,
  title?: string
): Promise<PoemAnalysis> {
  // Split into stanzas
  const stanzaTexts = splitIntoStanzas(text);

  // First pass: analyze without syllable targets
  let allLines: InternalLineData[] = [];
  let lineNumber = 1;
  for (const stanzaText of stanzaTexts) {
    for (const lineText of stanzaText) {
      allLines.push(analyzeLineInternal(lineText, lineNumber, dict, 0));
      lineNumber++;
    }
  }

  // Yield to UI
  await yieldToMain();

  // Detect probable meter and target syllables
  const meterCounts = new Map<MeterType, number>();
  for (const line of allLines) {
    meterCounts.set(line.meterType, (meterCounts.get(line.meterType) ?? 0) + 1);
  }
  let dominantMeter: MeterType = 'unknown';
  let maxCount = 0;
  for (const [m, c] of meterCounts) {
    if (c > maxCount) { maxCount = c; dominantMeter = m; }
  }

  const avgFeet = allLines.reduce((s, l) => s + l.footCount, 0) / (allLines.length || 1);

  // Determine target syllables
  let targetSyllables = 0;
  if (dominantMeter === 'iambic') {
    const roundedFeet = Math.round(avgFeet);
    if (roundedFeet >= 4 && roundedFeet <= 6) {
      targetSyllables = roundedFeet * 2;
    }
  }

  // Second pass with targets if applicable
  if (targetSyllables > 0) {
    allLines = [];
    lineNumber = 1;
    for (const stanzaText of stanzaTexts) {
      for (const lineText of stanzaText) {
        allLines.push(analyzeLineInternal(lineText, lineNumber, dict, targetSyllables));
        lineNumber++;
      }
    }
    await yieldToMain();
  }

  // Detect enjambment
  detectEnjambment(allLines);

  // Analyze rhymes for entire poem
  const { scheme: rhymeScheme, rhymeTypes } = analyzeRhymes(allLines);

  // Identify form
  const form = identifyForm(allLines, rhymeScheme);

  await yieldToMain();

  // Build stanzas
  const stanzas: StanzaAnalysis[] = [];
  let lineIdx = 0;
  for (const stanzaText of stanzaTexts) {
    const stanzaLines = allLines.slice(lineIdx, lineIdx + stanzaText.length);
    lineIdx += stanzaText.length;
    if (stanzaLines.length > 0) {
      const { scheme: stanzaRhyme } = analyzeRhymes(stanzaLines);
      const convertedLines = stanzaLines.map((sl) => {
        const globalIdx = sl.lineNumber - 1;
        const rl = globalIdx < rhymeScheme.length ? rhymeScheme[globalIdx] : 'x';
        return internalLineToLineAnalysis(sl, rl, rhymeTypes.get(rl));
      });
      stanzas.push({ lines: convertedLines, rhymeScheme: stanzaRhyme });
    }
  }

  // Convert all lines to output format
  const outputLines = allLines.map(l => {
    const idx = l.lineNumber - 1;
    const rl = idx < rhymeScheme.length ? rhymeScheme[idx] : 'x';
    return internalLineToLineAnalysis(l, rl, rhymeTypes.get(rl));
  });

  // Recompute dominant meter on final lines
  const finalMeterCounts = new Map<MeterType, number>();
  for (const line of allLines) {
    finalMeterCounts.set(line.meterType, (finalMeterCounts.get(line.meterType) ?? 0) + 1);
  }
  dominantMeter = 'unknown';
  maxCount = 0;
  for (const [m, c] of finalMeterCounts) {
    if (c > maxCount) { maxCount = c; dominantMeter = m; }
  }

  const totalLines = allLines.length;
  const totalSyllables = allLines.reduce((s, l) => s + l.syllableCount, 0);
  const totalWords = allLines.reduce((s, l) => s + l.words.length, 0);
  const meterConsistency = totalLines > 0 ? (maxCount / totalLines) * 100 : 0;
  const finalAvgFeet = totalLines > 0 ? allLines.reduce((s, l) => s + l.footCount, 0) / totalLines : 0;
  const footLength = getFootLengthName(Math.round(finalAvgFeet));
  const meterLabel = `${dominantMeter} ${footLength}`;

  // Aggregate sound devices
  const soundDevices: SoundDevice[] = [];
  for (const line of allLines) {
    for (const [i, j] of line.alliterations) {
      if (i < line.words.length && j < line.words.length) {
        const pron = getWordPron(line.words[i]);
        soundDevices.push({
          type: 'alliteration',
          lineNumbers: [line.lineNumber],
          sounds: [pron ? getInitialSound(pron) || '' : ''],
          description: `${line.words[i].text} / ${line.words[j].text}`,
        });
      }
    }
  }

  return {
    title,
    lines: outputLines,
    stanzas,
    dominantMeter,
    footLength,
    meterLabel,
    meterConsistency,
    rhymeScheme,
    form,
    lineCount: totalLines,
    syllableCount: totalSyllables,
    wordCount: totalWords,
    stanzaCount: stanzas.length,
    soundDevices,
  };
}

/**
 * Yield control back to the main thread briefly to prevent UI blocking.
 */
function yieldToMain(): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, 0));
}
