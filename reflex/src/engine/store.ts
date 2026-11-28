import type { SeizureEvent } from './types'

const STORAGE_KEY = 'reflex-seizure-data'

const SEED_DATA: SeizureEvent[] = [
  {
    id: 1, date: '2025-06-19',
    label: 'Heat-related "heat stroke" / suspected focal seizure',
    type: 'focal-impaired',
    triggers: ['heat'],
    features: 'incoherent behavior; inappropriate laughter; hallucinated music; "odd" mentation',
    duration: 'a few hours (estimate)',
    after: 'no clear post-ictal haze; resolved with sleep + cool water',
    note: null, journal: null,
  },
  {
    id: 2, date: '2025-08-03',
    label: 'Club event (partial aware / impaired awareness at times)',
    type: 'focal-impaired',
    triggers: ['psychedelics', 'flashing lights', 'loud noise'],
    features: 'stumbling; limited awareness; confusion; manic quality; pulled out by friend',
    duration: 'unclear (estimate)',
    after: 'brief post-ictal state; hypergraphia afterward',
    note: null, journal: null,
  },
  {
    id: 3, date: '2025-10-19',
    label: 'Motor event with fear/panic',
    type: 'focal-impaired',
    triggers: ['sleep deprivation', 'sex', 'weed'],
    features: 'shaking/convulsions; couldn\'t move or talk; mostly aware; intense fear/panic',
    duration: '~2 minutes',
    after: 'intense hypergraphia before and after',
    note: null, journal: null,
  },
  {
    id: 4, date: '2025-11-01',
    label: 'Concert event (left-sided motor signs)',
    type: 'focal-aware',
    triggers: ['concert lights', 'dancing', 'heat'],
    features: 'euphoric + religious "splendor"; fully aware; slumped over; laughing/mania; left leg jerking; left arm weakness',
    duration: '~10 minutes',
    after: 'not specified',
    note: null, journal: null,
  },
  {
    id: 5, date: '2025-12-13',
    label: 'Psychedelics + lights/noise; immobility with euphoria',
    type: 'focal-impaired',
    triggers: ['psychedelics', 'lights', 'loud noise'],
    features: 'sat/cuddled during; didn\'t realize it was a seizure; couldn\'t move; incredibly euphoric',
    duration: 'unclear (estimate)',
    after: 'long post-ictal depression; lots of hypergraphia',
    note: null, journal: null,
  },
  {
    id: 6, date: '2025-12-25',
    label: 'Focal partial aware → lapse of memory; limp',
    type: 'focal-impaired',
    triggers: ['sleep deprivation', 'arousal'],
    features: 'began focal/aware then memory lapse; couldn\'t move; went limp',
    duration: '~3 minutes',
    after: 'post-ictal confusion + emotionality; lots of writing afterward',
    note: null, journal: null,
  },
  {
    id: 7, date: '2026-01-22',
    label: 'Classroom event (auditory overload)',
    type: 'focal-impaired',
    triggers: ['classroom noise'],
    features: 'built slowly with aura-like sensory changes; difficulty thinking/speaking; imbalance; left class',
    duration: '~4 minutes',
    after: 'hypergraphia before and after',
    note: null, journal: 'Classroom Seizure',
  },
  {
    id: 8, date: '2026-01-23',
    label: 'Near-miss (~8:00pm)',
    type: 'near-miss',
    triggers: [],
    features: 'felt it coming on, heavy eye and mild visual changes, slurring speech',
    duration: null,
    after: 'laid down, counted backwards, took edible; went away',
    note: null, journal: null,
  },
  {
    id: 9, date: '2026-02-09',
    label: 'First myoclonic (skateboarding/Daft Punk)',
    type: 'myoclonic',
    triggers: ['fatigue', 'emotional distress', 'exercise'],
    features: 'aware; skateboarding; dancing to Daft Punk; fell in grass',
    duration: '~2 minutes',
    after: null,
    note: 'first of two back-to-back', journal: 'Two Quarter Inches',
  },
  {
    id: 10, date: '2026-02-09',
    label: 'Second myoclonic (bathroom floor)',
    type: 'myoclonic',
    triggers: ['fatigue', 'emotional distress', 'exercise'],
    features: 'aware; second event; on bathroom floor',
    duration: '~4 minutes',
    after: 'tired for a week; horrible executive functioning',
    note: 'second of two back-to-back', journal: 'Two Quarter Inches',
  },
  {
    id: 11, date: '2026-02-15',
    label: 'Seizure on THC during sex',
    type: 'focal-aware',
    triggers: ['THC', 'sex'],
    features: 'short, aware; lots of visual snow; immediate sense of regret, not euphoric; scary',
    duration: null,
    after: 'little tired the next few days; no issues functioning',
    note: null, journal: null,
  },
]

export function loadEvents(): SeizureEvent[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) return parsed
    }
  } catch {}
  // Seed with existing data on first load
  try {
    saveEvents(SEED_DATA)
  } catch {
    // Browsers may disable storage; initialization should still render the app.
  }
  return SEED_DATA
}

export function saveEvents(events: SeizureEvent[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(events))
}

export function nextId(events: SeizureEvent[]): number {
  return events.length === 0 ? 1 : Math.max(...events.map(e => e.id)) + 1
}
