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
      background: '#0f1212',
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
        color: '#5a6868',
        marginBottom: '2px',
        fontFamily: 'var(--font-mono)',
      }}>
        {label}
      </div>
      <div style={{
        fontSize: '13px',
        color: '#e8f0f0',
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
        color: '#5a6868',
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
        <span className="animate-pulse" style={{ color: '#7accc8' }}>Analyzing...</span>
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
        <StatCard label="Form" value={formValue} accent="#7accc8" />
        <StatCard label="Meter" value={meterValue} accent="#4a6a5a" />
        <StatCard label="Rhyme" value={rhymeValue} accent="#b7410e" />
        <StatCard label="Lines" value={linesValue} accent="#c4a882" />
      </div>

      {/* Sound devices summary */}
      {analysis.soundDevices.length > 0 && (
        <div style={{
          flexShrink: 0,
          padding: '6px 10px',
          background: '#0f1212',
          border: '1px solid #1a2525',
          borderRadius: '2px',
          fontSize: '11px',
          color: '#b8c4c4',
          fontFamily: 'var(--font-mono)',
        }}>
          <span style={{ color: '#5a6868', textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 600, fontSize: '10px' }}>
            Sound Devices:{' '}
          </span>
          {analysis.soundDevices.map((sd, i) => (
            <span key={i}>
              {i > 0 && <span style={{ color: '#2a3535' }}> | </span>}
              <span style={{ color: '#c4a882' }}>{sd.type}</span>
              <span style={{ color: '#5a6868' }}> L{sd.lineNumbers.join(',')}</span>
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
        borderTop: '1px solid #1a2525',
        paddingTop: '8px',
      }}>
        {analysis.lines.map((line, i) => {
          // Detect stanza breaks (blank lines between stanzas)
          const prevLine = i > 0 ? analysis.lines[i - 1] : null
          const hasStanzaBreak = prevLine && line.lineNumber - prevLine.lineNumber > 1

          return (
            <div key={line.lineNumber}>
              {hasStanzaBreak && (
                <div style={{ height: '16px', borderBottom: '1px solid #1a2525', marginBottom: '8px' }} />
              )}
              <ScansionView line={line} options={options} />
            </div>
          )
        })}

        {/* Meter consistency footer */}
        <div style={{
          marginTop: '16px',
          paddingTop: '8px',
          borderTop: '1px solid #1a2525',
          display: 'flex',
          gap: '16px',
          fontSize: '11px',
          fontFamily: 'var(--font-mono)',
          color: '#5a6868',
        }}>
          <span>
            Meter consistency:{' '}
            <span style={{ color: analysis.meterConsistency > 70 ? '#7accc8' : '#c4a882' }}>
              {Math.round(analysis.meterConsistency)}%
            </span>
          </span>
          <span>
            Words: <span style={{ color: '#b8c4c4' }}>{analysis.wordCount}</span>
          </span>
          <span>
            Stanzas: <span style={{ color: '#b8c4c4' }}>{analysis.stanzaCount}</span>
          </span>
        </div>
      </div>
    </div>
  )
}
