import { useState } from 'react'
import type { NodeRole, ParadigmPreset, WeighingDimension } from '../engine/types'
import { Modal } from './Modal'

interface ParadigmEditorProps {
  isOpen: boolean
  onClose: () => void
  onSave: (paradigm: ParadigmPreset) => void
}

const ROLES: NodeRole[] = ['Ultimate', 'Standard', 'Structural', 'Substantive', 'Evidentiary', 'Framing', 'Procedural']
const WEIGHING: WeighingDimension[] = ['Magnitude', 'Probability', 'Timeframe', 'Reversibility']

function EditorBody({ onSave }: { onSave: (p: ParadigmPreset) => void }) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [roles, setRoles] = useState<NodeRole[]>([])
  const [weighing, setWeighing] = useState<WeighingDimension[]>([...WEIGHING])
  const [standardFirst, setStandardFirst] = useState(false)
  const [threshold, setThreshold] = useState(0.5)

  const move = (i: number, d: -1 | 1) => setWeighing(w => {
    const j = i + d
    if (j < 0 || j >= w.length) return w
    const next = [...w]
    ;[next[i], next[j]] = [next[j], next[i]]
    return next
  })

  return (
    <form className="rp-form" onSubmit={e => {
      e.preventDefault()
      if (!name.trim()) return
      onSave({
        id: `custom_${crypto.randomUUID().slice(0, 8)}`,
        name: name.trim(),
        description: description.trim(),
        required_roles: roles,
        required_types: [],
        structural_constraints: [],
        weighing_priority: weighing,
        standard_first: standardFirst,
        weakness_threshold: threshold,
      })
    }}>
      <label className="rp-field"><span>name</span><input value={name} onChange={e => setName(e.target.value)} autoFocus placeholder="e.g. Lay judge" /></label>
      <label className="rp-field"><span>description</span><textarea rows={2} value={description} onChange={e => setDescription(e.target.value)} /></label>
      <fieldset className="rp-fieldset">
        <legend>roles the case must fill</legend>
        <div className="rp-seg rp-wrap">
          {ROLES.map(r => (
            <button key={r} type="button" aria-pressed={roles.includes(r)} onClick={() => setRoles(rs => (rs.includes(r) ? rs.filter(x => x !== r) : [...rs, r]))}>{r}</button>
          ))}
        </div>
      </fieldset>
      <fieldset className="rp-fieldset">
        <legend>weighing order</legend>
        <ol className="rp-list">
          {weighing.map((w, i) => (
            <li key={w}>{w}{' '}
              <button type="button" className="rp-btn-inline" disabled={i === 0} onClick={() => move(i, -1)}>[up]</button>
              <button type="button" className="rp-btn-inline" disabled={i === weighing.length - 1} onClick={() => move(i, 1)}>[down]</button>
            </li>
          ))}
        </ol>
      </fieldset>
      <label className="rp-check"><input type="checkbox" checked={standardFirst} onChange={e => setStandardFirst(e.target.checked)} /> evaluate the standard (criterion/framework) first</label>
      <label className="rp-range"><span>weak link below {threshold.toFixed(1)}</span>
        <input type="range" min={0} max={1} step={0.1} value={threshold} onChange={e => setThreshold(Number(e.target.value))} />
      </label>
      <button type="submit" className="rp-btn" disabled={!name.trim()}>save paradigm</button>
    </form>
  )
}

export function ParadigmEditor({ isOpen, onClose, onSave }: ParadigmEditorProps) {
  return (
    <Modal title="custom paradigm" isOpen={isOpen} onClose={onClose}>
      <EditorBody onSave={onSave} />
    </Modal>
  )
}

export default ParadigmEditor
