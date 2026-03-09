import type { LineAnalysis, AnalysisOptions } from '../engine/types'

interface ScansionViewProps {
  line: LineAnalysis
  options: AnalysisOptions
}

export function ScansionView({ line, options }: ScansionViewProps) {
  const stressed = options.useUnicode ? '\u02c8' : '/'
  const unstressed = options.useUnicode ? '\u02d8' : 'u'

  // Build scansion marks from the stress pattern
  const marks = line.stressPattern.map(s => {
    if (s === 1) return { char: stressed, color: '#7accc8' }
    if (s === 2) return { char: stressed, color: '#c4a882' }
    return { char: unstressed, color: '#5a6868' }
  })

  // Build per-word stress display aligned with text
  const wordBlocks: { text: string; stresses: typeof marks }[] = []
  let stressIdx = 0
  for (const w of line.words) {
    const count = w.syllableCount || 1
    const wordMarks = marks.slice(stressIdx, stressIdx + count)
    wordBlocks.push({ text: w.text, stresses: wordMarks })
    stressIdx += count
  }

  return (
    <div style={{
      display: 'flex',
      gap: '0',
      alignItems: 'flex-start',
      padding: '4px 0',
      fontFamily: 'var(--font-mono)',
      fontSize: '13px',
      lineHeight: '1.4',
    }}>
      {/* Line number */}
      <span style={{
        color: '#5a6868',
        width: '28px',
        textAlign: 'right',
        flexShrink: 0,
        paddingRight: '10px',
        userSelect: 'none',
        fontSize: '11px',
        lineHeight: '2.8',
      }}>
        {line.lineNumber}
      </span>

      {/* Scansion + text */}
      <div style={{ flex: 1, minWidth: 0 }}>
        {/* Scansion marks row */}
        <div style={{
          display: 'flex',
          gap: '0',
          whiteSpace: 'pre',
          overflow: 'hidden',
        }}>
          {wordBlocks.map((wb, wi) => (
            <span key={wi} style={{ marginRight: '0.6ch' }}>
              {wb.stresses.map((m, mi) => (
                <span key={mi} style={{
                  color: m.color,
                  fontWeight: m.color === '#7accc8' ? 700 : 400,
                  letterSpacing: '0.15em',
                }}>
                  {m.char}
                </span>
              ))}
            </span>
          ))}
          {/* Syllable count */}
          <span style={{ color: '#5a6868', fontSize: '10px', marginLeft: '4px' }}>
            [{line.syllableCount}]
          </span>
        </div>

        {/* Poem text row */}
        <div style={{
          display: 'flex',
          gap: '0',
          whiteSpace: 'pre-wrap',
          color: '#e8f0f0',
        }}>
          <span>{line.text}</span>

          {/* Enjambment marker */}
          {line.isEnjambed && (
            <span style={{ color: '#c4a882', marginLeft: '6px', fontSize: '11px' }}>{'->'}</span>
          )}
        </div>

        {/* Caesura indicator */}
        {line.hasCaesura && (
          <div style={{ color: '#5a6868', fontSize: '10px', marginTop: '1px' }}>
            {'// caesura'}
          </div>
        )}
      </div>
    </div>
  )
}
