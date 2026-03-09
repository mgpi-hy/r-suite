import { useState, useRef, useCallback } from 'react'
import {
  Document, Packer, Paragraph, TextRun,
  HeadingLevel, AlignmentType,
} from 'docx'
import { saveAs } from 'file-saver'
import type {
  Case,
  HierarchicalNode,
  NodeType,
} from '../engine/types'
import { getNodeTypeLabel } from '../engine/types'

interface ExportImportProps {
  case: Case | null
  onImport: (c: Case) => void
  isOpen: boolean
  onClose: () => void
}

type Tab = 'export' | 'import'

function nodeTypeString(t: NodeType | null): string {
  return getNodeTypeLabel(t)
}

/**
 * Render nodes as indented markdown outline.
 */
function nodesToMarkdown(nodes: HierarchicalNode[], depth: number = 0): string {
  const indent = '  '.repeat(depth)
  const bullet = '-'
  let out = ''
  for (const node of nodes) {
    const typeTag = nodeTypeString(node.node_type)
    out += `${indent}${bullet} **[${typeTag}]** ${node.label}\n`
    if (node.body) {
      for (const line of node.body.split('\n')) {
        out += `${indent}  ${line}\n`
      }
    }
    if (node.source) {
      out += `${indent}  _Source: ${node.source}_\n`
    }
    if (node.children.length > 0) {
      out += nodesToMarkdown(node.children, depth + 1)
    }
  }
  return out
}

function caseToMarkdown(c: Case): string {
  let md = `# ${c.meta.title}\n\n`
  md += `Domain: ${c.meta.domain} | Side: ${c.meta.side}\n`
  md += `Created: ${c.meta.createdAt}\n`
  md += `Updated: ${c.meta.updatedAt}\n\n`
  md += `---\n\n`
  md += nodesToMarkdown(c.nodes)
  return md
}

/**
 * Validate that an imported object looks like a Case.
 */
function validateCase(obj: unknown): obj is Case {
  if (!obj || typeof obj !== 'object') return false
  const c = obj as Record<string, unknown>
  if (!c.meta || typeof c.meta !== 'object') return false
  const meta = c.meta as Record<string, unknown>
  if (typeof meta.id !== 'string') return false
  if (typeof meta.title !== 'string') return false
  if (!Array.isArray(c.nodes)) return false
  return true
}

