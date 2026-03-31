import { useState, useMemo } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import type { ResultEvent } from '../engine/types';

interface ResultViewProps {
  result: ResultEvent | null;
  error: string | null;
  startedAt?: number | null;
}

function Badge({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <span
      className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium"
      style={{
        backgroundColor: 'var(--t-border)',
        color: color || 'var(--t-text)',
      }}
    >
      <span style={{ color: 'var(--t-dim)' }}>{label}:</span>
      {value}
    </span>
  );
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API not available
    }
  };

  return (
    <button
      onClick={handleCopy}
      className="px-2 py-0.5 text-[10px] rounded cursor-pointer border-none"
      style={{
        backgroundColor: copied ? 'var(--t-green)' : 'var(--t-bg)',
        color: copied ? 'var(--t-bright)' : 'var(--t-dim)',
      }}
    >
      {copied ? 'copied' : 'copy'}
    </button>
  );
}

function formatElapsed(startedAt: number): string {
  const ms = Date.now() - startedAt;
  const seconds = Math.floor(ms / 1000);
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  const remaining = seconds % 60;
  return `${minutes}m ${remaining}s`;
}

export default function ResultView({ result, error, startedAt }: ResultViewProps) {
  const elapsed = useMemo(() => {
    if (!startedAt || !result) return null;
    return formatElapsed(startedAt);
  }, [startedAt, result]);

  if (error) {
    return (
      <div className="px-4 py-3">
        <div
          className="rounded border px-4 py-3"
          style={{
            backgroundColor: 'var(--t-bg2)',
            borderColor: 'var(--t-blood)',
          }}
        >
          <div className="text-xs font-semibold mb-2" style={{ color: 'var(--t-blood)' }}>
            Error
          </div>
          <pre
            className="text-xs whitespace-pre-wrap break-words m-0"
            style={{ color: 'var(--t-text)', fontFamily: 'var(--font-mono)' }}
          >
            {error}
          </pre>
        </div>
      </div>
    );
  }

  if (!result) return null;

  const usage = result.usage;

  return (
    <div className="px-4 py-3">
      <div
        className="rounded border"
        style={{
          backgroundColor: 'var(--t-bg2)',
          borderColor: 'var(--t-border)',
        }}
      >
        {/* Header with metadata badges */}
        <div
          className="flex items-center flex-wrap gap-2 px-3 py-2"
          style={{ borderBottom: '1px solid var(--t-border)' }}
        >
          <span className="text-xs font-semibold" style={{ color: 'var(--t-bright)' }}>
            Result
          </span>
          <CopyButton text={result.response} />
          <div className="flex items-center gap-1.5 ml-auto">
            <Badge label="mode" value={result.mode} color="var(--t-cyan)" />
            {result.specialists.length > 0 && (
              <Badge
                label="specialists"
                value={result.specialists.join(', ')}
                color="var(--t-amber)"
              />
            )}
            <Badge
              label="tension"
              value={result.tension.toFixed(2)}
              color={result.tension > 0.7 ? 'var(--t-blood)' : 'var(--t-dim)'}
            />
            {result.escalated && (
              <Badge label="escalated" value="yes" color="var(--t-blood)" />
            )}
            {elapsed && (
              <Badge label="time" value={elapsed} color="var(--t-ice)" />
            )}
            {usage?.total_calls != null && (
              <Badge label="calls" value={String(usage.total_calls)} color="var(--t-dim)" />
            )}
            {usage?.model_counts && (
              <Badge
                label="models"
                value={Object.entries(usage.model_counts).map(([m, n]) => `${m}:${n}`).join(' ')}
                color="var(--t-dim)"
              />
            )}
          </div>
        </div>

        {/* Response body with markdown */}
        <div className="px-3 py-3 overflow-y-auto rector-markdown">
          <ReactMarkdown remarkPlugins={[remarkGfm]}>
            {result.response}
          </ReactMarkdown>
        </div>
      </div>
    </div>
  );
}
