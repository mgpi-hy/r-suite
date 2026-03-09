// Format analysis results for display
// Ported from prosody.py PlainTextFormatter

import type {
  LineAnalysis,
  PoemAnalysis,
  AnalysisOptions,
} from './types';

/**
 * Format a single line's scansion marks, word-aligned.
 */
export function formatScansion(line: LineAnalysis, options: AnalysisOptions): string {
  const stressChar = options.useUnicode ? '\u02ca' : '/';   // ˊ or /
  const unstressChar = options.useUnicode ? '\u02d8' : 'u';  // ˘ or u

  // Build word-aligned pairs: scansion above, text below
  const wordPairs: { scan: string; text: string; width: number }[] = [];

  for (const word of line.words) {
    const wordScan = word.stressPattern
      .map(s => (s >= 1 ? stressChar : unstressChar))
      .join('');
    const wordText = word.text;
    const width = Math.max(wordScan.length, wordText.length);
    wordPairs.push({
      scan: wordScan.padEnd(width),
      text: wordText.padEnd(width),
      width,
    });
  }

  const scansionLine = wordPairs.map(p => p.scan).join(' ');
  const textLine = wordPairs.map(p => p.text).join(' ');

  // Annotations
  const ann: string[] = [];
  if (line.isEnjambed) ann.push('->');
  if (line.hasCaesura) ann.push('||');

  // Check for alliteration (any word pair with same initial sound)
  const hasAllit = line.words.some((w, i) =>
    line.words.some((w2, j) => {
      if (j <= i || j > i + 3) return false;
      const p1 = w.pronunciations[0]?.phonemes;
      const p2 = w2.pronunciations[0]?.phonemes;
      if (!p1?.length || !p2?.length) return false;
      // Get initial consonants
      const init1: string[] = [];
      for (const p of p1) { if (p.isVowel) break; init1.push(p.symbol); }
      const init2: string[] = [];
      for (const p of p2) { if (p.isVowel) break; init2.push(p.symbol); }
      return init1.length > 0 && init1.join(' ') === init2.join(' ');
    })
  );
  if (hasAllit) ann.push('*');

  const annStr = ann.length > 0 ? ` ${ann.join('')}` : '';
  const sylTag = `[${line.syllableCount}]`;
  const margin = `${String(line.lineNumber).padStart(2)}${line.rhymeLabel}`;

  return `  ${margin} ${scansionLine} ${sylTag}${annStr}\n      ${textLine}`;
}

/**
 * Format the full analysis summary block.
 */
export function formatAnalysisSummary(analysis: PoemAnalysis): string {
  const W = 72;
  const out: string[] = [];

  // Title box
  const title = analysis.title ? analysis.title.toUpperCase() : 'PROSODIC ANALYSIS';
  out.push('');
  out.push(centerBox(title, W));
  out.push('');

  // Form
  if (analysis.form && analysis.form.name !== 'Unknown') {
    const conf = `(${Math.round(analysis.form.confidence * 100)}%)`;
    out.push(`  Form:    ${analysis.form.name} ${conf}`);
  }

  // Meter
  out.push(`  Meter:   ${analysis.meterLabel} (${Math.round(analysis.meterConsistency)}%)`);

  // Rhyme
  out.push(`  Rhyme:   ${analysis.rhymeScheme}`);

  // Counts
  out.push(`  Lines:   ${analysis.lineCount}  |  Syllables: ${analysis.syllableCount}  |  Words: ${analysis.wordCount}`);

  // Stanza info
  if (analysis.stanzaCount > 1) {
    const sizes = analysis.stanzas.map(s => s.lines.length);
    if (new Set(sizes).size === 1) {
      out.push(`  Stanzas: ${analysis.stanzaCount} x ${sizes[0]} lines`);
    } else {
      out.push(`  Stanzas: ${analysis.stanzaCount} (${sizes.join(', ')} lines)`);
    }
  }

  // Line endings and enjambment
  const masculineCount = analysis.lines.filter(l => l.lineEnding === 'masculine').length;
  const feminineCount = analysis.lines.filter(l => l.lineEnding === 'feminine').length;
  const enjambedCount = analysis.lines.filter(l => l.isEnjambed).length;

  const metaParts: string[] = [];
  if (masculineCount || feminineCount) {
    metaParts.push(`${masculineCount}m/${feminineCount}f endings`);
  }
  if (enjambedCount) {
    metaParts.push(`${enjambedCount} enjambed`);
  }
  if (metaParts.length) {
    out.push(`  Style:   ${metaParts.join(', ')}`);
  }

  out.push('');
  return out.join('\n');
}

