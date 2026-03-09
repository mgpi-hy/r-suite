import { useState } from 'react';
import type { AdaptationResponse } from '../engine/types';
import { ALL_SKILLS } from '../engine/taxonomy';
import AnnotationCard from './AnnotationCard';
import { exportAsTxt, exportAsDocx } from '../lib/export';

interface ResultPanelProps {
  original: string;
  result: AdaptationResponse | null;
  isLoading: boolean;
}

export default function ResultPanel({ original, result, isLoading }: ResultPanelProps) {
  const [tab, setTab] = useState<'text' | 'annotations'>('text');
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!result) return;
    await navigator.clipboard.writeText(result.adapted_content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  if (!result && !isLoading) {
    return (
      <div className="flex items-center justify-center h-full text-[var(--color-text-secondary)] text-[12px]">
        Output appears here after generation.
      </div>
    );
  }

  const metrics = result?.readability_metrics;

  return (
    <div className="flex flex-col h-full">
      {metrics && (
        <div className="flex items-center gap-2 px-4 py-1.5 border-b border-[var(--color-border)] text-[11px] bg-[var(--color-surface)] overflow-x-auto">
          <span className="text-[var(--color-text-secondary)]">Grade</span>
          <span className="text-[var(--color-text-primary)]">{metrics.estimated_original_grade_level.toFixed(1)}</span>
          <span className="text-[var(--color-text-secondary)]">&rarr;</span>
          <span className="text-[var(--color-accent)] font-semibold">{metrics.estimated_adapted_grade_level.toFixed(1)}</span>

          {metrics.lexile_estimate_original != null && metrics.lexile_estimate_adapted != null && (
            <>
              <span className="text-[var(--color-border)]">|</span>
              <span className="text-[var(--color-text-secondary)]">Lexile</span>
              <span className="text-[var(--color-text-primary)]">~{metrics.lexile_estimate_original}L</span>
              <span className="text-[var(--color-text-secondary)]">&rarr;</span>
              <span className="text-[var(--color-accent)]">~{metrics.lexile_estimate_adapted}L</span>
            </>
          )}

          {metrics.fp_level_original && metrics.fp_level_adapted && (
            <>
              <span className="text-[var(--color-border)]">|</span>
              <span className="text-[var(--color-text-secondary)]">F&P</span>
              <span className="text-[var(--color-text-primary)]">{metrics.fp_level_original}</span>
              <span className="text-[var(--color-text-secondary)]">&rarr;</span>
              <span className="text-[var(--color-accent)]">{metrics.fp_level_adapted}</span>
            </>
          )}

          {metrics.fk_score_original != null && metrics.fk_score_adapted != null && (
            <>
              <span className="text-[var(--color-border)]">|</span>
              <span className="text-[var(--color-text-secondary)]">FK</span>
              <span className="text-[var(--color-text-primary)]">{metrics.fk_score_original.toFixed(1)}</span>
              <span className="text-[var(--color-text-secondary)]">&rarr;</span>
              <span className="text-[var(--color-accent)]">{metrics.fk_score_adapted.toFixed(1)}</span>
            </>
          )}

          <div className="ml-auto flex items-center gap-1.5 shrink-0">
            <button onClick={handleCopy} className="px-2 py-0.5 text-[10px] border border-[var(--color-border)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:border-[var(--color-border-active)] transition-colors cursor-pointer">
              {copied ? 'Copied' : 'Copy'}
            </button>
            <button onClick={() => result && exportAsTxt(original, result)} className="px-2 py-0.5 text-[10px] border border-[var(--color-border)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:border-[var(--color-border-active)] transition-colors cursor-pointer">
              .txt
            </button>
            <button onClick={() => result && exportAsDocx(original, result)} className="px-2 py-0.5 text-[10px] border border-[var(--color-border)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:border-[var(--color-border-active)] transition-colors cursor-pointer">
              .docx
            </button>
          </div>
        </div>
      )}

      <div className="flex border-b border-[var(--color-border)]">
        <button onClick={() => setTab('text')} className={`px-4 py-1.5 text-[11px] font-medium uppercase tracking-wide cursor-pointer border-b-2 ${tab === 'text' ? 'text-[var(--color-text-primary)] border-[var(--color-accent)]' : 'text-[var(--color-text-secondary)] border-transparent hover:text-[var(--color-text-primary)]'}`}>
          Text
        </button>
        <button onClick={() => setTab('annotations')} className={`px-4 py-1.5 text-[11px] font-medium uppercase tracking-wide cursor-pointer border-b-2 ${tab === 'annotations' ? 'text-[var(--color-text-primary)] border-[var(--color-accent)]' : 'text-[var(--color-text-secondary)] border-transparent hover:text-[var(--color-text-primary)]'}`}>
          Annotations{result ? ` (${result.adaptation_notes.length})` : ''}
        </button>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto px-4 py-3">
        {tab === 'text' ? (
          isLoading ? (
            <div className="space-y-2 animate-pulse">
              {[...Array(8)].map((_, i) => (
                <div key={i} className="h-3 bg-[var(--color-surface-elevated)]" style={{ width: `${60 + Math.random() * 35}%` }} />
              ))}
              <p className="text-[11px] text-[var(--color-text-secondary)] mt-4">Adapting...</p>
            </div>
          ) : result ? (
            <div className="text-[13px] leading-relaxed text-[var(--color-text-primary)] whitespace-pre-wrap">
              {result.adapted_content}
            </div>
          ) : null
        ) : (
          isLoading ? (
            <p className="text-[11px] text-[var(--color-text-secondary)]">Generating annotations...</p>
          ) : result ? (
            result.adaptation_notes.map((note, i) => (
              <AnnotationCard key={i} note={note} skills={ALL_SKILLS} />
            ))
          ) : null
        )}
      </div>
    </div>
  );
}
