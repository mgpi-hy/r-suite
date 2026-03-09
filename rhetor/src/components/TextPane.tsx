import { useState, useCallback, useRef, useEffect } from 'react';
import type { Sensitivity, AnalysisResult, Annotation, Category } from '../engine/types.ts';
import { FIXTURE_1_TEXT } from '../engine/fixtures.ts';
import AnnotatedText from './AnnotatedText.tsx';

interface TextPaneProps {
  text: string;
  setText: (text: string) => void;
  sensitivity: Sensitivity;
  setSensitivity: (s: Sensitivity) => void;
  result: AnalysisResult | null;
  isLoading: boolean;
  onAnalyze: () => void;
  selectedAnnotation: Annotation | null;
  onSelectAnnotation: (a: Annotation | null) => void;
  hiddenCategories: Set<Category>;
  highlightedAnnotationId: string | null;
}

const SENSITIVITY_OPTIONS: { value: Sensitivity; label: string; key: string }[] = [
  { value: 'low', label: 'L', key: 'Low' },
  { value: 'medium', label: 'M', key: 'Medium' },
  { value: 'high', label: 'H', key: 'High' },
];

export default function TextPane({
  text,
  setText,
  sensitivity,
  setSensitivity,
  result,
  isLoading,
  onAnalyze,
  selectedAnnotation,
  onSelectAnnotation,
  hiddenCategories,
  highlightedAnnotationId,
}: TextPaneProps) {
  const [shaking, setShaking] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleAnalyze = useCallback(() => {
    if (!text.trim()) {
      setShaking(true);
      setTimeout(() => setShaking(false), 300);
      return;
    }
    onAnalyze();
  }, [text, onAnalyze]);

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      handleAnalyze();
    }
  }, [handleAnalyze]);

  const loadExample = useCallback(() => {
    setText(FIXTURE_1_TEXT);
  }, [setText]);

  // Focus textarea on mount
  useEffect(() => {
    textareaRef.current?.focus();
  }, []);

  const showInput = !result;
  const tooShort = text.length > 0 && text.length < 50;
  const tooLong = text.length > 10000;

  return (
    <div className="flex-1 flex flex-col min-h-0">
      {/* Toolbar */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-[var(--color-border)] shrink-0">
        <div className="flex items-center gap-2">
          <span className="text-[11px] uppercase tracking-wide text-[var(--color-text-secondary)]">
            Sensitivity
          </span>
          <div className="flex rounded overflow-hidden border border-[var(--color-border)]">
            {SENSITIVITY_OPTIONS.map(opt => (
              <button
                key={opt.value}
                onClick={() => setSensitivity(opt.value)}
                title={opt.key}
                className={`px-2.5 py-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                  sensitivity === opt.value
                    ? 'bg-[var(--color-text-primary)] text-[var(--color-bg)]'
                    : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {result && (
            <button
              onClick={() => {
                onSelectAnnotation(null);
              }}
              className="px-3 py-1 text-[12px] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] cursor-pointer transition-colors"
            >
              Edit text
            </button>
          )}
          <button
            onClick={handleAnalyze}
            disabled={isLoading}
            className={`px-4 py-1 text-[12px] font-medium rounded transition-colors cursor-pointer ${
              isLoading
                ? 'opacity-40 cursor-not-allowed bg-[var(--color-surface)] text-[var(--color-text-secondary)]'
                : 'bg-[var(--color-text-primary)] text-[var(--color-bg)] hover:opacity-90'
            }`}
          >
            {isLoading ? 'Analyzing...' : 'Analyze'}
          </button>
        </div>
      </div>

      {/* Content area */}
      <div className={`flex-1 min-h-0 overflow-y-auto p-5 ${shaking ? 'shake' : ''}`}>
        {showInput ? (
          <div className="h-full flex flex-col">
            <textarea
              ref={textareaRef}
              value={text}
              onChange={e => setText(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Paste any text to analyze its persuasive structure."
              className="flex-1 w-full resize-none bg-transparent text-[14px] leading-relaxed outline-none placeholder:text-[var(--color-text-secondary)] placeholder:opacity-50"
            />
            {tooShort && (
              <p className="text-[12px] text-[var(--color-amber-semantic)] mt-2">
                Rhetor works best with at least a paragraph of text.
              </p>
            )}
            {tooLong && (
              <p className="text-[12px] text-[var(--color-amber-semantic)] mt-2">
                Text will be truncated to first 10,000 characters for analysis.
              </p>
            )}
            {!text.trim() && (
              <div className="mt-4 text-[13px] text-[var(--color-text-secondary)]">
                <p className="mb-2">Try it with:</p>
                <ul className="list-disc list-inside space-y-1 mb-3">
                  <li>An AI-generated response</li>
                  <li>A news editorial</li>
                  <li>A debate case</li>
                  <li>A sales email</li>
                </ul>
                <button
                  onClick={loadExample}
                  className="text-[var(--color-blue-accent)] hover:underline cursor-pointer text-[13px]"
                >
                  Load example
                </button>
              </div>
            )}
          </div>
        ) : (
          <AnnotatedText
            result={result}
            selectedAnnotation={selectedAnnotation}
            onSelectAnnotation={onSelectAnnotation}
            hiddenCategories={hiddenCategories}
            highlightedAnnotationId={highlightedAnnotationId}
          />
        )}
      </div>
    </div>
  );
}
