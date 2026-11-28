import { localDate } from '../engine/backup'
import { useState } from 'react'
import type { SeizureEvent, SeizureType } from '../engine/types'
import { SEIZURE_TYPES, TYPE_LABELS } from '../engine/types'
import { nextId } from '../engine/store'

interface AddEventProps {
  events: SeizureEvent[]
  onAdd: (event: SeizureEvent) => void
  onCancel: () => void
}

export function AddEvent({ events, onAdd, onCancel }: AddEventProps) {
  const today = localDate()
  const [date, setDate] = useState(today)
  const [label, setLabel] = useState('')
  const [type, setType] = useState<SeizureType>('unknown')
  const [triggersStr, setTriggersStr] = useState('')
  const [features, setFeatures] = useState('')
  const [duration, setDuration] = useState('')
  const [after, setAfter] = useState('')
  const [journal, setJournal] = useState('')

  const handleSubmit = () => {
    if (!label.trim() || !date) return
    const triggers = triggersStr
      .split(',')
      .map(t => t.trim())
      .filter(Boolean)

    onAdd({
      id: nextId(events),
      date,
      label: label.trim(),
      type,
      triggers,
      features: features.trim(),
      duration: duration.trim() || null,
      after: after.trim() || null,
      note: null,
      journal: journal.trim() || null,
    })
  }

  const inputStyle = "w-full bg-bg-secondary border border-border text-fg-bright text-xs px-2 py-1.5 outline-none focus:border-cyan"

  return (
    <div className="h-full overflow-y-auto p-4 space-y-3">
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-[10px] text-amber font-bold uppercase tracking-wider">
          Log Event
        </h3>
        <button
          onClick={onCancel}
          className="text-[10px] text-fg-dim hover:text-cyan cursor-pointer"
        >
          cancel
        </button>
      </div>

      <div>
        <label className="text-[10px] text-fg-dim uppercase tracking-wider block mb-1">Date</label>
        <input
          type="date"
          value={date}
          onChange={e => setDate(e.target.value)}
          className={inputStyle}
        />
      </div>

      <div>
        <label className="text-[10px] text-fg-dim uppercase tracking-wider block mb-1">Label</label>
        <input
          type="text"
          value={label}
          onChange={e => setLabel(e.target.value)}
          placeholder="Brief description..."
          className={inputStyle}
        />
      </div>

      <div>
        <label className="text-[10px] text-fg-dim uppercase tracking-wider block mb-1">Type</label>
        <select
          value={type}
          onChange={e => setType(e.target.value as SeizureType)}
          className={inputStyle}
        >
          {SEIZURE_TYPES.map(t => (
            <option key={t} value={t}>{TYPE_LABELS[t]}</option>
          ))}
        </select>
      </div>

      <div>
        <label className="text-[10px] text-fg-dim uppercase tracking-wider block mb-1">
          Triggers (comma-separated)
        </label>
        <input
          type="text"
          value={triggersStr}
          onChange={e => setTriggersStr(e.target.value)}
          placeholder="sleep deprivation, heat, ..."
          className={inputStyle}
        />
      </div>

      <div>
        <label className="text-[10px] text-fg-dim uppercase tracking-wider block mb-1">Features</label>
        <textarea
          value={features}
          onChange={e => setFeatures(e.target.value)}
          placeholder="What happened..."
          rows={3}
          className={`${inputStyle} resize-none`}
        />
      </div>

      <div>
        <label className="text-[10px] text-fg-dim uppercase tracking-wider block mb-1">Duration</label>
        <input
          type="text"
          value={duration}
          onChange={e => setDuration(e.target.value)}
          placeholder="~2 minutes, unclear, etc."
          className={inputStyle}
        />
      </div>

      <div>
        <label className="text-[10px] text-fg-dim uppercase tracking-wider block mb-1">Post-Ictal</label>
        <textarea
          value={after}
          onChange={e => setAfter(e.target.value)}
          placeholder="After effects..."
          rows={2}
          className={`${inputStyle} resize-none`}
        />
      </div>

      <div>
        <label className="text-[10px] text-fg-dim uppercase tracking-wider block mb-1">Journal Link</label>
        <input
          type="text"
          value={journal}
          onChange={e => setJournal(e.target.value)}
          placeholder="Optional journal entry title"
          className={inputStyle}
        />
      </div>

      <button
        onClick={handleSubmit}
        disabled={!label.trim()}
        className="w-full px-4 py-2 border border-border text-fg-bright bg-transparent
          text-xs uppercase tracking-wider font-bold
          hover:border-cyan hover:text-cyan transition-colors cursor-pointer
          disabled:opacity-40 disabled:cursor-not-allowed"
      >
        Log Event
      </button>
    </div>
  )
}