/**
 * Format the complete analysis output (summary + scansion + sound devices).
 */
export function formatFullAnalysis(analysis: PoemAnalysis, options: AnalysisOptions): string {
  const W = 72;
  const out: string[] = [];

  // Summary
  out.push(formatAnalysisSummary(analysis));

  // Scansion header
  out.push(sectionHeader('SCANSION', W));

  // Legend
  if (options.useUnicode) {
    out.push('  \u02ca stressed, \u02d8 unstressed  |  [n] syllables  |  -> enjambed  || caesura  * alliteration');
  } else {
    out.push('  / stressed, u unstressed  |  [n] syllables  |  -> enjambed  || caesura  * alliteration');
  }
  out.push('');

  // Lines with stanza breaks
  const stanzaEndLines = new Set<number>();
  for (const stanza of analysis.stanzas) {
    if (stanza.lines.length > 0) {
      stanzaEndLines.add(stanza.lines[stanza.lines.length - 1].lineNumber);
    }
  }

  for (const line of analysis.lines) {
    out.push(formatScansion(line, options));

    // IPA if requested
    if (options.showIPA) {
      const ipaLine = line.words
        .map(w => {
          const pron = w.pronunciations[0];
          if (!pron) return w.text;
          // Build IPA from phonemes
          return pron.phonemes.map(p => {
            const ipaMap: Record<string, string> = {
              AA: '\u0251', AE: '\u00e6', AH: '\u028c', AO: '\u0254', AW: 'a\u028a', AY: 'a\u026a',
              EH: '\u025b', ER: '\u025d', EY: 'e\u026a', IH: '\u026a', IY: 'i', OW: 'o\u028a',
              OY: '\u0254\u026a', UH: '\u028a', UW: 'u',
              B: 'b', CH: 't\u0283', D: 'd', DH: '\u00f0', F: 'f', G: 'g',
              HH: 'h', JH: 'd\u0292', K: 'k', L: 'l', M: 'm', N: 'n',
              NG: '\u014b', P: 'p', R: '\u0279', S: 's', SH: '\u0283', T: 't',
              TH: '\u03b8', V: 'v', W: 'w', Y: 'j', Z: 'z', ZH: '\u0292',
            };
            let ipa = ipaMap[p.symbol] ?? p.symbol.toLowerCase();
            if (p.isVowel && p.stress === 1) ipa = '\u02c8' + ipa;
            else if (p.isVowel && p.stress === 2) ipa = '\u02cc' + ipa;
            return ipa;
          }).join('');
        })
        .join(' ');
      out.push(`      /${ipaLine}/`);
    }

    // Blank line between stanzas
    if (stanzaEndLines.has(line.lineNumber) && line.lineNumber < analysis.lineCount) {
      out.push('');
    }
  }

  out.push('');

  // Sound devices
  if (analysis.soundDevices.length > 0) {
    out.push(sectionHeader('SOUND DEVICES', W));
    const byType = new Map<string, string[]>();
    for (const device of analysis.soundDevices) {
      const items = byType.get(device.type) ?? [];
      items.push(device.description);
      byType.set(device.type, items);
    }
    for (const [dtype, items] of byType) {
      const display = items.slice(0, 8);
      if (items.length > 8) display.push(`+${items.length - 8} more`);
      const label = dtype.charAt(0).toUpperCase() + dtype.slice(1);
      out.push(`  ${label}: ${display.join(', ')}`);
    }
    out.push('');
  }

  // Footer
  out.push('-'.repeat(W));

  return out.join('\n');
}

// ============================================================================
// Helpers
// ============================================================================

function centerBox(text: string, width: number): string {
  const innerWidth = width - 4;
  const padding = Math.floor((innerWidth - text.length) / 2);
  let line = ' '.repeat(padding) + text + ' '.repeat(padding);
  if (line.length < innerWidth) line += ' ';
  const top = '+' + '-'.repeat(width - 2) + '+';
  const mid = '|' + line.slice(0, innerWidth).padStart(Math.floor((innerWidth + line.trim().length) / 2)).padEnd(innerWidth) + '|';
  const bot = '+' + '-'.repeat(width - 2) + '+';
  return `${top}\n${mid}\n${bot}`;
}

function sectionHeader(text: string, width: number): string {
  return `--- ${text} ${'-'.repeat(width - text.length - 6)}`;
}
