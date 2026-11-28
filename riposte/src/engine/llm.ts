import type { HierarchicalNode } from './types'
import { normalizeNodes } from './normalize'

const API_URL = 'https://api.anthropic.com/v1/messages'
const MODEL = 'claude-sonnet-5-5'

function getApiKey(): string | null {
  try { return localStorage.getItem('riposte_api_key') } catch { return null }
}

export function setApiKey(key: string): void {
  localStorage.setItem('riposte_api_key', key)
}

export function hasApiKey(): boolean {
  return !!getApiKey()
}

async function callClaude(system: string, userMessage: string, maxTokens = 4096): Promise<string> {
  const key = getApiKey()
  if (!key) throw new Error('No API key configured. Set one in Settings.')

  const resp = await fetch(API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': key,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: maxTokens,
      system,
      messages: [{ role: 'user', content: userMessage }],
    }),
  })

  if (!resp.ok) {
    const err = await resp.text()
    throw new Error(`Claude API error: ${resp.status} ${err}`)
  }

  const data = await resp.json()
  const text = (data.content ?? []).filter((b: { type: string }) => b.type === 'text').map((b: { text: string }) => b.text).join('')
  if (!text) throw new Error('Claude returned no text.')
  return text
}

/** Plain completion, for prompts built elsewhere (the logic checker's formalization prompt). */
export function completeText(system: string, userMessage: string, maxTokens = 8192): Promise<string> {
  return callClaude(system, userMessage, maxTokens)
}

/**
 * Strip markdown code fences and parse JSON from Claude's response.
 */
function parseJsonResponse<T>(raw: string): T {
  let cleaned = raw.trim()
  // Remove ```json ... ``` or ``` ... ``` wrapping
  const fenceMatch = cleaned.match(/^```(?:json)?\s*\n?([\s\S]*?)\n?```$/m)
  if (fenceMatch) {
    cleaned = fenceMatch[1].trim()
  }
  return JSON.parse(cleaned) as T
}

/**
 * Extract a hierarchical argument structure from raw text.
 * Claude parses the text into a tree of typed argument nodes.
 */
export async function extractArguments(
  text: string,
  domain: string,
  nodeTypes: string[],
): Promise<HierarchicalNode[]> {
  const system = `You are an expert argument analyst specializing in ${domain} debate.
Extract a hierarchical argument structure from the provided text.

Available node types for this domain: ${nodeTypes.join(', ')}

Return a JSON array of HierarchicalNode objects. Each node has:
- id: a unique UUID string (use any placeholder; the client will reassign)
- node_type: one of the available node types (string)
- label: short summary of the argument point (under 80 chars)
- body: the full text or paraphrase of the argument
- source: source citation if identifiable, otherwise null
- impact_weights: null (the user will set these)
- metadata: {} (empty object)
- relation_confidence: 1.0
- relation_authority: 1.0
- children: nested array of child HierarchicalNode objects

Structure the output as a tree: top-level contentions contain claims, which contain warrants, which contain evidence, etc. Nest nodes according to their logical dependency.

Respond with ONLY the JSON array. No explanation.`

  const userMessage = `Extract the argument structure from this ${domain} text:\n\n${text}`

  try {
    const raw = await callClaude(system, userMessage)
    return normalizeNodes(parseJsonResponse<unknown>(raw), { freshIds: true })
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    throw new Error(`Failed to extract arguments: ${msg}`)
  }
}

/**
 * Identify gaps, weak points, and missing critical questions in an argument structure.
 */
export async function suggestGaps(
  nodes: HierarchicalNode[],
  scheme: string,
): Promise<string[]> {
  const system = `You are an expert argument analyst. Given an argument tree and an argumentation scheme, identify:
1. Gaps: missing premises or unsupported claims
2. Weak points: nodes with insufficient evidence or questionable warrants
3. Missing critical questions: questions the argumentation scheme requires that are not addressed

Return a JSON array of strings, each describing one gap or weakness. Be specific: reference node labels and explain what is missing or weak.

Respond with ONLY the JSON array. No explanation.`

  const userMessage = `Argumentation scheme: ${scheme}

Argument tree:
${JSON.stringify(nodes, null, 2)}

Identify all gaps, weak points, and missing critical questions.`

  try {
    const raw = await callClaude(system, userMessage)
    return parseJsonResponse<string[]>(raw)
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    throw new Error(`Failed to suggest gaps: ${msg}`)
  }
}

/**
 * Flatten a hierarchical node tree into a list of { id, label, body, node_type }.
 */
function flattenNodes(
  nodes: HierarchicalNode[],
): { id: string; label: string; body: string | null; node_type: string | null }[] {
  const result: { id: string; label: string; body: string | null; node_type: string | null }[] = []
  for (const n of nodes) {
    result.push({
      id: n.id,
      label: n.label,
      body: n.body,
      node_type: typeof n.node_type === 'string' ? n.node_type : n.node_type ? (n.node_type as { Custom: string }).Custom : null,
    })
    if (n.children?.length) {
      result.push(...flattenNodes(n.children))
    }
  }
  return result
}

/**
 * Infer attack relations between nodes in the argument tree.
 * Returns suggested attacks with source, target, and attack type.
 */
export async function inferRelations(
  nodes: HierarchicalNode[],
): Promise<{ sourceId: string; targetId: string; attackType: string }[]> {
  const flat = flattenNodes(nodes)

  const system = `You are a debate expert identifying attack relations between argument nodes.
Given a flat list of argument nodes (each with id, label, body, and type), identify which nodes attack other nodes.

Attack types:
- Rebuttal: direct contradiction of a claim
- Undercut: attacks the inferential link (warrant) rather than the conclusion
- Turn: co-opts the opponent's warrant to support your position
- Kritik: framework-level attack that challenges underlying assumptions
- Outweighs: impact comparison showing one side's impacts are more significant

Return a JSON array of objects, each with:
- sourceId: the id of the attacking node
- targetId: the id of the node being attacked
- attackType: one of "Rebuttal", "Undercut", "Turn", "Kritik", "Outweighs"

Only include relations where there is a clear argumentative conflict or attack. Do not infer support relations.

Respond with ONLY the JSON array. No explanation.`

  const userMessage = `Identify attack relations among these argument nodes:

${JSON.stringify(flat, null, 2)}`

  try {
    const raw = await callClaude(system, userMessage)
    return parseJsonResponse<{ sourceId: string; targetId: string; attackType: string }[]>(raw)
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    throw new Error(`Failed to infer relations: ${msg}`)
  }
}
