export type ModelProvider = 'ollama' | 'lmstudio' | 'openai-compatible' | 'anthropic' | 'claude-cli'
export interface ModelConfig { provider: ModelProvider; baseUrl: string; model: string; apiKey: string }
const session = new Map<string, ModelConfig>()

export function providerDefaults(provider: ModelProvider): ModelConfig {
  const baseUrl = provider === 'ollama' ? 'http://localhost:11434/v1'
    : provider === 'lmstudio' ? 'http://localhost:1234/v1'
    : provider === 'anthropic' ? 'https://api.anthropic.com/v1' : ''
  return { provider, baseUrl, model: provider === 'claude-cli' ? 'sonnet' : '', apiKey: '' }
}

export function getModelConfig(app: string, legacyKey = ''): ModelConfig {
  if (session.has(app)) return session.get(app)!
  try {
    const raw = localStorage.getItem(`${app}_model_config`)
    if (raw) {
      const config = JSON.parse(raw)
      if (['ollama', 'lmstudio', 'openai-compatible', 'anthropic', 'claude-cli'].includes(config.provider)
        && ['baseUrl', 'model', 'apiKey'].every(k => typeof config[k] === 'string')) return config
    }
    legacyKey = localStorage.getItem(`${app}_api_key`) || legacyKey
  } catch { /* Storage may be disabled. */ }
  const config = legacyKey ? { ...providerDefaults('anthropic'), model: 'claude-sonnet-4-20250514', apiKey: legacyKey } : providerDefaults('ollama')
  if (legacyKey) session.set(app, config)
  return config
}

export function saveModelConfig(app: string, config: ModelConfig): boolean {
  session.set(app, { ...config })
  try {
    localStorage.setItem(`${app}_model_config`, JSON.stringify(config))
    localStorage.removeItem(`${app}_api_key`)
    return true
  } catch { return false }
}

export function modelConfigKey(config: ModelConfig): string {
  return JSON.stringify([config.provider, config.baseUrl, config.model])
}

export function modelReady(config: ModelConfig): boolean {
  return !!config.model.trim() && (config.provider === 'claude-cli'
    || (!!config.baseUrl.trim() && (config.provider !== 'anthropic' || !!config.apiKey.trim())))
}

export function endpoint(config: ModelConfig, path: string): string {
  const url = new URL(config.baseUrl)
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) {
    throw new Error('Use an HTTP(S) API base URL without credentials, query, or fragment.')
  }
  return `${url.href.replace(/\/+$/, '')}/${path}`
}

function headers(config: ModelConfig): Record<string, string> {
  const result: Record<string, string> = { 'Content-Type': 'application/json' }
  if (config.provider === 'anthropic') {
    result['x-api-key'] = config.apiKey
    result['anthropic-version'] = '2023-06-01'
    result['anthropic-dangerous-direct-browser-access'] = 'true'
  } else if (config.apiKey) result.Authorization = `Bearer ${config.apiKey}`
  return result
}

async function readResponse(response: Response): Promise<any> {
  const data = await response.json().catch(() => null)
  if (!response.ok) throw new Error(`Model server error ${response.status}: ${data?.error?.message ?? data?.error ?? response.statusText}`)
  if (!data) throw new Error('Model server returned an invalid JSON response.')
  return data
}

export async function listModels(config: ModelConfig): Promise<string[]> {
  const data = await readResponse(await fetch(endpoint(config, 'models'), { headers: headers(config), signal: AbortSignal.timeout(15000), redirect: 'error' }))
  return (data.data ?? []).map((model: { id: string }) => model.id).filter((id: unknown) => typeof id === 'string')
}

export async function completeText(config: ModelConfig, system: string, user: string, maxTokens = 4096): Promise<string> {
  if (!modelReady(config)) throw new Error('Choose a provider, API base URL, and model in Model settings. Local providers do not require an API key.')
  if (config.provider === 'claude-cli') throw new Error('Claude CLI is available through the Register backend only.')
  const anthropic = config.provider === 'anthropic'
  const body = anthropic
    ? { model: config.model, max_tokens: maxTokens, system, messages: [{ role: 'user', content: user }] }
    : { model: config.model, max_tokens: maxTokens, stream: false, messages: [{ role: 'system', content: system }, { role: 'user', content: user }] }
  let response: Response
  try {
    response = await fetch(endpoint(config, anthropic ? 'messages' : 'chat/completions'), {
      method: 'POST', headers: headers(config), body: JSON.stringify(body), signal: AbortSignal.timeout(180000), redirect: 'error',
    })
  } catch (error) {
    throw new Error(`Cannot reach the model server. Check that it is running and allows this browser origin. ${error instanceof Error ? error.message : ''}`)
  }
  const data = await readResponse(response)
  if (data.stop_reason === 'max_tokens' || data.choices?.[0]?.finish_reason === 'length') {
    throw new Error('Model response was truncated. Use a shorter input or a model with a larger output allowance.')
  }
  const text = anthropic ? data.content?.filter((b: { type: string }) => b.type === 'text').map((b: { text: string }) => b.text).join('\n') : data.choices?.[0]?.message?.content
  if (typeof text !== 'string' || !text.trim()) throw new Error('The model returned no text content.')
  return text
}
