import type { SeizureEvent } from '../engine/types'
import { TYPE_LABELS, TYPE_COLORS } from '../engine/types'

interface EventLogProps {
  events: SeizureEvent[]
  selectedId: number | null
  onSelect: (id: number) => void
}

function daysBetween(a: string, b: string): number {
  const da = new Date(a)
  const db = new Date(b)
  return Math.round((db.getTime() - da.getTime()) / (1000 * 60 * 60 * 24))
}

export function EventLog({ events, selectedId, onSelect }: EventLogProps) {
  const sorted = [...events].sort((a, b) => b.date.localeCompare(a.date))

  return (
    <div className="flex flex-col h-full">
      <div className="px-3 py-2 border-b border-border">
        <span className="text-[10px] text-amber font-bold uppercase tracking-wider">
          Event Log
        </span>
        <span className="text-[10px] text-fg-dim ml-2">
          {events.length} events
        </span>
      </div>

      <div className="flex-1 overflow-y-auto">
        {sorted.map((ev, i) => {
          const prev = sorted[i + 1]
          const gap = prev ? daysBetween(prev.date, ev.date) : null

          return (
            <button
              key={ev.id}
              onClick={() => onSelect(ev.id)}
              className={`w-full text-left px-3 py-2 border-b border-border cursor-pointer transition-colors ${
                selectedId === ev.id
                  ? 'bg-bg-secondary'
                  : 'hover:bg-bg-secondary/50'
              }`}
            >
              <div className="flex items-center gap-2 mb-1">
                <span
                  className="w-2 h-2 flex-shrink-0"
                  style={{ backgroundColor: TYPE_COLORS[ev.type] }}
                />
                <span className="text-xs text-fg-bright truncate">
                  {ev.date}
                </span>
                {gap !== null && (
                  <span className="text-[10px] text-fg-dim ml-auto flex-shrink-0">
                    +{gap}d
                  </span>
                )}
              </div>
              <div className="text-[11px] text-fg-dim truncate pl-4">
                {ev.label}
              </div>
              <div className="flex items-center gap-1.5 mt-1 pl-4">
                <span
                  className="text-[9px] uppercase tracking-wider font-bold"
                  style={{ color: TYPE_COLORS[ev.type] }}
                >
                  {TYPE_LABELS[ev.type]}
                </span>
                {ev.triggers.length > 0 && (
                  <span className="text-[9px] text-fg-dim">
                    | {ev.triggers.slice(0, 2).join(', ')}
                    {ev.triggers.length > 2 && ` +${ev.triggers.length - 2}`}
                  </span>
                )}
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}
