import { useState, useEffect, useCallback, useRef } from 'react'
import { loadCMUDict } from './engine/cmudict'
import { PoemInput } from './components/PoemInput'
import { AnalysisOutput } from './components/AnalysisOutput'
import type { PoemAnalysis, AnalysisOptions } from './engine/types'

function App() {
  const [poemText, setPoemText] = useState('')
  const [poemTitle, setPoemTitle] = useState('')
  const [analysis, setAnalysis] = useState<PoemAnalysis | null>(null)
  const [loading, setLoading] = useState(false)
  const [dictLoaded, setDictLoaded] = useState(false)
  const [dictStatus, setDictStatus] = useState('Loading dictionary...')

  const dictRef = useRef<Map<string, string[][]> | null>(null)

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
      background: '#0a0a0a',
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
          color: '#7accc8',
          margin: 0,
        }}>
          Resound
        </h1>

        {/* Dict status */}
        <span style={{
          fontFamily: 'var(--font-mono)',
          fontSize: '11px',
          color: dictLoaded ? '#5a6868' : '#c4a882',
        }}>
          {dictStatus}
        </span>
      </header>

      {/* Border line */}
      <div style={{
        height: '1px',
        background: '#2a4d4d',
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
        <section style={{
          borderRight: '1px solid #1a2525',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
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
        <section style={{
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
        }}>
          <AnalysisOutput
            analysis={analysis}
            loading={loading}
            options={options}
          />
        </section>
      </main>
    </div>
  )
}

export default App
