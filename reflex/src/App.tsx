import { createBackup, parseBackup, localDate } from './engine/backup'
import { useState, useCallback, useMemo, useRef, useEffect } from 'react'
import type { SeizureEvent } from './engine/types'
import { loadEvents, saveEvents } from './engine/store'
import { EventLog } from './components/EventLog'
import { EventDetail } from './components/EventDetail'
import { StatsPanel } from './components/StatsPanel'
import { AddEvent } from './components/AddEvent'
import { TuiShell, TuiHeader } from './components/TuiShell'

type View = 'log' | 'stats'

function App() {
  const [events, setEvents] = useState<SeizureEvent[]>(() => loadEvents())
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [activeView, setActiveView] = useState<View>('log')
  const [showAdd, setShowAdd] = useState(false)

  const [error, setError] = useState<string | null>(null)
  const restoreInput = useRef<HTMLInputElement>(null)
  const logPaneRef = useRef<HTMLElement>(null)
  const detailPaneRef = useRef<HTMLElement>(null)

  const tuiPanes = useMemo(() => [
    { name: 'log', ref: logPaneRef },
    { name: 'detail', ref: detailPaneRef },
  ], [])

  useEffect(() => {
    const keydown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || (event.target as HTMLElement).closest('input, textarea, select, button, a, [contenteditable="true"], dialog, [role="dialog"]')) return
      if (event.key === 'n') setShowAdd(true)
      if (event.key === '1') { setActiveView('log'); setShowAdd(false) }
      if (event.key === '2') { setActiveView('stats'); setShowAdd(false) }
    }
    window.addEventListener('keydown', keydown)
    return () => window.removeEventListener('keydown', keydown)
  }, [])

  const tuiShortcuts = useMemo(() => [
    {
      category: 'Reflex',
      items: [
        { keys: ['n'], description: 'New event' },
        { keys: ['1'], description: 'Log view' },
        { keys: ['2'], description: 'Stats view' },
      ],
    },
  ], [])

  const selectedEvent = events.find(e => e.id === selectedId) ?? null

  const persistEvents = useCallback((next: SeizureEvent[]) => {
    try {
      saveEvents(next)
      setEvents(next)
      setError(null)
      return true
    } catch {
      setError('Changes could not be saved. Browser storage is unavailable or full. Export a backup before closing.')
      return false
    }
  }, [])

  const handleAddEvent = useCallback((event: SeizureEvent) => {
    if (persistEvents([...events, event])) {
      setShowAdd(false)
      setSelectedId(event.id)
    }
  }, [events, persistEvents])

  const handleDeleteEvent = useCallback((id: number) => {
    if (persistEvents(events.filter(event => event.id !== id)) && selectedId === id) setSelectedId(null)
  }, [events, selectedId, persistEvents])

  const handleBackup = () => {
    const url = URL.createObjectURL(new Blob([createBackup(events)], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `reflex-backup-${localDate()}.json`
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const handleRestore = async (input: HTMLInputElement) => {
    const file = input.files?.[0]
    if (!file) return
    try {
      const restored = parseBackup(await file.text())
      if (!window.confirm(`Replace the current log with ${restored.length} events from this backup?`)) return
      if (persistEvents(restored)) {
        setSelectedId(null)
        setShowAdd(false)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not read backup.')
    } finally { input.value = '' }
  }

  return (
    <div className="project-app w-full bg-bg">
      {/* Header */}
      <TuiHeader appName="reflex">
        <nav className="flex gap-1">
          <button
            onClick={() => { setActiveView('log'); setShowAdd(false) }}
            className={`px-3 py-1 text-xs uppercase tracking-widest transition-colors cursor-pointer ${
              activeView === 'log'
                ? 'text-cyan border-b border-rust'
                : 'text-fg-dim hover:text-cyan'
            }`}
          >
            Log
          </button>
          <button
            onClick={() => { setActiveView('stats'); setShowAdd(false) }}
            className={`px-3 py-1 text-xs uppercase tracking-widest transition-colors cursor-pointer ${
              activeView === 'stats'
                ? 'text-cyan border-b border-rust'
                : 'text-fg-dim hover:text-cyan'
            }`}
          >
            Stats
          </button>
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <button onClick={handleBackup} className="text-xs cursor-pointer">Export backup</button>
          <button onClick={() => restoreInput.current?.click()} className="text-xs cursor-pointer">Restore backup</button>
          <input ref={restoreInput} type="file" accept=".json,application/json" className="hidden"
            onChange={e => { void handleRestore(e.currentTarget) }} />
          <button
            onClick={() => setShowAdd(!showAdd)}
            className="px-3 py-1 text-xs uppercase tracking-widest text-fg-dim hover:text-cyan transition-colors cursor-pointer"
          >
            {showAdd ? '- cancel' : '+ event'}
          </button>
        </div>
      </TuiHeader>

      {error && <p role="alert" className="px-4 py-2 text-xs text-blood">{error}</p>}
      {/* Main */}
      <main className="flex-1 min-h-0 overflow-hidden">
        {showAdd ? (
          <div className="h-full max-w-lg mx-auto">
            <AddEvent
              events={events}
              onAdd={handleAddEvent}
              onCancel={() => setShowAdd(false)}
            />
          </div>
        ) : activeView === 'stats' ? (
          <div className="h-full max-w-2xl mx-auto">
            <StatsPanel events={events} />
          </div>
        ) : (
          <div
            className="reflex-workspace h-full"
            style={{
              display: 'grid',
              gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1.5fr)',
              overflow: 'hidden',
            }}
          >
            {/* Left: Event log */}
            <section
              ref={logPaneRef}
              tabIndex={-1}
              className="border-r border-border overflow-hidden outline-none"
            >
              <EventLog
                events={events}
                selectedId={selectedId}
                onSelect={setSelectedId}
              />
            </section>

            {/* Right: Event detail */}
            <section
              ref={detailPaneRef}
              tabIndex={-1}
              className="overflow-hidden outline-none"
            >
              {selectedEvent ? (
                <div className="h-full flex flex-col">
                  <EventDetail event={selectedEvent} />
                  <div className="px-4 pb-3 shrink-0">
                    <button
                      onClick={() => handleDeleteEvent(selectedEvent.id)}
                      className="text-[10px] text-fg-dim hover:text-blood transition-colors cursor-pointer uppercase tracking-wider"
                    >
                      delete event
                    </button>
                  </div>
                </div>
              ) : (
                <EventDetail event={null} />
              )}
            </section>
          </div>
        )}
      </main>

      <TuiShell appName="reflex" panes={tuiPanes} shortcuts={tuiShortcuts} />
    </div>
  )
}

export default App
