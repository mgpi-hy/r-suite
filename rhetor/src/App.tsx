import { getModelConfig, modelReady } from '../../shared/model-client.ts';
import { LatestRequest } from './engine/latestRequest.ts';
import { useState, useCallback, useEffect, useRef } from 'react';
import type { Sensitivity, AnalysisResult, Annotation, Category } from './engine/types.ts';
import { analyzeText, FIXTURE_1_TEXT, FIXTURE_1_ANNOTATIONS } from './engine/index.ts';
import Header from './components/Header.tsx';
import TextPane from './components/TextPane.tsx';
import StickyContext from './components/StickyContext.tsx';
import TaxonomyDashboard from './components/TaxonomyDashboard.tsx';
import DetailPanel from './components/DetailPanel.tsx';
import CommandPalette from './components/CommandPalette.tsx';

export default function App() {
  const [text, setText] = useState('');
  const [sensitivity, setSensitivity] = useState<Sensitivity>('medium');
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedAnnotation, setSelectedAnnotation] = useState<Annotation | null>(null);
  const [highlightedAnnotationId, setHighlightedAnnotationId] = useState<string | null>(null);
  const [hiddenCategories, setHiddenCategories] = useState<Set<Category>>(new Set());
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [useFixtureResult, setUseFixtureResult] = useState(false);

  const requests = useRef(new LatestRequest());
  const [modelConfig, setModelConfig] = useState(() => getModelConfig('rhetor', import.meta.env.VITE_ANTHROPIC_API_KEY ?? ''));
  const handleModelSaved = () => {
    requests.current.cancel();
    setIsLoading(false);
    setModelConfig(getModelConfig('rhetor'));
  };

  const handleAnalyze = useCallback(async () => {
    const inputText = text.trim();
    if (!inputText) return;

    const isCurrent = requests.current.begin();
    // If text is the fixture and we want to demo without API
    if (inputText === FIXTURE_1_TEXT.trim() && !modelReady(modelConfig)) {
      setResult(FIXTURE_1_ANNOTATIONS);
      setUseFixtureResult(true);
      setIsLoading(false);
      setError(null);
      setSelectedAnnotation(null);
      setHighlightedAnnotationId(null);
      return;
    }

    const truncated = inputText.length > 10000 ? inputText.substring(0, 10000) : inputText;

    setIsLoading(true);
    setError(null);
    setSelectedAnnotation(null);
    setHighlightedAnnotationId(null);

    try {
      const res = await analyzeText({ text: truncated, sensitivity });
      if (isCurrent()) setResult(res);
      if (isCurrent()) setUseFixtureResult(false);
    } catch (err) {
      if (isCurrent()) setError(err instanceof Error ? err.message : 'Analysis failed');
    } finally {
      if (isCurrent()) setIsLoading(false);
    }
  }, [text, sensitivity, modelConfig]);

  // Re-analyze on sensitivity change if we have a result
  const handleSensitivityChange = useCallback((s: Sensitivity) => {
    setSensitivity(s);
    if ((result || isLoading) && !useFixtureResult) {
      const inputText = text.trim();
      if (!inputText) return;
      const isCurrent = requests.current.begin();
      const truncated = inputText.length > 10000 ? inputText.substring(0, 10000) : inputText;

      setIsLoading(true);
      setError(null);
      setSelectedAnnotation(null);

      analyzeText({ text: truncated, sensitivity: s })
        .then(res => {
          if (isCurrent()) setResult(res);
        })
        .catch(err => {
          if (isCurrent()) setError(err instanceof Error ? err.message : 'Analysis failed');
        })
        .finally(() => {
          if (isCurrent()) setIsLoading(false);
        });
    }
  }, [result, text, modelConfig, useFixtureResult, isLoading]);

  const handleClear = useCallback(() => {
    requests.current.cancel();
    setIsLoading(false);
    setText('');
    setResult(null);
    setError(null);
    setSelectedAnnotation(null);
    setHighlightedAnnotationId(null);
    setUseFixtureResult(false);
  }, []);

  const handleLoadExample = useCallback(() => {
    requests.current.cancel();
    setIsLoading(false);
    setResult(null);
    setText(FIXTURE_1_TEXT);
  }, []);

  const toggleCategory = useCallback((cat: Category) => {
    setHiddenCategories(prev => {
      const next = new Set(prev);
      if (next.has(cat)) {
        next.delete(cat);
      } else {
        next.add(cat);
      }
      return next;
    });
  }, []);

  // Global keyboard shortcuts
  useEffect(() => {
    const categoryKeys: Record<string, Category> = {
      '1': 'logical_structural',
      '2': 'emotional_psychological',
      '3': 'social_authority',
      '4': 'linguistic_rhetorical',
    };

    const sensitivityKeys: Record<string, Sensitivity> = {
      'l': 'low',
      'm': 'medium',
      'h': 'high',
    };

    function handleKeyDown(e: KeyboardEvent) {
      // Don't intercept when typing in textarea or input
      const target = e.target as HTMLElement;
      const isTyping = target.tagName === 'TEXTAREA' || target.tagName === 'INPUT';

      // Cmd+K: command palette (always)
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setCommandPaletteOpen(prev => !prev);
        return;
      }

      // Escape: clear selection or close palette
      if (e.key === 'Escape') {
        if (commandPaletteOpen) {
          setCommandPaletteOpen(false);
        } else {
          setSelectedAnnotation(null);
          setHighlightedAnnotationId(null);
        }
        return;
      }

      if (isTyping) return;

      // Tab: cycle annotations
      if (e.key === 'Tab' && result) {
        e.preventDefault();
        const annotations = result.annotations;
        if (annotations.length === 0) return;
        const currentIdx = selectedAnnotation
          ? annotations.findIndex(a => a.id === selectedAnnotation.id)
          : -1;
        const nextIdx = e.shiftKey
          ? (currentIdx <= 0 ? annotations.length - 1 : currentIdx - 1)
          : (currentIdx + 1) % annotations.length;
        setSelectedAnnotation(annotations[nextIdx]);
        setHighlightedAnnotationId(annotations[nextIdx].id);
        return;
      }

      // 1-4: toggle category visibility
      if (categoryKeys[e.key] && result) {
        toggleCategory(categoryKeys[e.key]);
        return;
      }

      // L/M/H: sensitivity
      if (sensitivityKeys[e.key.toLowerCase()] && !e.metaKey && !e.ctrlKey) {
        handleSensitivityChange(sensitivityKeys[e.key.toLowerCase()]);
        return;
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [result, selectedAnnotation, commandPaletteOpen, toggleCategory, handleSensitivityChange]);

  return (
    <div className="flex flex-col h-screen bg-[var(--color-bg)]">
      <Header onModelSaved={handleModelSaved} />

      {error && (
        <div className="px-5 py-2 bg-[color-mix(in_srgb,var(--color-red-semantic)_8%,transparent)] border-b border-[color-mix(in_srgb,var(--color-red-semantic)_20%,transparent)] text-[13px] text-[var(--color-red-semantic)] shrink-0">
          {error}
        </div>
      )}

      <div className="flex flex-1 min-h-0">
        {/* Left: Text Pane (60%) */}
        <TextPane
          text={text}
          setText={setText}
          sensitivity={sensitivity}
          setSensitivity={handleSensitivityChange}
          result={result}
          isLoading={isLoading}
          onAnalyze={handleAnalyze}
          selectedAnnotation={selectedAnnotation}
          onSelectAnnotation={setSelectedAnnotation}
          hiddenCategories={hiddenCategories}
          highlightedAnnotationId={highlightedAnnotationId}
        />

        {/* Right: Analysis Panel (40%) */}
        <div className="w-[40%] shrink-0 border-l border-[var(--color-border)] flex flex-col min-h-0">
          {result ? (
            <>
              <StickyContext summary={result.summary} />
              <TaxonomyDashboard
                summary={result.summary}
                hiddenCategories={hiddenCategories}
                onToggleCategory={toggleCategory}
                isLoading={isLoading}
              />
              <DetailPanel
                annotation={selectedAnnotation}
                result={result}
                onHighlightAnnotation={setHighlightedAnnotationId}
                onSelectAnnotation={setSelectedAnnotation}
              />
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center px-6">
              <div className="text-center">
                <p className="text-[13px] text-[var(--color-text-secondary)] mb-2">
                  Paste text and click Analyze to see persuasion structure.
                </p>
                <p className="text-[11px] text-[var(--color-text-secondary)] opacity-60">
                  Ctrl+Enter to analyze / Ctrl+K for commands
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Zero annotations state */}
      {result && result.annotations.length === 0 && (
        <div className="absolute top-1/2 left-[30%] -translate-x-1/2 -translate-y-1/2 text-center">
          <p className="text-[14px] text-[var(--color-text-secondary)] mb-2">
            No persuasion techniques detected above the current sensitivity threshold.
          </p>
          {sensitivity !== 'high' && (
            <button
              onClick={() => handleSensitivityChange('high')}
              className="text-[13px] text-[var(--color-blue-accent)] hover:underline cursor-pointer"
            >
              Increase sensitivity
            </button>
          )}
        </div>
      )}

      <CommandPalette
        isOpen={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        onAnalyze={handleAnalyze}
        onClear={handleClear}
        onLoadExample={handleLoadExample}
        onSetSensitivity={handleSensitivityChange}
      />
    </div>
  );
}
