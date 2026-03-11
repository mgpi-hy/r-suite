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

      {/* Interval trend (3-event rolling average) */}
      {intervals.length >= 3 && (() => {
        const rollingAvg: number[] = []
        for (let i = 2; i < intervals.length; i++) {
          rollingAvg.push(
            Math.round((intervals[i - 2] + intervals[i - 1] + intervals[i]) / 3)
          )
        }
        const maxRolling = Math.max(...rollingAvg)
        return (
          <div>
            <h3 className="text-[10px] text-amber font-bold uppercase tracking-wider mb-2">
              Interval Trend
            </h3>
            <p className="text-[9px] text-fg-dim mb-2">
              3-event rolling avg. Green = above avg ({avgInterval}d), red = below.
            </p>
            <div className="space-y-1">
              {rollingAvg.map((val, i) => {
                const pct = maxRolling > 0 ? Math.round((val / maxRolling) * 100) : 0
                const above = val >= avgInterval
                return (
                  <div key={i} className="flex items-center gap-2">
                    <span className="text-[10px] text-fg-dim w-8 text-right">{val}d</span>
                    <div className="flex-1 h-2 bg-bg-secondary">
                      <div
                        className={above ? 'h-full bg-pine-bright' : 'h-full bg-blood'}
                        style={{ width: `${pct}%`, opacity: 0.7 }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )
      })()}

      {/* Trigger co-occurrence */}
      {(() => {
        const pairCounts = new Map<string, number>()
        for (const ev of events) {
          const trigs = [...new Set(ev.triggers.map(t => t.toLowerCase().trim()))].sort()
          for (let i = 0; i < trigs.length; i++) {
            for (let j = i + 1; j < trigs.length; j++) {
              const key = `${trigs[i]} + ${trigs[j]}`
              pairCounts.set(key, (pairCounts.get(key) || 0) + 1)
            }
          }
        }
        const topPairs = [...pairCounts.entries()]
          .sort((a, b) => b[1] - a[1])
          .slice(0, 10)
        if (topPairs.length === 0) return null
        const maxPairCount = topPairs[0][1]
        return (
          <div>
            <h3 className="text-[10px] text-amber font-bold uppercase tracking-wider mb-2">
              Trigger Co-occurrence
            </h3>
            <div className="space-y-1">
              {topPairs.map(([pair, count]) => {
                const pct = Math.round((count / maxPairCount) * 100)
                return (
                  <div key={pair} className="flex items-center gap-2">
                    <span className="text-[11px] text-fg w-36 truncate">{pair}</span>
                    <div className="flex-1 h-2 bg-bg-secondary">
                      <div
                        className="h-full bg-rust"
                        style={{ width: `${pct}%`, opacity: 0.7 }}
                      />
                    </div>
                    <span className="text-[10px] text-fg-dim w-4 text-right">{count}</span>
                  </div>
                )
              })}
            </div>
          </div>
        )
      })()}

      {/* Day of week distribution */}
      {(() => {
        const dayCounts = [0, 0, 0, 0, 0, 0, 0]
        for (const ev of events) {
          const d = new Date(ev.date + 'T00:00:00')
          dayCounts[d.getDay()]++
        }
        // Reorder to Mon-Sun
        const ordered = [
          { day: 'Mon', count: dayCounts[1] },
          { day: 'Tue', count: dayCounts[2] },
          { day: 'Wed', count: dayCounts[3] },
          { day: 'Thu', count: dayCounts[4] },
          { day: 'Fri', count: dayCounts[5] },
          { day: 'Sat', count: dayCounts[6] },
          { day: 'Sun', count: dayCounts[0] },
        ]
        const maxDayCount = Math.max(...ordered.map(d => d.count))
        return (
          <div>
            <h3 className="text-[10px] text-amber font-bold uppercase tracking-wider mb-2">
              Day of Week
            </h3>
            <div className="space-y-1">
              {ordered.map(({ day, count }) => {
                const pct = maxDayCount > 0 ? Math.round((count / maxDayCount) * 100) : 0
                return (
                  <div key={day} className="flex items-center gap-2">
                    <span className="text-[10px] text-fg-dim w-8">{day}</span>
                    <div className="flex-1 h-2 bg-bg-secondary">
                      <div
                        className="h-full bg-cyan"
                        style={{ width: `${pct}%`, opacity: 0.7 }}
                      />
                    </div>
                    <span className="text-[10px] text-fg-dim w-4 text-right">{count}</span>
                  </div>
                )
              })}
            </div>
          </div>
        )
      })()}

      {/* Type progression timeline (dot plot) */}
      {(() => {
        const activeTypes = SEIZURE_TYPES.filter(t => typeCounts.get(t))
        if (activeTypes.length === 0 || sorted.length < 2) return null
        const startMs = new Date(firstDate).getTime()
        const endMs = new Date(lastDate).getTime()
        const rangeMs = endMs - startMs
        if (rangeMs <= 0) return null
        return (
          <div>
            <h3 className="text-[10px] text-amber font-bold uppercase tracking-wider mb-2">
              Type Progression
            </h3>
            <div className="space-y-2">
              {activeTypes.map(type => (
                <div key={type} className="flex items-center gap-2">
                  <span className="text-[10px] text-fg w-20 truncate">
                    {TYPE_LABELS[type]}
                  </span>
                  <div className="flex-1 h-4 bg-bg-secondary relative">
                    {sorted
                      .filter(ev => ev.type === type)
                      .map(ev => {
                        const evMs = new Date(ev.date).getTime()
                        const pct = ((evMs - startMs) / rangeMs) * 100
                        return (
                          <div
                            key={ev.id}
                            className="absolute top-0.5 w-2 h-2 rounded-full"
                            style={{
                              left: `${pct}%`,
                              backgroundColor: TYPE_COLORS[type],
                            }}
                            title={`${ev.date} - ${TYPE_LABELS[type]}`}
                          />
                        )
                      })}
                  </div>
                </div>
              ))}
            </div>
            <div className="flex justify-between text-[9px] text-fg-dim mt-1">
              <span>{firstDate}</span>
              <span>{lastDate}</span>
            </div>
          </div>
        )
      })()}

      {/* Cumulative frequency curve */}
      {sorted.length > 1 && (() => {
        const startMs = new Date(firstDate).getTime()
        const endMs = new Date(lastDate).getTime()
        const rangeMs = endMs - startMs
        if (rangeMs <= 0) return null
        // Build stepped cumulative data: each bar = cumulative count at that event
        const totalEvents = sorted.length
        return (
          <div>
            <h3 className="text-[10px] text-amber font-bold uppercase tracking-wider mb-2">
              Cumulative Frequency
            </h3>
            <div className="flex items-end gap-0 h-20 bg-bg-secondary">
              {sorted.map((ev, i) => {
                const evMs = new Date(ev.date).getTime()
                // Width: distance to next event (or to end)
                const nextMs = i < sorted.length - 1
                  ? new Date(sorted[i + 1].date).getTime()
                  : endMs
                const wPct = Math.max(1, ((nextMs - evMs) / rangeMs) * 100)
                const hPct = ((i + 1) / totalEvents) * 100
                return (
                  <div
                    key={ev.id}
                    className="bg-amber self-end"
                    style={{
                      width: `${wPct}%`,
                      height: `${hPct}%`,
                      opacity: 0.6,
                    }}
                    title={`${ev.date}: ${i + 1} total`}
                  />
                )
              })}
            </div>
            <div className="flex justify-between text-[9px] text-fg-dim mt-1">
              <span>{firstDate}</span>
              <span>{sorted.length} events</span>
              <span>{lastDate}</span>
            </div>
          </div>
        )
      })()}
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
