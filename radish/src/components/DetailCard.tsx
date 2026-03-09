import type { Word, Morpheme } from '../engine/types'
import { FAMILY_COLORS } from '../engine/types'

interface DetailCardProps {
  word: Word | null
}

const MORPHEME_COLORS: Record<Morpheme['type'], { bg: string; text: string; label: string }> = {
  prefix: { bg: 'var(--color-prefix-light)', text: 'var(--color-prefix)', label: 'prefix' },
  root: { bg: 'var(--color-root-light)', text: 'var(--color-root)', label: 'root' },
  suffix: { bg: 'var(--color-suffix-light)', text: 'var(--color-suffix)', label: 'suffix' },
  infix: { bg: 'var(--color-infix-light)', text: 'var(--color-infix)', label: 'infix' },
}

const CONFIDENCE_STYLES = {
  high: { bg: 'var(--color-high)', label: 'High confidence' },
  medium: { bg: 'var(--color-medium)', label: 'Medium confidence' },
  low: { bg: 'var(--color-low)', label: 'Low confidence' },
}

export function DetailCard({ word }: DetailCardProps) {
  if (!word) {
    return (
      <div className="h-full flex items-center justify-center">
        <p className="text-[var(--color-fg-dim)] text-sm text-center px-4">
          Select a word to see its details
        </p>
      </div>
    )
  }

  const confidence = CONFIDENCE_STYLES[word.etymology.confidence]

  return (
    <div className="space-y-4" style={{ overflowWrap: 'break-word', wordBreak: 'break-word' }}>
      {/* Header */}
      <div>
        <h2 className="font-mono text-xl font-bold tracking-tight text-[var(--color-pine-bright)]">
          {word.lemma}
        </h2>
        {word.pronunciation && (
          <p className="font-mono text-sm text-[var(--color-fg-dim)] mt-0.5">
            /{word.pronunciation}/
          </p>
        )}
      </div>

      {/* Morpheme decomposition */}
      {word.morphemes.length > 0 && (
        <div>
          <h3 className="text-xs font-medium uppercase tracking-wider text-[var(--color-fg-dim)] mb-2">
            Morphemes
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {word.morphemes.map((m) => {
              const style = MORPHEME_COLORS[m.type]
              return (
                <button
                  key={m.id}
                  title={`${m.type}: "${m.meaning}" (${m.origin_language.name})`}
                  className="px-2.5 py-1 rounded text-sm font-mono font-medium transition-transform hover:scale-105 cursor-pointer"
                  style={{
                    backgroundColor: style.bg,
                    color: style.text,
                  }}
                >
                  <span className="font-semibold">{m.form}</span>
                  <span className="ml-1 text-xs opacity-70">{style.label}</span>
                </button>
              )
            })}
          </div>
        </div>
      )}

      {/* Definitions */}
      {word.definitions.length > 0 && (
        <div>
          <h3 className="text-xs font-medium uppercase tracking-wider text-[var(--color-fg-dim)] mb-2">
            Definitions
          </h3>
          <ol className="space-y-1.5">
            {word.definitions.slice(0, 4).map((def, i) => (
              <li key={i} className="text-sm leading-snug text-[var(--color-fg)]">
                <span className="inline-block font-mono text-xs text-[var(--color-sand)] bg-[var(--color-bg-secondary)] rounded px-1 py-0.5 mr-1.5 border border-[var(--color-border)]">
                  {def.pos}
                </span>
                {def.gloss}
              </li>
            ))}
          </ol>
        </div>
      )}

      {/* Etymology narrative */}
      {word.etymology.notes && (
        <div>
          <h3 className="text-xs font-medium uppercase tracking-wider text-[var(--color-fg-dim)] mb-2">
            Etymology
          </h3>
          <p className="font-mono italic text-sm text-[var(--color-fg)] leading-relaxed">
            {word.etymology.notes}
          </p>
        </div>
      )}

      {/* Confidence badge */}
      <div className="flex items-center gap-2">
        <div
          className="w-2 h-2 rounded-full"
          style={{ backgroundColor: confidence.bg }}
        />
        <span className="text-xs text-[var(--color-fg-dim)]">
          {confidence.label}
        </span>
      </div>

      {/* Language family indicator */}
      <div className="flex items-center gap-2 text-xs text-[var(--color-fg-dim)]">
        <div
          className="w-3 h-3 rounded-sm"
          style={{ backgroundColor: FAMILY_COLORS[word.language.family] }}
        />
        {word.language.name} ({word.language.family})
      </div>

      {/* Wiktionary link */}
      <a
        href={`https://en.wiktionary.org/wiki/${encodeURIComponent(word.lemma)}`}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1 text-xs text-[var(--color-pine-dim)] hover:text-[var(--color-pine-bright)] transition-colors"
      >
        <span className="text-[var(--color-pine-dim)]">{'\u2192'}</span> View on Wiktionary
      </a>
    </div>
  )
}
