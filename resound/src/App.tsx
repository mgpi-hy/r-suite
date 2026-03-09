import { useState, useEffect, useCallback, useRef, useMemo } from 'react'
import { loadCMUDict } from './engine/cmudict'
import { PoemInput } from './components/PoemInput'
import { AnalysisOutput } from './components/AnalysisOutput'
import { TuiShell } from './components/TuiShell'
import type { PoemAnalysis, AnalysisOptions } from './engine/types'

function App() {
  const [poemText, setPoemText] = useState('')
  const [poemTitle, setPoemTitle] = useState('')
  const [analysis, setAnalysis] = useState<PoemAnalysis | null>(null)
  const [loading, setLoading] = useState(false)
  const [dictLoaded, setDictLoaded] = useState(false)
  const [dictStatus, setDictStatus] = useState('Loading dictionary...')

  const dictRef = useRef<Map<string, string[][]> | null>(null)
  const inputPaneRef = useRef<HTMLElement>(null)
  const outputPaneRef = useRef<HTMLElement>(null)

  const tuiPanes = useMemo(() => [
    { name: 'input', ref: inputPaneRef },
    { name: 'output', ref: outputPaneRef },
  ], [])

  const tuiShortcuts = useMemo(() => [
    {
      category: 'Resound',
      items: [
        { keys: ['Ctrl+Enter'], description: 'Analyze poem' },
      ],
    },
  ], [])

  const options: AnalysisOptions = {
    showIPA: false,
    useUnicode: false,
  }

  // Load CMU dictionary on mount
  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        setDictStatus('Loading dictionary...')
        const dict = await loadCMUDict('./cmudict.txt')
        if (cancelled) return
        dictRef.current = dict
        setDictStatus(`Dictionary loaded: ${dict.size.toLocaleString()} words`)
        setDictLoaded(true)
      } catch (err) {
        if (cancelled) return
        setDictStatus(`Failed to load dictionary: ${err instanceof Error ? err.message : 'unknown error'}`)
      }
    }
    load()
    return () => { cancelled = true }
  }, [])

  const handleAnalyze = useCallback(async () => {
    if (!dictRef.current || !poemText.trim()) return

    setLoading(true)
    setAnalysis(null)

    try {
      // Dynamic import to keep the analyzer code-split
      const { analyzePoemAsync } = await import('./engine/analyzer')
      const result = await analyzePoemAsync(poemText, dictRef.current, poemTitle)
      setAnalysis(result)
    } catch (err) {
      console.error('Analysis failed:', err)
    } finally {
      setLoading(false)
    }
  }, [poemText, poemTitle])

  return (
    <div style={{
      width: '100%',
      height: '100vh',
      overflow: 'hidden',
      display: 'flex',
      flexDirection: 'column',
      background: 'var(--color-bg)',
      paddingBottom: '28px',
    }}>
      {/* Header */}
      <header style={{
        display: 'flex',
        alignItems: 'center',
        gap: '16px',
        padding: '8px 16px',
        flexShrink: 0,
      }}>
        <h1 style={{
          fontFamily: 'var(--font-mono)',
          fontSize: '18px',
          fontWeight: 600,
          letterSpacing: '-0.02em',
          color: 'var(--color-cyan)',
          margin: 0,
        }}>
          Resound
        </h1>

        {/* Dict status */}
        <span style={{
          fontFamily: 'var(--font-mono)',
          fontSize: '11px',
          color: dictLoaded ? 'var(--color-fg-dim)' : 'var(--color-amber)',
        }}>
          {dictStatus}
        </span>
      </header>

      {/* Border line */}
      <div style={{
        height: '1px',
        background: 'var(--color-border)',
        flexShrink: 0,
      }} />

      {/* Main two-pane layout */}
      <main style={{
        flex: 1,
        minHeight: 0,
        display: 'grid',
        gridTemplateColumns: 'minmax(0, 2fr) minmax(0, 3fr)',
        overflow: 'hidden',
      }}>
        {/* Left: Poem input (40%) */}
        <section ref={inputPaneRef} tabIndex={-1} style={{
          borderRight: '1px solid var(--color-border)',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          outline: 'none',
        }}>
          <PoemInput
            poemText={poemText}
            poemTitle={poemTitle}
            onTextChange={setPoemText}
            onTitleChange={setPoemTitle}
            onAnalyze={handleAnalyze}
            loading={loading}
            dictLoaded={dictLoaded}
          />
        </section>

        {/* Right: Analysis output (60%) */}
        <section ref={outputPaneRef} tabIndex={-1} style={{
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          outline: 'none',
        }}>
          <AnalysisOutput
            analysis={analysis}
            loading={loading}
            options={options}
          />
        </section>
      </main>
      <TuiShell appName="resound" panes={tuiPanes} shortcuts={tuiShortcuts} />
    </div>
  )
}

export default App
