import type { Case, HierarchicalNode } from './types'
import type { Standing } from './summary'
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

const MARK: Record<Standing, string> = { standing: '+', answered: 'x', contested: '?', fallen: '-', cut: ' ' }

function lineFor(node: HierarchicalNode, domain: string, labelOfId: (id: string) => string): string {
  const label = node.label.trim() || '(untitled)'
  const type = node.node_type ? typeLabel(node, domain) : ''
  // "Contention 1: …" already says what it is.
  const prefix = type && !label.toLowerCase().startsWith(type.toLowerCase()) ? `**${type}:** ` : ''
  const answers = node.metadata.attacks ? ` _(answers: ${labelOfId(node.metadata.attacks)})_` : ''
  return `${prefix}${label}${answers}`
}

function nodesToMarkdown(nodes: HierarchicalNode[], domain: string, state: Map<string, Standing | null>, labelOfId: (id: string) => string, depth = 0): string {
  const indent = '  '.repeat(depth)
  let out = ''
  for (const node of nodes) {
    const st = state.get(node.id)
    const mark = st ? `\`${MARK[st]}\` ` : ''
    out += `${indent}- ${mark}${lineFor(node, domain, labelOfId)}\n`
    if (node.source) out += `${indent}  _${node.source}_\n`
    if (node.body) for (const line of node.body.split('\n')) out += `${indent}  > ${line}\n`
    out += nodesToMarkdown(node.children, domain, state, labelOfId, depth + 1)
  }
  return out
}

export function caseToMarkdown(c: Case, state: Map<string, Standing | null> = new Map()): string {
  const domain = getDomain(c.meta.domain)
  const all = [...c.nodes, ...(c.speeches ?? []).flatMap(s => s.nodes)]
  const labelOfId = (id: string) => {
    const find = (list: HierarchicalNode[]): HierarchicalNode | null => {
      for (const n of list) { if (n.id === id) return n; const f = find(n.children); if (f) return f }
      return null
    }
    return find(all)?.label.trim() || '(untitled)'
  }
  let md = `# ${c.meta.title}\n\n${domain.name} · ${c.meta.side}\n\n`
  if (state.size) md += 'Marks: `+` standing, `x` answered, `?` contested, `-` fallen.\n\n'
  md += nodesToMarkdown(c.nodes, c.meta.domain, state, labelOfId)
  for (const s of c.speeches ?? []) {
    md += `\n## ${s.speech} (${s.side})\n\n`
    md += nodesToMarkdown(s.nodes, c.meta.domain, state, labelOfId) || '_No arguments recorded._\n'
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
