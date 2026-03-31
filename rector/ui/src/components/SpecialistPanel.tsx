import { useState } from 'react';
import type { SpecialistState } from '../engine/types';

interface SpecialistPanelProps {
  specialists: SpecialistState[];
}

function SpecialistCard({ spec }: { spec: SpecialistState }) {
  const [expanded, setExpanded] = useState(false);
  const isRunning = spec.status === 'running';

  const statusLabel =
    spec.status === 'running'
      ? 'running'
      : spec.status === 'complete'
        ? 'complete'
        : 'error';

  const statusColor =
    spec.status === 'running'
      ? 'var(--t-cyan)'
      : spec.status === 'complete'
        ? 'var(--t-green)'
        : 'var(--t-blood)';

  const truncatedOutput =
    spec.output.length > 200 && !expanded
      ? spec.output.slice(0, 200) + '...'
      : spec.output;

  return (
    <div
      className={`rounded border ${isRunning ? 'animate-pulse-glow' : ''}`}
      style={{
        backgroundColor: 'var(--t-bg2)',
        borderColor: isRunning ? 'var(--t-cyan)' : 'var(--t-border)',
        boxShadow: isRunning ? '0 0 12px var(--t-cyan)20' : 'none',
        minWidth: 0,
        flex: '1 1 300px',
      }}
    >
      {/* Header */}
      <div
        className="flex items-center justify-between px-3 py-2 text-xs"
        style={{ borderBottom: '1px solid var(--t-border)' }}
      >
        <div className="flex items-center gap-2">
          <span style={{ color: 'var(--t-bright)' }} className="font-semibold capitalize">
            {spec.name}
          </span>
          <span
            className="px-1.5 py-0.5 rounded text-[10px]"
            style={{
              backgroundColor: 'var(--t-border)',
              color: 'var(--t-dim)',
            }}
          >
            {spec.model}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          {isRunning && (
            <span
              className="inline-block w-1.5 h-1.5 rounded-full animate-spin-slow"
              style={{ border: '1px solid var(--t-cyan)', borderTopColor: 'transparent' }}
            />
          )}
          <span style={{ color: statusColor }}>{statusLabel}</span>
        </div>
      </div>

      {/* Body */}
      {spec.output && (
        <div className="px-3 py-2">
          <pre
            className="text-xs whitespace-pre-wrap break-words m-0"
            style={{ color: 'var(--t-text)', fontFamily: 'var(--font-mono)' }}
          >
            {truncatedOutput}
          </pre>
          {spec.output.length > 200 && (
            <button
              onClick={() => setExpanded(!expanded)}
              className="mt-1 text-[10px] cursor-pointer bg-transparent border-none p-0"
              style={{ color: 'var(--t-cyan)' }}
            >
              {expanded ? 'collapse' : 'expand'}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export default function SpecialistPanel({ specialists }: SpecialistPanelProps) {
  if (specialists.length === 0) return null;

  return (
    <div className="px-4 py-3">
      <div className="flex flex-wrap gap-3">
        {specialists.map((spec, i) => (
          <SpecialistCard key={`${spec.name}-${i}`} spec={spec} />
        ))}
      </div>
    </div>
  );
}
