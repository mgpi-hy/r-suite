import { useState } from 'react'
import type { ParadigmPreset, NodeRole, WeighingDimension } from '../engine/types'

interface ParadigmEditorProps {
  isOpen: boolean
  onClose: () => void
  onSave: (paradigm: ParadigmPreset & {
    required_roles: NodeRole[]
    required_types: string[]
    weighing_priority: WeighingDimension[]
    standard_first: boolean
    weakness_threshold: number
  }) => void
  existing?: ParadigmPreset | null
}

const ALL_ROLES: NodeRole[] = [
  'Ultimate',
  'Standard',
  'Structural',
  'Substantive',
  'Evidentiary',
  'Framing',
  'Procedural',
]

const DEFAULT_WEIGHING: WeighingDimension[] = [
  'Magnitude',
  'Probability',
  'Timeframe',
  'Reversibility',
]

export function ParadigmEditor({ isOpen, onClose, onSave, existing }: ParadigmEditorProps) {
  const [name, setName] = useState(existing?.name ?? '')
  const [description, setDescription] = useState(existing?.description ?? '')
  const [requiredRoles, setRequiredRoles] = useState<NodeRole[]>(
    (existing as any)?.required_roles ?? []
  )
  const [weighingPriority, setWeighingPriority] = useState<WeighingDimension[]>(
    (existing as any)?.weighing_priority ?? [...DEFAULT_WEIGHING]
  )
  const [standardFirst, setStandardFirst] = useState<boolean>(
    (existing as any)?.standard_first ?? false
  )
  const [weaknessThreshold, setWeaknessThreshold] = useState<number>(
    (existing as any)?.weakness_threshold ?? 0.5
  )

  if (!isOpen) return null

  function toggleRole(role: NodeRole) {
    setRequiredRoles(prev =>
      prev.includes(role) ? prev.filter(r => r !== role) : [...prev, role]
    )
  }

  function moveWeighing(index: number, direction: -1 | 1) {
    const target = index + direction
    if (target < 0 || target >= weighingPriority.length) return
    const next = [...weighingPriority]
    const tmp = next[index]
    next[index] = next[target]
    next[target] = tmp
    setWeighingPriority(next)
  }

  function handleSave() {
    onSave({
      id: `custom_${Date.now()}`,
      name,
      description,
      required_roles: requiredRoles,
      required_types: [],
      weighing_priority: weighingPriority,
      standard_first: standardFirst,
      weakness_threshold: weaknessThreshold,
    } as ParadigmPreset & {
      required_roles: NodeRole[]
      required_types: string[]
      weighing_priority: WeighingDimension[]
      standard_first: boolean
      weakness_threshold: number
    })
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-bg/90 backdrop-blur-sm">
      <div className="border border-border bg-bg p-4 w-full max-w-lg max-h-[90vh] overflow-y-auto font-mono">
        <h2 className="text-[10px] text-amber font-bold uppercase tracking-wider mb-4">
          {existing ? 'Edit Paradigm' : 'New Paradigm'}
        </h2>

        {/* Name */}
        <div className="mb-3">
          <label className="block text-[10px] text-amber font-bold uppercase tracking-wider mb-1">
            Name
          </label>
          <input
            type="text"
            value={name}
            onChange={e => setName(e.target.value)}
            className="w-full text-fg bg-bg-secondary border border-border px-2 py-1 text-sm font-mono outline-none focus:border-cyan"
          />
        </div>

        {/* Description */}
        <div className="mb-3">
          <label className="block text-[10px] text-amber font-bold uppercase tracking-wider mb-1">
            Description
          </label>
          <textarea
            value={description}
            onChange={e => setDescription(e.target.value)}
            rows={3}
            className="w-full text-fg bg-bg-secondary border border-border px-2 py-1 text-sm font-mono outline-none focus:border-cyan resize-none"
          />
        </div>

        {/* Required Roles */}
        <div className="mb-3">
          <label className="block text-[10px] text-amber font-bold uppercase tracking-wider mb-1">
            Required Roles
          </label>
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            {ALL_ROLES.map(role => (
              <label key={role} className="flex items-center gap-1 text-sm text-fg cursor-pointer">
                <input
                  type="checkbox"
                  checked={requiredRoles.includes(role)}
                  onChange={() => toggleRole(role)}
                  className="accent-cyan"
                />
                <span className="font-mono">{role}</span>
              </label>
            ))}
          </div>
        </div>

        {/* Weighing Priority */}
        <div className="mb-3">
          <label className="block text-[10px] text-amber font-bold uppercase tracking-wider mb-1">
            Weighing Priority
          </label>
          <div className="border border-border">
            {weighingPriority.map((dim, i) => (
              <div
                key={dim}
                className="flex items-center justify-between px-2 py-1 text-sm text-fg border-b border-border last:border-b-0"
              >
                <span className="font-mono">
                  <span className="text-fg-dim mr-2">{i + 1}.</span>
                  {dim}
                </span>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => moveWeighing(i, -1)}
                    disabled={i === 0}
                    className="text-[10px] uppercase tracking-wider border border-border px-2 py-0.5 text-fg-dim hover:text-fg disabled:opacity-25 disabled:cursor-default"
                  >
                    Up
                  </button>
                  <button
                    type="button"
                    onClick={() => moveWeighing(i, 1)}
                    disabled={i === weighingPriority.length - 1}
                    className="text-[10px] uppercase tracking-wider border border-border px-2 py-0.5 text-fg-dim hover:text-fg disabled:opacity-25 disabled:cursor-default"
                  >
                    Down
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Standard First */}
        <div className="mb-3">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={standardFirst}
              onChange={e => setStandardFirst(e.target.checked)}
              className="accent-cyan"
            />
            <span className="text-[10px] text-amber font-bold uppercase tracking-wider">
              Standard First
            </span>
          </label>
        </div>

        {/* Weakness Threshold */}
        <div className="mb-4">
          <label className="block text-[10px] text-amber font-bold uppercase tracking-wider mb-1">
            Weakness Threshold: {weaknessThreshold.toFixed(1)}
          </label>
          <input
            type="range"
            min={0}
            max={1}
            step={0.1}
            value={weaknessThreshold}
            onChange={e => setWeaknessThreshold(parseFloat(e.target.value))}
            className="w-full accent-cyan"
          />
          <div className="flex justify-between text-[10px] text-fg-dim font-mono">
            <span>0.0</span>
            <span>1.0</span>
          </div>
        </div>

        {/* Buttons */}
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="text-[10px] uppercase tracking-wider border border-border px-3 py-1 text-fg-dim hover:text-fg font-mono"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="text-[10px] uppercase tracking-wider border border-border px-3 py-1 text-cyan hover:text-fg-bright font-mono"
          >
            Save
          </button>
        </div>
      </div>
    </div>
  )
}

export default ParadigmEditor
