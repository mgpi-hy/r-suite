import { formatFullAnalysis } from './engine/formatter'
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

  const [error, setError] = useState<string | null>(null)
  const [dictFailed, setDictFailed] = useState(false)
  const [dictAttempt, setDictAttempt] = useState(0)
  const analysisVersion = useRef(0)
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

  const [options, setOptions] = useState<AnalysisOptions>({ showIPA: false, useUnicode: false })

  // Load CMU dictionary on mount
  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        setDictFailed(false)
        setDictStatus('Loading dictionary...')
        const dict = await loadCMUDict('./cmudict.txt')
        if (cancelled) return
        dictRef.current = dict
        setDictStatus(`Dictionary loaded: ${dict.size.toLocaleString()} words`)
        setDictLoaded(true)
      } catch (err) {
        if (cancelled) return
        setDictFailed(true)
        setDictStatus(`Failed to load dictionary: ${err instanceof Error ? err.message : 'unknown error'}`)
      }
    }
    load()
    return () => { cancelled = true }
  }, [dictAttempt])

  const handleAnalyze = useCallback(async () => {
    if (!dictRef.current || !poemText.trim()) return

    const version = ++analysisVersion.current
    setLoading(true)
    setError(null)
    setAnalysis(null)

    try {
      // Dynamic import to keep the analyzer code-split
      const { analyzePoemAsync } = await import('./engine/analyzer')
      const result = await analyzePoemAsync(poemText, dictRef.current, poemTitle)
      if (version === analysisVersion.current) setAnalysis(result)
    } catch (err) {
      if (version === analysisVersion.current) setError(err instanceof Error ? err.message : 'Analysis failed. Please try again.')
    } finally {
      if (version === analysisVersion.current) setLoading(false)
    }
  }, [poemText, poemTitle])

  const invalidateAnalysis = () => {
    analysisVersion.current++
    setAnalysis(null)
    setLoading(false)
    setError(null)
  }
  const exportAnalysis = () => {
    if (!analysis) return
    const url = URL.createObjectURL(new Blob([formatFullAnalysis(analysis, options)], { type: 'text/plain;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'resound-analysis.txt'
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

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
        gap: '12px',
        padding: '8px 16px',
        flexShrink: 0,
        borderBottom: '1px solid var(--color-border)',
      }}>
        <h1 style={{
          fontFamily: 'var(--font-mono)',
          fontSize: '13px',
          fontWeight: 700,
          letterSpacing: '0.3em',
          textTransform: 'uppercase',
          color: 'var(--color-amber)',
          margin: 0,
        }}>
          RESOUND
        </h1>

        {/* Dict status */}
        <span style={{
          fontFamily: 'var(--font-mono)',
          fontSize: '11px',
          letterSpacing: '0.05em',
          color: dictLoaded ? 'var(--color-fg-dim)' : 'var(--color-amber)',
        }}>
          {dictStatus}
        </span>
        {dictFailed && <button onClick={() => setDictAttempt(n => n + 1)}>Retry dictionary</button>}
      </header>
      <div className="flex flex-wrap gap-4 px-4 py-2 text-xs border-b border-border">
        <label><input type="checkbox" checked={options.showIPA} onChange={e => setOptions(o => ({ ...o, showIPA: e.target.checked }))} /> Show IPA</label>
        <label><input type="checkbox" checked={options.useUnicode} onChange={e => setOptions(o => ({ ...o, useUnicode: e.target.checked }))} /> Unicode scansion</label>
        <button disabled={!analysis} onClick={exportAnalysis} className="disabled:opacity-40">Export analysis</button>
      </div>
      {error && <p role="alert" className="px-4 py-2 text-sm">{error}</p>}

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
            onTextChange={value => { invalidateAnalysis(); setPoemText(value) }}
            onTitleChange={value => { invalidateAnalysis(); setPoemTitle(value) }}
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
