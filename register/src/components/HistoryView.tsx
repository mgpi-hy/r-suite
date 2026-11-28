import { useState } from 'react';
import type { HistoryEntry } from '../engine/types';
import { deleteEntry, clearHistory } from '../lib/history';

interface HistoryViewProps {
  entries: HistoryEntry[];
  onLoad: (entry: HistoryEntry) => void;
  onEntriesChange: (entries: HistoryEntry[]) => void;
}

function gradeLabel(g: number): string {
  return g === 0 ? 'K' : String(g);
}

export default function HistoryView({ entries, onLoad, onEntriesChange }: HistoryViewProps) {
  const [error, setError] = useState<string | null>(null);
  const handleDelete = async (id: string) => {
    try {
      await deleteEntry(id);
      onEntriesChange(entries.filter((e) => e.id !== id));
      setError(null);
    } catch { setError('Could not delete the saved adaptation. Please try again.'); }
  };

  const handleClearAll = async () => {
    try {
      await clearHistory();
      onEntriesChange([]);
      setError(null);
    } catch { setError('Could not clear history. Please try again.'); }
  };

  if (entries.length === 0) {
    return (
      <div className="flex items-center justify-center h-full text-[var(--color-text-secondary)] text-[12px]">
        No adaptation history yet.
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      {error && <p role="alert" className="px-4 py-2 text-[var(--color-error)]">{error}</p>}
      <div className="flex items-center justify-between px-4 py-2 border-b border-[var(--color-border)]">
        <span className="text-[11px] uppercase tracking-wide text-[var(--color-text-secondary)]">
          {entries.length} adaptation{entries.length !== 1 ? 's' : ''}
        </span>
        <button
          onClick={handleClearAll}
          className="text-[10px] text-[var(--color-error)] hover:underline cursor-pointer"
        >
          Clear all
        </button>
      </div>

      <div className="flex-1 overflow-y-auto">
        {entries.map((entry) => {
          const m = entry.response.readability_metrics;
          const preview = entry.request.content.slice(0, 80).replace(/\n/g, ' ');
          const date = new Date(entry.timestamp);

          return (
            <div
              key={entry.id}
              className="flex items-start gap-3 px-4 py-3 border-b border-[var(--color-border)] hover:bg-[var(--color-surface)] transition-colors cursor-pointer group"
              onClick={() => onLoad(entry)}
            >
              <div className="flex-1 min-w-0">
                <p className="text-[12px] text-[var(--color-text-primary)] truncate">
                  {preview}...
                </p>
                <div className="flex items-center gap-3 mt-1 text-[10px] text-[var(--color-text-secondary)]">
                  <span>{date.toLocaleDateString()} {date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  <span>Grade {gradeLabel(entry.request.gradeLevel)} / Age {entry.request.audienceAge}</span>
                  <span className="text-[var(--color-accent)]">
                    {m.estimated_original_grade_level.toFixed(1)} &rarr; {m.estimated_adapted_grade_level.toFixed(1)}
                  </span>
                  <span>{entry.request.skills.join(', ')}</span>
                </div>
              </div>
              <button
                onClick={(e) => { e.stopPropagation(); handleDelete(entry.id); }}
                className="text-[10px] text-[var(--color-text-secondary)] hover:text-[var(--color-error)] opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
              >
                delete
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
