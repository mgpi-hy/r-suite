import { ModelSettings } from './ModelSettings'
export function Settings({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  if (!isOpen) return null
  return <div className="fixed inset-0 bg-bg/90 flex items-center justify-center z-50" onClick={onClose}>
    <div className="border border-border bg-bg p-4 max-w-[90vw] max-h-[90vh] overflow-auto space-y-4" onClick={e => e.stopPropagation()}>
      <h2>Model settings</h2>
      <ModelSettings app="riposte" />
      <button onClick={onClose}>Close</button>
    </div>
  </div>
}
export default Settings
