import type { AdaptationResponse } from '../engine/types';
import { Document, Packer, Paragraph, TextRun, HeadingLevel } from 'docx';
import { saveAs } from 'file-saver';

export function exportAsTxt(original: string, response: AdaptationResponse): void {
  const m = response.readability_metrics;
  const lines = [
    '=== Register Adaptation ===',
    `Date: ${new Date().toISOString()}`,
    `Grade: ${m.estimated_original_grade_level.toFixed(1)} → ${m.estimated_adapted_grade_level.toFixed(1)}`,
    m.lexile_estimate_original != null ? `Lexile: ~${m.lexile_estimate_original}L → ~${m.lexile_estimate_adapted}L` : '',
    m.fp_level_original ? `F&P: ${m.fp_level_original} → ${m.fp_level_adapted}` : '',
    '',
    '--- ORIGINAL ---',
    original,
    '',
    '--- ADAPTED ---',
    response.adapted_content,
    '',
    '--- ANNOTATIONS ---',
    ...response.adaptation_notes.map((n, i) =>
      `${i + 1}. "${n.original_segment}" → "${n.adapted_segment}"\n   ${n.rationale}${n.tension_resolution ? `\n   Tension: ${n.tension_resolution}` : ''}`
    ),
  ].filter(Boolean);

  const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
  saveAs(blob, `register-adaptation-${Date.now()}.txt`);
}

export async function exportAsDocx(original: string, response: AdaptationResponse): Promise<void> {
  const m = response.readability_metrics;

  const doc = new Document({
    sections: [{
      children: [
        new Paragraph({
          text: 'Register Adaptation',
          heading: HeadingLevel.HEADING_1,
        }),
        new Paragraph({
          children: [
            new TextRun({ text: `Date: ${new Date().toLocaleDateString()}`, size: 20 }),
            new TextRun({ text: `  |  Grade: ${m.estimated_original_grade_level.toFixed(1)} → ${m.estimated_adapted_grade_level.toFixed(1)}`, size: 20 }),
          ],
        }),
        new Paragraph({ text: '' }),

        new Paragraph({ text: 'Original', heading: HeadingLevel.HEADING_2 }),
        new Paragraph({ text: original, spacing: { after: 200 } }),

        new Paragraph({ text: 'Adapted', heading: HeadingLevel.HEADING_2 }),
        new Paragraph({ text: response.adapted_content, spacing: { after: 200 } }),

        new Paragraph({ text: 'Annotations', heading: HeadingLevel.HEADING_2 }),
        ...response.adaptation_notes.flatMap((n, i) => [
          new Paragraph({
            children: [
              new TextRun({ text: `${i + 1}. `, bold: true, size: 20 }),
              new TextRun({ text: n.original_segment, strike: true, size: 20 }),
              new TextRun({ text: ' → ', size: 20 }),
              new TextRun({ text: n.adapted_segment, bold: true, size: 20 }),
            ],
          }),
          new Paragraph({
            children: [new TextRun({ text: n.rationale, size: 18, italics: true })],
            spacing: { after: 120 },
          }),
        ]),
      ],
    }],
  });

  const blob = await Packer.toBlob(doc);
  saveAs(blob, `register-adaptation-${Date.now()}.docx`);
}
