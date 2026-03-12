export const SEIZURE_TYPES = [
  'focal-aware',
  'focal-impaired',
  'tonic-clonic',
  'myoclonic',
  'absence',
  'near-miss',
  'unknown',
] as const

export type SeizureType = typeof SEIZURE_TYPES[number]

export const TYPE_LABELS: Record<SeizureType, string> = {
  'focal-aware': 'Focal Aware',
  'focal-impaired': 'Focal Impaired',
  'tonic-clonic': 'Tonic-Clonic',
  'myoclonic': 'Myoclonic',
  'absence': 'Absence',
  'near-miss': 'Near-Miss',
  'unknown': 'Unknown',
}

export const TYPE_COLORS: Record<SeizureType, string> = {
  'focal-aware': 'var(--color-cyan)',
  'focal-impaired': 'var(--color-amber)',
  'tonic-clonic': 'var(--color-blood)',
  'myoclonic': 'var(--color-rust)',
  'absence': 'var(--color-pine-bright)',
  'near-miss': 'var(--color-fg-dim)',
  'unknown': 'var(--color-border)',
}

export interface SeizureEvent {
  id: number
  date: string // YYYY-MM-DD
  label: string
  type: SeizureType
  triggers: string[]
  features: string
  duration: string | null
  after: string | null
  note: string | null
  journal: string | null
}
