import { useState, useEffect } from 'react'

interface SettingsProps {
  isOpen: boolean
  onClose: () => void
}

export function Settings({ isOpen, onClose }: SettingsProps) {
  const [apiKey, setApiKey] = useState('')
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    if (isOpen) {
      setApiKey(localStorage.getItem('riposte_api_key') ?? '')
      setSaved(false)
    }
  }, [isOpen])

  if (!isOpen) return null

  return (
    <div
      className="fixed inset-0 bg-bg/90 flex items-center justify-center z-50"
      onClick={onClose}
    >
      <div
        className="border border-border bg-bg p-4 w-[400px] max-w-[90vw] space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="text-[10px] text-amber font-bold uppercase tracking-wider">
          Settings
        </div>

        <div>
          <label className="text-[10px] text-amber font-bold uppercase tracking-wider block mb-1">
            Claude API Key
          </label>
          <input
            type="password"
            value={apiKey}
            onChange={(e) => { setApiKey(e.target.value); setSaved(false) }}
            className="w-full text-xs text-fg bg-bg-secondary border border-border px-2 py-1 outline-none focus:border-cyan font-mono"
            placeholder="sk-ant-api03-..."
          />
          <div className="text-[9px] text-fg-dim mt-1">
            Required for LLM features (extraction, gap analysis, relation inference).
            Stored in localStorage only, never sent anywhere except Anthropic's API.
          </div>
        </div>

        <div className="flex gap-2 justify-end">
          <button
            className="text-[10px] text-fg-dim hover:text-fg uppercase tracking-wider border border-border px-3 py-1 cursor-pointer"
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            className="text-[10px] text-cyan hover:text-fg-bright uppercase tracking-wider border border-border px-3 py-1 cursor-pointer"
            onClick={() => {
              if (apiKey) {
                localStorage.setItem('riposte_api_key', apiKey)
              } else {
                localStorage.removeItem('riposte_api_key')
              }
              setSaved(true)
            }}
          >
            {saved ? 'Saved' : 'Save'}
          </button>
        </div>
      </div>
    </div>
  )
}

export default Settings
