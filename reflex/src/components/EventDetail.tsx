import type { SeizureEvent } from '../engine/types'
import { TYPE_LABELS, TYPE_COLORS } from '../engine/types'

interface EventDetailProps {
  event: SeizureEvent | null
}

export function EventDetail({ event }: EventDetailProps) {
  if (!event) {
    return (
      <div className="h-full flex items-center justify-center">
        <p className="text-fg-dim text-xs">Select an event to view details</p>
      </div>
    )
  }

  return (
    <div className="h-full overflow-y-auto p-4 space-y-4">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2 mb-1">
          <span
            className="w-2.5 h-2.5"
            style={{ backgroundColor: TYPE_COLORS[event.type] }}
          />
          <span className="text-sm font-bold text-fg-bright">
            {event.date}
          </span>
          <span
            className="text-[10px] uppercase tracking-wider font-bold"
            style={{ color: TYPE_COLORS[event.type] }}
          >
            {TYPE_LABELS[event.type]}
          </span>
        </div>
        <p className="text-xs text-fg mt-1">{event.label}</p>
      </div>

      {/* Triggers */}
      {event.triggers.length > 0 && (
        <div>
          <h3 className="text-[10px] text-amber font-bold uppercase tracking-wider mb-1.5">
            Triggers
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {event.triggers.map(t => (
              <span
                key={t}
                className="px-2 py-0.5 text-[11px] border border-border text-fg-dim"
              >
                {t}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Features */}
      <div>
        <h3 className="text-[10px] text-amber font-bold uppercase tracking-wider mb-1.5">
          Features
        </h3>
        <p className="text-xs text-fg leading-relaxed">{event.features}</p>
      </div>

      {/* Duration */}
      {event.duration && (
        <div>
          <h3 className="text-[10px] text-amber font-bold uppercase tracking-wider mb-1.5">
            Duration
          </h3>
          <p className="text-xs text-fg">{event.duration}</p>
        </div>
      )}

      {/* Post-ictal */}
      {event.after && (
        <div>
          <h3 className="text-[10px] text-amber font-bold uppercase tracking-wider mb-1.5">
            Post-Ictal
          </h3>
          <p className="text-xs text-fg leading-relaxed">{event.after}</p>
        </div>
      )}

      {/* Journal link */}
      {event.journal && (
        <div>
          <h3 className="text-[10px] text-amber font-bold uppercase tracking-wider mb-1.5">
            Journal
          </h3>
          <span className="text-xs text-cyan">{event.journal}</span>
        </div>
      )}

      {/* Note */}
      {event.note && (
        <div>
          <h3 className="text-[10px] text-amber font-bold uppercase tracking-wider mb-1.5">
            Note
          </h3>
          <p className="text-xs text-fg-dim italic">{event.note}</p>
        </div>
      )}
    </div>
  )
}
