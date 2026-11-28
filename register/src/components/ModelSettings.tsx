import { useState } from 'react'
import { getModelConfig, saveModelConfig, providerDefaults, listModels } from '../../../shared/model-client.ts'
import type { ModelProvider } from '../../../shared/model-client.ts'

export function ModelSettings({ app, allowCli = false, onSaved }: { app: string; allowCli?: boolean; onSaved?: () => void }) {
  const [config, setConfig] = useState(() => getModelConfig(app))
  const [models, setModels] = useState<string[]>([])
  const [message, setMessage] = useState('')
  const [listing, setListing] = useState(false)
  const inputStyle = { background: 'transparent', color: 'inherit', border: '1px solid #666', padding: '6px', width: '100%' }
  return <div style={{ display: 'grid', gap: '10px', minWidth: 260, maxWidth: 480, fontSize: 12 }}>
    <label>Provider
      <select aria-label="Model provider" style={inputStyle} value={config.provider} onChange={e => {
        setConfig(providerDefaults(e.target.value as ModelProvider)); setModels([]); setMessage('')
      }}>
        <option value="ollama">Ollama (local, no key)</option>
        <option value="lmstudio">LM Studio (local, no key)</option>
        <option value="openai-compatible">Other OpenAI-compatible server</option>
        <option value="anthropic">Anthropic</option>
        {allowCli && <option value="claude-cli">Claude Code CLI (subscription)</option>}
      </select>
    </label>
    {config.provider !== 'claude-cli' && <label>API base URL (include /v1)
      <input aria-label="API base URL" style={inputStyle} value={config.baseUrl} onChange={e => setConfig(c => ({ ...c, baseUrl: e.target.value, apiKey: '' }))} />
    </label>}
    <label>Model
      <input aria-label="Model name" style={inputStyle} list={`${app}-models`} placeholder="Installed or hosted model name" value={config.model} onChange={e => setConfig(c => ({ ...c, model: e.target.value }))} />
      <datalist id={`${app}-models`}>{models.map(model => <option key={model} value={model} />)}</datalist>
    </label>
    {config.provider !== 'claude-cli' && <>
      <label>API key {config.provider === 'anthropic' ? '(required)' : '(optional)'}
        <input aria-label="Model API key" type="password" autoComplete="off" style={inputStyle} value={config.apiKey} onChange={e => setConfig(c => ({ ...c, apiKey: e.target.value }))} />
      </label>
      <button disabled={listing} onClick={async () => {
        setListing(true); setMessage('')
        try { const available = await listModels(config); setModels(available); setMessage(`${available.length} models available. Choose a model above.`) }
        catch (error) { setMessage(error instanceof Error ? error.message : 'Could not list models.') }
        finally { setListing(false) }
      }}>{listing ? 'Loading models…' : 'List models'}</button>
    </>}
    <p>Local models need a running server. These settings are saved in this browser. Changing the provider or URL clears the key.</p>
    <button onClick={() => {
      const persisted = saveModelConfig(app, { ...config, model: config.model.trim(), baseUrl: config.baseUrl.trim(), apiKey: config.apiKey.trim() })
      setMessage(persisted ? 'Model settings saved.' : 'Using these settings for this session; browser storage is unavailable.')
      onSaved?.()
    }}>Save model settings</button>
    {message && <p role="status">{message}</p>}
  </div>
}
