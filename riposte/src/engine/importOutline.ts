// Turn a case written somewhere else (Google Docs, Word, a .txt outline,
// a cut card file) into an outline, keeping its shape:
//   - HTML from the clipboard: headings and nested lists give the nesting;
//   - plain text: indentation, bullets and outline numbering (1. a. i. (a)).
// Lines are typed from their labels ("Contention 1:", "Value:", "DA:",
// "Card:"), and debate cards fold into their tag: a cite line becomes the
// tag's source, a long paragraph under a short tag becomes its body.

import type { HierarchicalNode } from './types'
import { createEmptyNode } from './tree'
import { withDomainType } from './nodeTypes'
import { getDomain } from './domains'

interface Line { depth: number; text: string; heading: boolean }

const BULLET = /^([-*•◦▪▫‣⁃–·●○■□►▸>]+)\s+/
const NUMBERED = /^(\(?(?:\d{1,3}|[ivxlcdm]{1,6}|[IVXLCDM]{1,6}|[a-z]|[A-Z])[.)]|\((?:\d{1,3}|[a-z]|[ivx]{1,4})\))\s+/

/** Outline numbering style, for nesting plain text that has no indentation. */
function markerKind(m: string): string {
  const core = m.replace(/[().]/g, '')
  if (/^\d+$/.test(core)) return m.startsWith('(') ? '(1)' : '1'
  if (/^[IVXLCDM]+$/.test(core) && core.length > 1 || /^[IVX]$/.test(core) && m.endsWith('.')) return 'I'
  if (/^[ivxlcdm]+$/.test(core) && (core.length > 1 || core === 'i')) return m.startsWith('(') ? '(i)' : 'i'
  if (/^[A-Z]$/.test(core)) return 'A'
  if (/^[a-z]$/.test(core)) return m.startsWith('(') ? '(a)' : 'a'
  return 'bullet'
}

