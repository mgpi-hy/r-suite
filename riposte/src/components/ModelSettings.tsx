import { useState } from 'react'
import { getModelConfig, saveModelConfig, providerDefaults, listModels } from '../../../shared/model-client.ts'
import type { ModelProvider } from '../../../shared/model-client.ts'

export function ModelSettings({ app, allowCli = false, onSaved }: { app: string; allowCli?: boolean; onSaved?: () => void }) {
  const [config, setConfig] = useState(() => getModelConfig(app))
  const [models, setModels] = useState<string[]>([])
  const [message, setMessage] = useState('')
  const [listing, setListing] = useState(false)
  return <div className="rp-form" style={{ paddingLeft: 0, paddingRight: 0 }}>
    <label className="rp-field"><span>provider</span>
      <select aria-label="Model provider" value={config.provider} onChange={e => {
        setConfig(providerDefaults(e.target.value as ModelProvider)); setModels([]); setMessage('')
      }}>
        <option value="ollama">Ollama (local, no key)</option>
        <option value="lmstudio">LM Studio (local, no key)</option>
        <option value="openai-compatible">Other OpenAI-compatible server</option>
        <option value="anthropic">Anthropic</option>
        {allowCli && <option value="claude-cli">Claude Code CLI (subscription)</option>}
      </select>
    </label>
    {config.provider !== 'claude-cli' && <label className="rp-field"><span>api base url (include /v1)</span>
      <input aria-label="API base URL" value={config.baseUrl} onChange={e => setConfig(c => ({ ...c, baseUrl: e.target.value, apiKey: '' }))} />
    </label>}
    <label className="rp-field"><span>model</span>
      <input aria-label="Model name" list={`${app}-models`} placeholder="Installed or hosted model name" value={config.model} onChange={e => setConfig(c => ({ ...c, model: e.target.value }))} />
      <datalist id={`${app}-models`}>{models.map(model => <option key={model} value={model} />)}</datalist>
    </label>
    {config.provider !== 'claude-cli' && <>
      <label className="rp-field"><span>api key {config.provider === 'anthropic' ? '(required)' : '(optional)'}</span>
        <input aria-label="Model API key" type="password" autoComplete="off" value={config.apiKey} onChange={e => setConfig(c => ({ ...c, apiKey: e.target.value }))} />
      </label>
      <button type="button" className="rp-btn" disabled={listing} onClick={async () => {
        setListing(true); setMessage('')
        try { const available = await listModels(config); setModels(available); setMessage(`${available.length} models available. Choose a model above.`) }
        catch (error) { setMessage(error instanceof Error ? error.message : 'Could not list models.') }
        finally { setListing(false) }
      }}>{listing ? 'Loading models…' : 'List models'}</button>
    </>}
    <p className="rp-hint">Local models need a running server. These settings are saved in this browser. Changing the provider or URL clears the key.</p>
    <button type="button" className="rp-btn" onClick={() => {
      const persisted = saveModelConfig(app, { ...config, model: config.model.trim(), baseUrl: config.baseUrl.trim(), apiKey: config.apiKey.trim() })
      setMessage(persisted ? 'Model settings saved.' : 'Using these settings for this session; browser storage is unavailable.')
      onSaved?.()
    }}>Save model settings</button>
    {message && <p role="status" className="rp-hint">{message}</p>}
  </div>
}
