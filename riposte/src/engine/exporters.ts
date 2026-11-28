import type { Case, HierarchicalNode, NodeStatus } from './types'
import type { AnalysisReceipt } from './receipt'
import { typeLabel } from './nodeTypes'
import { getDomain } from './domains'

export const slug = (title: string) => title.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '') || 'case'

export function download(content: string | Blob, filename: string, mimeType = 'application/octet-stream') {
  const blob = typeof content === 'string' ? new Blob([content], { type: mimeType }) : content
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

const STATUS_MARK: Record<NodeStatus, string> = { In: '+', Out: 'x', Undecided: '?' }

function nodesToMarkdown(nodes: HierarchicalNode[], domain: string, labeling: Record<string, NodeStatus>, depth = 0): string {
  const indent = '  '.repeat(depth)
  let out = ''
  for (const node of nodes) {
    const st = labeling[node.id]
    const mark = st ? `\`${STATUS_MARK[st]}\` ` : ''
    out += `${indent}- ${mark}**${typeLabel(node, domain)}:** ${node.label || '(untitled)'}\n`
    if (node.body) for (const line of node.body.split('\n')) out += `${indent}  > ${line}\n`
    if (node.source) out += `${indent}  _Source: ${node.source}_\n`
    out += nodesToMarkdown(node.children, domain, labeling, depth + 1)
  }
  return out
}

export function caseToMarkdown(c: Case, labeling: Record<string, NodeStatus> = {}, receipt?: AnalysisReceipt | null): string {
  const domain = getDomain(c.meta.domain)
  let md = `# ${c.meta.title}\n\n${domain.name} · ${c.meta.side}${c.meta.paradigm ? ` · ${c.meta.paradigm}` : ''}\n\n`
  if (Object.keys(labeling).length) md += 'Status marks: `+` in, `x` out, `?` undecided.\n\n'
  md += nodesToMarkdown(c.nodes, c.meta.domain, labeling)
  for (const s of c.speeches ?? []) {
    md += `\n## ${s.speech} (${s.side})\n\n`
    md += nodesToMarkdown(s.nodes, c.meta.domain, labeling) || '_No arguments recorded._\n'
  }
  if (receipt) {
    md += `\n---\n\nAnalysis receipt: case \`${receipt.case.digest}\`, result \`${receipt.result_digest}\`, ${receipt.paradigm}, issued ${receipt.issued_at}.\n`
  }
  return md
}

export function caseToJson(c: Case, receipt?: AnalysisReceipt | null): string {
  return JSON.stringify(receipt ? { ...c, receipt } : c, null, 2)
}

type Docx = typeof import('docx')

function docxParagraphs(d: Docx, nodes: HierarchicalNode[], domain: string, depth = 0): import('docx').Paragraph[] {
  const { Paragraph, TextRun, HeadingLevel } = d
  const out: import('docx').Paragraph[] = []
  for (const node of nodes) {
    const heading = depth === 0 ? HeadingLevel.HEADING_2 : depth === 1 ? HeadingLevel.HEADING_3 : undefined
    out.push(new Paragraph({
      heading,
      indent: heading ? undefined : { left: depth * 360 },
      children: [
        new TextRun({ text: `${typeLabel(node, domain)}: `, bold: true }),
        new TextRun({ text: node.label || '(untitled)' }),
      ],
    }))
    if (node.body) out.push(new Paragraph({ indent: { left: depth * 360 + 180 }, children: [new TextRun({ text: node.body, color: '555555' })] }))
    if (node.source) out.push(new Paragraph({ indent: { left: depth * 360 + 180 }, children: [new TextRun({ text: `Source: ${node.source}`, italics: true, color: '777777' })] }))
    out.push(...docxParagraphs(d, node.children, domain, depth + 1))
  }
  return out
}

/** The docx library is ~400 KB, so it loads only when someone exports to Word. */
export async function caseToDocx(c: Case): Promise<Blob> {
  const d = await import('docx')
  const { Document, Packer, Paragraph, TextRun, HeadingLevel } = d
  const doc = new Document({
    sections: [{
      children: [
        new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun({ text: c.meta.title, bold: true })] }),
        new Paragraph({ children: [new TextRun({ text: `${getDomain(c.meta.domain).name} · ${c.meta.side}`, color: '666666' })] }),
        new Paragraph({ children: [] }),
        ...docxParagraphs(d, c.nodes, c.meta.domain),
        ...(c.speeches ?? []).flatMap(s => [
          new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun({ text: `${s.speech} (${s.side})` })] }),
          ...docxParagraphs(d, s.nodes, c.meta.domain, 1),
        ]),
      ],
    }],
  })
  return Packer.toBlob(doc)
}
