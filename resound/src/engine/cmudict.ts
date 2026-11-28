// CMU Pronouncing Dictionary loader
// Fetches and parses cmudict.txt into a lookup map

/**
 * Load the CMU Pronouncing Dictionary from a URL.
 * Returns a map of lowercase words to arrays of pronunciations,
 * where each pronunciation is an array of ARPAbet symbols (with stress digits on vowels).
 */
export async function loadCMUDict(url: string): Promise<Map<string, string[][]>> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to fetch CMU dictionary: ${response.status} ${response.statusText}`);
  }
  const text = await response.text();
  const dict = parseCMUDict(text);
  if (dict.size === 0) throw new Error('The dictionary file contains no valid pronunciations. Check the file and retry.');
  return dict;
}

/**
 * Parse raw CMU dictionary text into the lookup map.
 */
export function parseCMUDict(text: string): Map<string, string[][]> {
  const dict = new Map<string, string[][]>();

  for (const rawLine of text.split('\n')) {
    const line = rawLine.trim();

    // Skip empty lines, comments
    if (!line || line.startsWith(';;;') || line.startsWith('#')) continue;

    // Strip inline comments
    const commentIdx = line.indexOf('#');
    const cleanLine = commentIdx >= 0 ? line.slice(0, commentIdx).trim() : line;

    const parts = cleanLine.split(/\s+/);
    if (parts.length < 2) continue;

    let word = parts[0].toLowerCase();

    // Handle variant pronunciations: WORD(1), WORD(2) -> base word
    const parenIdx = word.indexOf('(');
    if (parenIdx >= 0) {
      word = word.slice(0, parenIdx);
    }

    const phonemes = parts.slice(1);
    if (!phonemes.every(p => /^(?:AA|AE|AH|AO|AW|AY|EH|ER|EY|IH|IY|OW|OY|UH|UW)[012]$|^(?:B|CH|D|DH|F|G|HH|JH|K|L|M|N|NG|P|R|S|SH|T|TH|V|W|Y|Z|ZH)$/.test(p))) continue;

    const existing = dict.get(word);
    if (existing) {
      existing.push(phonemes);
    } else {
      dict.set(word, [phonemes]);
    }
  }

  return dict;
}

/**
 * Look up pronunciations for a word in the CMU dictionary.
 * Handles possessives, poetic contractions, and basic normalization.
 */
export function lookupWord(
  dict: Map<string, string[][]>,
  word: string,
  poeticContractions: Record<string, string>
): string[][] {
  const clean = word.toLowerCase().replace(/^[.,!?;:'"()\-\[\]{}\u201c\u201d\u2018\u2019]+/, '')
                                   .replace(/[.,!?;:'"()\-\[\]{}\u201c\u201d\u2018\u2019]+$/, '');

  // Direct lookup
  const direct = dict.get(clean);
  if (direct) return direct;

  // Try without apostrophe-s
  if (clean.endsWith("'s")) {
    const base = clean.slice(0, -2);
    const baseProns = dict.get(base);
    if (baseProns) {
      return baseProns.map(pron => [...pron, 'S']);
    }
  }

  // Try poetic contractions
  if (clean.includes("'")) {
    const expanded = poeticContractions[clean];
    if (expanded) {
      const expWords = expanded.split(/\s+/);
      const combinedPhonemes: string[] = [];
      let allFound = true;
      for (const ew of expWords) {
        const ewProns = dict.get(ew);
        if (ewProns && ewProns.length > 0) {
          combinedPhonemes.push(...ewProns[0]);
        } else {
          allFound = false;
          break;
        }
      }
      if (allFound && combinedPhonemes.length > 0) {
        return [combinedPhonemes];
      }
    }
  }

  return [];
}
