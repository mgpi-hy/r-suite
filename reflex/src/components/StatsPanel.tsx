import type { SeizureEvent, SeizureType } from '../engine/types'
import { TYPE_LABELS, TYPE_COLORS, SEIZURE_TYPES } from '../engine/types'

interface StatsPanelProps {
  events: SeizureEvent[]
}

function daysBetween(a: string, b: string): number {
  const da = new Date(a)
  const db = new Date(b)
  return Math.round((db.getTime() - da.getTime()) / (1000 * 60 * 60 * 24))
}

export function StatsPanel({ events }: StatsPanelProps) {
  if (events.length === 0) {
    return (
      <div className="h-full flex items-center justify-center">
        <p className="text-fg-dim text-xs">No events to analyze</p>
      </div>
    )
  }

  const sorted = [...events].sort((a, b) => a.date.localeCompare(b.date))

  // Type distribution
  const typeCounts = new Map<SeizureType, number>()
  for (const ev of events) {
    typeCounts.set(ev.type, (typeCounts.get(ev.type) || 0) + 1)
  }

  // Trigger frequency
  const triggerCounts = new Map<string, number>()
  for (const ev of events) {
    for (const t of ev.triggers) {
      const normalized = t.toLowerCase().trim()
      triggerCounts.set(normalized, (triggerCounts.get(normalized) || 0) + 1)
    }
  }
  const topTriggers = [...triggerCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)

  // Intervals
  const intervals: number[] = []
  for (let i = 1; i < sorted.length; i++) {
    intervals.push(daysBetween(sorted[i - 1].date, sorted[i].date))
  }
  const avgInterval = intervals.length > 0
    ? Math.round(intervals.reduce((a, b) => a + b, 0) / intervals.length)
    : 0
  const minInterval = intervals.length > 0 ? Math.min(...intervals) : 0
  const maxInterval = intervals.length > 0 ? Math.max(...intervals) : 0

  // Date range
  const firstDate = sorted[0].date
  const lastDate = sorted[sorted.length - 1].date
  const totalDays = daysBetween(firstDate, lastDate)

  // Monthly distribution
  const monthCounts = new Map<string, number>()
  for (const ev of events) {
    const month = ev.date.slice(0, 7) // YYYY-MM
    monthCounts.set(month, (monthCounts.get(month) || 0) + 1)
  }
  const months = [...monthCounts.entries()].sort((a, b) => a[0].localeCompare(b[0]))
  const maxMonthCount = Math.max(...months.map(m => m[1]))

  return (
    <div className="h-full overflow-y-auto p-4 space-y-5">
      {/* Overview stats */}
      <div>
        <h3 className="text-[10px] text-amber font-bold uppercase tracking-wider mb-2">
          Overview
        </h3>
        <div className="grid grid-cols-2 gap-2">
          <StatCard label="Total Events" value={String(events.length)} accent="var(--color-cyan)" />
          <StatCard label="Date Range" value={`${totalDays}d`} accent="var(--color-amber)" />
          <StatCard label="Avg Interval" value={`${avgInterval}d`} accent="var(--color-pine-bright)" />
          <StatCard label="Min / Max" value={`${minInterval}d / ${maxInterval}d`} accent="var(--color-rust)" />
        </div>
      </div>

      {/* Type distribution */}
      <div>
        <h3 className="text-[10px] text-amber font-bold uppercase tracking-wider mb-2">
          Type Distribution
        </h3>
        <div className="space-y-1">
          {SEIZURE_TYPES.map(type => {
            const count = typeCounts.get(type) || 0
            if (count === 0) return null
            const pct = Math.round((count / events.length) * 100)
            return (
              <div key={type} className="flex items-center gap-2">
                <span
                  className="w-2 h-2 flex-shrink-0"
                  style={{ backgroundColor: TYPE_COLORS[type] }}
                />
                <span className="text-[11px] text-fg w-24 truncate">
                  {TYPE_LABELS[type]}
                </span>
                <div className="flex-1 h-2 bg-bg-secondary">
                  <div
                    className="h-full"
                    style={{
                      width: `${pct}%`,
                      backgroundColor: TYPE_COLORS[type],
                      opacity: 0.7,
                    }}
                  />
                </div>
                <span className="text-[10px] text-fg-dim w-8 text-right">
                  {count}
                </span>
              </div>
            )
          })}
        </div>
      </div>

      {/* Trigger frequency */}
      <div>
        <h3 className="text-[10px] text-amber font-bold uppercase tracking-wider mb-2">
          Trigger Frequency
        </h3>
        {topTriggers.length === 0 ? (
          <p className="text-[11px] text-fg-dim">No triggers recorded</p>
        ) : (
          <div className="space-y-1">
            {topTriggers.map(([trigger, count]) => {
              const maxCount = topTriggers[0][1]
              const pct = Math.round((count / maxCount) * 100)
              return (
                <div key={trigger} className="flex items-center gap-2">
                  <span className="text-[11px] text-fg w-28 truncate">
                    {trigger}
                  </span>
                  <div className="flex-1 h-2 bg-bg-secondary">
                    <div
                      className="h-full bg-rust"
                      style={{ width: `${pct}%`, opacity: 0.7 }}
                    />
                  </div>
                  <span className="text-[10px] text-fg-dim w-4 text-right">
                    {count}
                  </span>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Monthly timeline */}
      <div>
        <h3 className="text-[10px] text-amber font-bold uppercase tracking-wider mb-2">
          Events by Month
        </h3>
        <div className="space-y-1">
          {months.map(([month, count]) => {
            const pct = Math.round((count / maxMonthCount) * 100)
            return (
              <div key={month} className="flex items-center gap-2">
                <span className="text-[10px] text-fg-dim w-16">{month}</span>
                <div className="flex-1 h-3 bg-bg-secondary">
                  <div
                    className="h-full bg-cyan"
                    style={{ width: `${pct}%`, opacity: 0.6 }}
                  />
                </div>
                <span className="text-[10px] text-fg-dim w-4 text-right">
                  {count}
                </span>
              </div>
            )
          })}
        </div>
      </div>

      {/* Interval timeline */}
      {intervals.length > 0 && (
        <div>
          <h3 className="text-[10px] text-amber font-bold uppercase tracking-wider mb-2">
            Days Between Events
          </h3>
          <div className="flex items-end gap-1 h-16">
            {intervals.map((gap, i) => {
              const h = Math.max(4, (gap / maxInterval) * 100)
              return (
                <div
                  key={i}
                  className="flex-1 bg-pine-bright"
                  style={{ height: `${h}%`, opacity: 0.6 }}
                  title={`${gap} days`}
                />
              )
            })}
          </div>
          <div className="flex justify-between text-[9px] text-fg-dim mt-1">
            <span>{sorted[0]?.date}</span>
            <span>{sorted[sorted.length - 1]?.date}</span>
          </div>
        </div>
      )}
    </div>
  )
}

function StatCard({ label, value, accent }: { label: string; value: string; accent: string }) {
  return (
    <div
      className="bg-bg-secondary px-3 py-2"
      style={{ borderLeft: `3px solid ${accent}` }}
    >
      <div className="text-[9px] font-bold uppercase tracking-wider text-fg-dim mb-0.5">
        {label}
      </div>
      <div className="text-sm text-fg-bright">{value}</div>
    </div>
  )
}