function linesFromText(text: string): Line[] {
  const raw = text.replace(/\r\n?/g, '\n').split('\n')
  const out: Line[] = []
  // Indentation in columns (tab = 4); numbering kinds nest in order of first appearance.
  const kindOrder: string[] = []
  const hasIndent = raw.some(l => /^[ \t]+\S/.test(l))
  for (const rawLine of raw) {
    if (!rawLine.trim()) continue
    const indent = (rawLine.match(/^[ \t]*/)?.[0] ?? '').replace(/\t/g, '    ').length
    let rest = rawLine.trim()
    let kind: string | null = null
    const md = rest.match(/^(#{1,6})\s+/)
    if (md) {
      out.push({ depth: md[1].length - 1, text: rest.slice(md[0].length), heading: true })
      continue
    }
    const b = rest.match(BULLET)
    const n = !b ? rest.match(NUMBERED) : null
    if (b) { kind = 'bullet'; rest = rest.slice(b[0].length) }
    else if (n) { kind = markerKind(n[1]); rest = rest.slice(n[0].length) }
    let depth = Math.floor(indent / 2)
    if (!hasIndent && kind) {
      if (!kindOrder.includes(kind)) kindOrder.push(kind)
      depth = kindOrder.indexOf(kind)
    }
    out.push({ depth, text: rest, heading: false })
  }
  // Compress indentation steps (2, 4 or 8 spaces) to consecutive levels.
  if (hasIndent) {
    const levels = [...new Set(out.filter(l => !l.heading).map(l => l.depth))].sort((a, b) => a - b)
    for (const l of out) if (!l.heading) l.depth = levels.indexOf(l.depth)
  }
  return out
}

function linesFromHtml(html: string): Line[] {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const out: Line[] = []
  let headingDepth = -1
  const text = (el: Element) => (el.textContent ?? '').replace(/\s+/g, ' ').trim()
  function walk(el: Element, listDepth: number) {
    for (const child of Array.from(el.children)) {
      const tag = child.tagName.toLowerCase()
      if (/^h[1-6]$/.test(tag)) {
        const t = text(child)
        if (!t) continue
        headingDepth = Number(tag[1]) - 1
        out.push({ depth: headingDepth, text: t, heading: true })
      } else if (tag === 'ul' || tag === 'ol') {
        walk(child, listDepth + 1)
      } else if (tag === 'li') {
        // The item's own text, without its nested lists.
        const clone = child.cloneNode(true) as Element
        clone.querySelectorAll('ul, ol').forEach(n => n.remove())
        const t = text(clone)
        // Google Docs flattens nesting into a margin-left on the item.
        const margin = parseFloat((child as HTMLElement).style?.marginLeft || '0')
        const extra = margin > 0 ? Math.round(margin / 36) - 1 : 0
        if (t) out.push({ depth: headingDepth + 1 + Math.max(listDepth, extra, 0), text: t, heading: false })
        for (const nested of Array.from(child.children)) {
          if (/^(ul|ol)$/.test(nested.tagName.toLowerCase())) walk(nested, listDepth + 1)
        }
      } else if (tag === 'p' || tag === 'div' && !child.querySelector('p, li, h1, h2, h3, h4, ul, ol')) {
        const t = text(child)
        if (t) out.push({ depth: headingDepth + 1, text: t, heading: false })
      } else if (tag === 'table') {
        continue
      } else {
        walk(child, listDepth)
      }
    }
  }
  walk(doc.body, -1)
  // Lists start one level under their heading, not two.
  return out
}

// "Smith '23", "Smith and Jones 2019", "Smith, J. (2020)", "NYT 21", "Smith 23 [credentials]"
const CITE = /^([A-Z][A-Za-z.'’&-]+(?:,? (?:and|&|et al\.?|[A-Z][A-Za-z.'’-]+))*),? \(?['’]?(?:\d{2}|\d{4})\)?(?:\b|$)/

function isCite(t: string) {
  return t.length < 220 && CITE.test(t)
}

/** Domain type for a line from its label: "Contention 1:", "C2 -", "DA:", "Card". */
function typeFromLabel(text: string, domain: string): string | null {
  const t = text.toLowerCase()
  const types = getDomain(domain).nodeTypes
  const alias: Record<string, string> = {
    card: 'evidence', ev: 'evidence', da: 'disadvantage', disad: 'disadvantage', cp: 'counterplan', adv: 'advantage',
    t: 'topicality', k: 'framework', kritik: 'framework', il: 'internal link', 'vc': 'criterion', 'value criterion': 'criterion',
    standard: 'criterion', 'observation': 'observation', 'ob': 'observation', 'uq': 'uniqueness', 'u': 'uniqueness',
    'question presented': 'question presented', 'issue': 'issue', subpoint: 'claim', sub: 'claim', impacts: 'impact',
    contentions: 'contention', warrants: 'warrant',
  }
  const head = t.match(/^([a-z][a-z ]{0,24}?)(?:\s+(?:\d+|[ivx]+|[a-z]))?\s*[:\-–.)]\s/)?.[1]?.trim()
    ?? (/^c\d+\b/.test(t) ? 'contention' : /^(ac|nc|1ac|1nc)\b/.test(t) ? null : undefined)
  // No colon: a short line that starts with a type's name ("Value is
  // justice", "Contention one", "Framework", "Impacts").
  const word = head ?? (t.length <= 60 ? t.match(/^([a-z]+(?: link)?)\b/)?.[1] : undefined)
  if (!word) return null
  const want = alias[word] ?? word
  if (!head && !types.some(x => x.label.toLowerCase() === want) && !alias[word]) return null
  return types.find(x => x.label.toLowerCase() === want)?.id ?? (head ? types.find(x => x.label.toLowerCase().startsWith(want))?.id : null) ?? null
}

/**
 * Build nodes from lines. Cards fold into tags: a cite after a short line
 * becomes its source; a long paragraph after it becomes its body.
 */
function evidenceType(domain: string): string | null {
  const types = getDomain(domain).nodeTypes
  return (types.find(t => t.label === 'Evidence') ?? types.find(t => t.role === 'Evidentiary'))?.id ?? null
}

function build(lines: Line[], domain: string): HierarchicalNode[] {
  const roots: HierarchicalNode[] = []
  const stack: { depth: number; node: HierarchicalNode }[] = []
  const ev = evidenceType(domain)
  let last: HierarchicalNode | null = null
  let lastDepth = -1
  for (const line of lines) {
    const t = line.text.trim()
    if (!t) continue
    const labelled = !!typeFromLabel(t, domain)
    // A cite right after a tag: the tag is a card.
    if (last && !last.source && !labelled && isCite(t) && last.label.length < 200) {
      last.source = t
      if (!last.node_type && ev) Object.assign(last, withDomainType(last, ev))
      continue
    }
    // Card text: prose right after a cited tag, or a long paragraph under a short tag.
    const prose = t.length > 160 || (last?.source && t.length > 40 && !labelled)
    if (last && prose && !labelled && last.label.length <= 160 && line.depth >= lastDepth - 0) {
      last.body = last.body ? `${last.body}\n${t}` : t
      continue
    }
    const node = withDomainType(createEmptyNode({ label: t.length > 300 ? `${t.slice(0, 120)}…` : t, body: t.length > 300 ? t : null }), typeFromLabel(t, domain))
    while (stack.length && stack.at(-1)!.depth >= line.depth) stack.pop()
    const parent = stack.at(-1)?.node
    if (parent) parent.children.push(node)
    else roots.push(node)
    stack.push({ depth: line.depth, node })
    last = node
    lastDepth = line.depth
  }
  return domain === 'policy' ? nestUnderPlan(roots) : roots
}

/** Policy: advantages written beside the plan belong under it. */
function nestUnderPlan(roots: HierarchicalNode[]): HierarchicalNode[] {
  const plan = roots.find(r => r.metadata.domain_type === 'cx_plan')
  if (!plan) return roots
  const advantages = roots.filter(r => r.metadata.domain_type === 'cx_advantage')
  if (!advantages.length) return roots
  plan.children.push(...advantages)
  return roots.filter(r => !advantages.includes(r))
}

export function looksStructured(text: string): boolean {
  const lines = text.split(/\r?\n/).filter(l => l.trim())
  return lines.length > 1
}

export function importOutline(input: { text: string; html?: string }, domain: string): HierarchicalNode[] {
  if (input.html && /<(li|h[1-6]|p)[\s>]/i.test(input.html)) {
    const fromHtml = build(linesFromHtml(input.html), domain)
    if (fromHtml.length) return fromHtml
  }
  return build(linesFromText(input.text), domain)
}
