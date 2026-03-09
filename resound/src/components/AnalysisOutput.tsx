import type { PoemAnalysis, AnalysisOptions } from '../engine/types'
import { ScansionView } from './ScansionView'

interface AnalysisOutputProps {
  analysis: PoemAnalysis | null
  loading: boolean
  options: AnalysisOptions
}

function StatCard({ label, value, accent }: { label: string; value: string; accent: string }) {
  return (
    <div style={{
      background: 'var(--color-bg-secondary)',
      borderLeft: `3px solid ${accent}`,
      padding: '8px 12px',
      flex: '1 1 0',
      minWidth: 0,
    }}>
      <div style={{
        fontSize: '10px',
        fontWeight: 600,
        letterSpacing: '0.1em',
        textTransform: 'uppercase' as const,
        color: 'var(--color-fg-dim)',
        marginBottom: '2px',
        fontFamily: 'var(--font-mono)',
      }}>
        {label}
      </div>
      <div style={{
        fontSize: '13px',
        color: 'var(--color-fg-bright)',
        fontFamily: 'var(--font-mono)',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
      }}>
        {value}
      </div>
    </div>
  )
}

export function AnalysisOutput({ analysis, loading, options }: AnalysisOutputProps) {
  // Empty state
  if (!analysis && !loading) {
    return (
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        height: '100%',
        color: 'var(--color-fg-dim)',
        fontFamily: 'var(--font-mono)',
        fontSize: '13px',
      }}>
        Enter a poem and click Analyze
      </div>
    )
  }

  // Loading state
  if (loading) {
    return (
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        height: '100%',
        fontFamily: 'var(--font-mono)',
        fontSize: '13px',
      }}>
        <span className="animate-pulse" style={{ color: 'var(--color-cyan)' }}>Analyzing...</span>
      </div>
    )
  }

  if (!analysis) return null

  const formValue = `${analysis.form.name} (${Math.round(analysis.form.confidence * 100)}%)`
  const meterValue = analysis.meterLabel || analysis.dominantMeter
  const rhymeValue = analysis.rhymeScheme.length > 20
    ? analysis.rhymeScheme.slice(0, 20) + '...'
    : analysis.rhymeScheme
  const linesValue = `${analysis.lineCount} lines, ${analysis.syllableCount} syl`

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      height: '100%',
      padding: '12px',
      gap: '12px',
      overflow: 'hidden',
    }}>
      {/* Stat cards */}
      <div style={{
        display: 'flex',
        gap: '8px',
        flexShrink: 0,
      }}>
        <StatCard label="Form" value={formValue} accent="var(--color-cyan)" />
        <StatCard label="Meter" value={meterValue} accent="var(--color-pine-bright)" />
        <StatCard label="Rhyme" value={rhymeValue} accent="var(--color-rust)" />
        <StatCard label="Lines" value={linesValue} accent="var(--color-amber)" />
      </div>

      {/* Sound devices summary */}
      {analysis.soundDevices.length > 0 && (
        <div style={{
          flexShrink: 0,
          padding: '6px 10px',
          background: 'var(--color-bg-secondary)',
          border: '1px solid var(--color-border)',

          fontSize: '11px',
          color: 'var(--color-fg)',
          fontFamily: 'var(--font-mono)',
        }}>
          <span style={{ color: 'var(--color-fg-dim)', textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 600, fontSize: '10px' }}>
            Sound Devices:{' '}
          </span>
          {analysis.soundDevices.map((sd, i) => (
            <span key={i}>
              {i > 0 && <span style={{ color: 'var(--color-border)' }}> | </span>}
              <span style={{ color: 'var(--color-amber)' }}>{sd.type}</span>
              <span style={{ color: 'var(--color-fg-dim)' }}> L{sd.lineNumbers.join(',')}</span>
            </span>
          ))}
        </div>
      )}

      {/* Scansion output */}
      <div style={{
        flex: 1,
        minHeight: 0,
        overflowY: 'auto',
        overflowX: 'hidden',
        borderTop: '1px solid var(--color-border)',
        paddingTop: '8px',
      }}>
        {analysis.lines.map((line, i) => {
          // Detect stanza breaks (blank lines between stanzas)
          const prevLine = i > 0 ? analysis.lines[i - 1] : null
          const hasStanzaBreak = prevLine && line.lineNumber - prevLine.lineNumber > 1

          return (
            <div key={line.lineNumber}>
              {hasStanzaBreak && (
                <div style={{ height: '16px', borderBottom: '1px solid var(--color-border)', marginBottom: '8px' }} />
              )}
              <ScansionView line={line} options={options} />
            </div>
          )
        })}

        {/* Meter consistency footer */}
        <div style={{
          marginTop: '16px',
          paddingTop: '8px',
          borderTop: '1px solid var(--color-border)',
          display: 'flex',
          gap: '16px',
          fontSize: '11px',
          fontFamily: 'var(--font-mono)',
          color: 'var(--color-fg-dim)',
        }}>
          <span>
            Meter consistency:{' '}
            <span style={{ color: analysis.meterConsistency > 70 ? 'var(--color-cyan)' : 'var(--color-amber)' }}>
              {Math.round(analysis.meterConsistency)}%
            </span>
          </span>
          <span>
            Words: <span style={{ color: 'var(--color-fg)' }}>{analysis.wordCount}</span>
          </span>
          <span>
            Stanzas: <span style={{ color: 'var(--color-fg)' }}>{analysis.stanzaCount}</span>
          </span>
        </div>
      </div>
    </div>
  )
}
