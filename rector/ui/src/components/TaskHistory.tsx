import { useState, useEffect, useCallback } from 'react';
import type { HistoryEntry } from '../engine/types';

interface TaskHistoryProps {
  open: boolean;
  onClose: () => void;
  onSelectTask: (task: string) => void;
}

export default function TaskHistory({ open, onClose, onSelectTask }: TaskHistoryProps) {
  const [entries, setEntries] = useState<HistoryEntry[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchHistory = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/history');
      if (res.ok) {
        const data = (await res.json()) as HistoryEntry[];
        setEntries(data);
      }
    } catch {
      // Server not reachable
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      void fetchHistory();
    }
  }, [open, fetchHistory]);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-40"
        style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}
        onClick={onClose}
      />

      {/* Sidebar */}
      <div
        className="fixed top-0 right-0 bottom-0 z-50 w-96 max-w-full flex flex-col overflow-hidden"
        style={{
          backgroundColor: 'var(--t-bg)',
          borderLeft: '1px solid var(--t-border)',
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-4 py-3"
          style={{ borderBottom: '1px solid var(--t-border)' }}
        >
          <span className="text-sm font-semibold" style={{ color: 'var(--t-bright)' }}>
            History
          </span>
          <button
            onClick={onClose}
            className="text-xs cursor-pointer bg-transparent border-none"
            style={{ color: 'var(--t-dim)' }}
          >
            [esc]
          </button>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto">
          {loading && (
            <div className="px-4 py-8 text-center text-xs" style={{ color: 'var(--t-dim)' }}>
              Loading...
            </div>
          )}
          {!loading && entries.length === 0 && (
            <div className="px-4 py-8 text-center text-xs" style={{ color: 'var(--t-dim)' }}>
              No history yet.
            </div>
          )}
          {entries.map((entry, i) => (
            <button
              key={i}
              onClick={() => {
                onSelectTask(entry.task);
                onClose();
              }}
              className="block w-full text-left px-4 py-3 cursor-pointer bg-transparent border-none"
              style={{
                borderBottom: '1px solid var(--t-border)',
                color: 'var(--t-text)',
              }}
            >
              <div className="text-xs truncate" style={{ color: 'var(--t-bright)' }}>
                {entry.task}
              </div>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-[10px]" style={{ color: 'var(--t-dim)' }}>
                  {new Date(entry.ts * 1000).toLocaleString()}
                </span>
                {entry.mode && (
                  <span
                    className="text-[10px] px-1 rounded"
                    style={{ backgroundColor: 'var(--t-border)', color: 'var(--t-cyan)' }}
                  >
                    {entry.mode}
                  </span>
                )}
                {entry.specialists && entry.specialists.length > 0 && (
                  <span className="text-[10px]" style={{ color: 'var(--t-dim)' }}>
                    {entry.specialists.join(', ')}
                  </span>
                )}
              </div>
              {entry.response_preview && (
                <div
                  className="text-[10px] mt-1 truncate"
                  style={{ color: 'var(--t-dim)' }}
                >
                  {entry.response_preview}
                </div>
              )}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