function download(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

function nodesToDocxParagraphs(nodes: HierarchicalNode[], depth: number = 0): Paragraph[] {
  const paragraphs: Paragraph[] = []
  for (const node of nodes) {
    const heading = depth === 0 ? HeadingLevel.HEADING_2
      : depth === 1 ? HeadingLevel.HEADING_3
      : undefined

    paragraphs.push(new Paragraph({
      heading,
      indent: heading ? undefined : { left: depth * 360 },
      children: [
        new TextRun({ text: `[${nodeTypeString(node.node_type)}] `, bold: true, size: 20 }),
        new TextRun({ text: node.label, size: 22 }),
      ],
    }))

    if (node.body) {
      paragraphs.push(new Paragraph({
        indent: { left: depth * 360 + 180 },
        children: [new TextRun({ text: node.body, size: 20, color: '666666' })],
      }))
    }

    if (node.source) {
      paragraphs.push(new Paragraph({
        indent: { left: depth * 360 + 180 },
        children: [new TextRun({ text: `Source: ${node.source}`, italics: true, size: 18, color: '999999' })],
      }))
    }

    paragraphs.push(...nodesToDocxParagraphs(node.children, depth + 1))
  }
  return paragraphs
}

async function exportToDocx(c: Case) {
  const doc = new Document({
    sections: [{
      children: [
        new Paragraph({
          heading: HeadingLevel.HEADING_1,
          alignment: AlignmentType.LEFT,
          children: [new TextRun({ text: c.meta.title, bold: true })],
        }),
        new Paragraph({
          children: [
            new TextRun({ text: `Domain: ${c.meta.domain} | Side: ${c.meta.side}`, size: 20, color: '666666' }),
          ],
        }),
        new Paragraph({ children: [] }),
        ...nodesToDocxParagraphs(c.nodes),
      ],
    }],
  })

  const blob = await Packer.toBlob(doc)
  saveAs(blob, `${c.meta.title.replace(/[^a-zA-Z0-9_-]/g, '_')}.docx`)
}

export function ExportImport({ case: currentCase, onImport, isOpen, onClose }: ExportImportProps) {
  const [tab, setTab] = useState<Tab>('export')
  const [copied, setCopied] = useState<'json' | 'md' | null>(null)
  const [importError, setImportError] = useState<string | null>(null)
  const [importPreview, setImportPreview] = useState<string | null>(null)
  const [pendingImport, setPendingImport] = useState<Case | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleCopy = useCallback(async (format: 'json' | 'md') => {
    if (!currentCase) return
    const text = format === 'json'
      ? JSON.stringify(currentCase, null, 2)
      : caseToMarkdown(currentCase)
    await navigator.clipboard.writeText(text)
    setCopied(format)
    setTimeout(() => setCopied(null), 1500)
  }, [currentCase])

  const handleDownloadJson = useCallback(() => {
    if (!currentCase) return
    const json = JSON.stringify(currentCase, null, 2)
    const filename = `${currentCase.meta.title.replace(/[^a-zA-Z0-9_-]/g, '_')}.json`
    download(json, filename, 'application/json')
  }, [currentCase])

  const handleDownloadMd = useCallback(() => {
    if (!currentCase) return
    const md = caseToMarkdown(currentCase)
    const filename = `${currentCase.meta.title.replace(/[^a-zA-Z0-9_-]/g, '_')}.md`
    download(md, filename, 'text/markdown')
  }, [currentCase])

  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError(null)
    setImportPreview(null)
    setPendingImport(null)
    const file = e.target.files?.[0]
    if (!file) return
    if (!file.name.endsWith('.json')) {
      setImportError('File must be .json')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      try {
        const raw = JSON.parse(reader.result as string)
        if (!validateCase(raw)) {
          setImportError('Invalid case format. Expected { meta: { id, title, ... }, nodes: [...] }')
          return
        }
        const c = raw as Case
        setPendingImport(c)
        setImportPreview(`"${c.meta.title}" (${c.meta.domain}/${c.meta.side}, ${countNodes(c.nodes)} nodes)`)
      } catch {
        setImportError('Failed to parse JSON')
      }
    }
    reader.readAsText(file)
  }, [])

  const handleConfirmImport = useCallback(() => {
    if (!pendingImport) return
    onImport(pendingImport)
    setPendingImport(null)
    setImportPreview(null)
    onClose()
  }, [pendingImport, onImport, onClose])

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
      <div
        className="border border-border bg-bg w-[520px] max-h-[80vh] flex flex-col"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border px-4 py-2">
          <h2 className="text-amber text-xs font-bold uppercase tracking-[0.2em]">
            Export / Import
          </h2>
          <button
            onClick={onClose}
            className="text-fg-dim hover:text-cyan text-xs cursor-pointer"
          >
            [x]
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-border">
          {(['export', 'import'] as const).map(t => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`flex-1 py-1.5 text-[11px] uppercase tracking-widest cursor-pointer transition-colors ${
                tab === t
                  ? 'bg-border text-cyan font-semibold'
                  : 'text-fg-dim hover:text-cyan'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-auto p-4">
          {tab === 'export' && (
            <div className="space-y-4">
              {!currentCase ? (
                <p className="text-fg-dim text-xs">No case loaded.</p>
              ) : (
                <>
                  <div className="text-xs text-fg-dim">
                    Case: <span className="text-fg">{currentCase.meta.title}</span>
                    {' '}({countNodes(currentCase.nodes)} nodes)
                  </div>

                  {/* JSON section */}
                  <div className="border border-border p-3 space-y-2">
                    <div className="text-amber text-[11px] font-bold uppercase tracking-wider">JSON</div>
                    <p className="text-fg-dim text-xs">
                      Full case document, re-importable.
                    </p>
                    <div className="flex gap-2">
                      <button
                        onClick={handleDownloadJson}
                        className="px-3 py-1 text-[11px] border border-border text-fg-dim hover:text-cyan hover:border-cyan cursor-pointer uppercase tracking-wider"
                      >
                        download .json
                      </button>
                      <button
                        onClick={() => handleCopy('json')}
                        className="px-3 py-1 text-[11px] border border-border text-fg-dim hover:text-cyan hover:border-cyan cursor-pointer uppercase tracking-wider"
                      >
                        {copied === 'json' ? 'copied' : 'copy'}
                      </button>
                    </div>
                  </div>

                  {/* Markdown section */}
                  <div className="border border-border p-3 space-y-2">
                    <div className="text-amber text-[11px] font-bold uppercase tracking-wider">Markdown</div>
                    <p className="text-fg-dim text-xs">
                      Hierarchical outline with type labels and body text.
                    </p>
                    <div className="flex gap-2">
                      <button
                        onClick={handleDownloadMd}
                        className="px-3 py-1 text-[11px] border border-border text-fg-dim hover:text-cyan hover:border-cyan cursor-pointer uppercase tracking-wider"
                      >
                        download .md
                      </button>
                      <button
                        onClick={() => handleCopy('md')}
                        className="px-3 py-1 text-[11px] border border-border text-fg-dim hover:text-cyan hover:border-cyan cursor-pointer uppercase tracking-wider"
                      >
                        {copied === 'md' ? 'copied' : 'copy'}
                      </button>
                    </div>
                  </div>

                  {/* Word section */}
                  <div className="border border-border p-3 space-y-2">
                    <div className="text-amber text-[11px] font-bold uppercase tracking-wider">Word (.docx)</div>
                    <p className="text-fg-dim text-xs">
                      Formatted document with headings and indentation.
                    </p>
                    <button
                      onClick={() => currentCase && exportToDocx(currentCase)}
                      className="px-3 py-1 text-[11px] border border-border text-fg-dim hover:text-cyan hover:border-cyan cursor-pointer uppercase tracking-wider"
                    >
                      download .docx
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {tab === 'import' && (
            <div className="space-y-4">
              <p className="text-fg-dim text-xs">
                Import a previously exported .json case file.
              </p>

              <input
                ref={fileInputRef}
                type="file"
                accept=".json"
                onChange={handleFileSelect}
                className="hidden"
              />

              <button
                onClick={() => fileInputRef.current?.click()}
                className="px-3 py-1 text-[11px] border border-border text-fg-dim hover:text-cyan hover:border-cyan cursor-pointer uppercase tracking-wider"
              >
                choose file
              </button>

              {importError && (
                <div className="text-xs text-blood border border-blood/30 p-2 bg-blood/5">
                  {importError}
                </div>
              )}

              {importPreview && (
                <div className="border border-border p-3 space-y-3">
                  <div className="text-xs text-fg">
                    {importPreview}
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={handleConfirmImport}
                      className="px-3 py-1 text-[11px] border border-cyan text-cyan hover:bg-cyan/10 cursor-pointer uppercase tracking-wider"
                    >
                      import
                    </button>
                    <button
                      onClick={() => { setPendingImport(null); setImportPreview(null) }}
                      className="px-3 py-1 text-[11px] border border-border text-fg-dim hover:text-cyan cursor-pointer uppercase tracking-wider"
                    >
                      cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

/**
 * Count total nodes in a tree.
 */
function countNodes(nodes: HierarchicalNode[]): number {
  let count = 0
  for (const n of nodes) {
    count += 1 + countNodes(n.children)
  }
  return count
}
