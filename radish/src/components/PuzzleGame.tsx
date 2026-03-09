import { useState, useCallback } from 'react'
import type { MorphemeTile, PuzzleChallenge, PuzzleResult } from '../engine/types'
import { FAMILY_COLORS } from '../engine/types'
import { generateBuildPuzzle, evaluateArrangement } from '../engine/puzzle'

const TOTAL_PUZZLES = 20

// Morpheme count per puzzle number (1-indexed)
function morphemeCountForPuzzle(n: number): number {
  if (n <= 5) return 2
  if (n <= 10) return 3
  if (n <= 15) return 4
  return 5
}

const TIER_LABELS: Record<number, string> = {
  2: 'Doublets',
  3: 'Triples',
  4: 'Quads',
  5: 'Quints',
}

// Max possible score: 20 * (5*2 + 5*3 + 5*4 + 5*5) = 20 * 70 = 1400
const MAX_SCORE = 1400

const RARITY_BORDER: Record<MorphemeTile['rarity'], string> = {
  common: 'border-[var(--color-border)]',
  uncommon: 'border-[var(--color-pine-dim)]',
  rare: 'border-[var(--color-sand)] border-double',
}

interface TierScore {
  earned: number
  possible: number
  correctMorphemes: number
  totalMorphemes: number
}

type GamePhase = 'start' | 'playing' | 'finished'

function TileComponent({
  tile,
  onClick,
  selected,
  dimmed,
  correctness,
  size = 'normal',
}: {
  tile: MorphemeTile
  onClick?: () => void
  selected?: boolean
  dimmed?: boolean
  correctness?: boolean | null
  size?: 'normal' | 'small'
}) {
  const m = tile.morpheme
  const familyColor = FAMILY_COLORS[m.origin_language.family]
  const borderClass = RARITY_BORDER[tile.rarity]
  const isSmall = size === 'small'

  let correctnessClass = ''
  if (correctness === true) correctnessClass = 'ring-2 ring-[var(--color-sage)] bg-[var(--color-sage)]/15'
  else if (correctness === false) correctnessClass = 'ring-2 ring-[var(--color-blood)]/60 bg-[var(--color-blood)]/10'

  return (
    <button
      onClick={onClick}
      className={`
        relative border cursor-pointer
        transition-all active:translate-y-px
        bg-[var(--color-bg-secondary)] hover:bg-[var(--color-pine-dim)]/10
        ${borderClass}
        ${selected ? 'ring-2 ring-[var(--color-pine)]' : ''}
        ${dimmed ? 'opacity-30 pointer-events-none' : ''}
        ${correctnessClass}
        ${isSmall ? 'px-3 py-2' : 'px-4 py-3'}
      `}
    >
      {tile.rarity !== 'common' && (
        <div className="absolute -top-1 -right-1 w-2 h-2" style={{
          backgroundColor: tile.rarity === 'rare' ? 'var(--color-amber)' : 'var(--color-fg-dim)',
        }} />
      )}

      <div className={`font-mono font-bold tracking-tight text-[var(--color-fg-bright)] ${isSmall ? 'text-base' : 'text-lg'}`}>
        {m.form}
      </div>

      <div className="flex items-center gap-1.5 mt-1">
        <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--color-fg-dim)]">
          {m.type}
        </span>
        <span
          className="w-2 h-2"
          style={{ backgroundColor: familyColor }}
          title={m.origin_language.name}
        />
        <span className="text-[10px] text-[var(--color-fg-dim)]">
          {m.origin_language.name}
        </span>
      </div>
    </button>
  )
}

function AssembledPreview({ tiles }: { tiles: MorphemeTile[] }) {
  if (tiles.length === 0) return null
  const word = tiles
    .map(t => t.morpheme.form.replace(/^-|-$/g, ''))
    .join('')
  return (
    <div className="mt-2 text-center">
      <span className="font-mono text-base font-bold tracking-tight text-[var(--color-cyan)]">
        {word}
      </span>
    </div>
  )
}

