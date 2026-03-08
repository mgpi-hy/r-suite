import { useState } from 'react';
import type { AdaptationResponse } from '../engine/types';
import { ALL_SKILLS } from '../engine/taxonomy';
import AnnotationCard from './AnnotationCard';

interface ResultViewProps {
  original: string;
  result: AdaptationResponse | null;
  isLoading: boolean;
}

export default function ResultView({ original, result, isLoading }: ResultViewProps) {
  const [tab, setTab] = useState<'split' | 'notes'>('split');
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!result) return;
    await navigator.clipboard.writeText(result.adapted_content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  if (!result && !isLoading) {
    return (
      <div className="flex items-center justify-center h-full text-[var(--color-text-secondary)] text-[13px]">
        Results will appear here after generation.
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      {/* Readability bar */}
      {result && (
        <div className="flex items-center gap-3 px-4 py-2 border-b border-[var(--color-border)] text-[12px] font-mono">
          <span className="text-[var(--color-text-secondary)]">Readability</span>
          <span className="text-[var(--color-text-primary)]">
            Grade {result.readability_metrics.estimated_original_grade_level.toFixed(1)}
          </span>
          <span className="text-[var(--color-text-secondary)]">&rarr;</span>
          <span className="text-[var(--color-blue-accent)] font-medium">
            Grade {result.readability_metrics.estimated_adapted_grade_level.toFixed(1)}
          </span>
          <div className="ml-auto flex items-center gap-2">
            <button
              onClick={handleCopy}
              className="px-2 py-0.5 text-[11px] border border-[var(--color-border)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:border-[var(--color-text-secondary)] transition-colors cursor-pointer"
            >
              {copied ? 'Copied' : 'Copy adapted'}
            </button>
          </div>
        </div>
      )}

      {/* Tab bar */}
      <div className="flex border-b border-[var(--color-border)]">
        <TabButton active={tab === 'split'} onClick={() => setTab('split')}>
          Text
        </TabButton>
        <TabButton active={tab === 'notes'} onClick={() => setTab('notes')}>
          Annotations{result ? ` (${result.adaptation_notes.length})` : ''}
        </TabButton>
      </div>

      {/* Content */}
      <div className="flex-1 min-h-0 overflow-y-auto">
        {tab === 'split' ? (
          <div className="grid grid-cols-2 h-full divide-x divide-[var(--color-border)]">
            {/* Original */}
            <div className="px-4 py-3 overflow-y-auto">
              <p className="text-[10px] uppercase tracking-wider text-[var(--color-text-secondary)] mb-2">
                Original
              </p>
              <div className="text-[13px] leading-relaxed text-[var(--color-text-secondary)] whitespace-pre-wrap">
                {original}
              </div>
            </div>

            {/* Adapted */}
            <div className="px-4 py-3 overflow-y-auto">
              <p className="text-[10px] uppercase tracking-wider text-[var(--color-text-secondary)] mb-2">
                Adapted
              </p>
              {isLoading ? (
                <div className="space-y-2 animate-pulse">
                  {[...Array(6)].map((_, i) => (
                    <div
                      key={i}
                      className="h-3.5 bg-[var(--color-surface)]"
                      style={{ width: `${70 + Math.random() * 30}%` }}
                    />
                  ))}
                  <p className="text-[12px] text-[var(--color-text-secondary)] mt-4">
                    Adapting...
                  </p>
                </div>
              ) : result ? (
                <div className="text-[13px] leading-relaxed text-[var(--color-text-primary)] whitespace-pre-wrap">
                  {result.adapted_content}
                </div>
              ) : null}
            </div>
          </div>
        ) : (
          <div className="px-4 py-2">
            {isLoading ? (
              <p className="text-[12px] text-[var(--color-text-secondary)] py-4">
                Generating annotations...
              </p>
            ) : result ? (
              result.adaptation_notes.map((note, i) => (
                <AnnotationCard key={i} note={note} skills={ALL_SKILLS} />
              ))
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`px-4 py-1.5 text-[12px] font-medium transition-colors cursor-pointer ${
        active
          ? 'text-[var(--color-text-primary)] border-b-2 border-[var(--color-text-primary)]'
          : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
      }`}
    >
      {children}
    </button>
  );
}
