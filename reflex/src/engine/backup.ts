import { SEIZURE_TYPES } from './types.ts'
import type { SeizureEvent } from './types.ts'

export function localDate(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function createBackup(events: SeizureEvent[]): string {
  return JSON.stringify({ format: 'reflex-backup', version: 1, events }, null, 2)
}

/** Validate the whole backup before replacing any persisted events. */
export function parseBackup(text: string): SeizureEvent[] {
  const data = JSON.parse(text)
  if (data?.format !== 'reflex-backup' || data.version !== 1 || !Array.isArray(data.events)) {
    throw new Error('Expected a Reflex version 1 backup.')
  }
  const ids = new Set<number>()
  for (const event of data.events) {
    const validDate = typeof event?.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(event.date)
      && Number.isFinite(Date.parse(event.date))
      && new Date(event.date).toISOString().slice(0, 10) === event.date
    if (!event || !Number.isSafeInteger(event.id) || event.id < 0 || ids.has(event.id)
      || !validDate || typeof event.label !== 'string' || !event.label.trim()
      || !SEIZURE_TYPES.includes(event.type) || !Array.isArray(event.triggers)
      || !event.triggers.every((v: unknown) => typeof v === 'string')
      || typeof event.features !== 'string'
      || !['duration', 'after', 'note', 'journal'].every(key => event[key] === null || typeof event[key] === 'string')) {
      throw new Error('Backup contains an invalid event or duplicate event ID. Nothing was restored.')
    }
    ids.add(event.id)
  }
  return data.events
}
