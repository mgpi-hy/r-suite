// Speech order per format, and where the case sits in it.

import type { SpeechEntry } from './types'

export type Side = 'aff' | 'neg'

export const SEQUENCES: Record<string, [string, Side][]> = {
  ld: [['AC', 'aff'], ['NC', 'neg'], ['1AR', 'aff'], ['NR', 'neg'], ['2AR', 'aff']],
  policy: [['1AC', 'aff'], ['1NC', 'neg'], ['2AC', 'aff'], ['2NC', 'neg'], ['1NR', 'neg'], ['1AR', 'aff'], ['2NR', 'neg'], ['2AR', 'aff']],
  pf: [['Pro case', 'aff'], ['Con case', 'neg'], ['Pro rebuttal', 'aff'], ['Con rebuttal', 'neg'], ['Pro summary', 'aff'], ['Con summary', 'neg'], ['Pro final focus', 'aff'], ['Con final focus', 'neg']],
  moot: [['Petitioner', 'aff'], ['Respondent', 'neg'], ['Rebuttal', 'aff']],
  legal_brief: [['Opening brief', 'aff'], ['Response brief', 'neg'], ['Reply brief', 'aff']],
  mock_trial: [['Opening (P)', 'aff'], ['Opening (D)', 'neg'], ['Case in chief (P)', 'aff'], ['Case in chief (D)', 'neg'], ['Closing (P)', 'aff'], ['Closing (D)', 'neg'], ['Rebuttal (P)', 'aff']],
  generic: [['Opening', 'aff'], ['Response', 'neg'], ['Reply', 'aff']],
}

export function sequenceFor(domain: string) {
  return SEQUENCES[domain] ?? SEQUENCES.generic
}

/** The case is its side's first constructive. */
export function caseSpeechName(domain: string, caseSide: string): string {
  return sequenceFor(domain).find(([, side]) => side === caseSide)?.[0] ?? 'Case'
}

/** The next speech in the format's order that hasn't been given yet. */
export function nextSpeech(domain: string, caseSide: string, speeches: SpeechEntry[]): [string, Side] | null {
  const caseName = caseSpeechName(domain, caseSide)
  return sequenceFor(domain).find(([name]) => name !== caseName && !speeches.some(s => s.speech === name)) ?? null
}

/**
 * Where the case's column goes among the speeches: after every speech that
 * comes before the case's own speech in the format (an AC before a neg case).
 */
export function caseColumnIndex(domain: string, caseSide: string, speeches: SpeechEntry[]): number {
  const seq = sequenceFor(domain).map(([n]) => n)
  const casePos = seq.indexOf(caseSpeechName(domain, caseSide))
  let i = 0
  while (i < speeches.length) {
    const pos = seq.indexOf(speeches[i].speech)
    if (pos === -1 || pos > casePos) break
    i++
  }
  return i
}
