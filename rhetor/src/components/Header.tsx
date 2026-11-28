import { ModelSettings } from './ModelSettings'
export default function Header({ onModelSaved }: { onModelSaved: () => void }) {
  return <header className="flex items-start justify-between px-5 py-3 border-b border-[var(--color-border)] shrink-0">
    <div><h1 className="text-[15px] font-semibold">Rhetor</h1><span className="text-[11px]">Structural Persuasion Analysis</span></div>
    <details className="text-[11px]"><summary className="cursor-pointer">Model settings</summary>
      <ModelSettings app="rhetor" onSaved={onModelSaved} />
    </details>
  </header>
}
