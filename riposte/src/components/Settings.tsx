import { Modal } from './Modal'
import { ModelSettings } from './ModelSettings'

interface SettingsProps {
  isOpen: boolean
  onClose: () => void
}

export function Settings({ isOpen, onClose }: SettingsProps) {
  return (
    <Modal title="settings" isOpen={isOpen} onClose={onClose}>
      <p className="rp-hint">
        Optional. A model turns on outline extraction from pasted text, gap and attack suggestions, and formalizing arguments for the logic check.
        A local server (Ollama, LM Studio) keeps everything on this machine; Anthropic needs a key. Leave it unset to stay fully offline.
      </p>
      <ModelSettings app="riposte" />
    </Modal>
  )
}

export default Settings