function ScoreBar({ score, puzzleNumber }: { score: number; puzzleNumber: number }) {
  const mc = morphemeCountForPuzzle(puzzleNumber)
  const tierLabel = TIER_LABELS[mc]
  return (
    <div className="flex items-center justify-between mb-4 px-1">
      <div className="flex items-center gap-3">
        <span className="font-mono text-sm text-[var(--color-fg-dim)]">
          {puzzleNumber}/{TOTAL_PUZZLES}
        </span>
        <span className="font-mono text-xs uppercase tracking-wider text-[var(--color-cyan)]">
          {tierLabel}
        </span>
        <span className="font-mono text-xs text-[var(--color-fg-dim)]">
          ({mc} morphemes)
        </span>
      </div>
      <div className="font-mono text-sm text-[var(--color-sand-bright)]">
        {score} pts
      </div>
    </div>
  )
}

function StartScreen({ onBegin }: { onBegin: () => void }) {
  return (
    <div className="max-w-lg mx-auto py-10 px-4">
      <h1 className="font-mono text-sm font-bold tracking-[0.3em] uppercase text-[var(--color-fg-bright)] mb-1">
        ROOT FORGE
      </h1>
      <p className="font-mono text-xs text-[var(--color-fg-dim)] mb-6">
        20 puzzles. Build words from morphemes. Difficulty scales from doublets to quints.
      </p>

      <div className="border border-[var(--color-border)] bg-[var(--color-bg-secondary)] mb-6">
        <div className="px-3 py-1.5 border-b border-[var(--color-border)]">
          <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--color-fg-dim)]">Structure</span>
        </div>
        <div className="px-3 py-2 space-y-1">
          {[2, 3, 4, 5].map(mc => (
            <div key={mc} className="font-mono text-xs text-[var(--color-fg-dim)] flex items-center gap-2">
              <span className="w-16 text-right text-[var(--color-cyan)]">{TIER_LABELS[mc]}</span>
              <span className="text-[var(--color-border)]">|</span>
              <span>{mc} morphemes x 5 puzzles</span>
            </div>
          ))}
        </div>
      </div>

      <button
        onClick={onBegin}
        className="px-6 py-2 border border-[var(--color-border)] text-[var(--color-fg-bright)] bg-transparent
          font-mono text-xs uppercase tracking-wider hover:border-[var(--color-cyan)] hover:text-[var(--color-cyan)] transition-colors cursor-pointer"
      >
        Begin
      </button>
    </div>
  )
}

function FinalScreen({
  score,
  tierScores,
  onPlayAgain,
}: {
  score: number
  tierScores: Record<number, TierScore>
  onPlayAgain: () => void
}) {
  const pct = Math.round((score / MAX_SCORE) * 100)

  let grade: string
  if (pct >= 90) grade = 'Etymologist'
  else if (pct >= 70) grade = 'Wordsmith'
  else if (pct >= 50) grade = 'Apprentice'
  else if (pct >= 30) grade = 'Novice'
  else grade = 'Seedling'

  return (
    <div className="max-w-lg mx-auto py-6 px-4">
      {/* Screenshot-friendly card */}
      <div className="border border-[var(--color-border)] bg-[var(--color-bg-secondary)] mb-6">
        <div className="px-4 py-2 border-b border-[var(--color-border)] flex items-center justify-between">
          <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--color-fg-dim)]">Results</span>
          <span className="font-mono text-xs text-[var(--color-amber)]">{grade}</span>
        </div>
        <div className="px-4 py-4">
          <div className="flex items-baseline gap-2 mb-4">
            <span className="font-mono text-2xl font-bold text-[var(--color-fg-bright)]">{score}</span>
            <span className="font-mono text-xs text-[var(--color-fg-dim)]">/ {MAX_SCORE} ({pct}%)</span>
          </div>

          <div className="border-t border-[var(--color-border)] pt-3">
            <div className="grid grid-cols-4 gap-2">
              {[2, 3, 4, 5].map(mc => {
                const ts = tierScores[mc] || { earned: 0, possible: 0, correctMorphemes: 0, totalMorphemes: 0 }
                return (
                  <div key={mc}>
                    <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--color-fg-dim)] mb-1">
                      {TIER_LABELS[mc]}
                    </div>
                    <div className="font-mono text-sm text-[var(--color-fg-bright)]">
                      {ts.correctMorphemes}/{ts.totalMorphemes}
                    </div>
                    <div className="font-mono text-[10px] text-[var(--color-fg-dim)]">
                      {ts.earned} pts
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </div>

      <button
        onClick={onPlayAgain}
        className="px-6 py-2 border border-[var(--color-border)] text-[var(--color-fg-bright)] bg-transparent
          font-mono text-xs uppercase tracking-wider hover:border-[var(--color-cyan)] hover:text-[var(--color-cyan)] transition-colors cursor-pointer"
      >
        Play Again
      </button>
    </div>
  )
}

