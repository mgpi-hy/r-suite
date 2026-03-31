import type { StageState, StageStatus } from '../engine/types';

interface PipelineViewProps {
  stages: StageState[];
}

function statusColor(status: StageStatus): string {
  switch (status) {
    case 'pending':
      return 'var(--t-dim)';
    case 'running':
      return 'var(--t-cyan)';
    case 'complete':
      return 'var(--t-green)';
    case 'skipped':
      return 'var(--t-amber)';
    case 'error':
      return 'var(--t-blood)';
  }
}

function StatusDot({ status }: { status: StageStatus }) {
  const color = statusColor(status);
  const isRunning = status === 'running';

  return (
    <span
      className={`inline-block w-2.5 h-2.5 rounded-full ${isRunning ? 'animate-pulse-glow' : ''}`}
      style={{
        backgroundColor: color,
        boxShadow: isRunning ? `0 0 8px ${color}, 0 0 16px ${color}40` : 'none',
      }}
    />
  );
}

export default function PipelineView({ stages }: PipelineViewProps) {
  return (
    <div
      className="px-4 py-4"
      style={{ borderBottom: '1px solid var(--t-border)' }}
    >
      {/* Stage nodes */}
      <div className="flex items-center justify-center gap-1">
        {stages.map((stage, i) => (
          <div key={stage.name} className="flex items-center">
            <div className="flex flex-col items-center gap-1.5 px-2">
              <StatusDot status={stage.status} />
              <span
                className="text-[10px] uppercase tracking-wider font-medium"
                style={{
                  color:
                    stage.status === 'pending'
                      ? 'var(--t-dim)'
                      : stage.status === 'running'
                        ? 'var(--t-bright)'
                        : statusColor(stage.status),
                }}
              >
                {stage.label}
              </span>
            </div>
            {/* Connector line */}
            {i < stages.length - 1 && (
              <div
                className="w-6 h-px mx-0.5"
                style={{
                  backgroundColor:
                    stage.status === 'complete' || stage.status === 'skipped'
                      ? 'var(--t-dim)'
                      : 'var(--t-border)',
                }}
              />
            )}
          </div>
        ))}
      </div>

      {/* Progress bar */}
      <div
        className="mt-3 h-px w-full rounded-full overflow-hidden"
        style={{ backgroundColor: 'var(--t-border)' }}
      >
        <div
          className="h-full transition-all duration-500 ease-out"
          style={{
            width: `${(stages.filter((s) => s.status === 'complete' || s.status === 'skipped').length / stages.length) * 100}%`,
            backgroundColor: 'var(--t-cyan)',
          }}
        />
      </div>
    </div>
  );
}
