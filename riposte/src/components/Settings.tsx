import { useState } from 'react'
import { Modal } from './Modal'

interface SettingsProps {
  isOpen: boolean
  onClose: () => void
}

function readKey(): string {
  try { return localStorage.getItem('riposte_api_key') ?? '' } catch { return '' }
}

function SettingsBody({ onClose }: { onClose: () => void }) {
  const [apiKey, setApiKey] = useState(readKey)
  const [saved, setSaved] = useState(false)
  const save = () => {
    try {
      if (apiKey.trim()) localStorage.setItem('riposte_api_key', apiKey.trim())
      else localStorage.removeItem('riposte_api_key')
      setSaved(true)
      setTimeout(onClose, 500)
    } catch { /* storage blocked: nothing to persist to */ }
  }
  return (
    <form className="rp-form" onSubmit={e => { e.preventDefault(); save() }}>
      <label className="rp-field">
        <span>anthropic api key</span>
        <input type="password" value={apiKey} onChange={e => { setApiKey(e.target.value); setSaved(false) }} placeholder="paste your key" autoComplete="off" autoFocus />
      </label>
      <p className="rp-hint">
        Optional. It turns on Claude features: extracting an outline from pasted text, gap and attack suggestions, and formalizing arguments for the logic check.
        The key stays in this browser's local storage and is sent only to api.anthropic.com. Leave it blank to keep everything offline.
      </p>
      <div className="rp-row-buttons">
        <button type="submit" className="rp-btn">{saved ? 'saved' : 'save'}</button>
        <button type="button" className="rp-btn" onClick={() => { setApiKey(''); try { localStorage.removeItem('riposte_api_key') } catch { /* ignore */ } }}>clear</button>
      </div>
    </form>
  )
}

export function Settings({ isOpen, onClose }: SettingsProps) {
  return (
    <Modal title="settings" isOpen={isOpen} onClose={onClose}>
      {isOpen && <SettingsBody onClose={onClose} />}
    </Modal>
  )
}

export default Settings