export function PuzzleGame() {
  const [phase, setPhase] = useState<GamePhase>('start')
  const [puzzleNumber, setPuzzleNumber] = useState(1)
  const [score, setScore] = useState(0)
  const [tierScores, setTierScores] = useState<Record<number, TierScore>>({
    2: { earned: 0, possible: 0, correctMorphemes: 0, totalMorphemes: 0 },
    3: { earned: 0, possible: 0, correctMorphemes: 0, totalMorphemes: 0 },
    4: { earned: 0, possible: 0, correctMorphemes: 0, totalMorphemes: 0 },
    5: { earned: 0, possible: 0, correctMorphemes: 0, totalMorphemes: 0 },
  })
  const [challenge, setChallenge] = useState<PuzzleChallenge | null>(null)
  const [placed, setPlaced] = useState<MorphemeTile[]>([])
  const [result, setResult] = useState<PuzzleResult | null>(null)

  const startGame = useCallback(() => {
    setPuzzleNumber(1)
    setScore(0)
    setTierScores({
      2: { earned: 0, possible: 0, correctMorphemes: 0, totalMorphemes: 0 },
      3: { earned: 0, possible: 0, correctMorphemes: 0, totalMorphemes: 0 },
      4: { earned: 0, possible: 0, correctMorphemes: 0, totalMorphemes: 0 },
      5: { earned: 0, possible: 0, correctMorphemes: 0, totalMorphemes: 0 },
    })
    setResult(null)
    setPlaced([])
    const mc = morphemeCountForPuzzle(1)
    setChallenge(generateBuildPuzzle(mc))
    setPhase('playing')
  }, [])

  const advancePuzzle = useCallback(() => {
    const next = puzzleNumber + 1
    if (next > TOTAL_PUZZLES) {
      setPhase('finished')
      return
    }
    setPuzzleNumber(next)
    setResult(null)
    setPlaced([])
    const mc = morphemeCountForPuzzle(next)
    setChallenge(generateBuildPuzzle(mc))
  }, [puzzleNumber])

  if (phase === 'start') {
    return <StartScreen onBegin={startGame} />
  }

  if (phase === 'finished') {
    return <FinalScreen score={score} tierScores={tierScores} onPlayAgain={startGame} />
  }

  if (!challenge) {
    const mc = morphemeCountForPuzzle(puzzleNumber)
    setChallenge(generateBuildPuzzle(mc))
    return null
  }

  const placedIds = new Set(placed.map(t => t.morpheme.id))

  const addTile = (tile: MorphemeTile) => {
    if (result) return
    if (placedIds.has(tile.morpheme.id)) return
    setPlaced(prev => [...prev, tile])
  }

  const removeTile = (index: number) => {
    if (result) return
    setPlaced(prev => prev.filter((_, i) => i !== index))
  }

  const handleSubmit = () => {
    if (placed.length === 0 || !challenge || result) return
    const playerIds = placed.map(t => t.morpheme.id)
    const r = evaluateArrangement(challenge, playerIds)
    setResult(r)
    setScore(prev => prev + r.pointsEarned)

    const mc = morphemeCountForPuzzle(puzzleNumber)
    setTierScores(prev => ({
      ...prev,
      [mc]: {
        earned: prev[mc].earned + r.pointsEarned,
        possible: prev[mc].possible + r.pointsPossible,
        correctMorphemes: prev[mc].correctMorphemes + r.morphemeResults.filter(Boolean).length,
        totalMorphemes: prev[mc].totalMorphemes + r.morphemeResults.length,
      },
    }))
  }

  // Build per-tile correctness map for result display
  const tileCorrectness: Map<number, boolean> = new Map()
  if (result) {
    result.morphemeResults.forEach((correct, i) => {
      if (i < placed.length) tileCorrectness.set(i, correct)
    })
  }

  return (
    <div className="max-w-3xl mx-auto w-full">
      <ScoreBar score={score} puzzleNumber={puzzleNumber} />

      {challenge.targetMeaning && (
        <div className="mb-4 p-3 bg-[var(--color-bg-secondary)] border-l-2 border-[var(--color-pine)]">
          <p className="text-xs uppercase tracking-wider text-[var(--color-amber)] font-bold mb-0.5">
            Target meaning
          </p>
          <p className="font-mono text-sm italic text-[var(--color-amber)]">
            "{challenge.targetMeaning}"
          </p>
        </div>
      )}

      <p className="text-sm text-[var(--color-fg-dim)] mb-3 font-mono">
        Select and arrange morphemes to build a word that expresses the target meaning.
      </p>

      <p className="text-xs uppercase tracking-wider text-[var(--color-amber)] font-bold mb-1.5 font-mono">
        Available morphemes
      </p>
      <div className="flex flex-wrap gap-2 mb-4">
        {challenge.morphemes.map(tile => (
          <TileComponent
            key={tile.morpheme.id}
            tile={tile}
            onClick={() => addTile(tile)}
            dimmed={placedIds.has(tile.morpheme.id)}
          />
        ))}
      </div>

      <p className="text-xs uppercase tracking-wider text-[var(--color-amber)] font-bold mb-1.5 font-mono">
        Your word {placed.length > 0 && <span className="normal-case italic">(click to remove)</span>}
      </p>
      <div className="min-h-[60px] p-2.5 border border-dashed border-[var(--color-border)] bg-[var(--color-bg-secondary)]">
        {placed.length === 0 ? (
          <span className="text-sm text-[var(--color-fg-dim)] italic font-mono">
            Click tiles above to start building
          </span>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            {placed.map((tile, i) => (
              <TileComponent
                key={`${tile.morpheme.id}-${i}`}
                tile={tile}
                onClick={() => removeTile(i)}
                size="small"
                correctness={tileCorrectness.has(i) ? tileCorrectness.get(i) ?? null : null}
              />
            ))}
          </div>
        )}
        <AssembledPreview tiles={placed} />
      </div>

      <div className="mt-3 flex items-start gap-4">
        <div className="flex items-center gap-3 shrink-0">
          <button
            onClick={handleSubmit}
            disabled={placed.length === 0 || !!result}
            className="px-5 py-1.5 border border-[var(--color-border)] text-[var(--color-fg-bright)] bg-transparent
              font-mono text-xs uppercase tracking-wider hover:border-[var(--color-cyan)] hover:text-[var(--color-cyan)] transition-colors cursor-pointer
              disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Check
          </button>

          {!result && placed.length > 0 && (
            <button
              onClick={() => setPlaced([])}
              className="px-4 py-1.5 text-sm font-mono text-[var(--color-fg-dim)] hover:text-[var(--color-pine-bright)]
                transition-colors cursor-pointer"
            >
              Clear
            </button>
          )}

          {result && (
            <button
              onClick={advancePuzzle}
              className="px-5 py-1.5 border border-[var(--color-border)] text-[var(--color-fg-bright)] bg-transparent
                font-mono text-xs uppercase tracking-wider hover:border-[var(--color-cyan)] hover:text-[var(--color-cyan)] transition-colors cursor-pointer"
            >
              {puzzleNumber >= TOTAL_PUZZLES ? 'See Results' : 'Next'}
            </button>
          )}
        </div>

        {result && (
          <div className={`flex-1 p-3 border font-mono ${
            result.correct
              ? 'bg-[var(--color-sage)]/10 border-[var(--color-sage)]'
              : 'bg-[var(--color-bg-secondary)] border-[var(--color-border)]'
          }`}>
            <div className="flex items-center gap-2 mb-1">
              <span className="font-bold text-base text-[var(--color-fg-bright)]">
                {result.correct ? 'Correct' : 'Not quite'}
              </span>
              <span className="text-sm text-[var(--color-pine-bright)]">
                +{result.pointsEarned}
              </span>
            </div>
            <p className="text-sm text-[var(--color-fg)]">{result.feedback}</p>
          </div>
        )}
      </div>
    </div>
  )
}
